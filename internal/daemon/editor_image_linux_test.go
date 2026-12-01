//go:build linux

package daemon

import (
	"bytes"
	"encoding/base64"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"testing"
)

func TestEditorImageReadBoundary(t *testing.T) {
	c, id, root, h := editorFixture(t)
	png, _ := base64.StdEncoding.DecodeString("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a4uoAAAAASUVORK5CYII=")
	if err := os.WriteFile(filepath.Join(root, "picture.png"), png, 0600); err != nil {
		t.Fatal(err)
	}
	read := func(path string) *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("GET", "http://unix"+EditorFilesPrefix+"image?"+url.Values{"workspace_id": {id}, "path": {path}}.Encode(), nil))
		return w
	}
	w := read("picture.png")
	if w.Code != 200 || !bytes.Equal(w.Body.Bytes(), png) || w.Header().Get("Content-Type") != "image/png" || w.Header().Get("Cache-Control") != "no-store" || w.Header().Get("X-Content-Type-Options") != "nosniff" || w.Header().Get("Content-Security-Policy") == "" {
		t.Fatalf("image response: %d %v", w.Code, w.Header())
	}
	for name, body := range map[string][]byte{"active.svg": []byte(`<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>`), "fake.png": []byte("<html>not an image</html>")} {
		if err := os.WriteFile(filepath.Join(root, name), body, 0600); err != nil {
			t.Fatal(err)
		}
		if got := read(name).Code; got != 415 {
			t.Fatalf("%s: %d", name, got)
		}
	}
	for _, path := range []string{"../outside", "/etc/passwd", ".git/config", ""} {
		if got := read(path).Code; got == 200 {
			t.Fatalf("unsafe path %q accepted", path)
		}
	}
	if err := os.Symlink("/etc/passwd", filepath.Join(root, "escape.png")); err != nil {
		t.Fatal(err)
	}
	if got := read("escape.png").Code; got == 200 {
		t.Fatal("escape accepted")
	}
	f, err := os.Create(filepath.Join(root, "huge.png"))
	if err != nil {
		t.Fatal(err)
	}
	if err := f.Truncate(editorImageLimit + 1); err != nil {
		t.Fatal(err)
	}
	f.Close()
	if got := read("huge.png").Code; got != 413 {
		t.Fatalf("large image: %d", got)
	}
	if status, _ := editorCall(h, "PUT", "image", id, "picture.png", []byte("{}")); status != 400 {
		t.Fatalf("image write: %d", status)
	}
	c.trusted = func(*http.Request) bool { return false }
	if got := read("picture.png").Code; got != 403 {
		t.Fatalf("untrusted read: %d", got)
	}
}
