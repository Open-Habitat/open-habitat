package gateway

import (
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func TestSetupPageOnlyOnLocalSite(t *testing.T) {
	dir := t.TempDir()
	if err := os.WriteFile(filepath.Join(dir, "index.html"), []byte("setup-shell"), 0600); err != nil {
		t.Fatal(err)
	}
	_, local, _, _ := localSite(t)
	for _, tt := range []struct {
		name string
		auth *Auth
		want int
	}{
		{"local", local, 200}, {"github", &Auth{}, 404}, {"foundation", nil, 404},
	} {
		t.Run(tt.name, func(t *testing.T) {
			w := httptest.NewRecorder()
			(&Server{staticDir: dir, auth: tt.auth}).ui(w, httptest.NewRequest("GET", "https://host.test/setup", nil))
			if w.Code != tt.want {
				t.Fatalf("status %d, want %d", w.Code, tt.want)
			}
			if w.Code == 200 && (w.Header().Get("Cache-Control") != "no-store" || w.Body.String() != "setup-shell") {
				t.Fatal("setup shell must be uncached")
			}
		})
	}
}
