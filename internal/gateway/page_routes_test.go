package gateway

import (
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// The gateway answers a reload of every address the browser handles, and
// nothing else. web/src/app/pageRoutes.test.ts reads the same addresses
// against the browser's own router, so the two cannot drift apart.
func TestEveryBrowserPageSurvivesReload(t *testing.T) {
	raw, err := os.ReadFile("../uiroutes/testdata/addresses.json")
	if err != nil {
		t.Fatal(err)
	}
	var addresses struct{ App, Standalone, Neither []string }
	if err := json.Unmarshal(raw, &addresses); err != nil {
		t.Fatal(err)
	}
	dir := t.TempDir()
	if err := os.WriteFile(filepath.Join(dir, "index.html"), []byte("app-shell"), 0600); err != nil {
		t.Fatal(err)
	}
	_, local, _, _ := localSite(t)
	h := &Server{staticDir: dir, auth: local}
	open := func(path string) *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		h.ui(w, httptest.NewRequest("GET", "https://host.test"+path, nil))
		return w
	}
	for _, path := range append(addresses.App, addresses.Standalone...) {
		if w := open(path); w.Code != 200 || w.Body.String() != "app-shell" {
			t.Errorf("%s: %d", path, w.Code)
		}
	}
	for _, path := range addresses.Neither {
		if w := open(path); w.Code != 404 {
			t.Errorf("%s: %d, want 404", path, w.Code)
		}
	}
}

// Signing in from a shared output's address returns to that output. The one
// query is accepted only in the exact form of a share's ID.
func TestSignInReturnsToReceivedShare(t *testing.T) {
	share := "/shares?received=a" + strings.Repeat("b", 26)
	if !uiReturn(share) {
		t.Fatal("a shared output's address was refused")
	}
	for _, path := range []string{"/shares?", "/shares?received=", "/shares?received=x", share + "b", share + "&share=x", share + "&received=x", share + "#x", share + "\r\nX: y", "/shares?share=x", "/shares/?received=a" + strings.Repeat("b", 26), "/shares?received=A" + strings.Repeat("b", 26)} {
		if uiReturn(path) {
			t.Errorf("unsafe %q", path)
		}
	}
}

// Signing in from a shared conversation's address returns to it. Only the
// exact form of a share's address is a return target, whether or not the
// share exists.
func TestSignInReturnsToSharedConversation(t *testing.T) {
	share := "/shared/s" + strings.Repeat("a", 26)
	if !uiReturn(share) {
		t.Fatal("a shared conversation's address was refused")
	}
	for _, path := range []string{"/shared", "/shared/", "/shared/x", share + "a", share + "/", share + "/history", share + "?x=1", share + "#x", "/shared/../api/v1/shared", "/shared/s" + strings.Repeat("A", 26)} {
		if uiReturn(path) {
			t.Errorf("unsafe %q", path)
		}
	}
}
