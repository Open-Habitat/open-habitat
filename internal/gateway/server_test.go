package gateway

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestRoutesDoNotFallbackAPIToUI(t *testing.T) {
	static := t.TempDir()
	if err := os.Mkdir(filepath.Join(static, "assets"), 0o755); err != nil {
		t.Fatal(err)
	}
	for path, content := range map[string]string{"index.html": "shell", "assets/app.js": "asset", "robots.txt": "User-agent: *\nDisallow: /\n"} {
		if err := os.WriteFile(filepath.Join(static, path), []byte(content), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	h := New(static)
	for _, tc := range []struct {
		path   string
		want   int
		body   string
		header bool
	}{{"/healthz", 200, "", false}, {"/api/v1/snapshot", 501, "", false}, {"/auth/session", 404, "", false}, {"/events", 404, "", false}, {"/not-a-route", 404, "", true}, {"/", 200, "shell", true}, {"/settings", 200, "shell", true}, {"/settings/agent-data", 200, "shell", true}, {"/settings/users", 200, "shell", true}, {"/workspaces/ws_abcdefgh", 200, "shell", true}, {"/new/kotisivu", 200, "shell", true}, {"/assets/app.js", 200, "asset", true}, {"/robots.txt", 200, "User-agent: *\nDisallow: /\n", true}} {
		r := httptest.NewRequest(http.MethodGet, tc.path, nil)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Header().Get("Content-Security-Policy") != "frame-ancestors 'none'" || w.Header().Get("X-Frame-Options") != "DENY" {
			t.Errorf("%s: missing frame protection", tc.path)
		}
		if w.Code != tc.want {
			t.Errorf("%s: got %d want %d", tc.path, w.Code, tc.want)
		}
		if tc.body != "" && w.Body.String() != tc.body {
			t.Errorf("%s: got body %q want %q", tc.path, w.Body.String(), tc.body)
		}
		wantTag := ""
		if tc.header {
			wantTag = "noindex, nofollow, noarchive"
		}
		if got := w.Header().Get("X-Robots-Tag"); got != wantTag {
			t.Errorf("%s: X-Robots-Tag = %q, want %q", tc.path, got, wantTag)
		}
		wantCache := ""
		if tc.body == "shell" {
			wantCache = "no-store"
		}
		if got := w.Header().Get("Cache-Control"); got != wantCache {
			t.Errorf("%s: Cache-Control = %q, want %q", tc.path, got, wantCache)
		}
	}
	// HEAD returns the same static headers without content.
	w := httptest.NewRecorder()
	h.ServeHTTP(w, httptest.NewRequest(http.MethodHead, "/workspaces/ws_abcdefgh", nil))
	if w.Code != http.StatusOK || w.Header().Get("X-Robots-Tag") != "noindex, nofollow, noarchive" || w.Body.Len() != 0 {
		t.Errorf("HEAD UI: status %d, tag %q, body %q", w.Code, w.Header().Get("X-Robots-Tag"), w.Body.String())
	}
}

// The shell worker and the manifest are not content-hashed, so a browser must
// revalidate them on every use; the shell stays uncacheable, and the
// content-hashed files and the worker's own private paths are not special.
func TestShellWorkerFilesRevalidate(t *testing.T) {
	static := t.TempDir()
	for path, content := range map[string]string{
		"index.html":           "shell",
		"sw.js":                "worker",
		"manifest.webmanifest": "{}",
	} {
		if err := os.WriteFile(filepath.Join(static, path), []byte(content), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	h := New(static)
	for _, tc := range []struct{ path, cache, kind string }{
		{"/sw.js", "no-cache", "javascript"},
		{"/manifest.webmanifest", "no-cache", "application/manifest+json"},
		{"/", "no-store", "text/html"},
	} {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest(http.MethodGet, tc.path, nil))
		if w.Code != http.StatusOK {
			t.Fatalf("%s: status %d", tc.path, w.Code)
		}
		if got := w.Header().Get("Cache-Control"); got != tc.cache {
			t.Errorf("%s: Cache-Control = %q, want %q", tc.path, got, tc.cache)
		}
		if got := w.Header().Get("Content-Type"); !strings.Contains(got, tc.kind) {
			t.Errorf("%s: Content-Type = %q, want %q", tc.path, got, tc.kind)
		}
	}
}

func TestAuthenticatedFrameProtection(t *testing.T) {
	_, a, _, _, _ := fixture(t)
	a.access = &accessVerifier{}
	denied := httptest.NewRecorder()
	NewWithAuth("", a).ServeHTTP(denied, httptest.NewRequest("GET", "https://host.test/auth/session", nil))
	const noFrames = "frame-ancestors 'none'; frame-src 'none'"
	if denied.Code != 403 || !strings.HasSuffix(denied.Header().Get("Content-Security-Policy"), noFrames) || denied.Header().Get("X-Frame-Options") != "DENY" {
		t.Fatal("Access denial missing protection")
	}
	a.access = nil
	h := NewWithAuth("", a)
	for _, tc := range []struct{ method, path string }{
		{"GET", "/auth/session"}, {"POST", "/auth/logout"}, {"GET", "/auth/github/start"},
		{"GET", "/api/v1/snapshot"}, {"GET", "/missing"}, {"POST", "/healthz"}, {"GET", "/api//v1/snapshot"},
	} {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest(tc.method, "https://host.test"+tc.path, nil))
		if !strings.HasSuffix(w.Header().Get("Content-Security-Policy"), noFrames) || w.Header().Get("X-Frame-Options") != "DENY" {
			t.Errorf("%s %s: missing protection (%d)", tc.method, tc.path, w.Code)
		}
	}
}

// The app may frame only the view and editor namespaces, as narrowly as CSP's
// whole-label wildcard can name them, so a view cannot take its frame elsewhere.
func TestAppFramePolicy(t *testing.T) {
	for _, tc := range []struct{ view, editor, want string }{
		{"", "", "frame-ancestors 'none'; frame-src 'none'"},
		{"https://oh-view-*.example.org", "", "frame-ancestors 'none'; frame-src https://*.example.org"},
		{"https://*.views.example.org", "", "frame-ancestors 'none'; frame-src https://*.views.example.org"},
		{"", "https://code.example.org", "frame-ancestors 'none'; frame-src https://*.code.example.org"},
		{"https://oh-view-*.example.org", "https://oh-code-*.example.org", "frame-ancestors 'none'; frame-src https://*.example.org"},
		{"https://oh-view-*.example.org", "https://code.example.org", "frame-ancestors 'none'; frame-src https://*.example.org https://*.code.example.org"},
	} {
		_, a, _, _, _ := fixture(t)
		a.cfg.ViewOrigin, a.cfg.EditorOrigin = tc.view, tc.editor
		w := httptest.NewRecorder()
		NewWithAuth(t.TempDir(), a).ServeHTTP(w, httptest.NewRequest("GET", "https://host.test/", nil))
		if got := w.Header().Get("Content-Security-Policy"); !strings.HasSuffix(got, "; "+tc.want) || w.Header().Get("X-Frame-Options") != "DENY" {
			t.Errorf("view %q editor %q: CSP %q, want %q", tc.view, tc.editor, got, tc.want)
		}
	}
}

// The app's script policy is the backstop for text an agent or a participant
// wrote: nothing inline or foreign may run, whatever the rest of the page does.
func TestAppScriptPolicy(t *testing.T) {
	_, a, _, _, _ := fixture(t)
	a.cfg.Origin = "https://app.example.org"
	policy := a.appFramePolicy()
	directives := map[string]string{}
	for _, d := range strings.Split(policy, "; ") {
		name, value, _ := strings.Cut(d, " ")
		if _, dup := directives[name]; dup {
			t.Errorf("directive %s repeated", name)
		}
		directives[name] = value
	}
	if directives["default-src"] != "'none'" || directives["object-src"] != "'none'" || directives["base-uri"] != "'none'" || directives["frame-ancestors"] != "'none'" {
		t.Errorf("closed directives open: %q", policy)
	}
	for _, source := range strings.Fields(directives["script-src"]) {
		switch source {
		case "'self'", "'unsafe-eval'", "'wasm-unsafe-eval'":
		default:
			t.Errorf("script-src admits %s", source)
		}
	}
	if !strings.Contains(directives["script-src"], "'self'") {
		t.Errorf("script-src has no 'self': %q", policy)
	}
	if connect := directives["connect-src"]; !strings.Contains(connect, "wss://app.example.org") || strings.Contains(connect, "*") || strings.Contains(connect, "https:") {
		t.Errorf("connect-src %q", connect)
	}
	if strings.Contains(policy, "http://") {
		t.Errorf("plain HTTP source in %q", policy)
	}
}

// Every host the gateway serves over TLS pins HTTPS, without covering
// sibling names or asking for preload, and a response without TLS does not.
func TestStrictTransportSecurity(t *testing.T) {
	_, a, _, _, _ := fixture(t)
	a.cfg.ViewOrigin, a.cfg.EditorOrigin = "https://oh-view-*.example.org", "https://oh-code-*.example.org"
	h := NewWithAuth(t.TempDir(), a)
	app := strings.TrimPrefix(a.cfg.Origin, "https://")
	for _, host := range []string{app, "oh-code-" + strings.Repeat("a", 52) + ".example.org", "oh-view-" + strings.Repeat("b", 52) + ".example.org"} {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("GET", "https://"+host+"/missing", nil))
		got := w.Header().Get("Strict-Transport-Security")
		if got != "max-age=31536000" || strings.Contains(got, "includeSubDomains") || strings.Contains(got, "preload") {
			t.Errorf("%s: HSTS %q (status %d)", host, got, w.Code)
		}
	}
	plain := httptest.NewRequest("GET", "http://"+app+"/healthz", nil)
	w := httptest.NewRecorder()
	h.ServeHTTP(w, plain)
	if got := w.Header().Get("Strict-Transport-Security"); got != "" {
		t.Errorf("plain HTTP carries HSTS %q", got)
	}
}
