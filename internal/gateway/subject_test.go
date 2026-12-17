package gateway

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

const localSubject = "local:abcdefghijklmnopqrstuvwxyz"

// A session store and an administration record written before local
// subjects existed (ADR 0041) load as they did, and the person's browser
// identity is the one the daemon derives from the same subject.
func TestEarlierGitHubStateStillLoads(t *testing.T) {
	dir := t.TempDir()
	now := time.Date(2026, 12, 4, 12, 0, 0, 0, time.UTC)
	secret := strings.Repeat("s", 43)
	key := sha256.Sum256([]byte(secret))
	stamp := func(d time.Duration) string { return now.Add(d).Format(time.RFC3339Nano) }
	sessions := fmt.Sprintf(`{"version":2,"sessions":{%q:{"identity":{"provider":"github","subject":"42","uid":1001,"username":"alice","socket":"/run/open-habitat/users/alice/daemon.sock"},"profile":{"name":"Alice Example","email":"","avatar_url":""},"access_email":"","csrf":%q,"idle":%q,"absolute":%q,"id":"AAAAAAAAAAAAAAAAAAAAAA","method":"github","device":"","created":%q,"github_at":%q}}}`,
		hex.EncodeToString(key[:]), strings.Repeat("c", 43), stamp(24*time.Hour), stamp(30*24*time.Hour), stamp(-time.Hour), stamp(-time.Hour))
	administration := `{"version":1,"name":"Example","administrators":["42"],"denied":["77"],"pending_administrators":["18446744073709551615"],"designated_administrators":[{"id":"43","actor":"42","at":"2026-11-01T10:00:00Z"}]}`
	for name, body := range map[string]string{"sessions.json": sessions, "administration.json": administration} {
		if err := os.WriteFile(filepath.Join(dir, name), []byte(body), 0600); err != nil {
			t.Fatal(err)
		}
	}
	a, err := NewAuth(OAuthConfig{ClientID: "fixture", ClientSecret: "fixture", Origin: "https://host.test", CallbackURL: "https://host.test/auth/github/callback"},
		AuthOptions{Provider: &fakeProvider{token: "t", id: "42", login: "alice"}, Sink: &fakeSink{}, Broker: newFakeBroker(), Now: func() time.Time { return now }, SessionFile: filepath.Join(dir, "sessions.json"), AdminFile: filepath.Join(dir, "administration.json")})
	if err != nil {
		t.Fatal(err)
	}
	if len(a.sessions) != 1 {
		t.Fatalf("session discarded: %d", len(a.sessions))
	}
	v := a.settingsView()
	if len(v.Administrators) != 1 || v.Administrators[0] != "42" || len(v.Denied) != 1 || len(v.PendingAdministrators) != 1 || len(v.Designated) != 1 {
		t.Fatalf("administration: %+v", v)
	}
	w := request(NewWithAuth("", a), "GET", "/auth/session", &http.Cookie{Name: cookieName, Value: secret})
	h := sha256.Sum256([]byte("github:42"))
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"web_identity_id":"wid_`+base64.RawURLEncoding.EncodeToString(h[:18])+`"`) || !strings.Contains(w.Body.String(), `"provider":"github"`) {
		t.Fatalf("session read: %d %s", w.Code, w.Body.String())
	}
}

func TestSessionRecordSubjectForms(t *testing.T) {
	now := time.Date(2026, 12, 4, 12, 0, 0, 0, time.UTC)
	key := strings.Repeat("ab", 32)
	record := func(provider, subject, method, credential string, passkeyAt time.Time) session {
		return session{identity: Identity{Provider: provider, Subject: subject, UID: 1001, Username: "alice", Socket: "/run/open-habitat/users/alice/daemon.sock"}, csrf: "c", idle: now.Add(time.Hour), absolute: now.Add(2 * time.Hour), id: "AAAAAAAAAAAAAAAAAAAAAA", method: method, created: now, authAt: now, credential: credential, passkeyAt: passkeyAt}
	}
	never := time.Time{}
	for _, c := range []struct {
		provider, subject, method, credential string
		passkeyAt                             time.Time
		ok                                    bool
	}{
		{"github", "42", "github", "", never, true},
		{"github", "42", "link", "", never, true},
		{"github", "18446744073709551615", "github", "", never, true},
		// A local person's session names the passkey that made it: its
		// own, or the one a device link inherited (ADR 0041). Only a
		// session a passkey made itself has a passkey time.
		{"local", localSubject, "passkey", "Y3JlZGVudGlhbA", now, true},
		{"local", localSubject, "passkey", "Y3JlZGVudGlhbA", now.Add(time.Minute), true},
		{"local", localSubject, "link", "Y3JlZGVudGlhbA", never, true},
		{"local", localSubject, "link", "", never, false},
		{"local", localSubject, "link", "Y3JlZGVudGlhbA", now, false},
		{"local", localSubject, "passkey", "", now, false},
		{"local", localSubject, "passkey", "Y3JlZGVudGlhbA", never, false},
		{"local", localSubject, "passkey", "Y3JlZGVudGlhbA", now.Add(-time.Minute), false},
		{"local", localSubject, "passkey", "not base64!", now, false},
		{"local", localSubject, "passkey", "Y3JlZGVudGlhbA==", now, false},
		// A GitHub person has no passkey beside their sign-in.
		{"github", "42", "passkey", "", now, false},
		{"github", "42", "github", "Y3JlZGVudGlhbA", never, false},
		{"github", "42", "github", "", now, false},
		{"github", "42", "link", "Y3JlZGVudGlhbA", never, false},
		{"local", localSubject, "github", "Y3JlZGVudGlhbA", never, false},
		{"github", localSubject, "link", "", never, false},
		{"local", "42", "link", "Y3JlZGVudGlhbA", never, false},
		{"github", "042", "github", "", never, false},
		{"github", "0", "github", "", never, false},
		{"github", "github:42", "github", "", never, false},
		{"github", "", "github", "", never, false},
		{"", "42", "github", "", never, false},
		{"oidc", "oidc:abcdefghijklmnopqrstuvwxyz", "link", "", never, false},
		{"local", "local:ABCDEFGHIJKLMNOPQRSTUVWXYZ", "link", "Y3JlZGVudGlhbA", never, false},
	} {
		if got := validSessionRecord(key, record(c.provider, c.subject, c.method, c.credential, c.passkeyAt)); got != c.ok {
			t.Errorf("%s %q by %s (credential %q, passkey time %v): valid %v, want %v", c.provider, c.subject, c.method, c.credential, !c.passkeyAt.IsZero(), got, c.ok)
		}
	}
}

// The broker's reply about a subject becomes an identity under that
// subject's own provider, and the two forms of a subject never mix.
func TestIdentityAndSubjectForms(t *testing.T) {
	reply := BrokerReply{Route: &BrokerRoute{UID: 1001, Username: "alice", Socket: "/run/open-habitat/users/alice/daemon.sock"}, Epoch: 1, Generation: 1}
	for id, provider := range map[string]string{"42": "github", localSubject: "local"} {
		m, ok := brokerIdentity(id, reply)
		if !ok || m.Provider != provider || m.Subject != id {
			t.Errorf("%q: %+v %v", id, m, ok)
		}
	}
	for _, id := range []string{"", "0", "042", "github:42", "local:short", "oidc:abcdefghijklmnopqrstuvwxyz", "root"} {
		if _, ok := brokerIdentity(id, reply); ok {
			t.Errorf("identity made for %q", id)
		}
	}
	local, _ := brokerIdentity(localSubject, reply)
	github, _ := brokerIdentity("42", reply)
	h := sha256.Sum256([]byte(localSubject))
	if identityID(local) != "wid_"+base64.RawURLEncoding.EncodeToString(h[:18]) || identityID(local) == identityID(github) {
		t.Fatal("browser identity of a local person")
	}
	if qualifiedSubject("42") != "github:42" || qualifiedSubject(localSubject) != localSubject || !validQualifiedSubject("github:42") || !validQualifiedSubject(localSubject) || validQualifiedSubject("42") || validQualifiedSubject("github:042") || validQualifiedSubject("github:"+localSubject) {
		t.Fatal("qualified form")
	}
	// A local person's id is never shown and never sent to GitHub.
	if fallbackName(localSubject) != "" || avatarFor(localSubject) != "" || fallbackName("42") != "GitHub 42" || !strings.HasSuffix(avatarFor("42"), "/u/42") {
		t.Fatal("presentation of a subject without a profile", avatarFor("42"))
	}
}

// Administration state names people from either source; what exists only
// for a GitHub person refuses a local subject before any state changes.
func TestAdministrationSubjectForms(t *testing.T) {
	settings := emptySettings()
	settings.Administrators = []string{"42", localSubject}
	settings.PendingAdministrators = []string{"local:22222222222222222222222222"}
	settings.Denied = []string{localSubject}
	settings.Designated = []designation{{ID: "43", Actor: localSubject, At: "2026-11-01T10:00:00Z"}}
	if !validSettings(settings) {
		t.Fatal("local subjects refused in administration state")
	}
	for _, bad := range []string{"local:short", "github:42", "042", "oidc:abcdefghijklmnopqrstuvwxyz", ""} {
		s := emptySettings()
		s.Administrators = []string{bad}
		if validSettings(s) {
			t.Errorf("administrator %q accepted", bad)
		}
		s = emptySettings()
		s.Denied = []string{bad}
		if validSettings(s) {
			t.Errorf("denied %q accepted", bad)
		}
	}
	s := emptySettings()
	s.Removals = map[string]removalRecord{localSubject: {LoginHint: "alice", Actor: "root", ScheduledAt: "2026-11-01T10:00:00Z"}}
	if !validSettings(s) {
		t.Fatal("removal of a local subject refused")
	}
	s.Removals = map[string]removalRecord{"43": {LoginHint: "alice", Actor: localSubject, ScheduledAt: "2026-11-01T10:00:00Z"}}
	if !validSettings(s) {
		t.Fatal("removal by a local administrator refused")
	}
	x := newAccessHarness(t)
	before := x.file("administration.json")
	if _, err := x.auth.withdrawAccess(context.Background(), "42", localSubject, false); err == nil {
		t.Fatal("withdrew a local subject")
	}
	if _, err := x.auth.admitAccess(context.Background(), "42", localSubject); err == nil {
		t.Fatal("admitted a local subject by GitHub login")
	}
	if _, err := x.auth.removePerson(context.Background(), "42", localSubject, "alice", removalNow); err == nil {
		t.Fatal("scheduled removal of a local subject")
	}
	if _, err := x.auth.forgetMember(context.Background(), "42", localSubject); err == nil {
		t.Fatal("forgot a local subject's team record")
	}
	if x.file("administration.json") != before {
		t.Fatal("a refused request changed administration state")
	}
}
