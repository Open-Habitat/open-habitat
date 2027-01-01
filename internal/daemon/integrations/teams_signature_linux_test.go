//go:build linux

package integrations

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/contracts"
)

func TestTeamsSignatureDefaultsAndSavedWords(t *testing.T) {
	language := "fi"
	env := Env{Home: t.TempDir(), InterfaceLanguage: func() string { return language }}
	const first = "member@example.test~11111111-2222-4333-8444-555555555555"
	const second = "member@example.test~99999999-2222-4333-8444-555555555555"
	for _, tag := range contracts.V1LanguageChoices {
		if tag == "system" {
			continue
		}
		language = tag
		got, err := env.teamsSignatureText(first)
		if err != nil || teamsSignatureDefaults[tag] == "" || got != teamsSignatureDefaults[tag] {
			t.Fatalf("%s: signature %q, %v", tag, got, err)
		}
	}
	language = "fi"
	words := "  Omat sanat\n<toinen rivi> & viimeinen  "
	wantDefault, _ := env.teamsSignatureText(second)
	if got, err := env.changeTeamsSignature(first, teamsSignatureChange{Text: &words}); err != nil || !got.Enabled || got.Text != words {
		t.Fatalf("write: %+v %v", got, err)
	}
	off, on, empty := false, true, "  \n  "
	if got, err := env.changeTeamsSignature(first, teamsSignatureChange{Enabled: &off}); err != nil || got.Enabled || got.Text != words {
		t.Fatalf("off: %+v %v", got, err)
	}
	if got, err := env.teamsSignatureText(first); err != nil || got != "" {
		t.Fatalf("off send: %q %v", got, err)
	}
	if got, err := env.changeTeamsSignature(first, teamsSignatureChange{Enabled: &on, Text: &empty}); err != nil || !got.Enabled || got.Text != words {
		t.Fatalf("restore: %+v %v", got, err)
	}
	if got, err := env.teamsSignatureText(second); err != nil || got != wantDefault {
		t.Fatalf("settings leaked by address between organisations: %q (%v)", got, err)
	}
}

func TestTeamsSignatureSettingsOnlyForEligibleBrowserAccounts(t *testing.T) {
	for _, scopes := range []string{" Chat.Read", " " + teamsFull} {
		t.Run(scopes, func(t *testing.T) {
			env := microsoftEnv(t)
			key, _ := mailboxSignIn(t, env, microsoftMailGrant+scopes, inboxPresent, "")
			catalog := &Catalog{env: env, entries: []Entry{&microsoft{}}}
			allowed := true
			h := catalog.TeamsSignatureHandler(func(*http.Request) bool { return allowed })
			request := func(method, body string) *httptest.ResponseRecorder {
				r := httptest.NewRequest(method, TeamsSignaturePath, strings.NewReader(body))
				r.Header.Set("Content-Type", "application/json")
				w := httptest.NewRecorder()
				h.ServeHTTP(w, r)
				return w
			}
			get := func(want int) {
				t.Helper()
				w := request("GET", "")
				var list struct{ Accounts []teamsSignatureAccount }
				if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &list) != nil || len(list.Accounts) != want {
					t.Fatalf("list: %d %s", w.Code, w.Body)
				}
				if want != 0 && (list.Accounts[0].Tenant != microsoftTenantOf(key) || !list.Accounts[0].Enabled || list.Accounts[0].Text == "") {
					t.Fatalf("card: %+v", list.Accounts[0])
				}
			}
			body, _ := json.Marshal(map[string]any{"address": microsoftAddressOf(key), "tenant_id": microsoftTenantOf(key), "text": "My words\n<plain text>"})
			post := func(want int) {
				t.Helper()
				if w := request("POST", string(body)); w.Code != want {
					t.Fatalf("write: %d %s", w.Code, w.Body)
				}
			}
			allowed = false
			post(403)
			allowed = true
			if scopes == " Chat.Read" {
				get(0)
				post(404)
			} else {
				get(1)
				post(200)
				if got, err := env.teamsSignatureText(key); err != nil || got != "My words\n<plain text>" {
					t.Fatalf("saved text: %q %v", got, err)
				}
			}
		})
	}
}
