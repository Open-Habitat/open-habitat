package cli

import (
	"encoding/base64"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/secrets"
)

func TestSecretsStatusUsesTrustedGatewayOnly(t *testing.T) {
	session := base64.RawURLEncoding.EncodeToString(make([]byte, 32))
	csrf := base64.RawURLEncoding.EncodeToString([]byte(strings.Repeat("B", 32)))
	auth := fmt.Sprintf(`{"session":%q,"csrf":%q}`, session, csrf)
	for _, mode := range []string{"ready", "redirect", "denied", "unexpected state"} {
		t.Run(mode, func(t *testing.T) {
			calls := 0
			server := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				calls++
				cookie, err := r.Cookie("__Host-agent-host")
				if r.Method != "POST" || r.URL.RequestURI() != secrets.StatusPath || r.ContentLength != 0 || err != nil || cookie.Value != session || r.Header.Get("Origin") != "https://"+r.Host || r.Header.Get("X-Agent-Host-CSRF") != csrf {
					t.Error("CLI sent an unexpected request")
				}
				switch mode {
				case "ready":
					fmt.Fprintf(w, `{"schema_version":1,"state":"ready","unexpected":%q}`, session)
				case "denied":
					w.WriteHeader(403)
					fmt.Fprint(w, session)
				case "redirect":
					http.Redirect(w, r, "/other", http.StatusTemporaryRedirect)
				default:
					fmt.Fprintf(w, `{"schema_version":1,"state":%q}`, session)
				}
			}))
			defer server.Close()
			out, err := secretsStatus([]string{"--origin", server.URL}, strings.NewReader(auth), server.Client().Transport)
			if mode == "ready" {
				if err != nil || out != (secrets.ControlStatus{Version: 1, State: "ready"}) {
					t.Fatal("typed status not returned", err)
				}
			} else if out != nil || err == nil || strings.Contains(err.Error(), session) {
				t.Fatal("unsafe error or output")
			}
			if calls != 1 {
				t.Fatalf("expected one direct request, got %d", calls)
			}
			for _, origin := range []string{"http://app.example.org", server.URL + "/other", server.URL + "?", "https://name@app.example.org"} {
				if _, err := secretsStatus([]string{"--origin", origin}, strings.NewReader(auth), server.Client().Transport); err == nil {
					t.Fatal("invalid origin accepted")
				}
			}
			if _, err := secretsStatus([]string{"--origin", server.URL}, strings.NewReader(`{"session":"wrong"}`), server.Client().Transport); err == nil {
				t.Fatal("missing authentication accepted")
			}
			if calls != 1 {
				t.Fatal("invalid input reached the transport")
			}
		})
	}
}
