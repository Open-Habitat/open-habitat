//go:build linux

package daemon

import (
	"context"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/internal/transport"
)

func TestOwnMachinesRuleDefaultsOnlyForTrustedPredecessors(t *testing.T) {
	for _, tc := range []struct {
		name string
		err  error
		want bool
	}{
		{"predecessor", nil, true},
		{"never published", core.ErrOperatorFileMissing, true},
		{"unavailable", siterules.ErrUnavailable, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			read := siteRulesReader(func() (siterules.Snapshot, error) { return siterules.Snapshot{}, tc.err })
			if read.ownMachines() != tc.want {
				t.Fatalf("want allowed=%v", tc.want)
			}
		})
	}
}

func TestOwnMachinesPausedViewAndStaleClient(t *testing.T) {
	f := newMachinesFixture(t)
	f.must(t, `{"action":"connect"}`)
	machine := machineFile{name: "atlas", user: "demo", address: "100.88.14.53", os: "windows"}
	if err := f.env.writeMachine(machine, ""); err != nil {
		t.Fatal(err)
	}
	state := filepath.Join(f.home, tailnetStateRel, "tailscaled.state")
	if err := os.WriteFile(state, []byte("node state"), 0600); err != nil {
		t.Fatal(err)
	}
	f.manager = nil
	unreadable := false
	f.env.rules = func() (siterules.Snapshot, error) {
		if unreadable {
			return siterules.Snapshot{}, siterules.ErrUnavailable
		}
		return siterules.Snapshot{Revision: 2, Entries: []siterules.Fact{{Entry: siterules.Entry{Key: siterules.Key{For: siterules.Everyone, ID: siterules.OwnMachines}, Value: []byte(`false`)}, Source: siterules.Declared}}}, nil
	}
	cfg := transport.Config{Home: f.home, UID: os.Geteuid(), Username: "alice", Provider: "github", Subject: "42"}
	f.handler = ownMachinesHandler(cfg, func(*http.Request) bool { return true }, f.env)
	view := f.must(t, "") // Even before the supervisor stops the old process.
	if field(view, "tailscale", "state") != "site_paused" || len(view["machines"].([]any)) != 1 || len(view["peers"].([]any)) != 0 || !strings.Contains(view["windows_remove_command"].(string), "authorized_keys") || !strings.Contains(view["windows_remove_command"].(string), commentRegexp(f.env.comment)) {
		t.Fatalf("paused view: %v", view)
	}
	for _, body := range []string{`{"action":"connect"}`, `{"action":"disconnect"}`, `{"action":"recheck","machine":"atlas"}`} {
		if code, reply := f.do(t, body); code != 409 || errCode(reply) != "capability_off" {
			t.Fatalf("stale client %s: %d %v", body, code, reply)
		}
	}
	unreadable = true
	view = f.must(t, "")
	if field(view, "tailscale", "state") != "rules_unavailable" || len(view["machines"].([]any)) != 1 {
		t.Fatalf("unreadable rules view: %v", view)
	}
	if code, reply := f.do(t, `{"action":"connect"}`); code != 409 || errCode(reply) != "site_rules_unavailable" {
		t.Fatalf("unreadable rules connect: %d %v", code, reply)
	}
	if reply := f.must(t, `{"action":"remove","machine":"atlas"}`); reply["removed"] != "atlas" {
		t.Fatalf("remove: %v", reply)
	}
	if data, err := os.ReadFile(state); err != nil || string(data) != "node state" || len(f.manager) != 0 {
		t.Fatalf("paused path changed the node: state %q %v manager %v", data, err, f.manager)
	}
	f.matchContract(t)
}

func TestManagedTailnetPausesAcrossRestarts(t *testing.T) {
	for _, enabledOnRestore := range []bool{true, false} {
		t.Run(map[bool]string{true: "enabled", false: "disabled"}[enabledOnRestore], func(t *testing.T) {
			var on, enabled, unknown atomic.Bool
			events := make(chan string, 8)
			start := func(ctx context.Context) (func() error, error) {
				events <- "started"
				return func() error { <-ctx.Done(); events <- "stopped"; return ctx.Err() }, nil
			}
			await := func(want string) {
				t.Helper()
				select {
				case got := <-events:
					if got != want {
						t.Fatalf("got %s, want %s", got, want)
					}
				case <-time.After(3 * time.Second):
					t.Fatalf("did not observe %s", want)
				}
			}
			boot := func() context.CancelFunc {
				ctx, cancel := context.WithCancel(t.Context())
				t.Cleanup(cancel)
				go func() {
					_ = superviseTailnet(ctx, time.Millisecond, on.Load, func(context.Context) tailnetEnablement {
						if unknown.Swap(false) {
							events <- "enablement unknown"
							return tailnetEnablementUnknown
						}
						on := enabled.Load()
						events <- "enablement checked"
						if on {
							return tailnetEnabled
						}
						return tailnetDisabled
					}, start)
					events <- "unit exited"
				}()
				return cancel
			}
			on.Store(true)
			enabled.Store(true)
			shutdown := boot()
			await("started")
			on.Store(false)
			await("stopped")
			shutdown()
			await("unit exited")

			shutdown = boot() // Starts while off: no tailscaled work yet.
			await("enablement checked")
			enabled.Store(enabledOnRestore)
			unknown.Store(true)
			on.Store(true)
			await("enablement unknown")
			await("enablement checked")
			if enabledOnRestore {
				await("started")
				shutdown()
				await("stopped")
			}
			await("unit exited")
		})
	}
}
