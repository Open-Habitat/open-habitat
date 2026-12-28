//go:build linux

package main

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"runtime"

	"github.com/open-habitat/open-habitat/internal/daemon"
)

// Run the real model helper and pinned Pi. Only the local Claude CLI status
// command is replaced; neither the helper nor the fixture calls a provider.
func defaultModelUpdateFixture(pi *daemon.PiDevice, mode string) error {
	const previous = "claude-opus-5-5"
	settings := map[string]any{
		"defaultProvider": "claude-bridge", "defaultModel": previous, "defaultThinkingLevel": "high",
		"enabledModels": []string{"openai-codex/gpt-6.1-sol", "claude-bridge/" + previous},
	}
	switch mode {
	case "managed":
		settings["openHabitat"] = map[string]any{"defaultModel": map[string]any{"managed": previous}}
	case "personal":
	default:
		return fmt.Errorf("unknown default model fixture: %q", mode)
	}
	contents, err := json.Marshal(settings)
	if err != nil {
		return err
	}
	core := filepath.Join(pi.Home, "fixture-runtime")
	cpu := runtime.GOARCH
	if cpu == "amd64" {
		cpu = "x64"
	}
	binary := filepath.Join(core, "node_modules/@anthropic-ai/claude-agent-sdk-linux-"+cpu, "claude")
	for _, dir := range []string{filepath.Dir(binary), filepath.Join(core, "bin"), filepath.Join(pi.Home, ".claude"), filepath.Join(pi.Home, ".pi", "agent")} {
		if err := os.MkdirAll(dir, 0700); err != nil {
			return err
		}
	}
	const cli = `#!/bin/sh
if [ "$1 $2 $3" = 'auth status --json' ]; then
  printf '%s\n' '{"loggedIn":true,"authMethod":"claude.ai"}'
  exit
fi
exec "$HOME/fixture-runtime/bin/node" "$HOME/fixture-runtime/claude-catalog.mjs" "$@"
`
	if err := os.WriteFile(binary, []byte(cli), 0700); err != nil {
		return err
	}
	modules := filepath.Join(filepath.Dir(pi.Entry), "../../..")
	sdkPath := "@anthropic-ai/claude-agent-sdk"
	if err := os.Symlink(filepath.Join(modules, sdkPath), filepath.Join(core, "node_modules", sdkPath)); err != nil {
		return err
	}
	if err := os.Symlink(filepath.Join(modules, "../fixtures/claude-catalog.mjs"), filepath.Join(core, "claude-catalog.mjs")); err != nil {
		return err
	}
	if err := os.WriteFile(filepath.Join(pi.Home, ".fixture-claude-models.json"), []byte(`[{"value":"opus","resolvedModel":"claude-opus-5-6"}]`), 0600); err != nil {
		return err
	}
	if err := os.WriteFile(filepath.Join(pi.Home, ".claude", ".credentials.json"), []byte(`{"claudeAiOauth":{"accessToken":"SYNTHETIC"}}`), 0600); err != nil {
		return err
	}
	if err := os.WriteFile(filepath.Join(pi.Home, ".pi", "agent", "settings.json"), contents, 0600); err != nil {
		return err
	}
	node := filepath.Join(core, "bin", "node")
	if err := os.Symlink(pi.Node, node); err != nil {
		return err
	}
	pi.Node = node
	return nil
}
