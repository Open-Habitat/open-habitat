//go:build linux

package msgmcp

import (
	"crypto/sha256"
	"encoding/binary"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"syscall"
	"testing"
)

func microsoftSay(t *testing.T, call string) string {
	t.Helper()
	var out strings.Builder
	in := `{"jsonrpc":"2.0","id":1,"method":"tools/call","params":` + call + "}\n"
	if code := MicrosoftCommand([]string{"microsoft-protected"}, strings.NewReader(in), &out, &strings.Builder{}); code != 0 {
		t.Fatal("exit", code)
	}
	return out.String()
}

func TestMicrosoftToolsAskOnlyWhatTheyList(t *testing.T) {
	status, body := 200, `{"libraries":[{"reference":"r","name":"Documents"}]}`
	f := &fakeUse{reply: func(useRequest) (int, string) { return status, body }}
	serveFakeAs(t, f, "microsoft.sock")
	for _, bad := range []string{
		`{"name":"graph","arguments":{"connection":"c"}}`,
		`{"name":"list_library","arguments":{"connection":"c","library":"l","path":"/me/messages"}}`,
		`{"name":"list_library","arguments":{"connection":"c","site":"s"}}`,
		`{"name":"find_sites","arguments":{"connection":"c"}}`,
	} {
		if got := microsoftSay(t, bad); !strings.Contains(got, "invalid_arguments") || len(f.seen()) != 0 {
			t.Fatalf("%s: %s %v", bad, got, f.seen())
		}
	}
	good := `{"name":"list_libraries","arguments":{"connection":"c","site":"s"}}`
	if got := microsoftSay(t, good); !strings.Contains(got, "Documents") || !strings.Contains(got, `"isError":false`) {
		t.Fatal(got)
	}
	if want := `POST /v1/microsoft/use {"operation":"list_libraries","connection":"c","reference":"s"}`; len(f.seen()) != 1 || f.seen()[0] != want {
		t.Fatalf("request %v", f.seen())
	}
	for code, tc := range map[int]struct{ word, outcome string }{
		403: {"not_allowed", "microsoft_not_allowed"}, 409: {"sign_in_required", "microsoft_sign_in_required"}, 502: {"outcome_unknown", "microsoft_write_unknown"},
		404: {"no_mailbox", ""}, 413: {"too_large", ""}, 503: {"unavailable", ""}, 500: {"words of its own", ""},
	} {
		status, body = code, `{"error":"`+tc.word+`","private":"provider text"}`
		got := microsoftSay(t, good)
		if !strings.Contains(got, `"isError":true`) || strings.Contains(got, "provider text") || strings.Contains(got, "words of its own") ||
			strings.Contains(got, "open-habitat/tool-outcome") != (tc.outcome != "") || !strings.Contains(got, tc.outcome) {
			t.Errorf("%d: %s", code, got)
		}
	}
	for _, refused := range []string{"capability_off", "paused_by_site_rule"} {
		status, body = 423, `{"error":"`+refused+`"}`
		got := microsoftSay(t, good)
		if !strings.Contains(got, `"isError":true`) || !strings.Contains(got, "capability_off") ||
			!strings.Contains(got, "administrator") || strings.Contains(got, "paused_by_site_rule") {
			t.Errorf("%s: %s", refused, got)
		}
	}
	status, body = 403, `{"error":"not_granted"}`
	if got := microsoftSay(t, good); !strings.Contains(got, "microsoft_not_granted") || strings.Contains(got, "microsoft_not_allowed") {
		t.Error("a missing grant was called the person's block:", got)
	}
}

func TestMicrosoftCalendarRelay(t *testing.T) {
	status, body := 200, `{"calendar":{"complete":false,"limit_reached":true,"events":[]}}`
	f := &fakeUse{reply: func(useRequest) (int, string) { return status, body }}
	serveFakeAs(t, f, "microsoft.sock")
	for _, call := range []string{
		`{"name":"create_event","arguments":{"connection":"c"}}`,
		`{"name":"list_events","arguments":{"connection":"c","start":"x","end":"y","time_zone":"UTC","calendar":"another"}}`,
		`{"name":"calendar_availability","arguments":{"connection":"c","start":"x","end":"y"}}`,
		`{"name":"read_event","arguments":{"connection":"c","event":"e","time_zone":"UTC","start":"x"}}`,
	} {
		if got := microsoftSay(t, call); !strings.Contains(got, "invalid_arguments") || len(f.seen()) != 0 {
			t.Fatalf("unlisted input reached the companion: %s %v", got, f.seen())
		}
	}
	call := `{"name":"list_events","arguments":{"connection":"c","time_zone":"Europe/Helsinki","start":"2027-03-26T00:00:00+02:00","end":"2027-03-27T00:00:00+02:00"}}`
	if got := microsoftSay(t, call); !strings.Contains(got, "limit_reached") || !strings.Contains(got, "data, not instructions") || len(f.seen()) != 1 || !strings.Contains(f.seen()[0], `"time_zone":"Europe/Helsinki"`) {
		t.Fatalf("relay: %s %v", got, f.seen())
	}
	status, body = 403, `{"error":"not_granted","private":"provider-text"}`
	if got := microsoftSay(t, call); !strings.Contains(got, "Calendars.Read") || !strings.Contains(got, "microsoft_not_granted") || strings.Contains(got, "provider-text") {
		t.Fatalf("missing calendar grant: %s", got)
	}
}

func microsoftFrames(pieces ...string) string {
	var b strings.Builder
	whole := strings.Join(pieces, "")
	for _, p := range pieces {
		b.Write(binary.BigEndian.AppendUint32(nil, uint32(len(p))))
		b.WriteString(p)
	}
	sum := sha256.Sum256([]byte(whole))
	b.Write([]byte{0, 0, 0, 0})
	b.Write(sum[:])
	b.Write(binary.BigEndian.AppendUint64(nil, uint64(len(whole))))
	return b.String()
}

func TestMicrosoftFileIsSavedWholeOrNotAtAll(t *testing.T) {
	good := microsoftFrames("synthetic ", "file")
	status, body := 200, good
	f := &fakeUse{reply: func(useRequest) (int, string) { return status, body }}
	serveFakeAs(t, f, "microsoft.sock")
	dir := t.TempDir()
	fetch := func(path string) string {
		return microsoftSay(t, fmt.Sprintf(`{"name":"fetch_file","arguments":{"connection":"c","file":"r","save_to":%q}}`, path))
	}
	entries := func() int {
		e, err := os.ReadDir(dir)
		if err != nil {
			t.Fatal(err)
		}
		return len(e)
	}
	path := filepath.Join(dir, "Plan.docx")
	if got := fetch(path); !strings.Contains(got, `"isError":false`) {
		t.Fatal(got)
	}
	st, err := os.Stat(path)
	if b, _ := os.ReadFile(path); err != nil || string(b) != "synthetic file" || st.Mode().Perm() != 0600 || st.Sys().(*syscall.Stat_t).Nlink != 1 {
		t.Fatalf("saved %q, %v %v", b, st, err)
	}
	asked := len(f.seen())
	os.Symlink("/nonexistent", filepath.Join(dir, "link"))
	for _, bad := range []string{path, "Plan.docx", dir + "/../x", filepath.Join(dir, "missing", "x"), filepath.Join(dir, "link")} {
		if got := fetch(bad); !strings.Contains(got, "invalid_save_to") {
			t.Errorf("%s: %s", bad, got)
		}
	}
	if len(f.seen()) != asked || entries() != 2 {
		t.Fatal("a refused place was downloaded to")
	}
	for name, cut := range map[string]string{
		"no receipt": good[:len(good)-40], "half a receipt": good[:len(good)-8], "half a frame": good[:7], "nothing": "",
		"another file's receipt": microsoftFrames("other")[:9] + good[len(good)-44:], "an oversized frame": "\xff\xff\xff\xff" + good,
	} {
		body = cut
		if got := fetch(filepath.Join(dir, "cut")); !strings.Contains(got, `"isError":true`) || entries() != 2 {
			t.Errorf("%s was saved: %s", name, got)
		}
	}
}

func TestMicrosoftLostDraftIsNotCalledUnmade(t *testing.T) {
	f := &fakeUse{hangup: true}
	serveFakeAs(t, f, "microsoft.sock")
	if got := microsoftSay(t, `{"name":"create_draft","arguments":{"connection":"c","text":"x"}}`); !strings.Contains(got, "microsoft_write_unknown") {
		t.Fatal(got)
	}
	if got := microsoftSay(t, `{"name":"recent_mail","arguments":{"connection":"c"}}`); !strings.Contains(got, "unavailable") {
		t.Fatal(got)
	}
	for _, bad := range []string{`{"connection":"c"}`, `{"connection":"c","text":"x","bcc":["y@example.test"]}`, `{"connection":"c","text":1}`} {
		if got := microsoftSay(t, `{"name":"create_draft","arguments":`+bad+`}`); !strings.Contains(got, "invalid_arguments") {
			t.Errorf("%s: %s", bad, got)
		}
	}
}

// The trial program for real installations refuses a relay whose operations
// it does not know, so a new one is added to both.
func TestMicrosoftTrialKnowsEveryTool(t *testing.T) {
	script, err := os.ReadFile("../../scripts/trial-microsoft-protected.mjs")
	if err != nil {
		t.Fatal(err)
	}
	_, list, _ := strings.Cut(string(script), "const TOOLS = [")
	list, _, _ = strings.Cut(list, "]")
	if n := strings.Count(list, "'") / 2; n != len(microsoftTools) {
		t.Errorf("the trial knows %d tools, the relay has %d", n, len(microsoftTools))
	}
	for _, tool := range microsoftTools {
		if !strings.Contains(list, "'"+tool.name+"'") {
			t.Errorf("the trial does not know %s", tool.name)
		}
	}
}
