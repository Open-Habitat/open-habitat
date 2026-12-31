//go:build linux

package daemon

import (
	"context"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/core"
)

// A browser that goes away must not kill a helper that holds one of
// Pi's locks: it would stay and the next answer would wait until it is stale.
func TestLeavingAPageDoesNotOrphanPiLocks(t *testing.T) {
	for name, read := range map[string]func(*PiDevice, context.Context){
		"credentials": func(p *PiDevice, ctx context.Context) { _, _ = p.credentials(ctx, "read", "", "") },
		"models":      func(p *PiDevice, ctx context.Context) { _, _ = p.models(ctx, "") },
		"google":      func(p *PiDevice, ctx context.Context) { (&googleLogin{device: p}).status(ctx) },
		"commands": func(p *PiDevice, ctx context.Context) {
			ws, err := os.Open(p.Home)
			if err != nil {
				return
			}
			defer ws.Close()
			c := &ConversationController{home: p.Home, runtime: &core.PiRuntimeConfig{Node: p.Node}}
			_, _ = c.listCommands(ctx, nil, ws)
		},
	} {
		t.Run(name, func(t *testing.T) {
			home := t.TempDir()
			lock, node := filepath.Join(home, "auth.json.lock"), filepath.Join(home, "node")
			script := "#!/bin/sh\nmkdir '" + lock + "'\nsleep 0.5\nrmdir '" + lock + "'\n"
			if err := os.WriteFile(node, []byte(script), 0700); err != nil {
				t.Fatal(err)
			}
			p := &PiDevice{Home: home, Node: node, Entry: node, Manifest: node, FixtureHome: true}
			ctx, leave := context.WithCancel(context.Background())
			defer leave()
			done := make(chan struct{})
			go func() { defer close(done); read(p, ctx) }()
			for deadline := time.Now().Add(5 * time.Second); ; time.Sleep(5 * time.Millisecond) {
				if _, err := os.Stat(lock); err == nil {
					break
				}
				if time.Now().After(deadline) {
					t.Fatal("the helper did not start")
				}
			}
			leave()
			<-done
			if _, err := os.Stat(lock); !os.IsNotExist(err) {
				t.Fatalf("the lock was left behind: %v", err)
			}
		})
	}
}
