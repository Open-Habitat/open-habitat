//go:build linux

package gateway

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/subject"
	"github.com/open-habitat/open-habitat/internal/testoidc"
)

func TestGitHubOrganisationEmailMigratesExistingOIDCAccount(t *testing.T) {
	for _, prefer := range []bool{false, true} {
		name := "legacy primary"
		if prefer {
			name = "preferred organisation address"
		}
		t.Run(name, func(t *testing.T) {
			stateDir, home := t.TempDir(), t.TempDir()
			const file = "account-note.txt"
			const contents = "Only the existing account has this file."
			if err := os.WriteFile(filepath.Join(home, file), []byte(contents), 0600); err != nil {
				t.Fatal(err)
			}
			socket := fmt.Sprintf("@oh-email-migration-%d-%t", os.Getpid(), prefer)
			ln, err := net.Listen("unix", socket)
			if err != nil {
				t.Fatal(err)
			}
			backend := &http.Server{Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				if r.URL.Path != workspaceFilePreviewPath || r.URL.Query().Get("path") != file {
					http.NotFound(w, r)
					return
				}
				http.ServeFile(w, r, filepath.Join(home, file))
			})}
			go backend.Serve(ln)
			t.Cleanup(func() { _ = backend.Close(); _ = ln.Close() })
			original := BrokerRoute{UID: 32001, Username: "existing", Socket: "/run/open-habitat/users/existing/daemon.sock"}
			broker := &oidcBrokerFixture{accounts: map[string]BrokerRoute{"42": original}}
			opts := AuthOptions{
				Broker: broker, Sink: nopSink{}, Log: CallbackLogger(io.Discard),
				AdminFile: filepath.Join(stateDir, "administration.json"), IdentityFile: filepath.Join(stateDir, "sign-in-identities.json"), SessionFile: filepath.Join(stateDir, "sessions.json"),
				SnapshotDial: func(ctx context.Context, path string) (net.Conn, error) {
					if path != original.Socket {
						return nil, errors.New("not the existing daemon")
					}
					return (&net.Dialer{}).DialContext(ctx, "unix", socket)
				},
				SnapshotPeerUID: func(*net.UnixConn) int { return int(original.UID) },
			}
			if err := os.WriteFile(opts.AdminFile, []byte(`{"version":1,"name":"Synthetic host","administrators":["42"],"default_limit_bytes":1073741824}`), 0600); err != nil {
				t.Fatal(err)
			}
			transport := providerRoundTrip(func(r *http.Request) (*http.Response, error) {
				const token = "fixture-token"
				switch r.URL.String() {
				case "https://github.com/login/oauth/access_token":
					return providerEmailResponse(`{"access_token":"`+token+`","token_type":"bearer"}`, 200, nil), nil
				case "https://api.github.com/user", "https://api.github.com/user/emails?per_page=100":
					if r.Header.Get("Authorization") != "Bearer "+token {
						t.Fatal("missing GitHub sign-in token")
					}
					if r.URL.Path == "/user" {
						return providerEmailResponse(`{"id":42,"login":"fictional","email":"display@team.example.invalid"}`, 200, nil), nil
					}
					return providerEmailResponse(emailPage(privatePrimary, orgAddress), 200, nil), nil
				default:
					t.Fatalf("unexpected GitHub request: %s", r.URL.Path)
					return nil, errors.New("unexpected request")
				}
			})
			githubLogin := func(domains []string) *http.Cookie {
				a := githubEmailAuth(t, transport, domains, opts)
				mux := NewWithAuth("", a)
				w := oidcTestCallback(mux, oidcTestOrigin+"/auth/github/start")
				redirect, err := url.Parse(w.Header().Get("Location"))
				if w.Code != 302 || err != nil {
					t.Fatalf("GitHub start: %d %v", w.Code, err)
				}
				query := url.Values{"state": {redirect.Query().Get("state")}, "code": {"synthetic-code"}}
				return oidcSessionCookie(t, oidcTestCallback(mux, oidcTestOrigin+"/auth/github/callback?"+query.Encode(), w.Result().Cookies()[0]))
			}
			githubLogin(nil) // Already has a private address in an unchanged v1 index.
			var domains []string
			if prefer {
				domains = []string{"team.example.invalid"}
			}
			githubCookie := githubLogin(domains)

			p := testoidc.New("", time.Now)
			defer p.Server.Close()
			p.SetClaims(map[string]any{"email": workerEmail})
			opts.Now, opts.OIDCHTTPClient = p.Now, p.Client()
			cfg := OAuthConfig{Origin: oidcTestOrigin, SignIn: SignInOIDC, PreferredEmailDomains: domains, OIDC: &OIDCConfig{
				Issuer: p.Issuer, ClientID: testoidc.ClientID, ClientSecret: testoidc.ClientSecret, OrganisationRestricted: true,
			}}
			a, err := NewAuth(cfg, opts)
			if err != nil {
				t.Fatal(err)
			}
			mux := NewWithAuth("", a)
			if w := oidcTestCallback(mux, oidcTestOrigin+"/auth/session", githubCookie); w.Code != 401 {
				t.Fatalf("old GitHub session survived the switch: %d", w.Code)
			}
			broker.requests = nil
			cb, flow := oidcBrowser(t, mux, p, oidcStartPath, nil)
			cookie := oidcSessionCookie(t, oidcTestCallback(mux, cb, flow))
			if len(broker.requests) != 2 || broker.requests[1].Operation != "authorize" {
				t.Fatalf("unexpected broker requests: %v", broker.requests)
			}
			first := broker.requests[0]
			admin := oidcTestCallback(mux, oidcTestOrigin+"/api/v1/server/administration", cookie)
			preview := oidcTestCallback(mux, oidcTestOrigin+workspaceFilePreviewPath+"?workspace_id=ws_example123&path="+file, cookie)
			if prefer {
				if first.ID != "42" || first.Operation != "ensure_existing" || len(broker.accounts) != 1 || admin.Code != 200 || preview.Code != 200 || preview.Body.String() != contents {
					t.Fatalf("migration lost account, roles or files: %+v; admin=%d, file=%d %s", first, admin.Code, preview.Code, preview.Body)
				}
			} else if !subject.OIDC(first.ID) || first.Operation != "ensure" || len(broker.accounts) != 2 || admin.Code != 403 || strings.Contains(preview.Body.String(), contents) {
				t.Fatalf("legacy primary unexpectedly migrated account: %+v; admin=%d, file=%d", first, admin.Code, preview.Code)
			}
		})
	}
}
