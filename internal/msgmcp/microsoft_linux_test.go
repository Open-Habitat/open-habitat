//go:build linux

package msgmcp

import (
	"strings"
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
	body = `{"error":"not_allowed","private":"provider text"}`
	got := func(t *testing.T) string { return microsoftSay(t, good) }
	for code, want := range map[int]string{403: "not_allowed", 404: "unknown_reference", 409: "sign_in_required", 503: "unavailable"} {
		status = code
		typed := code == 403 && strings.Contains(got(t), "microsoft_not_allowed") || code == 409 && strings.Contains(got(t), "microsoft_sign_in_required")
		if typed != (code == 403 || code == 409) {
			t.Errorf("%d: the conversation is told the wrong thing: %s", code, got(t))
		}
		if got := microsoftSay(t, good); !strings.Contains(got, want) || !strings.Contains(got, `"isError":true`) || strings.Contains(got, "provider text") {
			t.Errorf("%d: %s", code, got)
		}
	}
}
