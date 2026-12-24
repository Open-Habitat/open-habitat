//go:build linux

package cli

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"sync"
	"syscall"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/gateway"
)

// labWorld is a small Microsoft that remembers: one reserved site beside
// another one, and one mailbox. It reports any request that a trial has no
// business making.
type labWorld struct {
	t *testing.T

	mu     sync.Mutex
	items  []labStored // the reserved library
	mail   []*labMessage
	made   int
	fault  func(r *http.Request) string // "", "503" or "lost": done, but the answer is cut
	stream chan struct{}                // closed when the large file starts
	opened []string                     // everything asked of files and messages
}

type labStored struct {
	name string
	body []byte
}

type labMessage struct {
	id, subject, text, from string
	to                      []string
	draft, ours             bool
	version                 int
	attachment              *labStored
}

const (
	trialSite    = "Reserved trial site"
	trialLibrary = "Reserved documents"
	trialPerson  = "aino@example.test"
	otherSite    = "contoso.example.test,66666666-2222-4333-8444-555555555555,77777777-2222-4333-8444-555555555555"
	otherDrive   = "b!other_drive-456"
)

func (w *labWorld) set(f func()) { w.mu.Lock(); defer w.mu.Unlock(); f() }

func (w *labWorld) message(id string) *labMessage {
	for _, m := range w.mail {
		if m.id == id {
			return m
		}
	}
	return nil
}

func (m *labMessage) wire() map[string]any {
	people := []any{}
	for _, a := range m.to {
		people = append(people, map[string]any{"emailAddress": map[string]string{"address": a}})
	}
	out := map[string]any{"id": m.id, "subject": m.subject, "isDraft": m.draft, "changeKey": fmt.Sprintf("k%d", m.version), "hasAttachments": m.attachment != nil,
		"bodyPreview": m.text, "body": map[string]string{"contentType": "text", "content": strings.ReplaceAll(m.text, "\n", "\r\n") + "\r\n"}, "toRecipients": people,
		"from": map[string]any{"emailAddress": map[string]string{"address": m.from}}, "receivedDateTime": "2026-01-02T03:04:05Z"}
	if m.ours {
		out["singleValueExtendedProperties"] = []any{map[string]string{"id": "String {7d1f5a3e-0c84-4b1c-9f52-6a3b1e0d9c47} Name OpenHabitatDraft", "value": "1"}}
	}
	return out
}

func (m *labMessage) take(r *http.Request) {
	var in struct {
		Subject *string
		Body    *struct{ Content string }
		To      *[]struct{ EmailAddress struct{ Address string } } `json:"toRecipients"`
		Marks   []any                                              `json:"singleValueExtendedProperties"`
	}
	_ = json.NewDecoder(r.Body).Decode(&in)
	if in.Subject != nil {
		m.subject = *in.Subject
	}
	if in.Body != nil {
		m.text = in.Body.Content
	}
	if in.To != nil {
		m.to = nil
		for _, a := range *in.To {
			m.to = append(m.to, a.EmailAddress.Address)
		}
	}
	m.ours = m.ours || len(in.Marks) > 0
	m.version++
}

func (w *labWorld) ServeHTTP(out http.ResponseWriter, r *http.Request) {
	w.mu.Lock()
	defer w.mu.Unlock()
	fault := ""
	if w.fault != nil {
		fault = w.fault(r)
	}
	if fault == "503" {
		out.WriteHeader(503)
		return
	}
	reply := func(status int, v any) {
		if fault == "lost" {
			panic(http.ErrAbortHandler)
		}
		out.WriteHeader(status)
		_ = json.NewEncoder(out).Encode(v)
	}
	list := func(v []any) { reply(200, map[string]any{"value": v}) }
	path := strings.TrimPrefix(r.URL.Path, "/v1.0")
	drive, messages := "/drives/"+labDrive, "/me/messages"
	item := func(id string) *labStored {
		for i := range w.items {
			if id == fmt.Sprintf("ITEM%d", i) {
				return &w.items[i]
			}
		}
		return nil
	}
	if r.Host == labStorage {
		stored := item(r.URL.Query().Get("f"))
		body := stored.body
		if len(body) > 1<<20 {
			if w.stream != nil {
				close(w.stream)
				w.stream = nil
			}
			// Slow enough to be stopped on the way. Others may go on.
			w.mu.Unlock()
			defer w.mu.Lock()
			for len(body) > 0 && r.Context().Err() == nil {
				n := min(len(body), 1<<20)
				if _, err := out.Write(body[:n]); err != nil {
					return
				}
				body = body[n:]
				time.Sleep(25 * time.Millisecond)
			}
			return
		}
		_, _ = out.Write(body)
		return
	}
	switch {
	case path == "/me":
		reply(200, map[string]string{"id": labObject, "userPrincipalName": trialPerson})
	case path == "/sites":
		list([]any{map[string]string{"id": otherSite, "displayName": trialSite + " archive"}, map[string]string{"id": labSite, "displayName": trialSite}, map[string]string{"id": otherSite, "displayName": "Ordinary site"}})
	case path == "/sites/"+labSite+"/drives":
		list([]any{map[string]string{"id": labDrive, "name": trialLibrary, "driveType": "documentLibrary"}})
	case path == "/sites/"+otherSite+"/drives":
		w.opened = append(w.opened, "other site")
		list([]any{map[string]string{"id": otherDrive, "name": trialLibrary, "driveType": "documentLibrary"}})
	case path == "/drives/"+otherDrive+"/root/children":
		list([]any{map[string]any{"id": "OTHER", "name": "Payroll.xlsx", "file": map[string]any{}}})
	case path == drive+"/root/children":
		rows := []any{}
		for i, f := range w.items {
			rows = append(rows, map[string]any{"id": fmt.Sprintf("ITEM%d", i), "name": f.name, "file": map[string]any{}})
		}
		list(rows)
	case path == "/search/query":
		b, _ := io.ReadAll(r.Body)
		hits := []any{}
		for i, f := range w.items {
			if code, _, _ := strings.Cut(f.name, " "); strings.Contains(string(b), code) {
				hits = append(hits, map[string]any{"resource": map[string]any{"@odata.type": "#microsoft.graph.driveItem", "id": fmt.Sprintf("ITEM%d", i), "name": f.name, "size": len(f.body), "parentReference": map[string]string{"driveId": labDrive}}})
			}
		}
		list([]any{map[string]any{"hitsContainers": []any{map[string]any{"hits": hits}}}})
	case strings.HasPrefix(path, drive+"/items/"):
		id, content := strings.CutSuffix(strings.TrimPrefix(path, drive+"/items/"), "/content")
		f := item(id)
		w.opened = append(w.opened, "file "+f.name)
		if content {
			out.Header().Set("Location", "https://"+labStorage+"/download.aspx?tempauth=synthetic-capability&f="+id)
			out.WriteHeader(302)
			return
		}
		reply(200, map[string]any{"name": f.name, "size": len(f.body), "file": map[string]any{}})
	case path == "/me/mailFolders/inbox/messages" || path == messages && r.Method == "GET":
		rows, search := []any{}, strings.Trim(r.URL.Query().Get("$search"), `"`)
		for _, m := range w.mail {
			if search == "" && !m.draft || search != "" && strings.Contains(m.subject+m.text, search) {
				rows = append(rows, m.wire())
			}
		}
		list(rows)
	case path == messages && r.Method == "POST":
		w.made++
		m := &labMessage{id: fmt.Sprintf("AAkMade_%d=", w.made), draft: true, from: trialPerson}
		m.take(r)
		w.mail = append(w.mail, m)
		reply(201, m.wire())
	case strings.HasPrefix(path, messages+"/"):
		id, rest, _ := strings.Cut(strings.TrimPrefix(path, messages+"/"), "/")
		m := w.message(id)
		if m == nil {
			out.WriteHeader(404)
			return
		}
		w.opened = append(w.opened, r.Method+" message "+m.subject)
		switch {
		case rest == "attachments" && m.attachment != nil:
			list([]any{map[string]any{"@odata.type": "#microsoft.graph.fileAttachment", "id": "ATT1", "name": m.attachment.name, "size": len(m.attachment.body)}})
		case rest == "attachments/ATT1/$value":
			_, _ = out.Write(m.attachment.body)
		case rest == "" && r.Method == "GET":
			reply(200, m.wire())
		case rest == "" && r.Method == "PATCH":
			m.take(r)
			reply(200, m.wire())
		default:
			out.WriteHeader(404)
		}
	default:
		w.t.Errorf("the trial asked for %s %s", r.Method, path)
		out.WriteHeader(404)
	}
}

// TestMicrosoftTrialDriver runs scripts/trial-microsoft-protected.mjs as the
// person, against the lab's real gateway, companion and relay, through the
// whole trial with the accidents that happen on the way. It has a container
// of its own in scripts/test-microsoft-protected-uids.sh.
func TestMicrosoftTrialDriver(t *testing.T) {
	if os.Getenv("MICROSOFT_UID_CONTAINER") != "1" {
		t.Skip("requires scripts/test-microsoft-protected-uids.sh disposable container")
	}
	l := newMicrosoftLab(t)
	defer l.end()
	e, b := l.e, l.b
	w := &labWorld{t: t}
	e.set(func() { e.world = w })
	if out := b.connect(e); out != "connected" {
		t.Fatalf("sign-in: %s\n%s", out, l.log.String())
	}

	const current = "/run/oh-lab/current"
	if err := os.Symlink("/opt/lab", current); err != nil {
		t.Fatal(err)
	}
	const state = "/home/alice/.local/state/open-habitat-microsoft-trial"
	driver := func(args ...string) *exec.Cmd {
		cmd := labUser(labAlice, "/opt/lab/node", append([]string{"/opt/lab/trial-microsoft-protected.mjs"}, args...)...)
		cmd.Env = append(cmd.Env, "HOME=/home/alice")
		return cmd
	}
	secret := regexp.MustCompile(`(?i)` + strings.Join([]string{regexp.QuoteMeta(trialSite), trialLibrary, trialPerson, "nobody@", "contoso", "payroll", "synthetic", "/home/", "ITEM\\d", "AAk", "stranger", "written by", labTenant, `\b[0-9a-f]{32}\b`}, "|"))
	run := func(want int, args ...string) string {
		t.Helper()
		if !slices.Contains(args, "--relay") {
			args = append(args, "--relay", current+"/open-habitat")
		}
		out, err := driver(append(args, "--wait", "1")...).CombinedOutput()
		var exit *exec.ExitError
		code := 0
		if errors.As(err, &exit) {
			code = exit.ExitCode()
		} else if err != nil {
			t.Fatal(err)
		}
		if code != want {
			t.Fatalf("%v: exit %d, not %d\n%s\n%s", args, code, want, out, l.log.String())
		}
		if s := secret.Find(out); s != nil {
			t.Fatalf("%v printed %q", args, s)
		}
		if _, err := os.Lstat(state + "/work"); !os.IsNotExist(err) {
			t.Fatalf("%v left its downloads", args)
		}
		return string(out)
	}
	has := func(out string, wants ...string) {
		t.Helper()
		for _, want := range wants {
			if !regexp.MustCompile(want).MatchString(out) {
				t.Fatalf("no %q in\n%s", want, out)
			}
		}
	}
	quiet := func(what string, f func()) {
		t.Helper()
		before := e.dials.Load()
		f()
		if e.dials.Load() != before {
			t.Errorf("%s: a refused call reached Microsoft", what)
		}
	}
	read := func(name string) []byte {
		t.Helper()
		b, err := os.ReadFile(name)
		if err != nil {
			t.Fatal(err)
		}
		return b
	}
	names, contents, mail, drafts := `"files_read"`, `"files_content"`, `"mail_read"`, `"mail_drafts"`
	allow := func(switches ...string) { t.Helper(); b.allow(strings.Join(switches, ",")) }

	// Starting, and everything that must stop it before it asks anything.
	run(2, "check")
	run(2, "init", "--site", trialSite)
	start := []string{"init", "--library", trialLibrary, "--account", trialPerson, "--mail", "test-mailbox"}
	run(0, append(start, "--site", trialSite)...)
	run(2, append(start, "--site", trialSite)...)
	run(0, append(start, "--site", "Ordinary site", "--state", "/home/alice/other-site")...)
	run(0, "init", "--site", trialSite, "--library", trialLibrary, "--account", "someone@example.test", "--mail", "none", "--state", "/home/alice/other-account")
	has(run(2, "check", "--state", "/home/alice/other-account"), "another Microsoft account")
	if out, err := exec.Command("/opt/lab/node", "/opt/lab/trial-microsoft-protected.mjs", "status").CombinedOutput(); err == nil || !strings.Contains(string(out), "not as root") {
		t.Fatalf("as root: %v %s", err, out)
	}
	allow(names)
	has(run(2, "check"), "starts with every switch off")
	allow()

	// Everything off.
	quiet("everything off", func() {
		has(run(0, "check"), `create_draft +not_allowed +PASS`, `fetch_file +not_allowed +PASS`, `14 passed, 0 failed, 0 open`, "file names only")
		run(0, "check", "--state", "/home/alice/other-site")
	})

	// Names: a site without the trial's own file is left alone.
	allow(names)
	has(run(2, "check"), "may be another site")
	has(run(2, "check", "--state", "/home/alice/other-site"), "may be another site|not exactly one")
	allow(names, contents)
	has(run(2, "check", "--state", "/home/alice/other-site"), "may be another site|not exactly one")
	w.set(func() {
		if slices.ContainsFunc(w.opened, func(s string) bool { return strings.HasPrefix(s, "file ") }) {
			t.Error("a file was opened before the site was proved:", w.opened)
		}
		w.opened = nil
	})
	var trial struct{ Code string }
	if err := json.Unmarshal(read(state+"/trial.json"), &trial); err != nil {
		t.Fatal(err)
	}
	code := trial.Code
	put := func(name string) labStored {
		return labStored{name: code + " " + name, body: read(state + "/to-upload/" + code + " " + name)}
	}
	attachment := put("attachment.txt")
	small, large, over := put("small.txt"), put("large.bin"), put("over limit.bin")
	strangers := labStored{name: "Stranger.docx", body: []byte("stranger's text")}
	w.set(func() { w.items = []labStored{strangers, small, large, over} })
	allow(names)
	has(run(0, "check"), `find_sites +answer +PASS`, `whose name it sees +not_allowed +PASS`, `search_mail +not_allowed +PASS`)

	// Contents: Microsoft fails halfway, a file is not the trial's, and the
	// program is killed with a download on its way.
	allow(names, contents)
	w.set(func() {
		w.fault = func(r *http.Request) string {
			if strings.HasSuffix(r.URL.Path, "/ITEM2") {
				return "503"
			}
			return ""
		}
	})
	has(run(3, "check"), `45 MB +whole, private file +OPEN +unavailable`, `over 50 MB +too_large +PASS`)
	w.set(func() { w.fault, w.items[1].body = nil, []byte("somebody else's file") })
	has(run(1, "check"), `a small file .* FAIL`, "not the one this trial made")
	streaming := make(chan struct{})
	w.set(func() { w.items[1].body, w.stream = small.body, streaming })
	killed := driver("check", "--relay", current+"/open-habitat")
	if err := killed.Start(); err != nil {
		t.Fatal(err)
	}
	<-streaming
	if out, _ := driver("check").CombinedOutput(); !strings.Contains(string(out), "already running") {
		t.Fatalf("a second run beside the first: %s", out)
	}
	killed.Process.Kill()
	killed.Wait()
	has(run(0, "check"), "previous check was interrupted", `45 MB +whole, private file +PASS`, `killed midway +no file +PASS`, `file that existed +unchanged +PASS`)

	// Mail: a mailbox in use is left alone, and so is what others wrote.
	allow(mail)
	w.set(func() {
		for i := range 6 {
			w.mail = append(w.mail, &labMessage{id: fmt.Sprintf("AAkOther_%d=", i), subject: "Stranger", from: "x@example.test"})
		}
	})
	has(run(2, "check"), "in ordinary use")
	received := &labMessage{id: "AAkReceived=", subject: code + " message", text: code, from: "x@example.test", to: []string{trialPerson}, attachment: &attachment}
	own := &labMessage{id: "AAkOwn=", subject: code + " own draft", text: "the person's words", draft: true}
	w.set(func() { w.mail = append(w.mail[:1:1], received) })
	has(run(3, "check"), `search_mail +answer +OPEN`)
	w.set(func() { w.mail = append(w.mail, own) })
	has(run(0, "check"), `find_sites +not_allowed +PASS`, `fetch_attachment +whole, private file +PASS`, `create_draft +not_allowed +PASS`)
	allow(names, contents, mail)
	run(0, "check")

	// Drafts: the answer to the first one is lost. The next run finds it.
	allow(names, contents, mail, drafts)
	w.set(func() {
		w.fault = func(r *http.Request) string {
			if r.Method == "POST" && strings.HasSuffix(r.URL.Path, "/me/messages") {
				return "lost"
			}
			return ""
		}
	})
	has(run(3, "check"), `create_draft +answer +OPEN +outcome_unknown`)
	hidden := []*labMessage{}
	w.set(func() { w.fault, hidden, w.mail = nil, w.mail, slices.Clone(w.mail[:3]) })
	has(run(3, "check"), "look in Drafts") // Microsoft's index does not have it yet
	w.set(func() { w.mail = hidden })
	has(run(0, "check"), "made by an earlier run", `old look at it +changed +PASS`, `your own draft +not_agents_draft +PASS`, `received message +not_agents_draft +PASS`)
	// The answer to a change is lost: once after it was made, once before.
	for _, how := range []string{"lost", "503"} {
		w.set(func() {
			w.fault = func(r *http.Request) string {
				if r.Method == "PATCH" {
					return how
				}
				return ""
			}
		})
		has(run(3, "check"), `edit_draft +answer +OPEN +outcome_unknown`)
		w.set(func() { w.fault = nil })
		if how == "lost" {
			run(0, "check")
		}
	}
	has(run(3, "check"), "still be on its way")
	l.stop(syscall.SIGTERM) // instead of the two minutes it is held back
	l.startCompanion()
	run(0, "check")
	w.set(func() {
		if w.made != 1 || own.text != "the person's words" || own.version != 0 || received.version != 0 {
			t.Errorf("%d drafts were made, own %+v, received %+v", w.made, own, received)
		}
	})

	// A relay that lets a blocked call through is a failure, not a pass.
	loose := "/run/oh-lab/loose"
	labFile(t, loose, []byte(`#!/bin/sh
read -r line
case "$line" in
  *'"create_draft"'*) echo '{"jsonrpc":"2.0","id":1,"result":{"content":[{"type":"text","text":"{\"draft\":\"synthetic\"}"}]}}' ;;
  *) printf '%s\n' "$line" | `+labBinary+` "$@" ;;
esac
`), 0, 0755)
	allow(names)
	has(run(1, "check", "--relay", loose), `create_draft +not_allowed +FAIL +answered`)
	has(run(0, "status"), `open  file names only`) // it had passed before
	has(run(3, "check"), "delete it from Drafts")  // not a second one
	run(0, "check", "--no-draft-there")
	// So is one with an operation this program does not know.
	labFile(t, loose, []byte("#!/bin/sh\nread -r line\nprintf '%s\\n' \"$line\" | "+labBinary+" \"$@\" | sed 's/\"list_library\"/\"send_mail\"/'\n"), 0, 0755)
	has(run(2, "check", "--relay", loose), "other operations")

	// Time, an upgrade and a new certificate.
	allow(names, contents, mail, drafts)
	has(run(2, "check", "--moment", "eight-hours"), "must be eight hours old")
	has(run(2, "check", "--moment", "upgrade"), "not after an upgrade")
	next := "/run/oh-lab/next"
	labDir(t, next, 0, 0, 0755)
	labFile(t, next+"/open-habitat", read(labBinary), 0, 0755)
	labFile(t, next+"/open-habitat-mcp-relay", read(labBinary+"-mcp-relay"), 0, 0755)
	if os.Remove(current) != nil || os.Symlink(next, current) != nil {
		t.Fatal("upgrade")
	}
	l.stop(syscall.SIGTERM)
	e.set(func() { e.lifetime = 90 }) // from here every call renews the sign-in
	l.startCompanion()
	run(0, "check", "--moment", "upgrade")
	var apps struct {
		Version int                 `json:"version"`
		Apps    []map[string]string `json:"apps"`
	}
	if err := json.Unmarshal(l.apps, &apps); err != nil {
		t.Fatal(err)
	}
	cert, key, public := labKeyPair(t)
	apps.Apps[0]["certificate"], apps.Apps[0]["private_key"] = string(cert), string(key)
	renewed, _ := json.Marshal(apps)
	e.set(func() { e.renewed = public }) // uploaded beside the old one first
	labFile(t, gateway.MicrosoftAppsFile, renewed, labGateway, 0600)
	run(0, "check", "--moment", "certificate")
	e.set(func() {
		if e.byRenewed == 0 {
			t.Error("nothing was signed with the new certificate")
		}
	})
	age := func() {
		t.Helper()
		aged := regexp.MustCompile(`"usedAt": \d+`).ReplaceAll(read(state+"/trial.json"), []byte(`"usedAt": 1`))
		labFile(t, state+"/trial.json", aged, labAlice, 0600)
	}
	age()
	streaming = make(chan struct{})
	w.set(func() { w.stream = streaming })
	cut := driver("check", "--relay", current+"/open-habitat")
	if err := cut.Start(); err != nil {
		t.Fatal(err)
	}
	<-streaming
	cut.Process.Signal(syscall.SIGINT)
	cut.Wait()
	has(run(2, "check", "--moment", "eight-hours"), "must be eight hours old") // that was use
	age()
	run(0, "check", "--moment", "eight-hours")

	allow()
	quiet("everything off again", func() { run(0, "check") })
	run(2, "check", "--stopped", "somehow")
	has(run(3, "check", "--stopped", "consent"), "switch is off")
	if out := run(0, "status"); strings.Count(out, "open") != 2 {
		t.Fatalf("status:\n%s", out)
	}

	// Consent withdrawn: an access token that lives answers on, and the
	// program says so. The next renewal is refused, and then every call.
	allow(names, contents, mail, drafts)
	e.set(func() { e.lifetime = 3600 })
	l.stop(syscall.SIGTERM)
	l.startCompanion()
	run(0, "check")
	e.set(func() { e.withdrawn = true })
	has(run(1, "check", "--stopped", "consent"), `find_sites +sign_in_required +FAIL +answered`)
	labFile(t, gateway.MicrosoftAppsFile, []byte(`{"version":1,"apps":[]}`), labGateway, 0600)
	quiet("application removed", func() { has(run(3, "check", "--stopped", "application"), `find_sites +unavailable +OPEN +refused`) })
	labFile(t, gateway.MicrosoftAppsFile, renewed, labGateway, 0600)
	w.set(func() { w.fault = func(*http.Request) string { return "503" } })
	has(run(3, "check"), "unavailable") // an outage is not the file's doing
	w.set(func() { w.fault = nil })
	run(0, "check")
	has(run(0, "status"), "open  application file")
	labFile(t, gateway.MicrosoftAppsFile, []byte(`{"version":1,"apps":[]}`), labGateway, 0600)
	run(3, "check", "--stopped", "application")
	labFile(t, gateway.MicrosoftAppsFile, renewed, labGateway, 0600)
	run(0, "check")
	has(run(0, "status"), "done  application file")
	l.stop(syscall.SIGTERM) // forgets the access token, as its expiry does
	l.startCompanion()
	has(run(0, "check", "--stopped", "consent"), `find_sites +sign_in_required +PASS`)
	has(run(2, "check"), "needs a new sign-in")
	has(run(2, "finish"), "add --unchecked")
	e.set(func() { e.withdrawn = false })
	if out := b.connect(e); out != "connected" {
		t.Fatal("consent given back:", out)
	}

	// The end: the person deletes, and the program looks.
	has(run(3, "finish"), "files in the reserved library, drafts, messages")
	w.set(func() {
		w.items, w.mail = []labStored{strangers}, w.mail[:1]
	})
	has(run(0, "finish"), "No leftovers")
	run(2, "status")

	// Files alone, with an application that has no mail permission.
	e.set(func() { e.noMail = true })
	if out := b.connect(e); out != "connected" {
		t.Fatal("without mail:", out)
	}
	allow()
	run(0, "init", "--site", trialSite, "--library", trialLibrary, "--account", trialPerson, "--mail", "none")
	has(run(0, "check"), `recent_mail +not_granted +PASS`, `create_draft +not_granted +PASS`)
	name := regexp.MustCompile(`"code": "(\w+)"`).FindSubmatch(read(state + "/trial.json"))
	second := string(name[1]) + " small.txt"
	w.set(func() {
		w.items = append(w.items, labStored{name: second, body: read(state + "/to-upload/" + second)})
	})
	allow(names)
	run(0, "check")
	has(run(3, "finish"), "files in the reserved library") // never opened, still found
	w.set(func() { w.items = w.items[:1] })
	run(0, "finish")
	run(0, "finish", "--unchecked", "--state", "/home/alice/other-site")
	run(0, "finish", "--unchecked", "--state", "/home/alice/other-account")
	_ = filepath.WalkDir("/home/alice", func(path string, d os.DirEntry, err error) error {
		if err != nil || !d.IsDir() || strings.Contains(path, "trial") {
			t.Error("left behind:", path, err)
		}
		return nil
	})
	w.set(func() {
		for _, s := range w.opened {
			if !strings.Contains(s, code) {
				t.Error("something of others was opened:", s)
			}
		}
	})
	if s := l.log.String(); strings.Contains(s, "synthetic-") || strings.Contains(s, labObject) || strings.Contains(s, code) {
		t.Fatal("content or a credential in the logs:\n" + s)
	}
}
