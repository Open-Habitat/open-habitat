//go:build linux

package integrations

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestZoomLostRefreshRequiresSignInAndHiddenGrantCanBeRevoked(t *testing.T) {
	var refreshes, revokes atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/oauth/token":
			refreshes.Add(1)
			conn, _, err := w.(http.Hijacker).Hijack()
			if err != nil {
				t.Error(err)
				return
			}
			conn.Close()
		case "/oauth/revoke":
			revokes.Add(1)
			if r.ParseForm() != nil || r.PostForm.Get("client_id") != "public_id" || r.PostForm.Get("token") != "an-old-access-token" {
				t.Error("revocation did not use the stored binding")
			}
			fmt.Fprint(w, `{"status":"success"}`)
		default:
			t.Error("unverified grant made a Zoom API call")
			w.WriteHeader(404)
		}
	}))
	defer srv.Close()
	env := Env{Home: newHome(t), Relay: "/opt/open-habitat/open-habitat", Config: Config{Zoom: &zoomApp{ClientID: "public_id"}}}
	ctx := context.Background()
	fd, unlock, err := lockZoom(ctx, env)
	if err != nil {
		t.Fatal(err)
	}
	g := zoomGrant{ClientID: "public_id", Host: "host-a", Access: "an-old-access-token", Refresh: "one-use-refresh-token", Expires: time.Now().Add(-time.Hour), RefreshUntil: time.Now().Add(time.Hour)}
	err = saveZoomGrant(fd, g)
	unlock()
	if err != nil {
		t.Fatal(err)
	}
	for range 2 {
		z := &zoom{oauthBase: srv.URL, apiBase: srv.URL, http: srv.Client()}
		if _, err := z.toolCall(ctx, env, "list-meetings", nil, false); !errors.Is(err, errZoomRenew) {
			t.Fatalf("wanted new sign-in: %v", err)
		}
		if in := z.SignIn(env, zoomServer); in == nil || in.Renews {
			t.Fatal("Zoom shows consumed refresh as renewable")
		}
	}
	if refreshes.Load() != 1 {
		t.Fatal("lost refresh response caused reuse of previous token")
	}
	env.Config.Zoom = nil
	z := &zoom{oauthBase: srv.URL, apiBase: srv.URL, http: srv.Client()}
	c := New(env, []Entry{z}, nil)
	got := c.DisconnectAll(ctx)
	if revokes.Load() != 1 || len(got) != 1 {
		t.Fatalf("hidden grant not revoked: %v", got)
	}
	if accounts, err := z.Accounts(env); len(accounts) != 0 || err != nil {
		t.Fatal("hidden grant not removed", err)
	}
}

const zoomTestInput = `{"request_key":"request-01","topic":"Design review","start_time":"2031-02-03T11:00:00+02:00","timezone":"Europe/Helsinki","duration":30}`
const zoomTestMeeting = `{"id":98765432101,"host_id":"host-a","topic":"Design review","start_time":"2031-02-03T09:00:00Z","duration":30,"join_url":"https://zoom.us/j/98765432101?pwd=guest","password":"guest","start_url":"https://zoom.us/s/98765432101?zak=private-host-url"}`

func TestZoomConnectionAndMeetings(t *testing.T) {
	var exchanges, identities, refreshes, creates, deletes, invitations, revokes atomic.Int32
	var lose, reject, foreign, rateLimit atomic.Bool
	var expectedChallenge atomic.Value
	var wrongHost atomic.Bool
	srv := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/oauth/token":
			if r.Method != "POST" || r.Header.Get("Authorization") != "" || r.ParseForm() != nil || r.PostForm.Get("client_id") != "public_id" {
				t.Error("OAuth public client form")
				w.WriteHeader(400)
				return
			}
			token, refresh := "original-access-token", "original-refresh-token"
			switch r.PostForm.Get("grant_type") {
			case "authorization_code":
				exchanges.Add(1)
				hash := sha256.Sum256([]byte(r.PostForm.Get("code_verifier")))
				if base64.RawURLEncoding.EncodeToString(hash[:]) != expectedChallenge.Load() || r.PostForm.Get("redirect_uri") != zoomRedirect || r.PostForm.Get("code") != "some_code" {
					t.Error("PKCE mismatch")
					w.WriteHeader(400)
					return
				}
			case "refresh_token":
				n := refreshes.Add(1)
				if n != 1 || r.PostForm.Get("refresh_token") != "original-refresh-token" {
					t.Error("refresh token already spent")
					w.WriteHeader(400)
					return
				}
				token, refresh = "rotated-access-token", "rotated-refresh-token"
			default:
				t.Error("unexpected grant type")
			}
			_ = json.NewEncoder(w).Encode(map[string]any{"access_token": token, "refresh_token": refresh, "token_type": "bearer", "expires_in": 3600, "scope": zoomScopes})
		case "/oauth/revoke":
			revokes.Add(1)
			if r.Method != "POST" || r.Header.Get("Authorization") != "" || r.ParseForm() != nil || r.PostForm.Get("client_id") != "public_id" || r.PostForm.Get("token") != "rotated-access-token" {
				t.Error("bad revoke form")
			}
			w.WriteHeader(503)
		case "/v2/users/me":
			identities.Add(1)
			if !strings.HasSuffix(r.Header.Get("Authorization"), "-access-token") {
				t.Error("missing access authorization")
			}
			host := "host-a"
			if wrongHost.Load() {
				host = "host-b"
			}
			fmt.Fprintf(w, `{"id":%q,"email":"host@example.test"}`, host)
		case "/v2/users/me/meetings":
			if r.Header.Get("Authorization") != "Bearer rotated-access-token" {
				t.Error("wrong access grant")
			}
			if r.Method == "POST" {
				creates.Add(1)
				if rateLimit.Load() {
					w.WriteHeader(429)
					return
				}
				var meeting struct {
					Type     int
					Start    string `json:"start_time"`
					Settings map[string]bool
				}
				if err := json.NewDecoder(r.Body).Decode(&meeting); err != nil || meeting.Type != 2 || meeting.Start != "2031-02-03T09:00:00Z" || meeting.Settings["use_pmi"] {
					t.Error("unexpected Zoom create body")
				}
				if lose.Load() {
					conn, _, err := w.(http.Hijacker).Hijack()
					if err != nil {
						t.Error(err)
						return
					}
					conn.Close()
					return
				}
				w.WriteHeader(201)
				fmt.Fprint(w, zoomTestMeeting)
				return
			}
			if r.Method != "GET" || r.URL.Query().Get("type") != "upcoming" {
				t.Error("unexpected list request")
			}
			if r.URL.Query().Get("next_page_token") == "" {
				fmt.Fprintf(w, `{"meetings":[%s,{"id":99999,"host_id":"other"}],"next_page_token":"page-2"}`, zoomTestMeeting)
			} else {
				fmt.Fprint(w, `{"meetings":[]}`)
			}
		case "/v2/meetings/98765432101":
			if r.Method == "DELETE" {
				deletes.Add(1)
				w.WriteHeader(204)
				return
			}
			if reject.Load() {
				w.WriteHeader(500)
				fmt.Fprint(w, "rotated-access-token private-host-url")
				return
			}
			if foreign.Load() {
				fmt.Fprint(w, strings.Replace(zoomTestMeeting, "host-a", "host-b", 1))
				return
			}
			fmt.Fprint(w, zoomTestMeeting)
		case "/v2/meetings/98765432101/invitation":
			invitations.Add(1)
			fmt.Fprint(w, `{"invitation":"Join https://zoom.us/j/98765432101?pwd=guest\nPrivate https://zoom.us/s/98765432101?zak=private-host-url\nrotated-access-token"}`)
		default:
			t.Error("unexpected Zoom endpoint")
			w.WriteHeader(404)
		}
	}))
	defer srv.Close()
	env := Env{Home: newHome(t), Relay: "/opt/open-habitat/open-habitat"}
	app := &zoomApp{ClientID: "public_id"}
	enabled := false
	env.LoadConfig = func() (Config, error) {
		if enabled {
			return Config{Zoom: app}, nil
		}
		return Config{}, nil
	}
	z := &zoom{oauthBase: srv.URL, apiBase: srv.URL + "/v2", http: srv.Client()}
	c := New(env, []Entry{z}, nil)
	h := c.Handler(func(*http.Request) bool { return true })
	_, _, raw := call(t, h, "GET", ListPath, ownerA, nil)
	if strings.Contains(raw, "zoom") {
		t.Fatal("Zoom shown without client ID")
	}
	enabled = true
	begin := func(address string) map[string]any {
		payload := map[string]any{"action": "start", "provider": "zoom"}
		if address != "" {
			payload["address"] = address
		}
		if status, _, _ := call(t, h, "POST", LoginPath, ownerA, payload); status != 200 {
			t.Fatalf("start: %d", status)
		}
		v := waitAttempt(t, h, ownerA, Zoom, "open_url")
		u, err := url.Parse(v["authorization_url"].(string))
		if err != nil {
			t.Fatal(err)
		}
		q := u.Query()
		if q.Get("client_id") != "public_id" || q.Get("redirect_uri") != zoomRedirect || q.Get("code_challenge_method") != "S256" || q.Get("state") == "" {
			t.Fatal("bad authorization URL")
		}
		expectedChallenge.Store(q.Get("code_challenge"))
		q = url.Values{"code": {"some_code"}, "state": {q.Get("state")}}
		return map[string]any{"action": "redirect", "attempt_id": v["attempt_id"], "redirect_url": zoomRedirect + "?" + q.Encode()}
	}
	paste := begin("")
	if status, _, _ := call(t, h, "PUT", LoginPath, ownerB, paste); status != 404 {
		t.Fatalf("another browser can paste: %d", status)
	}
	if status, _, _ := call(t, h, "PUT", LoginPath, ownerA, paste); status != 200 {
		t.Fatalf("paste: %d", status)
	}
	waitAttempt(t, h, ownerA, Zoom, "completed")
	c.background.Wait()
	if status, _, _ := call(t, h, "PUT", LoginPath, ownerA, paste); status != 409 || exchanges.Load() != 1 {
		t.Fatalf("state replay: %d", status)
	}
	_, _, raw = call(t, h, "GET", ListPath, ownerA, nil)
	if strings.Contains(raw, "access-token") || strings.Contains(raw, "refresh-token") || !strings.Contains(raw, "host@example.test") || identities.Load() != 1 {
		t.Fatal("inventory should be local and redact credentials")
	}
	path := filepath.Join(env.Home, ".pi/agent/mcp.json")
	native, err := os.ReadFile(path)
	if err != nil || !strings.Contains(string(native), zoomServer) || strings.Contains(string(native), "access-token") {
		t.Fatal("bad Pi relay registration")
	}
	wrongHost.Store(true)
	paste = begin(zoomServer)
	call(t, h, "PUT", LoginPath, ownerA, paste)
	if v := waitAttempt(t, h, ownerA, Zoom, "failed"); v["failure"] != "account_mismatch" {
		t.Fatalf("renewal changed host: %v", v)
	}
	c.background.Wait()
	wrongHost.Store(false)
	ctx := context.Background()
	fd, unlock, err := lockZoom(ctx, env)
	if err != nil {
		t.Fatal(err)
	}
	g, err := readZoomGrant(fd)
	if err != nil {
		t.Fatal(err)
	}
	g.Expires = time.Now().Add(-time.Minute)
	if err = saveZoomGrant(fd, g); err != nil {
		t.Fatal(err)
	}
	unlock()
	assertSafe := func(value any) {
		t.Helper()
		b, _ := json.Marshal(value)
		if strings.Contains(string(b), "access-token") || strings.Contains(string(b), "refresh-token") || strings.Contains(string(b), "private-host-url") || strings.Contains(string(b), "start_url") {
			t.Fatal("secret in tool result")
		}
	}
	var concurrent sync.WaitGroup
	for i := 0; i < 2; i++ {
		concurrent.Go(func() {
			v, err := z.toolCall(ctx, env, "create-meeting", json.RawMessage(zoomTestInput), false)
			if err != nil {
				t.Error(err)
				return
			}
			assertSafe(v)
			m := v.(zoomGuestMeeting)
			if m.ID != "98765432101" || m.Join == "" || m.Password != "guest" || !strings.Contains(m.Invitation, m.Join) {
				t.Error("missing guest meeting details")
			}
		})
	}
	concurrent.Wait()
	if refreshes.Load() != 1 || creates.Load() != 1 {
		t.Fatal("concurrent refresh/create repeated")
	}
	restarted := &zoom{oauthBase: srv.URL, apiBase: srv.URL + "/v2", http: srv.Client()}
	if _, err = restarted.toolCall(ctx, env, "create-meeting", json.RawMessage(zoomTestInput), false); err != nil || creates.Load() != 1 {
		t.Fatal("completed create did not survive restart", err)
	}
	if _, err = z.toolCall(ctx, env, "create-meeting", json.RawMessage(strings.Replace(zoomTestInput, "Design review", "Different", 1)), false); err == nil || creates.Load() != 1 {
		t.Fatal("accepted changed input for an old key")
	}
	lose.Store(true)
	uncertain := json.RawMessage(strings.Replace(zoomTestInput, "request-01", "request-02", 1))
	for _, adapter := range []*zoom{z, restarted} {
		if _, err = adapter.toolCall(ctx, env, "create-meeting", uncertain, false); !errors.Is(err, errZoomOutcome) {
			t.Fatalf("lost reply: %v", err)
		}
	}
	if creates.Load() != 2 {
		t.Fatal("retried a write with unknown outcome")
	}
	lose.Store(false)
	limited := json.RawMessage(strings.Replace(zoomTestInput, "request-01", "request-03", 1))
	rateLimit.Store(true)
	if _, err = z.toolCall(ctx, env, "create-meeting", limited, false); !errors.Is(err, errZoomRate) || creates.Load() != 3 {
		t.Fatal("definite refusal not returned", err)
	}
	rateLimit.Store(false)
	if _, err = restarted.toolCall(ctx, env, "create-meeting", limited, false); err != nil || creates.Load() != 4 {
		t.Fatal("explicit retry of known refusal failed", err)
	}
	list, err := z.toolCall(ctx, env, "list-meetings", nil, false)
	if err != nil {
		t.Fatal(err)
	}
	assertSafe(list)
	if list.(map[string]any)["next_page_token"] != "page-2" || len(list.(map[string]any)["meetings"].([]zoomGuestMeeting)) != 1 {
		t.Fatal("list did not page/filter")
	}
	if _, err = z.toolCall(ctx, env, "list-meetings", json.RawMessage(`{"page_token":"page-2"}`), false); err != nil {
		t.Fatal(err)
	}
	id := json.RawMessage(`{"meeting_id":"98765432101"}`)
	if _, err = z.toolCall(ctx, env, "delete-meeting", id, false); !errors.Is(err, errZoomGuard) {
		t.Fatalf("delete without person: %v", err)
	}
	foreign.Store(true)
	was := invitations.Load()
	if _, err = z.toolCall(ctx, env, "show-meeting", id, false); !errors.Is(err, errZoomNotOwned) || invitations.Load() != was {
		t.Fatal("called invitation of non-owned meeting")
	}
	if _, err = z.toolCall(ctx, env, "delete-meeting", id, true); !errors.Is(err, errZoomNotOwned) || deletes.Load() != 0 {
		t.Fatal("deleted non-owned meeting")
	}
	foreign.Store(false)
	reject.Store(true)
	if _, err = z.toolCall(ctx, env, "show-meeting", id, false); err == nil {
		t.Fatal("failed response accepted")
	} else {
		assertSafe(err.Error())
	}
	reject.Store(false)
	if _, err = z.toolCall(ctx, env, "delete-meeting", id, true); err != nil || deletes.Load() != 1 {
		t.Fatal("approved deletion did not run", err)
	}
	if status, reply, _ := call(t, h, "POST", AccountsPath, ownerA, map[string]any{"action": "check", "provider": "zoom", "address": zoomServer}); status != 200 || reply["account"] == nil || identities.Load() != 4 {
		t.Fatalf("explicit check failed: %d, %d", status, identities.Load())
	}
	enabled = false
	_, _, raw = call(t, h, "GET", ListPath, ownerA, nil)
	if strings.Contains(raw, "zoom") {
		t.Fatal("disabled Zoom disclosed in Settings")
	}
	if status, reply, _ := call(t, h, "DELETE", AccountsPath, ownerA, map[string]any{"action": "remove", "provider": "zoom", "address": zoomServer, "delete_directories": false}); status != 200 || reply["revoke_failed"] != true || revokes.Load() != 1 {
		t.Fatalf("disconnect did not report both outcomes: %d %v", status, reply)
	}
	if accounts, err := z.Accounts(env); len(accounts) != 0 || err != nil {
		t.Fatal("local grant left after revoke failure", err)
	}
	native, err = os.ReadFile(path)
	if err != nil || strings.Contains(string(native), zoomServer) {
		t.Fatal("Pi entry left after revoke failure")
	}
}
