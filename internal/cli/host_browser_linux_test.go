//go:build linux

package cli

import (
	"bytes"
	"context"
	"encoding/json"
	"os"
	"syscall"
	"testing"

	"github.com/open-habitat/open-habitat/internal/host"
)

func TestBrowserInstallStream(t *testing.T) {
	for _, tc := range []struct {
		name, terminal string
		result         host.ServerBrowserOutcome
		signal         os.Signal
		code           int
	}{
		{name: "installed", result: host.ServerBrowserOutcome{Finding: host.Finding{Outcome: "installed"}}, terminal: "result"},
		{name: "font missing", result: host.ServerBrowserOutcome{Finding: host.Finding{Outcome: "present"}, FontWarnings: []host.Warning{{Code: "server_browser_font_missing", Message: "Browser font package fonts-noto-cjk is not installed", FixSuggestion: host.ServerBrowserInstallCommand}}}, terminal: "result"},
		{name: "unreachable", result: host.ServerBrowserOutcome{Finding: host.Finding{Outcome: "unavailable", Condition: "google_chrome_not_installed", Reason: "google_source_unavailable", FixSuggestion: host.ServerBrowserInstallCommand}}, terminal: "error", code: 1},
		{name: "interrupted", terminal: "cancelled", signal: syscall.SIGINT, code: 130},
		{name: "terminated", terminal: "cancelled", signal: syscall.SIGTERM, code: 143},
	} {
		t.Run(tc.name, func(t *testing.T) {
			ctx, cancel := context.WithCancel(context.Background())
			defer cancel()
			var stdout, stderr bytes.Buffer
			caught := make(chan os.Signal, 1)
			code := runBrowserInstall(ctx, caught, func(context.Context) *host.ServerBrowserOutcome {
				if !bytes.Contains(stdout.Bytes(), []byte(`"event":"progress"`)) {
					t.Fatal("operator did not see progress before the attempt")
				}
				if tc.signal != nil {
					caught <- tc.signal
					cancel()
				}
				return &tc.result
			}, &stdout, &stderr)
			if code != tc.code || stderr.Len() != 0 {
				t.Fatalf("exit=%d, stderr=%s", code, &stderr)
			}
			rows := bytes.Split(bytes.TrimSpace(stdout.Bytes()), []byte("\n"))
			var final hostMaintenanceEvent
			if len(rows) != 2 || json.Unmarshal(rows[1], &final) != nil || final.Event != tc.terminal || final.Seq != 2 {
				t.Fatalf("output=%q", rows)
			}
			if tc.name == "font missing" && (!bytes.Contains(rows[1], []byte(`"font_warnings"`)) || !bytes.Contains(rows[1], []byte(host.ServerBrowserInstallCommand))) {
				t.Fatalf("missing font retry not reported: %s", rows[1])
			}
		})
	}
}
