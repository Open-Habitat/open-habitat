//go:build linux

package daemon

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/transport"
)

// A tail read that names the revision the browser holds is answered 304,
// without reading the history, while the native file is byte for byte the
// same; any change, or a file that ends inside a record, is read in full.
func TestHistoryTailReadUnchangedSinceRevision(t *testing.T) {
	home := t.TempDir()
	root := filepath.Join(home, historyRoot)
	if err := os.MkdirAll(root, 0700); err != nil {
		t.Fatal(err)
	}
	const id = "11111111-1111-4111-8111-111111111111"
	path := filepath.Join(root, "native.jsonl")
	rows := []string{fmt.Sprintf(`{"type":"session","version":3,"id":%q,"cwd":%q}`, id, home)}
	for i := 0; i < 5; i++ {
		rows = append(rows, fmt.Sprintf(`{"type":"message","id":"m%d","message":{"role":"user","content":"fixture %d"}}`, i, i))
	}
	if err := os.WriteFile(path, []byte(strings.Join(rows, "\n")+"\n"), 0600); err != nil {
		t.Fatal(err)
	}
	uid := os.Geteuid()
	cfg := transport.Config{GatewayUID: uid, UID: uid, Home: home, Provider: "github", Subject: "42"}
	reader := func(c transport.Config) ([]nativeSession, error) { c.Home = home; return nativeSessions(c) }
	handler := historyHandlerWithReader(cfg, func(*http.Request) bool { return true }, reader)
	parsed := 0
	nativeWindowReadHook = func() { parsed++ }
	t.Cleanup(func() { nativeWindowReadHook = nil })
	get := func(query string) (int, map[string]any, string) {
		t.Helper()
		r := httptest.NewRequest("GET", "http://unix/api/v1/agents/pi:"+id+"/history?"+query, nil)
		r.Header.Set("X-Agent-Host-Identity", opaque("wid_", "github:42"))
		r.Header.Set("X-Agent-Host-Display-Name", "GitHub user 42")
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, r)
		var body map[string]any
		_ = json.Unmarshal(w.Body.Bytes(), &body)
		return w.Code, body, w.Body.String()
	}

	status, page, _ := get("messages=100")
	revision, _ := page["native_revision"].(string)
	if status != 200 || !nativeRevisionPattern.MatchString(revision) {
		t.Fatalf("first read %d %v", status, page)
	}

	parsed = 0
	status, _, body := get("messages=100&if_revision=" + revision)
	if status != http.StatusNotModified || body != "" || parsed != 0 {
		t.Fatalf("unchanged read: %d %q, parsed %d times", status, body, parsed)
	}

	// Another revision, as after a change the browser has not read yet.
	other := strings.Repeat("A", 24)
	status, page, _ = get("messages=100&if_revision=" + other)
	if status != 200 || page["native_revision"] != revision || parsed == 0 {
		t.Fatalf("read with another revision %d %v", status, page)
	}

	// Pi appends: the held page is no longer the newest.
	f, err := os.OpenFile(path, os.O_APPEND|os.O_WRONLY, 0600)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.WriteString(`{"type":"message","id":"m5","message":{"role":"user","content":"new"}}` + "\n"); err != nil {
		t.Fatal(err)
	}
	status, page, _ = get("messages=100&if_revision=" + revision)
	entries, _ := page["entries"].([]any)
	if status != 200 || page["native_revision"] == revision || len(entries) != 6 {
		t.Fatalf("read after an append %d %v", status, page)
	}
	appended := page["native_revision"].(string)

	// A record still being written (or cut) is never unchanged.
	if _, err = f.WriteString(`{"type":"message","id":"m6","mess`); err != nil {
		t.Fatal(err)
	}
	_ = f.Close()
	parsed = 0
	if status, _, _ = get("messages=100&if_revision=" + appended); status == http.StatusNotModified || parsed == 0 {
		t.Fatalf("a file ending inside a record answered %d without a read", status)
	}

	for _, query := range []string{
		"messages=100&if_revision=" + revision + "&before=m2",
		"after=&if_revision=" + revision,
		"messages=100&if_revision=short",
		"messages=100&if_revision=" + revision + "&if_revision=" + revision,
		"messages=100&if_revision=" + strings.Repeat("A", 23) + "=",
	} {
		if status, _, _ := get(query); status != 400 {
			t.Fatalf("%s: %d, want 400", query, status)
		}
	}
}
