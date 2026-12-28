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
[ "$1 $2 $3" = 'auth status --json' ] || exit 1
printf '%s\n' '{"loggedIn":true,"authMethod":"claude.ai"}'
`
	if err := os.WriteFile(binary, []byte(cli), 0700); err != nil {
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
