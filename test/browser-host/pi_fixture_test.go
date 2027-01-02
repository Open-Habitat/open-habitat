package main

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestPinnedPiFixtureRejectsStaleInstall(t *testing.T) {
	repo := t.TempDir()
	const name = "@earendil-works/pi-coding-agent"
	pkg := filepath.Join("internal/daemon/pi-device-test/node_modules", name)
	write := func(path, contents string) {
		t.Helper()
		path = filepath.Join(repo, path)
		if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, []byte(contents), 0600); err != nil {
			t.Fatal(err)
		}
	}
	write("runtime/core/package.json", fmt.Sprintf(`{"dependencies":{%q:"2.0.0"}}`, name))
	write(filepath.Join(pkg, "dist/index.js"), "export {};")
	write(filepath.Join(pkg, "package.json"), `{"version":"1.0.0"}`)
	if _, err := pinnedPiFixture(repo); err == nil || !strings.Contains(err.Error(), `found "1.0.0", want "2.0.0"`) || !strings.Contains(err.Error(), "prepare-pi-test-deps.sh --clean") {
		t.Fatalf("expected actionable refusal of stale Pi with an existing entry point, got %v", err)
	}
	write(filepath.Join(pkg, "package.json"), `{"version":"2.0.0"}`)
	if got, err := pinnedPiFixture(repo); err != nil || got != filepath.Join(repo, pkg) {
		t.Fatalf("matching Pi: got %q, %v", got, err)
	}
}
