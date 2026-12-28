//go:build linux

package main

import (
	"context"
	"net/http"
	"os"
	"path/filepath"

	"github.com/open-habitat/open-habitat/internal/daemon"
	"github.com/open-habitat/open-habitat/internal/transport"
)

// Stub the native helper, not the HTTP response, so the daemon's actual
// catalog serialization and the browser's schema validation both run.
func contextCatalogFixture(cfg transport.Config, trusted func(*http.Request) bool, home string) (http.Handler, func(), error) {
	helper := filepath.Join(home, "context-catalog-helper")
	// Two Claude routes share an ID; distinct windows expose a wrong-route match.
	const script = `#!/bin/sh
[ "$6" = catalog-default ] || exit 1
printf '%s\n' '{"schema_version":1,"default_provider":"openai-codex","default_model":"context-fixture-model","catalog_status":"native_cached","default_thinking":"off","models":[{"provider":"openai-codex","id":"context-fixture-model","name":"Synthetic model","thinking_levels":["off","high"],"context_window":200000},{"provider":"openai-codex","id":"context-fixture-alternate","name":"Synthetic alternate model","thinking_levels":["off","high"],"context_window":400000},{"provider":"openai","id":"context-fixture-unknown","name":"Synthetic unknown model","thinking_levels":["off","high"]},{"provider":"claude-bridge","id":"claude-opus-5-5","name":"Claude Opus 5.5","thinking_levels":["off","high","max"],"context_window":1000000},{"provider":"anthropic","id":"claude-opus-5-5","name":"Claude Opus 5.5","thinking_levels":["off","high","max"],"context_window":200000}]}'
`
	if err := os.WriteFile(helper, []byte(script), 0700); err != nil {
		return nil, nil, err
	}
	models, stop := daemon.PiModelsHandler(context.Background(), cfg, trusted, &daemon.PiDevice{
		Home: home, Node: helper, Entry: "/synthetic/entry", Manifest: "/synthetic/manifest", FixtureHome: true,
	})
	return models, stop, nil
}
