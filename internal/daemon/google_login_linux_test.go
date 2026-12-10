//go:build linux

package daemon

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"os/user"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
)

// The pinned Pi runs its real Google AI Ultra sign-in; only Google's token
// endpoint is synthetic (pi-device-test/google-fetch-stub.mjs).
func TestGoogleLoginRelaysRedirectAndPiStoresCredential(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("mapped nonroot UID required")
	}
	p, home := piFixture(t)
	p.FixtureHome = true
	stub, err := filepath.Abs(filepath.Join("pi-device-test", "google-fetch-stub.mjs"))
	if err != nil {
		t.Fatal(err)
	}
	signedIn := make(chan struct{}, 1)
	a := &googleLogin{device: p, fixturePreload: stub, onSignedIn: func() { signedIn <- struct{}{} }}
	u, _ := user.Current()
	cfg := transport.Config{GatewayUID: os.Geteuid(), UID: os.Geteuid(), Username: u.Username, Home: u.HomeDir, Provider: "github", Subject: "123", Socket: "/run/open-habitat/users/" + u.Username + "/daemon.sock"}
	h := a.handler(cfg, func(*http.Request) bool { return true })
	request := func(handler http.Handler, method, token, body string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(method, "http://unix"+googleLoginPath, strings.NewReader(body))
		r.RequestURI = googleLoginPath
		r.Header.Set("X-Agent-Host-Identity", opaque("wid_", "github:123"))
		r.Header.Set("X-Agent-Host-Display-Name", "GitHub user 123")
		r.Header.Set("X-Agent-Host-Session", token)
		if body != "" {
			r.Header.Set("Content-Type", "application/json")
		}
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, r)
		return w
	}
	token, other := strings.Repeat("A", 43), strings.Repeat("B", 43)
	if w := request(h, "GET", token, ""); w.Code != 200 || !strings.Contains(w.Body.String(), `"missing"`) {
		t.Fatal(w.Code, w.Body)
	}
	w := request(h, "POST", token, "")
	if w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	var started googleLoginResponse
	_ = json.Unmarshal(w.Body.Bytes(), &started)
	defer func() { a.mu.Lock(); a.stop(); a.mu.Unlock() }()
	var out googleLoginResponse
	deadline := time.Now().Add(15 * time.Second)
	for {
		w = request(h, "GET", token, "")
		_ = json.Unmarshal(w.Body.Bytes(), &out)
		if out.State == "code" {
			break
		}
		if time.Now().After(deadline) {
			t.Fatal("no native URL", w.Body)
		}
		time.Sleep(10 * time.Millisecond)
	}
	if out.AttemptID != started.AttemptID {
		t.Fatal("attempt changed")
	}
	if w = request(h, "GET", other, ""); strings.Contains(w.Body.String(), "verification_uri") || strings.Contains(w.Body.String(), started.AttemptID) {
		t.Fatal("foreign lease leaked", w.Body)
	}
	auth, err := url.Parse(out.VerificationURI)
	if err != nil {
		t.Fatal(err)
	}
	q := auth.Query()
	redirect, nonce, state := q.Get("redirect_uri"), q.Get("nonce"), q.Get("state")
	paste := func(address string) string {
		body, _ := json.Marshal(map[string]string{"attempt_id": started.AttemptID, "callback_url": address})
		return string(body)
	}
	good := redirect + "?code=synthetic." + nonce + "&state=" + state + "&scope=openid"
	// Only this attempt's own loopback address and state reach Pi.
	for name, bad := range map[string]string{
		"another host":   strings.Replace(good, "127.0.0.1", "127.0.0.2", 1),
		"another port":   strings.Replace(good, ":"+strings.Split(strings.Split(redirect, ":")[2], "/")[0]+"/", ":1/", 1),
		"another path":   strings.Replace(good, "/oauth2callback", "/elsewhere", 1),
		"another state":  strings.Replace(good, "state="+state, "state=other", 1),
		"https":          strings.Replace(good, "http://", "https://", 1),
		"no code":        redirect + "?state=" + state + "&scope=openid&padding=xxxxxxxxxxxxxxxx",
		"newline inside": good + "\nsecond",
	} {
		if w = request(h, "PUT", token, paste(bad)); w.Code != 400 {
			t.Fatal(name, "accepted", w.Code)
		}
	}
	if w = request(h, "PUT", other, paste(good)); w.Code != 404 {
		t.Fatal("foreign submission", w.Code)
	}
	if w = request(h, "PUT", token, strings.Replace(paste(good), started.AttemptID, "stale", 1)); w.Code != 404 {
		t.Fatal("stale submission", w.Code)
	}
	if w = request(h, "PUT", token, paste(good)); w.Code != 200 {
		t.Fatal(w.Code, w.Body)
	}
	if strings.Contains(w.Body.String(), "synthetic.") || strings.Contains(w.Body.String(), "callback_url") {
		t.Fatal("redirect address returned")
	}
	if w = request(h, "PUT", token, paste(good)); w.Code != 409 {
		t.Fatal("second submission", w.Code)
	}
	deadline = time.Now().Add(20 * time.Second)
	for {
		w = request(h, "GET", token, "")
		if strings.Contains(w.Body.String(), `"state":"completed"`) {
			break
		}
		if time.Now().After(deadline) {
			t.Fatal("native login incomplete", w.Body)
		}
		time.Sleep(10 * time.Millisecond)
	}
	select {
	case <-signedIn:
	case <-time.After(5 * time.Second):
		t.Fatal("sign-in not announced")
	}
	if strings.Contains(w.Body.String(), "synthetic-access") || strings.Contains(w.Body.String(), "synthetic-refresh") {
		t.Fatal("credential exposed")
	}
	// Pi's own store holds the credential, readable by nobody else.
	path := filepath.Join(home, ".pi", "agent", "auth.json")
	if st, err := os.Stat(path); err != nil || st.Mode().Perm()&0077 != 0 {
		t.Fatalf("auth store %v %v", st, err)
	}
	raw, _ := os.ReadFile(path)
	var store map[string]struct {
		Type    string `json:"type"`
		Access  string `json:"access"`
		Refresh string `json:"refresh"`
	}
	if json.Unmarshal(raw, &store) != nil || store["google-ai-ultra"].Type != "oauth" || store["google-ai-ultra"].Access != "synthetic-access" || store["google-ai-ultra"].Refresh != "synthetic-refresh" {
		t.Fatal("Pi did not store the plan sign-in")
	}
	// The person's Gemini models reach the catalog; Pi and the sign-in agree it is usable.
	settings, err := p.catalog(t.Context(), "")
	if err != nil {
		t.Fatal(err)
	}
	ids := map[string]bool{}
	for _, m := range settings.Models {
		if m.Provider == "google-ai-ultra" {
			ids[m.ID] = true
		}
	}
	for _, id := range []string{"gemini-4-hydrogen", "gemini-4-neon", "gemini-4-carbon", "gemini-3.5-flash-lite"} {
		if !ids[id] {
			t.Fatalf("catalog lacks %s: %v", id, ids)
		}
	}
	if state := p.Status(); state != "usable" {
		t.Fatal("Pi status", state)
	}
	// A stored sign-in that is later removed is reread, never cached.
	if err := os.WriteFile(path, []byte("{}"), 0600); err != nil {
		t.Fatal(err)
	}
	if w = request(h, "GET", token, ""); !strings.Contains(w.Body.String(), `"state":"missing"`) {
		t.Fatal("cached a completed login after sign-out", w.Body)
	}
	// Cancelling ends the attempt; the next generation is new.
	w = request(h, "POST", token, "")
	for deadline = time.Now().Add(3 * time.Second); w.Code == 409 && time.Now().Before(deadline); w = request(h, "POST", token, "") {
		time.Sleep(10 * time.Millisecond)
	}
	if w.Code != 200 {
		t.Fatal("restart", w.Code, w.Body)
	}
	var second googleLoginResponse
	_ = json.Unmarshal(w.Body.Bytes(), &second)
	if second.AttemptID == started.AttemptID {
		t.Fatal("attempt generation reused")
	}
	if w = request(h, "DELETE", token, `{"attempt_id":"`+second.AttemptID+`"}`); w.Code != 200 || !strings.Contains(w.Body.String(), `"state":"unknown"`) {
		t.Fatal("cancel", w.Code, w.Body)
	}
	// Once the cancelled child is reaped, a read says what Pi holds, not the
	// attempt's outcome, and another person's browser may start its own.
	for deadline = time.Now().Add(5 * time.Second); ; time.Sleep(10 * time.Millisecond) {
		w = request(h, "GET", token, "")
		if strings.Contains(w.Body.String(), `"state":"missing"`) {
			break
		}
		if time.Now().After(deadline) {
			t.Fatal("cancelled attempt still holds the lease", w.Body)
		}
	}
	if strings.Contains(w.Body.String(), "attempt_id") {
		t.Fatal("a stored sign-in read as the cancelled attempt's completion", w.Body)
	}
	if w = request(h, "POST", other, ""); w.Code != 200 {
		t.Fatal("another browser blocked by a cancelled attempt", w.Code, w.Body)
	}
	var third googleLoginResponse
	_ = json.Unmarshal(w.Body.Bytes(), &third)
	if w = request(h, "DELETE", other, `{"attempt_id":"`+third.AttemptID+`"}`); w.Code != 200 {
		t.Fatal("cancel", w.Code, w.Body)
	}
	// An unsafe store is never touched.
	if err := os.Remove(path); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(filepath.Join(home, "elsewhere"), path); err != nil {
		t.Fatal(err)
	}
	for deadline = time.Now().Add(3 * time.Second); a.done != nil && !channelClosed(a.done) && time.Now().Before(deadline); {
		time.Sleep(10 * time.Millisecond)
	}
	if w = request(h, "POST", token, ""); w.Code != 503 {
		t.Fatal("symlink accepted", w.Code)
	}
}

func TestGoogleAuthorizationURLRejectsRedirects(t *testing.T) {
	good := "https://accounts.google.com/o/oauth2/v2/auth?client_id=x&redirect_uri=http%3A%2F%2F127.0.0.1%3A41000%2Foauth2callback&response_type=code&scope=openid&code_challenge_method=S256&code_challenge=abc&state=synthetic"
	if host, state, ok := googleAuthorization(good); !ok || host != "127.0.0.1:41000" || state != "synthetic" {
		t.Fatal("native URL rejected", host, state)
	}
	for _, bad := range []string{
		strings.Replace(good, "https://accounts.google.com", "https://accounts.google.com.evil.invalid", 1),
		strings.Replace(good, "https://accounts.google.com", "http://accounts.google.com", 1),
		strings.Replace(good, "127.0.0.1", "evil.invalid", 1),
		strings.Replace(good, "%2Foauth2callback", "%2Fsteal", 1),
		strings.Replace(good, "S256", "plain", 1),
		strings.Replace(good, "&state=synthetic", "", 1),
		good + "#fragment",
	} {
		if _, _, ok := googleAuthorization(bad); ok {
			t.Fatal("accepted", bad)
		}
	}
}
