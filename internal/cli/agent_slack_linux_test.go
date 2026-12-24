//go:build linux

package cli

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/slackread"
)

func TestSlackKeyProtectedInputUsesTrustedSettings(t *testing.T) {
	const token = "xoxp-SYNTHETIC-DEMO"
	session := base64.RawURLEncoding.EncodeToString(bytes.Repeat([]byte{1}, 32))
	csrf := base64.RawURLEncoding.EncodeToString(bytes.Repeat([]byte{2}, 32))
	credentials := filepath.Join(t.TempDir(), "session.json")
	if err := os.WriteFile(credentials, []byte(`{"session":"`+session+`","csrf":"`+csrf+`"}`), 0600); err != nil {
		t.Fatal(err)
	}
	refusal := make(chan string, 1)
	settings := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(r.Body)
		c, err := r.Cookie("__Host-agent-host")
		if err != nil || c.Value != session || r.Method != "POST" || r.URL.RequestURI() != slackread.SettingsPath || r.Header.Get("Origin") != "https://"+r.Host || r.Header.Get("X-Agent-Host-CSRF") != csrf || string(b) != `{"action":"save","team_id":"TDEMO","token":"`+token+`","user_id":"UDEMO"}` {
			t.Error("Slack update didn't use the Settings boundary")
		}
		select {
		case body := <-refusal:
			w.WriteHeader(http.StatusUnprocessableEntity)
			_, _ = io.WriteString(w, body)
			return
		default:
		}
		w.Write([]byte(`{"schema_version":1,"available":true,"workspaces":[{"team_id":"TDEMO","user_id":"UDEMO","disconnect_pending":false}],"unsafe_extra":"` + token + `"}`))
	}))
	defer settings.Close()
	args := []string{"update", "--origin", settings.URL, "--session-file", credentials, "--workspace", "TDEMO", "--user", "UDEMO", "--secret-file", "-"}
	result, err := agentSlackKey(args, strings.NewReader(token+"\r\n"), settings.Client().Transport)
	if err != nil {
		t.Fatal(err)
	}
	b, _ := json.Marshal(result)
	if !bytes.Contains(b, []byte("TDEMO")) || bytes.Contains(b, []byte(token)) || bytes.Contains(b, []byte(session)) {
		t.Fatal("credential in CLI success output")
	}
	refusal <- `{"schema_version":1,"error":{"code":"slack_excess_scopes","message":"` + token + `","details":{"excess_scopes":["chat:write","files:write","` + token + `","<hidden>"]}}}`
	if _, err := agentSlackKey(args, strings.NewReader(token), settings.Client().Transport); err == nil ||
		!strings.Contains(err.Error(), "extra scopes include: chat:write, files:write") || strings.Contains(err.Error(), token) || strings.Contains(err.Error(), "hidden") {
		t.Fatal("CLI did not safely report rejected scopes")
	}
	if _, err := agentSlackKey(append(append([]string{}, args...), "--dry-run"), nil, nil); err == nil || !strings.Contains(err.Error(), "cannot be previewed") {
		t.Fatal("dry run tried to read or save a secret")
	}
	for _, bad := range [][]string{{"--json=" + token}, {"--token", token}, {"--help", token}} {
		var stdout, stderr bytes.Buffer
		_ = Run(append([]string{"agent", "slack-key", "update"}, bad...), &stdout, &stderr)
		if strings.Contains(stdout.String()+stderr.String(), token) {
			t.Fatal("Slack secret leaked via command diagnostics")
		}
	}
}
