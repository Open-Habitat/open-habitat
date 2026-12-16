//go:build linux

package integrations

import (
	"context"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync/atomic"
	"testing"
)

const legacyDropboxSlot = "old@example.test"
const legacyDropboxConfig = `[dropbox]
type = dropbox
client_id = app-key
client_secret = app-secret
token = {"access_token":"expired-synthetic","refresh_token":"legacy-refresh","expiry":"2000-01-01T00:00:00Z"}
`

func TestDropboxMigratesWithTheExistingGrant(t *testing.T) {
	for _, retry := range []bool{false, true} {
		name := "startup"
		if retry {
			name = "settings-after-outage"
		}
		t.Run(name, func(t *testing.T) {
			env := dropboxEnv(t)
			email := "current@example.test"
			var exchanges, refreshed atomic.Int32
			d := syntheticDropbox(t, &email, &exchanges)
			base := d.client.Transport
			var down atomic.Bool
			down.Store(retry)
			d.client.Transport = dropboxTransport(func(r *http.Request) (*http.Response, error) {
				if r.URL.Path == "/oauth2/token" {
					_ = r.ParseForm()
					if r.Form.Get("grant_type") != "refresh_token" || r.Form.Get("refresh_token") != "legacy-refresh" {
						t.Error("migration did not use the legacy grant")
					}
					refreshed.Add(1)
					if down.Load() {
						return &http.Response{StatusCode: 503, Body: http.NoBody}, nil
					}
				}
				return base.RoundTrip(r)
			})
			work := filepath.Join(env.Home, dropboxWork(legacyDropboxSlot))
			local := filepath.Join(env.Home, dropboxFullDir(legacyDropboxSlot))
			for _, path := range []string{work, local} {
				if err := os.MkdirAll(path, 0700); err != nil {
					t.Fatal(err)
				}
			}
			config := filepath.Join(env.Home, dropboxDir, legacyDropboxSlot+".conf")
			for path, body := range map[string]string{
				config:                                legacyDropboxConfig,
				filepath.Join(work, "pair.path1.lst"): "left",
				filepath.Join(work, "pair.path2.lst"): "right",
				filepath.Join(local, "keep.txt"):      "local files stay put",
			} {
				if err := os.WriteFile(path, []byte(body), 0600); err != nil {
					t.Fatal(err)
				}
			}
			c := New(env, []Entry{d}, nil)
			c.Start(context.Background())
			defer c.Stop()
			if retry {
				if got := dropboxConfig(t, env, legacyDropboxSlot); got != legacyDropboxConfig || c.sync.supervised(key{Dropbox, legacyDropboxSlot}) {
					t.Fatal("an unbound account changed or started on a transient failure")
				}
				if view := c.check(context.Background(), d, legacyDropboxSlot); !view.IdentityPending {
					t.Fatal("an unbound legacy grant was not shown as pending")
				}
				if login, err := d.StartLogin(context.Background(), env, legacyDropboxSlot); login != nil || err == nil {
					t.Fatal("an unbound email started a renewal")
				}
				down.Store(false)
			}
			_, out, _ := call(t, c.Handler(allow), "GET", ListPath, "", nil)
			rows := out["accounts"].([]any)
			if len(rows) != 1 || rows[0].(map[string]any)["address"] != testDropboxID || rows[0].(map[string]any)["email"] != email {
				t.Fatalf("expected one bound connection with its current email: %v", rows)
			}
			if !c.sync.supervised(key{Dropbox, testDropboxID}) || c.sync.supervised(key{Dropbox, legacyDropboxSlot}) {
				t.Fatal("ordinary sync did not resume under the stable key")
			}
			if n, err := dropboxReadNative(env, testDropboxID); err != nil || n.directory != dropboxFullDir(legacyDropboxSlot) || n.work() != dropboxWork(legacyDropboxSlot) || !strings.Contains(n.token, `"refresh_token":"legacy-refresh"`) {
				t.Fatalf("migration did not retain the native state: %v", err)
			}
			if _, err := os.Stat(filepath.Join(local, "keep.txt")); err != nil {
				t.Fatal(err)
			}
			if got, err := os.ReadFile(filepath.Join(work, "pair.path1.lst")); err != nil || string(got) != "left" {
				t.Fatal("migration reset existing listings", err)
			}
			wantRefresh := int32(1)
			if retry {
				wantRefresh++
			}
			if exchanges.Load() != 0 || refreshed.Load() != wantRefresh || len(d.migrate(context.Background(), env)) != 0 || refreshed.Load() != wantRefresh {
				t.Fatal("migration asked for authorization or repeated an already successful lookup")
			}
		})
	}
}

func TestDropboxIncompleteInventoryDoesNotAuthorizeAWrite(t *testing.T) {
	env := dropboxEnv(t)
	dir := filepath.Join(env.Home, dropboxDir)
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	for i := range 257 {
		if err := os.WriteFile(filepath.Join(dir, fmt.Sprintf("unused-%d", i)), nil, 0600); err != nil {
			t.Fatal(err)
		}
	}
	login := &dropboxLogin{entry: &dropbox{}, env: env, app: *env.Config.Dropbox, identity: dropboxIdentity{ID: testDropboxID}, token: []byte(`{}`)}
	if err := login.Commit(context.Background(), testDropboxID); err == nil {
		t.Fatal("an incomplete account inventory allowed a write")
	}
	if _, err := os.Stat(filepath.Join(dir, testDropboxID+".conf")); !os.IsNotExist(err) {
		t.Fatal("refused login created a config", err)
	}
}

func TestDropboxRenewalFollowsIDNotEmail(t *testing.T) {
	env := dropboxEnv(t)
	email, accountID := "first@example.test", testDropboxID
	var exchanges atomic.Int32
	d := syntheticDropboxIdentity(t, &email, &accountID, &exchanges)
	scope := dropboxScopes
	levelDropbox(t, d, &scope)
	if _, err := dropboxSignIn(t, d, env, "", LevelFull); err != nil {
		t.Fatal(err)
	}
	if err := d.ChooseFolders(context.Background(), env, testDropboxID, []string{"all"}); err != nil {
		t.Fatal(err)
	}
	c := New(env, []Entry{d}, nil)
	c.Start(context.Background())
	defer c.Stop()
	h := c.Handler(allow)
	renew := func(state string) map[string]any {
		t.Helper()
		code, out, _ := call(t, h, "POST", LoginPath, ownerA, map[string]any{"action": "start", "provider": "dropbox", "address": testDropboxID})
		if code != 200 {
			t.Fatal(code, out)
		}
		view := waitState(t, h, ownerA, "open_url")
		call(t, h, "PUT", LoginPath, ownerA, map[string]any{"action": "redirect", "attempt_id": view["attempt_id"], "redirect_url": dropboxPaste(t, view)})
		view = waitState(t, h, ownerA, state)
		waitLoginWorker(t, c)
		return view
	}
	email = "changed@example.test"
	if v := renew("completed"); v["address"] != testDropboxID || v["email"] != email {
		t.Fatal(v)
	}
	if accounts, err := d.Accounts(env); err != nil || !slices.Equal(accounts, []string{testDropboxID}) {
		t.Fatal("email change split the connection", accounts, err)
	}
	if !c.sync.supervised(key{Dropbox, testDropboxID}) {
		t.Fatal("email change stopped the existing sync")
	}
	before := dropboxConfig(t, env, testDropboxID)
	// The same email on a different account does not authorize replacing it.
	accountID = "dbid:Different_Account"
	if v := renew("failed"); v["failure"] != "account_mismatch" || v["email"] != email {
		t.Fatal(v)
	}
	if accounts, err := d.Accounts(env); err != nil || !slices.Equal(accounts, []string{testDropboxID}) || before != dropboxConfig(t, env, testDropboxID) {
		t.Fatal("refused renewal changed the saved connection", accounts, err)
	}
	if !c.sync.supervised(key{Dropbox, testDropboxID}) {
		t.Fatal("refused renewal stopped the existing sync")
	}
}
