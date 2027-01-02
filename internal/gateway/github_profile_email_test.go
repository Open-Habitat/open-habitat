package gateway

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"slices"
	"testing"
)

const publicProfileEmail = "display@profile.example.invalid"

type githubProfileFixture struct {
	requests []string
	emails   string
	status   int
	public   string
}

func (f *githubProfileFixture) exchange(r *http.Request) (*http.Response, error) {
	f.requests = append(f.requests, r.URL.String())
	switch r.URL.String() {
	case "https://github.com/login/oauth/access_token":
		return providerEmailResponse(`{"access_token":"fixture-token","token_type":"bearer"}`, 200, nil), nil
	case "https://api.github.com/user":
		return providerEmailResponse(`{"id":42,"login":"fictional","name":"Fixture Person","email":"`+f.public+`"}`, 200, nil), nil
	case "https://api.github.com/user/emails?per_page=100":
		return providerEmailResponse(f.emails, f.status, nil), nil
	default:
		return providerEmailResponse(`{}`, 404, nil), nil
	}
}

func (f *githubProfileFixture) signIn(t *testing.T, h http.Handler, old *http.Cookie) *http.Cookie {
	t.Helper()
	f.requests = nil
	path := "/auth/github/start"
	if old != nil {
		path += "?return_to=%2Fsettings%2Fcode-hosts&reconnect=1"
	}
	r := httptest.NewRequest("GET", oidcTestOrigin+path, nil)
	if old != nil {
		r.AddCookie(old)
		r.Header.Set("Sec-Fetch-Site", "same-origin")
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	redirect, err := url.Parse(w.Header().Get("Location"))
	if w.Code != 302 || err != nil || len(w.Result().Cookies()) != 1 {
		t.Fatalf("GitHub start: %d %v", w.Code, err)
	}
	query := url.Values{"state": {redirect.Query().Get("state")}, "code": {"synthetic-code"}}
	r = httptest.NewRequest("GET", oidcTestOrigin+"/auth/github/callback?"+query.Encode(), nil)
	r.AddCookie(w.Result().Cookies()[0])
	if old != nil {
		r.AddCookie(old)
	}
	w = httptest.NewRecorder()
	h.ServeHTTP(w, r)
	if want := []string{"https://github.com/login/oauth/access_token", "https://api.github.com/user", "https://api.github.com/user/emails?per_page=100"}; !slices.Equal(f.requests, want) {
		t.Fatalf("unexpected provider requests: %v", f.requests)
	}
	return oidcSessionCookie(t, w)
}

func checkGitHubProfileEmail(t *testing.T, h http.Handler, cookie *http.Cookie, want string) {
	t.Helper()
	w := oidcTestCallback(h, oidcTestOrigin+"/auth/session", cookie)
	var got struct{ Profile AccountProfile }
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &got) != nil || got.Profile.Email != want || got.Profile.Name != "Fixture Person" {
		t.Fatalf("session status %d, profile %+v; want email %q", w.Code, got.Profile, want)
	}
}

func TestGitHubSignInPreferredProfileEmail(t *testing.T) {
	for _, tc := range []struct {
		name, public, wantProfile, wantStored                             string
		noSetting, noMatch, conflict, failedWrite, unavailable, lostStore bool
	}{
		{name: "preferred stored", public: publicProfileEmail, wantProfile: workerEmail, wantStored: workerEmail},
		{name: "no matching domain", noMatch: true, wantStored: legacyEmail},
		{name: "conflicting owner", conflict: true, public: publicProfileEmail, wantProfile: publicProfileEmail},
		{name: "store write fails", failedWrite: true, public: publicProfileEmail, wantProfile: publicProfileEmail},
		{name: "unchanged proof in missing store", lostStore: true, public: publicProfileEmail, wantProfile: publicProfileEmail, wantStored: workerEmail},
		{name: "unavailable observation does not reuse stored proof", unavailable: true, wantStored: workerEmail},
		{name: "no setting", noSetting: true, public: publicProfileEmail, wantProfile: publicProfileEmail, wantStored: legacyEmail},
	} {
		t.Run(tc.name, func(t *testing.T) {
			path := filepath.Join(t.TempDir(), "identities.json")
			if tc.failedWrite {
				path = filepath.Join(filepath.Dir(path), "missing", "identities.json")
			}
			f := &githubProfileFixture{emails: emailPage(privatePrimary, orgAddress), status: 200, public: tc.public}
			if tc.noMatch {
				f.emails = emailPage(privatePrimary)
			}
			if tc.unavailable {
				f.status = 503
			}
			var domains []string
			if !tc.noSetting {
				domains = []string{"TEAM.example.invalid"}
			}
			a := githubEmailAuth(t, f.exchange, domains, AuthOptions{Broker: newFakeBroker(), IdentityFile: path})
			if tc.conflict {
				if err := a.rememberVerifiedEmail("43", workerEmail); err != nil {
					t.Fatal(err)
				}
			}
			if tc.unavailable || tc.lostStore {
				if err := a.rememberVerifiedEmail("42", workerEmail); err != nil {
					t.Fatal(err)
				}
			}
			if tc.lostStore {
				if err := os.Remove(path); err != nil {
					t.Fatal(err)
				}
			}
			h := NewWithAuth("", a)
			checkGitHubProfileEmail(t, h, f.signIn(t, h, nil), tc.wantProfile)
			if got := a.oidcIDs.Emails["42"]; got != tc.wantStored {
				t.Fatalf("stored %q, want %q", got, tc.wantStored)
			}
		})
	}
}

func TestGitHubSignInPreferredProfileEmailSupersededDuringHandoff(t *testing.T) {
	f := &githubProfileFixture{emails: emailPage(privatePrimary, orgAddress), status: 200, public: publicProfileEmail}
	sink := &blockingSink{}
	a := githubEmailAuth(t, f.exchange, []string{"team.example.invalid"}, AuthOptions{Broker: newFakeBroker(), Sink: sink})
	sink.during = func() {
		a.mu.Lock()
		defer a.mu.Unlock()
		if a.oidcIDs.Emails["42"] != workerEmail {
			t.Fatal("preferred proof was not recorded before handoff")
		}
		// Simulate a later observation retiring the proof before this
		// callback can finish. Choosing an address earlier isn't enough.
		if err := a.rememberVerifiedEmail("42", ""); err != nil {
			t.Fatal(err)
		}
	}
	h := NewWithAuth("", a)
	checkGitHubProfileEmail(t, h, f.signIn(t, h, nil), publicProfileEmail)
}

func TestGitHubReconnectPreferredProfileEmailAfterUpgrade(t *testing.T) {
	stateDir := t.TempDir()
	f := &githubProfileFixture{emails: emailPage(privatePrimary, orgAddress), status: 200, public: publicProfileEmail}
	sink := &replacingSink{}
	opts := AuthOptions{
		Broker: newFakeBroker(), Sink: sink,
		IdentityFile: filepath.Join(stateDir, "identities.json"), SessionFile: filepath.Join(stateDir, "sessions.json"),
	}
	before := NewWithAuth("", githubEmailAuth(t, f.exchange, nil, opts))
	old := f.signIn(t, before, nil)
	checkGitHubProfileEmail(t, before, old, publicProfileEmail)

	a := githubEmailAuth(t, f.exchange, []string{"team.example.invalid"}, opts)
	after := NewWithAuth("", a)
	checkGitHubProfileEmail(t, after, old, publicProfileEmail)
	fresh := f.signIn(t, after, old)
	checkGitHubProfileEmail(t, after, fresh, workerEmail)
	if !slices.Equal(sink.replaced, []bool{false, true}) || oidcTestCallback(after, oidcTestOrigin+"/auth/session", old).Code != 401 {
		t.Fatal("reconnect did not replace the GitHub login and browser session")
	}
}
