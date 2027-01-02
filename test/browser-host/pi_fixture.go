package main

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
)

// Settings and credentials go through the production helpers, which reject a
// different Pi version. Check the installed package before serving any cases.
func pinnedPiFixture(repo string) (string, error) {
	const name = "@earendil-works/pi-coding-agent"
	const repair = "run: bash scripts/prepare-pi-test-deps.sh --clean"
	pkg := filepath.Join(repo, "internal/daemon/pi-device-test/node_modules", name)
	read := func(path string, value any) error {
		data, err := os.ReadFile(path)
		if err != nil {
			return err
		}
		return json.Unmarshal(data, value)
	}
	var core struct{ Dependencies map[string]string }
	if err := read(filepath.Join(repo, "runtime/core/package.json"), &core); err != nil {
		return "", fmt.Errorf("read Pi pin from runtime/core/package.json: %w", err)
	}
	want := core.Dependencies[name]
	if want == "" {
		return "", fmt.Errorf("Pi pin missing from runtime/core/package.json")
	}
	var installed struct{ Version string }
	if err := read(filepath.Join(pkg, "package.json"), &installed); err != nil {
		return "", fmt.Errorf("Pi SDK fixture needs %s: %w; %s", want, err, repair)
	}
	if installed.Version != want {
		return "", fmt.Errorf("Pi SDK fixture version mismatch: found %q, want %q; %s", installed.Version, want, repair)
	}
	if info, err := os.Stat(filepath.Join(pkg, "dist/index.js")); err != nil || !info.Mode().IsRegular() {
		return "", fmt.Errorf("Pi SDK fixture %s has no dist/index.js; %s", want, repair)
	}
	return pkg, nil
}
