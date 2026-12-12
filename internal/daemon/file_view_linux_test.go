//go:build linux

package daemon

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"golang.org/x/sys/unix"
)

func fileViewFixture(t *testing.T) (string, http.Handler) {
	t.Helper()
	cfg, _ := cloneFixture(t)
	cfg.Home = t.TempDir()
	return cfg.Home, FileViewHandler(cfg, func(*http.Request) bool { return true })
}

func fileViewCall(t *testing.T, h http.Handler, op, p string) (int, map[string]any, *httptest.ResponseRecorder) {
	t.Helper()
	r := httptest.NewRequest("GET", "http://unix"+FileViewPrefix+op+"?"+url.Values{"path": {p}}.Encode(), nil)
	w := httptest.NewRecorder()
	done := make(chan struct{})
	go func() { h.ServeHTTP(w, r); close(done) }()
	select {
	case <-done:
	case <-time.After(10 * time.Second):
		t.Fatalf("view of %s did not return", p)
	}
	var out map[string]any
	json.Unmarshal(w.Body.Bytes(), &out)
	if e, ok := out["error"].(map[string]any); ok {
		out["error"] = e["code"]
	}
	return w.Code, out, w
}

func TestFileViewReadsRegularFilesByAbsoluteAndHomePath(t *testing.T) {
	home, h := fileViewFixture(t)
	dir := filepath.Join(home, "attachments")
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	file := filepath.Join(dir, "notes.md")
	if err := os.WriteFile(file, []byte("\xef\xbb\xbfone\r\ntwo\rthree\n"), 0600); err != nil {
		t.Fatal(err)
	}
	for _, p := range []string{file, "~/attachments/notes.md"} {
		status, out, w := fileViewCall(t, h, "view", p)
		if status != 200 || out["content"] != "one\ntwo\nthree\n" || out["path"] != p || out["schema_version"] != float64(1) || w.Header().Get("Cache-Control") != "no-store" {
			t.Fatalf("%s: %d %#v", p, status, out)
		}
	}
	// Outside the home: any file the person may read, such as a world-readable
	// file another account owns.
	outside := t.TempDir()
	other := filepath.Join(outside, "shared.txt")
	if err := os.WriteFile(other, []byte("shared\n"), 0644); err != nil {
		t.Fatal(err)
	}
	if status, out, _ := fileViewCall(t, h, "view", other); status != 200 || out["content"] != "shared\n" {
		t.Fatalf("outside home: %d %#v", status, out)
	}
	if status, out, _ := fileViewCall(t, h, "view", filepath.Join(dir, "absent.md")); status != 404 || out["error"] == nil {
		t.Fatalf("missing: %d %#v", status, out)
	}
	png := []byte("\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15\xc4\x89")
	if err := os.WriteFile(filepath.Join(dir, "p.png"), png, 0600); err != nil {
		t.Fatal(err)
	}
	status, _, w := fileViewCall(t, h, "image", "~/attachments/p.png")
	if status != 200 || w.Header().Get("Content-Type") != "image/png" || w.Header().Get("Content-Security-Policy") != "default-src 'none'; sandbox" || w.Body.Len() != len(png) {
		t.Fatalf("image: %d %v", status, w.Header())
	}
	if status, _, _ := fileViewCall(t, h, "view", "~/attachments/p.png"); status != 415 {
		t.Fatalf("binary as text: %d", status)
	}
	if status, _, _ := fileViewCall(t, h, "image", "~/attachments/notes.md"); status != 415 {
		t.Fatalf("text as image: %d", status)
	}
}

func TestFileViewListsOneFolderWithBoundedNames(t *testing.T) {
	home, h := fileViewFixture(t)
	dir := filepath.Join(home, "attachments")
	if err := os.MkdirAll(filepath.Join(dir, "nested"), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "nested", "child.txt"), nil, 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink("absent", filepath.Join(dir, "alias")); err != nil {
		t.Fatal(err)
	}
	if err := unix.Mkfifo(filepath.Join(dir, "pipe"), 0600); err != nil {
		t.Fatal(err)
	}
	for _, p := range []string{dir, "~/attachments"} {
		status, out, w := fileViewCall(t, h, "list", p)
		if status != 200 || out["path"] != p || mustJSON(out["entries"]) != `["alias","nested","pipe"]` || out["truncated"] != false || w.Header().Get("Cache-Control") != "no-store" {
			t.Fatalf("list %q: %d %#v", p, status, out)
		}
	}
	for i := 0; i < 501; i++ {
		if err := os.WriteFile(filepath.Join(dir, fmt.Sprintf("%04d", i)), nil, 0600); err != nil {
			t.Fatal(err)
		}
	}
	status, out, _ := fileViewCall(t, h, "list", dir)
	entries, _ := out["entries"].([]any)
	if status != 200 || out["truncated"] != true || len(entries) != 500 {
		t.Fatalf("bounded list: %d truncated=%v names=%d", status, out["truncated"], len(entries))
	}
	for _, tc := range []struct {
		path   string
		status int
	}{
		{filepath.Join(dir, "absent"), 404},
		{filepath.Join(dir, "nested", "child.txt"), 415},
		{filepath.Join(dir, "pipe"), 415},
		{"/proc", 415},
	} {
		if status, out, _ := fileViewCall(t, h, "list", tc.path); status != tc.status || out["entries"] != nil {
			t.Fatalf("list %q: %d %#v", tc.path, status, out)
		}
	}
}

func TestFileViewRefusesWhatIsNoReadableRegularFile(t *testing.T) {
	home, h := fileViewFixture(t)
	fifo := filepath.Join(home, "pipe.txt")
	if err := unix.Mkfifo(fifo, 0600); err != nil {
		t.Fatal(err)
	}
	big := filepath.Join(home, "big.log")
	if err := os.WriteFile(big, []byte(strings.Repeat("x", editorTextLimit+1)), 0600); err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		path   string
		status int
		code   string
	}{
		{fifo, 415, "file_unsupported"}, // never opened, so never waits for a writer
		{home, 415, "file_unsupported"},
		{"/dev/null", 415, "file_unsupported"},
		{"/proc/self/status", 415, "file_unsupported"},
		{"/proc/self/environ", 415, "file_unsupported"},
		{"/sys/kernel/mm/transparent_hugepage/enabled", 415, "file_unsupported"},
		{big, 413, "file_too_large"},
	} {
		if tc.path == "/sys/kernel/mm/transparent_hugepage/enabled" {
			if _, err := os.Stat(tc.path); err != nil {
				continue
			}
		}
		status, out, _ := fileViewCall(t, h, "view", tc.path)
		if status != tc.status || out["error"] != tc.code {
			t.Fatalf("%s: %d %#v", tc.path, status, out)
		}
	}
	for _, p := range []string{"relative.md", "~", "~/", "~/a/../b.md", "/a//b.md", "/a/./b.md", "/a/b/", "/a\x01b", "~other/x.md", "/" + strings.Repeat("a/", 2100)} {
		if status, _, _ := fileViewCall(t, h, "view", p); status != 400 {
			t.Fatalf("%q accepted: %d", p, status)
		}
	}
	for _, target := range []string{FileViewPrefix + "view?path=%2Fa&path=%2Fb", FileViewPrefix + "view?path=%2Fa&workspace_id=x", FileViewPrefix + "list?path=%2F", FileViewPrefix + "view"} {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("GET", "http://unix"+target, nil))
		if w.Code != 400 {
			t.Fatal(target, w.Code)
		}
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, httptest.NewRequest("PUT", "http://unix"+FileViewPrefix+"view?path=%2Fa", strings.NewReader("x")))
	if w.Code != 400 {
		t.Fatal("write accepted", w.Code)
	}
	cfg, _ := cloneFixture(t)
	cfg.Home = home
	untrusted := FileViewHandler(cfg, func(*http.Request) bool { return false })
	w = httptest.NewRecorder()
	untrusted.ServeHTTP(w, httptest.NewRequest("GET", "http://unix"+FileViewPrefix+"view?path=%2Fetc%2Fhostname", nil))
	if w.Code != 403 {
		t.Fatal("untrusted peer", w.Code)
	}
}

func TestFileViewLeavesPermissionToTheKernel(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("root reads every file")
	}
	home, h := fileViewFixture(t)
	secret := filepath.Join(home, "secret.txt")
	if err := os.WriteFile(secret, []byte("secret\n"), 0); err != nil {
		t.Fatal(err)
	}
	closed := filepath.Join(home, "closed")
	if err := os.MkdirAll(closed, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(closed, "inside.txt"), []byte("x\n"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.Chmod(closed, 0); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { os.Chmod(closed, 0700) })
	link := filepath.Join(home, "link.txt")
	if err := os.Symlink(secret, link); err != nil {
		t.Fatal(err)
	}
	readable := filepath.Join(home, "readable.txt")
	if err := os.WriteFile(readable, []byte("open\n"), 0600); err != nil {
		t.Fatal(err)
	}
	alias := filepath.Join(home, "alias.txt")
	if err := os.Symlink("readable.txt", alias); err != nil {
		t.Fatal(err)
	}
	for _, p := range []string{secret, filepath.Join(closed, "inside.txt"), link, "/etc/shadow"} {
		if p == "/etc/shadow" {
			if _, err := os.Stat(p); err != nil {
				continue
			}
		}
		status, out, _ := fileViewCall(t, h, "view", p)
		if status != 403 || out["error"] != "file_not_readable" || strings.Contains(mustJSON(out), "secret") {
			t.Fatalf("%s: %d %#v", p, status, out)
		}
	}
	if status, out, _ := fileViewCall(t, h, "list", closed); status != 403 || out["error"] != "file_not_readable" || out["entries"] != nil {
		t.Fatalf("unreadable list: %d %#v", status, out)
	}
	// A link to a readable file shows the file, reported by the linked path.
	if status, out, _ := fileViewCall(t, h, "view", "~/alias.txt"); status != 200 || out["content"] != "open\n" || out["path"] != "~/alias.txt" {
		t.Fatalf("readable link: %d %#v", status, out)
	}
}
