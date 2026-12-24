//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestAntigravityLoginNativeLifecycle(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	t.Setenv("GEMINI_API_KEY", "must-not-reach-child")
	binary, err := filepath.Abs("../../test/fixtures/fake-acp.py")
	if err != nil {
		t.Fatal(err)
	}
	c.FixtureSetAGY(binary)
	owner, other := strings.Repeat("A", 43), strings.Repeat("B", 43)
	const code = "fixture/one-time-code"
	call := func(method, path, session, body string, status int, canceled ...context.Context) agyLoginView {
		t.Helper()
		r := httptest.NewRequest(method, "http://unix"+path, strings.NewReader(body))
		r.RequestURI = r.URL.RequestURI()
		if len(canceled) != 0 {
			r = r.WithContext(canceled[0])
		}
		if session != "" {
			r.Header.Set("X-Agent-Host-Session", session)
		}
		if body != "" {
			r.Header.Set("Content-Type", "application/json")
		}
		w := httptest.NewRecorder()
		c.ServeHTTP(w, r)
		if w.Code != status || strings.Contains(w.Body.String(), code) {
			t.Fatalf("%s %s: %d %s", method, path, w.Code, w.Body)
		}
		var v agyLoginView
		if status == 200 && (json.Unmarshal(w.Body.Bytes(), &v) != nil || v.SchemaVersion != 1 || w.Header().Get("Cache-Control") != "no-store") {
			t.Fatalf("invalid view: %s", w.Body)
		}
		return v
	}
	await := func(want string) agyLoginView {
		t.Helper()
		deadline := time.Now().Add(4 * time.Second)
		for {
			v := call("GET", agyLoginPath, owner, "", 200)
			if v.State == want {
				return v
			}
			if time.Now().After(deadline) {
				t.Fatalf("want %s, got %+v", want, v)
			}
			time.Sleep(10 * time.Millisecond)
		}
	}
	waitReleased := func() {
		t.Helper()
		c.agyLogin.mu.Lock()
		released := c.agyLogin.attempt.released
		c.agyLogin.mu.Unlock()
		select {
		case <-released:
		case <-time.After(5 * time.Second):
			t.Fatal("login worker didn't reap")
		}
	}
	start := func() agyLoginView {
		t.Helper()
		v := call("POST", agyLoginPath, owner, "", 200)
		if v.State != "pending" || v.AttemptID == "" {
			t.Fatalf("start: %+v", v)
		}
		return v
	}
	stateWrite := func(enabled bool) {
		t.Helper()
		features := map[string]bool{}
		if enabled {
			features[acpFeature] = true
		}
		if err := savePreferences(h.root, accountPreferences{Engine: "codemirror6", Experimental: features}); err != nil {
			t.Fatal(err)
		}
	}

	call("GET", agyLoginPath, owner, "", 404)
	stateWrite(true)
	call("GET", agyLoginPath, "", "", 403)
	call("GET", agyLoginPath+"?ignored=true", owner, "", 400)
	if v := call("POST", agyLoginPath, owner, "", 200); v.State != "signed_in" || v.AttemptID != "" {
		t.Fatalf("already signed in: %+v", v)
	}
	// Signing out finishes existing children and clears the native store
	// even if the request context was cancelled after the gateway accepted it.
	acpPost(t, c, acpPath, map[string]string{"workspace_id": h.workspace}, 200)
	gone, cancel := context.WithCancel(t.Context())
	cancel()
	if v := call("POST", agyLogoutPath, owner, "", 200, gone); v.State != "signed_out" {
		t.Fatalf("sign out: %+v", v)
	}
	c.mu.Lock()
	running := c.acpRunning
	c.mu.Unlock()
	if running != 0 {
		t.Fatal("authenticated child survived logout")
	}

	first := start()
	show := await("code")
	if show.AttemptID != first.AttemptID || !agyAuthorizationURL(show.URL) {
		t.Fatalf("wrong attempt: %+v", show)
	}
	if v := call("GET", agyLoginPath, other, "", 200); v.State != "busy" || v.AttemptID != "" || v.URL != "" {
		t.Fatalf("foreign attempt leaked: %+v", v)
	}
	request := `{"attempt_id":"` + first.AttemptID + `","code":"` + code + `"}`
	call("PUT", agyLoginPath, other, request, 404)
	call("PUT", agyLoginPath, owner, `{"attempt_id":"`+first.AttemptID+`","code":"abc\nnextline"}`, 400)
	if v := call("DELETE", agyLoginPath, owner, `{"attempt_id":"`+first.AttemptID+`"}`, 200); v.State != "cancelled" || v.URL != "" {
		t.Fatalf("cancel: %+v", v)
	}
	waitReleased()

	// A previous cancellation cannot hide a native sign-in that occurred
	// outside Habitat. External logout also cannot leave a live ACP child
	// behind when the person explicitly signs out in Settings.
	marker := filepath.Join(h.root, ".fake-acp", "signed-out")
	if err := os.Remove(marker); err != nil {
		t.Fatal(err)
	}
	await("signed_in")
	acpPost(t, c, acpPath, map[string]string{"workspace_id": h.workspace}, 200)
	if err := os.WriteFile(marker, nil, 0600); err != nil {
		t.Fatal(err)
	}
	if v := call("POST", agyLogoutPath, owner, "", 200); v.State != "signed_out" {
		t.Fatalf("externally signed out: %+v", v)
	}
	c.mu.Lock()
	running = c.acpRunning
	c.mu.Unlock()
	if running != 0 {
		t.Fatal("authenticated child survived logout after native status changed")
	}

	c.agyLogin.fixtureTimeout = 250 * time.Millisecond
	start()
	waitReleased()
	if v := await("expired"); v.URL != "" {
		t.Fatal("expired URL is still visible")
	}
	c.agyLogin.fixtureTimeout = 0
	current := start()
	await("code")
	call("PUT", agyLoginPath, owner, request, 404)
	request = `{"attempt_id":"` + current.AttemptID + `","code":"` + code + `"}`
	if v := call("PUT", agyLoginPath, owner, request, 200); v.State != "verifying" || v.URL != "" {
		t.Fatalf("submit: %+v", v)
	}
	call("PUT", agyLoginPath, owner, request, 409)
	waitReleased()
	await("signed_in")
	if v := call("POST", agyLogoutPath, other, "", 200); v.State != "signed_out" {
		t.Fatalf("clear credentials: %+v", v)
	}

	// A site rule: the sign-in can be read and removed, not started.
	rule := experimentRule(t, h.root)
	rule.Store(`[]`)
	call("POST", agyLoginPath, owner, "", 409)
	call("GET", agyLoginPath, owner, "", 200)
	call("POST", agyLogoutPath, owner, "", 200)
	rule.Store(`"all"`)

	start()
	await("code")
	stateWrite(false)
	c.stopACPIfDisabled()
	waitReleased()
	call("GET", agyLoginPath, owner, "", 404)
}

func TestAntigravityLoginRequiresNewNativeCLI(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	binary := filepath.Join(h.root, "agy")
	if err := os.WriteFile(binary, []byte("#!/bin/sh\n[ \"$*\" = --version ] || exit 99\nprintf '1.5.26\\n'\n"), 0700); err != nil {
		t.Fatal(err)
	}
	c.FixtureSetAGY(binary)
	if state := c.agyStatus(t.Context()); state != "upgrade_required" {
		t.Fatal(state)
	}
}

func TestAntigravityLoginURLAllowlist(t *testing.T) {
	good := "https://accounts.google.com/o/oauth2/auth?redirect_uri=https%3A%2F%2Fantigravity.google%2Foauth-callback&response_type=code&code_challenge_method=S256&state=x&code_challenge=y"
	if !agyAuthorizationURL(good) {
		t.Fatal("rejected the native URL shape")
	}
	for _, bad := range []string{
		strings.Replace(good, "accounts.google.com/", "accounts.google.com@elsewhere.invalid/", 1),
		strings.Replace(good, "antigravity.google", "elsewhere.invalid", 1),
		good + "&redirect_uri=https://elsewhere.invalid", good + "#fragment",
	} {
		if agyAuthorizationURL(bad) {
			t.Fatalf("accepted %s", bad)
		}
	}
}
