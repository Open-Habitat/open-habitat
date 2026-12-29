//go:build linux

package daemon

import (
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestPiCloseKeepsOutputOpenThroughNativeDrain(t *testing.T) {
	home := t.TempDir()
	script := filepath.Join(home, "synthetic-pi.mjs")
	if err := os.WriteFile(script, []byte(`
import { writeFileSync, writeSync } from 'node:fs';
process.once('SIGTERM', () => {
  // Native Pi can emit a final event before settling its credential writes.
  // A closed output pipe throws here and prevents the save below.
  writeSync(1, '{"type":"agent_settled"}\n');
  writeFileSync('drained', 'synthetic replacement was saved');
  process.exit(0);
});
setInterval(() => {}, 1000);
writeSync(1, '{"type":"synthetic_ready"}\n');
`), 0600); err != nil {
		t.Fatal(err)
	}
	p, err := launchPiRPCCommand(nativeNodePath(t), []string{script}, home, home, []string{"PATH=/usr/bin:/bin"}, nil, nil, "")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		select {
		case <-p.exited:
		default:
			_ = p.cmd.Process.Kill()
			<-p.exited
		}
	})
	select {
	case frame := <-p.events:
		if string(frame) != `{"type":"synthetic_ready"}` {
			t.Fatalf("missing startup marker: %s", frame)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("synthetic Pi did not start")
	}
	_ = p.close()
	if _, err := os.Stat(filepath.Join(home, "drained")); err != nil {
		t.Fatalf("the native writer could not drain: %v", err)
	}
}
