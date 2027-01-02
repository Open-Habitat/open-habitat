//go:build linux

package integrations

import (
	"bufio"
	"bytes"
	"crypto/tls"
	"encoding/json"
	"fmt"
	"io"
	"mime"
	"mime/quotedprintable"
	"net"
	"net/mail"
	"os"
	"os/exec"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"
)

func TestDraftReceiptRefusesUncertainAndAllowsProvenNoWrite(t *testing.T) {
	home := t.TempDir()
	d := mailDraft{Key: "test-key", Provider: IMAP, Body: "text"}
	called := 0
	attempt := func(failure error) error {
		_, err := withDraftReceipt(t.Context(), home, "native", "mailbox", d, func(mark string, repeat bool, _ draftReceipt) (savedDraft, error) {
			called++
			if repeat != (called > 2) {
				t.Fatalf("call %d: unexpected repeat %v", called, repeat)
			}
			return savedDraft{}, failure
		})
		return err
	}
	if err := os.Mkdir(filepath.Join(home, "native"), 0700); err != nil {
		t.Fatal(err)
	}
	if err := attempt(draftNotReady); err != draftNotReady {
		t.Fatal(err)
	}
	if err := attempt(draftUnknown); err != draftUnknown {
		t.Fatal(err)
	}
	if err := attempt(draftGone); err != draftUnknown {
		t.Fatal(err)
	}
	d.Body = "other"
	if err := attempt(nil); err != draftConflict || called != 3 {
		t.Fatal(err, called)
	}
	if err := removeDraftReceipts(home, "native", "mailbox"); err != nil {
		t.Fatal(err)
	}
	called = 0
	if err := attempt(draftNotReady); err != draftNotReady {
		t.Fatal(err)
	}
}

func TestDraftHeadersRejectInjection(t *testing.T) {
	d := mailDraft{Key: "one", Provider: IMAP, Address: "person@example.test", To: []string{"other@example.test"}, Subject: "Päivää", Body: "text"}
	if !d.valid() {
		t.Fatal("ordinary non-ASCII subject refused")
	}
	for _, value := range []string{"a\r\nBcc: extra@example.test", "a\nFrom: other@example.test", "a\x00b"} {
		bad := d
		bad.Subject = value
		if bad.valid() || draftHeader(value, 256) {
			t.Error("unsafe subject or display name passed")
		}
		bad = d
		bad.To = []string{"other@example.test" + value}
		if bad.valid() {
			t.Error("unsafe address passed")
		}
	}
}

const draftFixtureAddress = "person@example.test"
const draftFixtureSource = "From: =?UTF-8?Q?M=C3=A4ra?= <author@example.test>\r\nTo: person@example.test\r\nDate: Sat, 1 Jan 2000 12:00:00 +0000\r\nMessage-ID: <source@example.test>\r\nSubject: Example\r\nContent-Type: text/plain; charset=utf-8\r\n\r\nOriginal text.\r\n"

func TestDraftIMAPNativeOnce(t *testing.T) {
	tool := os.Getenv("OH_TEST_HIMALAYA")
	if tool == "" {
		t.Skip("OH_TEST_HIMALAYA names no pinned himalaya")
	}
	home := t.TempDir()
	ca, cert := syntheticTLS(t, home)
	ln, err := tls.Listen("tcp", "127.0.0.1:0", &tls.Config{Certificates: []tls.Certificate{cert}})
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	state := &draftIMAPFixture{lost: true, messages: map[uint32][]byte{}, draftFlags: map[uint32]bool{}}
	go state.serve(ln)
	config := filepath.Join(home, himalayaDir)
	if err := os.MkdirAll(config, 0700); err != nil {
		t.Fatal(err)
	}
	account := PasswordAccount{Address: draftFixtureAddress, DisplayName: "Éda Örn", Server: "localhost", Port: ln.Addr().(*net.TCPAddr).Port, Security: "tls", Username: "person", Password: "fixture-only"}
	if err := os.WriteFile(filepath.Join(config, draftFixtureAddress+".toml"), himalayaConfig(account), 0600); err != nil {
		t.Fatal(err)
	}

	// A later CLI process/conversation has only the receipt on disk and
	// the server's Drafts to recover a write whose answer was cut off.
	worker := func(d mailDraft) *exec.Cmd {
		b, _ := json.Marshal(d)
		cmd := exec.CommandContext(t.Context(), os.Args[0], "-test.run=^TestDraftIMAPWorker$")
		cmd.Env = append(os.Environ(), "OH_DRAFT_TEST_HOME="+home, "OH_DRAFT_TEST_CA="+ca)
		cmd.Stdin = bytes.NewReader(b)
		return cmd
	}
	type answer struct {
		Saved savedDraft
		Error string
	}
	result := func(cmd *exec.Cmd) answer {
		out, err := cmd.CombinedOutput()
		var ans answer
		if err != nil || json.Unmarshal(out, &ans) != nil {
			t.Fatalf("draft worker: %s (%v)", out, err)
		}
		return ans
	}
	d := mailDraft{Address: draftFixtureAddress, Provider: IMAP, Key: "lost-answer", Subject: "Päivää", Body: "Text", To: []string{"other@example.test"}}
	if ans := result(worker(d)); ans.Error != string(draftUnknown) {
		t.Fatalf("lost answer: %+v", ans)
	}
	// The draft is on the server, but the daemon does not know its UID yet.
	// Ask the server through the real himalaya command line: its TEXT search
	// does not cover Message-ID, while the Drafts listing does find it.
	cli := func(args ...string) ([]byte, error) {
		cmd := exec.Command(tool, append([]string{"--config", filepath.Join(config, draftFixtureAddress+".toml"), "--account", draftFixtureAddress, "--backend", "imap", "--log-level", "off"}, args...)...)
		cmd.Env = append(os.Environ(), "SSL_CERT_FILE="+ca)
		return cmd.CombinedOutput()
	}
	rawCLI, err := cli("message", "read", "--mailbox=Saved Drafts", "--raw", "1")
	if err != nil {
		t.Fatalf("command-line read: %s (%v)", rawCLI, err)
	}
	cliMessage, err := mail.ReadMessage(bytes.NewReader(rawCLI))
	if err != nil || cliMessage.Header.Get("Message-ID") == "" {
		t.Fatalf("command-line message header: %q (%v)", rawCLI, err)
	}
	cliMessageID := cliMessage.Header.Get("Message-ID")
	cliSearch := func(args ...string) []string {
		out, err := cli(args...)
		var hits struct {
			UID bool `json:"uid_mode"`
			IDs []struct {
				ID uint32 `json:"id"`
			} `json:"ids"`
		}
		if err != nil || json.Unmarshal(out, &hits) != nil || !hits.UID || hits.IDs == nil {
			t.Fatalf("command-line search %v: %s (%v)", args, out, err)
		}
		ids := make([]string, 0, len(hits.IDs))
		for _, h := range hits.IDs {
			ids = append(ids, fmt.Sprint(h.ID))
		}
		return ids
	}
	if ids := cliSearch("imap", "search", "--mailbox=Saved Drafts", "--text="+cliMessageID, "--draft", "--undeleted", "--json"); len(ids) != 0 {
		t.Fatalf("fixture TEXT search matched Message-ID: %v", ids)
	}
	if ids := cliSearch("imap", "search", "--mailbox=Saved Drafts", "--draft", "--undeleted", "--json"); len(ids) != 1 || ids[0] != "1" {
		t.Fatalf("fixture Drafts search: %v", ids)
	}
	state.mu.Lock()
	state.searches = nil
	state.mu.Unlock()
	recovered := result(worker(d))
	if recovered.Saved.ID != "1" || !recovered.Saved.Reused || recovered.Saved.Mailbox != "Saved Drafts" {
		t.Fatalf("recovery: %+v", recovered)
	}
	state.mu.Lock()
	if state.appends != 1 || !state.draftFlag {
		t.Errorf("appends=%d draft flag=%v", state.appends, state.draftFlag)
	}
	if len(state.searches) == 0 {
		t.Error("a receipt without a UID did not search the Drafts folder")
	}
	for _, line := range state.searches {
		if strings.Contains(strings.ToUpper(line), " TEXT ") {
			t.Errorf("a receipt without a UID used TEXT search: %s", line)
		}
	}
	raw := bytes.Clone(state.messages[1])
	state.mu.Unlock()
	receiptPath := filepath.Join(home, himalayaDir, draftReceiptDir(draftFixtureAddress), draftDigest(string(IMAP)+"\x00"+draftFixtureAddress+"\x00"+d.Key))
	receiptData, err := os.ReadFile(receiptPath)
	if err != nil || !strings.Contains(string(receiptData), "\nuid=1") {
		t.Fatalf("receipt did not keep the UID: %q (%v)", receiptData, err)
	}
	// A receipt written by an older version has no UID and must still be read.
	if err := os.WriteFile(receiptPath, receiptData[:65], 0o600); err != nil {
		t.Fatal(err)
	}
	state.mu.Lock()
	state.searches = nil
	state.mu.Unlock()
	if ans := result(worker(d)); ans.Saved.ID != "1" || !ans.Saved.Reused {
		t.Fatalf("legacy receipt: %+v", ans)
	}
	state.mu.Lock()
	if len(state.searches) == 0 {
		t.Error("legacy receipt did not search the Drafts folder")
	}
	for _, line := range state.searches {
		if strings.Contains(strings.ToUpper(line), " TEXT ") {
			t.Errorf("legacy receipt used TEXT search: %s", line)
		}
	}
	state.mu.Unlock()
	receiptData, err = os.ReadFile(receiptPath)
	if err != nil || !strings.Contains(string(receiptData), "\nuid=1") {
		t.Fatalf("legacy receipt was not upgraded with the UID: %q (%v)", receiptData, err)
	}
	msg, err := mail.ReadMessage(bytes.NewReader(raw))
	if err != nil {
		t.Fatal(err)
	}
	address, err := (&mail.AddressParser{WordDecoder: &mime.WordDecoder{}}).Parse(msg.Header.Get("From"))
	if err != nil || address.Name != "Éda Örn" || address.Address != draftFixtureAddress || !strings.Contains(msg.Header.Get("From"), "=?") {
		t.Fatalf("bad sender %q: %v", msg.Header.Get("From"), err)
	}
	subject, _ := new(mime.WordDecoder).DecodeHeader(msg.Header.Get("Subject"))
	if subject != d.Subject || msg.Header.Get("Message-ID") != recovered.Saved.MessageID || !strings.HasSuffix(recovered.Saved.MessageID, "@example.test>") || bytes.Contains(raw, []byte("localhost")) {
		t.Fatalf("incorrect headers: %v", msg.Header)
	}
	changed := d
	changed.Body = "different content"
	if ans := result(worker(changed)); ans.Error != string(draftConflict) {
		t.Fatalf("changed retry: %+v", ans)
	}
	state.mu.Lock()
	state.messages[1] = bytes.Replace(raw, []byte("Text"), []byte("Edited by person"), 1)
	edited := bytes.Clone(state.messages[1])
	state.searches = nil
	state.mu.Unlock()
	if ans := result(worker(d)); ans.Saved.ID != "1" || !ans.Saved.Reused {
		t.Fatalf("edited retry: %+v", ans)
	}
	state.mu.Lock()
	if len(state.searches) != 0 {
		t.Errorf("repeat with a known UID searched the folder: %v", state.searches)
	}
	state.mu.Unlock()
	state.mu.Lock()
	if !bytes.Equal(edited, state.messages[1]) {
		t.Error("person's edit was changed")
	}
	delete(state.messages, 1)
	state.mu.Unlock()
	if ans := result(worker(d)); ans.Error != string(draftGone) {
		t.Fatalf("removed retry: %+v", ans)
	}

	d.Key = "simultaneous"
	var wg sync.WaitGroup
	for range 2 {
		wg.Go(func() {
			out, err := worker(d).CombinedOutput()
			var ans answer
			if err != nil || json.Unmarshal(out, &ans) != nil || (ans.Error != string(draftNotReady) && ans.Saved.ID != "2") {
				t.Errorf("concurrent worker: %s (%v)", out, err)
			}
		})
	}
	wg.Wait()
	state.mu.Lock()
	if state.appends != 2 {
		t.Errorf("concurrent calls appended %d drafts, expected 2 total", state.appends)
	}
	state.mu.Unlock()

	d = mailDraft{Address: draftFixtureAddress, Provider: IMAP, Key: "reply", Body: "A reply", ReplyTo: "9"}
	if ans := result(worker(d)); ans.Saved.ID != "3" {
		t.Fatalf("reply: %+v", ans)
	}
	state.mu.Lock()
	raw = bytes.Clone(state.messages[3])
	state.mu.Unlock()
	msg, err = mail.ReadMessage(bytes.NewReader(raw))
	if err != nil {
		t.Fatal(err)
	}
	body := msg.Body
	if strings.EqualFold(msg.Header.Get("Content-Transfer-Encoding"), "quoted-printable") {
		body = quotedprintable.NewReader(body)
	}
	quote, _ := io.ReadAll(body)
	if msg.Header.Get("In-Reply-To") != "<source@example.test>" || msg.Header.Get("References") != "<source@example.test>" || !strings.Contains(string(quote), "1 Jan 2000") || !strings.Contains(string(quote), "Mära wrote:") || !strings.Contains(string(quote), "> Original text.") {
		t.Fatalf("reply lost attribution, threading or quote: %s", raw)
	}

	// A stale UID is checked against the exact Message-ID before reuse.
	d = mailDraft{Address: draftFixtureAddress, Provider: IMAP, Key: "coverage", Subject: "Coverage", Body: "Text", To: []string{"other@example.test"}}
	if ans := result(worker(d)); ans.Saved.ID != "4" {
		t.Fatalf("coverage save: %+v", ans)
	}
	coverageReceipt := filepath.Join(home, himalayaDir, draftReceiptDir(draftFixtureAddress), draftDigest(string(IMAP)+"\x00"+draftFixtureAddress+"\x00"+d.Key))
	receiptData, err = os.ReadFile(coverageReceipt)
	if err != nil || !strings.Contains(string(receiptData), "\nuid=4") {
		t.Fatalf("coverage receipt: %q (%v)", receiptData, err)
	}
	state.mu.Lock()
	state.searches = nil
	state.mu.Unlock()
	if ans := result(worker(d)); ans.Saved.ID != "4" || !ans.Saved.Reused {
		t.Fatalf("repeat after a first save: %+v", ans)
	}
	state.mu.Lock()
	if len(state.searches) != 0 {
		t.Errorf("repeat with a first-save UID searched the folder: %v", state.searches)
	}
	state.mu.Unlock()
	if err := os.WriteFile(coverageReceipt, bytes.Replace(receiptData, []byte("\nuid=4"), []byte("\nuid=3"), 1), 0o600); err != nil {
		t.Fatal(err)
	}
	if ans := result(worker(d)); ans.Saved.ID != "4" || !ans.Saved.Reused {
		t.Fatalf("stale UID repeat: %+v", ans)
	}
	receiptData, err = os.ReadFile(coverageReceipt)
	if err != nil || !strings.Contains(string(receiptData), "\nuid=4") {
		t.Fatalf("stale UID receipt was not corrected: %q (%v)", receiptData, err)
	}
	state.mu.Lock()
	delete(state.messages, 4)
	state.searchError = true
	state.mu.Unlock()
	if ans := result(worker(d)); ans.Error != string(draftUnknown) {
		t.Fatalf("lookup that could not cover the folder: %+v", ans)
	}
	state.mu.Lock()
	state.searchError = false
	state.mu.Unlock()
	if ans := result(worker(d)); ans.Error != string(draftGone) {
		t.Fatalf("covered empty lookup: %+v", ans)
	}
}

func TestDraftIMAPWorker(t *testing.T) {
	home := os.Getenv("OH_DRAFT_TEST_HOME")
	if home == "" {
		return
	}
	extraToolEnv = []string{"SSL_CERT_FILE=" + os.Getenv("OH_DRAFT_TEST_CA")}
	var d mailDraft
	if json.NewDecoder(os.Stdin).Decode(&d) != nil || !d.valid() {
		os.Exit(3)
	}
	env := Env{Home: home, Config: Config{Tools: map[string]string{"himalaya": os.Getenv("OH_TEST_HIMALAYA")}}, FixtureTools: true}
	saved, err := (&himalaya{}).saveDraft(t.Context(), env, d)
	errText := ""
	if err != nil {
		errText = err.Error()
	}
	_ = json.NewEncoder(os.Stdout).Encode(map[string]any{"saved": saved, "error": errText})
	os.Exit(0)
}

type draftIMAPFixture struct {
	mu              sync.Mutex
	messages        map[uint32][]byte
	draftFlags      map[uint32]bool
	searches        []string
	searchError     bool
	appends         uint32
	lost, draftFlag bool
}

func (s *draftIMAPFixture) serve(ln net.Listener) {
	for {
		conn, err := ln.Accept()
		if err != nil {
			return
		}
		go s.connection(conn)
	}
}

func (s *draftIMAPFixture) connection(conn net.Conn) {
	defer conn.Close()
	_ = conn.SetDeadline(time.Now().Add(10 * time.Second))
	const caps = "IMAP4rev1 AUTH=PLAIN SASL-IR UIDPLUS SPECIAL-USE"
	r := bufio.NewReader(conn)
	write := func(f string, args ...any) { fmt.Fprintf(conn, f+"\r\n", args...) }
	write("* OK [CAPABILITY %s] fixture", caps)
	for {
		line, err := r.ReadString('\n')
		parts := strings.Fields(line)
		if err != nil || len(parts) < 2 {
			return
		}
		tag := parts[0]
		switch strings.ToUpper(parts[1]) {
		case "CAPABILITY":
			write("* CAPABILITY %s", caps)
		case "AUTHENTICATE":
			if len(parts) == 3 {
				write("+")
				_, _ = r.ReadString('\n')
			}
			write("%s OK [CAPABILITY %s] logged in", tag, caps)
			continue
		case "LIST", "LSUB":
			write("* LIST (\\Drafts) \"/\" \"Saved Drafts\"")
			write("* LIST () \"/\" INBOX")
		case "SELECT", "EXAMINE":
			write("* FLAGS (\\Seen \\Draft \\Deleted)")
			write("* 9 EXISTS")
			write("* 0 RECENT")
			write("* OK [UIDVALIDITY 1] fixture")
			write("* OK [UIDNEXT 10] fixture")
		case "APPEND":
			if !strings.Contains(line, `"Saved Drafts"`) {
				write("%s NO wrong folder", tag)
				continue
			}
			n, err := strconv.Atoi(strings.Trim(parts[len(parts)-1], "{}+"))
			if err != nil || n <= 0 || n > draftMessageLimit {
				return
			}
			write("+ ready")
			raw := make([]byte, n)
			if _, err := io.ReadFull(r, raw); err != nil {
				return
			}
			if _, err := r.ReadString('\n'); err != nil {
				return
			}
			s.mu.Lock()
			s.appends++
			uid, lost := s.appends, s.lost
			s.messages[uid], s.lost, s.draftFlag = raw, false, strings.Contains(line, `\Draft`)
			s.draftFlags[uid] = s.draftFlag
			s.mu.Unlock()
			if lost {
				return
			}
			write("%s OK [APPENDUID 1 %d] saved", tag, uid)
			continue
		case "UID":
			if len(parts) < 4 {
				return
			}
			switch strings.ToUpper(parts[2]) {
			case "SEARCH":
				s.mu.Lock()
				s.searches = append(s.searches, strings.TrimSpace(line))
				denied := s.searchError
				s.mu.Unlock()
				if denied {
					write("%s NO search unavailable", tag)
					continue
				}
				draftOnly, text, body, ok := draftSearchCriteria(parts[3:])
				if !ok {
					write("%s BAD unsupported search", tag)
					continue
				}
				ids := []string{"* SEARCH"}
				s.mu.Lock()
				uids := make([]uint32, 0, len(s.messages))
				for uid := range s.messages {
					uids = append(uids, uid)
				}
				sort.Slice(uids, func(i, j int) bool { return uids[i] < uids[j] })
				for _, uid := range uids {
					if draftOnly && !s.draftFlags[uid] {
						continue
					}
					visible, messageBody := draftSearchParts(s.messages[uid])
					if text != "" && !strings.Contains(strings.ToLower(visible), strings.ToLower(text)) {
						continue
					}
					if body != "" && !strings.Contains(strings.ToLower(messageBody), strings.ToLower(body)) {
						continue
					}
					ids = append(ids, fmt.Sprint(uid))
				}
				s.mu.Unlock()
				write("%s", strings.Join(ids, " "))
			case "FETCH":
				uid, _ := strconv.Atoi(parts[3])
				s.mu.Lock()
				raw := s.messages[uint32(uid)]
				s.mu.Unlock()
				if uid == 9 {
					raw = []byte(draftFixtureSource)
				}
				if raw != nil {
					write("* %d FETCH (UID %d BODY[] {%d}", uid, uid, len(raw))
					_, _ = conn.Write(raw)
					write(")")
				}
			}
		case "LOGOUT":
			write("* BYE")
			write("%s OK bye", tag)
			return
		}
		write("%s OK done", tag)
	}
}

func draftSearchCriteria(tokens []string) (draftOnly bool, text, body string, ok bool) {
	ok = true
	for i := 0; i < len(tokens); i++ {
		switch strings.ToUpper(tokens[i]) {
		case "DRAFT":
			draftOnly = true
		case "UNDELETED", "ALL":
		case "TEXT", "BODY":
			kind := strings.ToUpper(tokens[i])
			i++
			if i >= len(tokens) {
				return false, "", "", false
			}
			value := tokens[i]
			if len(value) >= 2 && value[0] == '"' && value[len(value)-1] == '"' {
				if unquoted, err := strconv.Unquote(value); err == nil {
					value = unquoted
				}
			}
			if kind == "TEXT" {
				text = value
			} else {
				body = value
			}
		default:
			ok = false
		}
	}
	return draftOnly, text, body, ok
}

// draftSearchParts returns what a server whose index omits Message-ID sees:
// the other headers and the body for TEXT, and only the body for BODY.
func draftSearchParts(raw []byte) (text, body string) {
	head, rest, ok := bytes.Cut(raw, []byte("\r\n\r\n"))
	sep := []byte("\r\n")
	if !ok {
		head, rest, ok = bytes.Cut(raw, []byte("\n\n"))
		sep = []byte("\n")
	}
	if !ok {
		return string(raw), string(raw)
	}
	var b strings.Builder
	skip := false
	for _, line := range bytes.Split(head, sep) {
		if len(line) > 0 && (line[0] == ' ' || line[0] == '\t') {
			if !skip {
				b.Write(line)
				b.WriteByte('\n')
			}
			continue
		}
		name, _, _ := bytes.Cut(line, []byte(":"))
		skip = strings.EqualFold(string(name), "Message-ID")
		if !skip {
			b.Write(line)
			b.WriteByte('\n')
		}
	}
	return b.String(), string(rest)
}
