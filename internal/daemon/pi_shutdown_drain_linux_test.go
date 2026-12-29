//go:build linux

package daemon

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"sync"
	"testing"
	"time"
)

func TestPiCloseKeepsOutputOpenThroughNativeDrain(t *testing.T) {
	arrived, release := make(chan struct{}), make(chan struct{})
	var once sync.Once
	finish := func() { once.Do(func() { close(release) }) }
	provider := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		close(arrived)
		<-release
		w.WriteHeader(http.StatusNoContent)
	}))
	defer provider.Close()
	defer finish()
	home := t.TempDir()
	script := filepath.Join(home, "synthetic-pi.mjs")
	if err := os.WriteFile(script, []byte(`
import { writeFileSync, writeSync } from 'node:fs';
let draining = false;
process.on('SIGTERM', async () => {
  // The pinned RPC mode treats repeated termination as forced exit.
  if (draining) process.exit(93);
  draining = true;
  // Native Pi can emit a final event before settling its credential writes.
  // A closed output pipe throws here and prevents the save below.
  writeSync(1, '{"type":"agent_settled"}\n');
  const reply = await fetch(process.env.FIXTURE_REFRESH);
  if (!reply.ok) process.exit(94);
  writeFileSync('drained', 'synthetic replacement was saved');
  process.exit(0);
});
setInterval(() => {}, 1000);
writeSync(1, '{"type":"synthetic_ready"}\n');
`), 0600); err != nil {
		t.Fatal(err)
	}
	p, err := launchPiRPCCommand(nativeNodePath(t), []string{script}, home, home, []string{"PATH=/usr/bin:/bin", "FIXTURE_REFRESH=" + provider.URL}, nil, nil, "")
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
	first, second := make(chan struct{}), make(chan struct{})
	go func() { _ = p.closeForArchive(); close(first) }()
	select {
	case <-arrived:
	case <-time.After(5 * time.Second):
		t.Fatal("first close did not let Pi reach its drain")
	}
	go func() { _ = p.close(); close(second) }()
	select {
	case <-second:
		t.Fatal("the concurrent close ended Pi before its drain finished")
	case <-time.After(150 * time.Millisecond):
	}
	finish()
	for _, done := range []<-chan struct{}{first, second} {
		select {
		case <-done:
		case <-time.After(5 * time.Second):
			t.Fatal("close did not finish after releasing the native drain")
		}
	}
	if _, err := os.Stat(filepath.Join(home, "drained")); err != nil {
		t.Fatalf("the native writer could not drain: %v", err)
	}
}
