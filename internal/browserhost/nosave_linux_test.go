//go:build linux

package browserhost

import (
	"encoding/json"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
)

func TestNoSaveNeverUsesNormalBrowserDirectories(t *testing.T) {
	normal := t.TempDir()
	runtime := t.TempDir()
	persistent := filepath.Join(normal, "profile", "Default")
	if err := os.MkdirAll(persistent, 0700); err != nil {
		t.Fatal(err)
	}
	cookie := filepath.Join(persistent, "Cookies")
	if err := os.WriteFile(cookie, []byte("synthetic sign-in"), 0600); err != nil {
		t.Fatal(err)
	}
	first := Config{Profile: filepath.Dir(persistent), Cache: filepath.Join(normal, "cache"), NoSaveDir: runtime, Env: []string{"HOME=" + normal, "XDG_RUNTIME_DIR=" + normal, "LANG=C.UTF-8"}}
	second := first
	if err := prepareNoSave(&first); err != nil {
		t.Fatal(err)
	}
	if err := preparePreferences(first.Profile); err != nil {
		t.Fatal(err)
	}
	// Leave the first session's dirty data as if the host had not run defers.
	// The service manager collects it; even before collection no start reuses it.
	if err := os.WriteFile(filepath.Join(first.Profile, "unclosed-session"), []byte("dirty"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := prepareNoSave(&second); err != nil {
		t.Fatal(err)
	}
	if first.Profile == second.Profile || !strings.HasPrefix(second.Profile, runtime+"/session-") || !strings.HasPrefix(second.Cache, runtime+"/session-") {
		t.Fatalf("profile/cache not isolated: %+v", second)
	}
	for _, key := range []string{"TMPDIR", "XDG_RUNTIME_DIR"} {
		if !slices.Contains(second.Env, key+"="+runtime) {
			t.Errorf("%s not isolated", key)
		}
	}
	for _, key := range []string{"HOME", "XDG_CONFIG_HOME", "XDG_CACHE_HOME", "XDG_DATA_HOME", "XDG_STATE_HOME"} {
		if !slices.Contains(second.Env, key+"="+filepath.Dir(second.Profile)) {
			t.Errorf("%s not isolated", key)
		}
	}
	if b, err := os.ReadFile(cookie); err != nil || string(b) != "synthetic sign-in" {
		t.Fatalf("normal sign-in changed: %q, %v", b, err)
	}
}

func TestNoSaveAcceptsOnlyTheDisposableDownloadPath(t *testing.T) {
	m := cdpMux{disposableDownloads: "/synthetic/profile/Downloads"}
	for _, v := range []struct {
		params  string
		refused bool
	}{
		{`{"behavior":"default","eventsEnabled":true}`, false},
		{`{"behavior":"allow","downloadPath":"/synthetic/profile/Downloads"}`, false},
		{`{"behavior":"allow","downloadPath":"/synthetic/export"}`, true},
		{`{"behavior":"allow","DownloadPath":"/synthetic/profile/Downloads"}`, true},
		{`{"behavior":"allow","downloadPath":"/synthetic/profile/Downloads","downloadPath":"/synthetic/export"}`, true},
	} {
		fields := map[string]json.RawMessage{"method": json.RawMessage(`"Browser.setDownloadBehavior"`), "params": json.RawMessage(v.params)}
		if got := m.refusesDownloadPath(fields); got != v.refused {
			t.Errorf("%s: refused %v", v.params, got)
		}
	}
}
