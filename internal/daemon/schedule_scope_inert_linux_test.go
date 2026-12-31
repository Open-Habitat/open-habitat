//go:build linux

package daemon

import (
	"bytes"
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
)

// Exercise the real pinned writer twice with identical inputs and native
// locators. A missing or throwing scope module must not even be imported
// in an ordinary start, prompt, settle, wake or restart. Compare complete
// native files, not a projection that could conceal extra writes.
func TestScheduleScopeInertOnOrdinaryNativeConversation(t *testing.T) {
	native, home := piFixture(t)
	now := "2026-01-03T08:00:00.000Z"
	fixture := filepath.Join(home, "deterministic-native.mjs")
	moduleDir := t.TempDir()
	companion, err := installProcessExtension(moduleDir)
	if err != nil {
		t.Fatal(err)
	}
	module := filepath.Join(moduleDir, "schedule-model-scope.mjs")
	// Only this child uses the deterministic source. Restart reuses the
	// same source, and the real session manager avoids any occupied ID.
	if err := os.WriteFile(fixture, fmt.Appendf(nil, `import crypto from 'node:crypto';
import {syncBuiltinESMExports} from 'node:module';
const RealDate = globalThis.Date;
const epoch = RealDate.parse(%q);
globalThis.Date = class extends RealDate {
  constructor(...args) { super(...(args.length ? args : [epoch])); }
  static now() { return epoch; }
};
Object.defineProperty(globalThis.performance, 'now', { value: () => 0 });
let cursor = 0;
crypto.randomUUID = () => (++cursor).toString(16).padStart(8, '0') + '-0000-4000-8000-000000000000';
syncBuiltinESMExports();
`, now), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := native.credentials(t.Context(), "save", "openai", "sk-"+strings.Repeat("x", 28)); err != nil {
		t.Fatal(err)
	}
	provider := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/v1/chat/completions" {
			t.Errorf("unexpected provider URL: %s", r.URL.Path)
			w.WriteHeader(404)
			return
		}
		w.Header().Set("Content-Type", "text/event-stream")
		fmt.Fprint(w, "data: {\"id\":\"fixture\",\"object\":\"chat.completion.chunk\",\"created\":0,\"model\":\"ordinary\",\"choices\":[{\"index\":0,\"delta\":{\"role\":\"assistant\",\"content\":\"Ordinary fixture reply.\"},\"finish_reason\":null}]}\n\ndata: {\"id\":\"fixture\",\"object\":\"chat.completion.chunk\",\"created\":0,\"model\":\"ordinary\",\"choices\":[{\"index\":0,\"delta\":{},\"finish_reason\":\"stop\"}]}\n\ndata: [DONE]\n\n")
	}))
	defer provider.Close()
	if err := os.MkdirAll(filepath.Join(home, ".pi", "agent"), 0700); err != nil {
		t.Fatal(err)
	}
	models := fmt.Sprintf(`{"providers":{"openai":{"baseUrl":%q,"api":"openai-completions","models":[{"id":"ordinary","name":"Ordinary","reasoning":false}]}}}`, provider.URL+"/v1")
	if err := os.WriteFile(filepath.Join(home, ".pi", "agent", "models.json"), []byte(models), 0600); err != nil {
		t.Fatal(err)
	}
	cwd := filepath.Join(home, "src", "workshop")
	if err := os.MkdirAll(cwd, 0700); err != nil {
		t.Fatal(err)
	}
	ws, err := os.Open(cwd)
	if err != nil {
		t.Fatal(err)
	}
	defer ws.Close()
	id := heldA
	const workspace = "ws_example123"
	cfg := transport.Config{Home: home, UID: os.Geteuid()}
	cli := filepath.Join(filepath.Dir(native.Entry), "bundle", "cli.js")
	processes, err := filepath.Abs("pi-device-test/node_modules/@aliou/pi-processes/extensions/processes/index.ts")
	if err != nil {
		t.Fatal(err)
	}
	owner, err := acquirePiOwnership(home, id)
	if err != nil {
		t.Fatal(err)
	}
	defer owner.release()
	if err := owner.markBrowser(workspace, cwd); err != nil {
		t.Fatal(err)
	}
	launch := func(sessionPath string) *piRPC {
		t.Helper()
		p, err := launchPiRPCSessionWithHolder(nativeNodePath(t), []string{"--import", fixture, cli, "--provider", "openai", "--model", "ordinary", "--thinking", "off", "--extension", processes, "--extension", companion}, home, cwd, []string{"PATH=/usr/bin:/bin", "TZ=UTC"}, owner, ws, sessionPath, workspace, multiplayerLaunch{}, "")
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _ = p.close() })
		if ok, err := p.request("get_state", "", piReadyTimeout); err != nil || !ok {
			t.Fatalf("ordinary launch failed: %v %v", ok, err)
		}
		return p
	}
	settle := func(p *piRPC) {
		t.Helper()
		until := time.After(15 * time.Second)
		for {
			select {
			case event, ok := <-p.events:
				if !ok {
					t.Fatal("ordinary Pi exited before agent_settled")
				}
				if strings.Contains(string(event), `"type":"agent_settled"`) {
					return
				}
			case <-until:
				t.Fatal("ordinary turn did not settle")
			}
		}
	}
	prompt := func(p *piRPC, words string) {
		t.Helper()
		if ok, err := p.request("prompt", words, 15*time.Second); err != nil || !ok {
			t.Fatalf("ordinary prompt: %v %v", ok, err)
		}
		settle(p)
	}
	stop := func(p *piRPC) {
		t.Helper()
		_ = p.close() // close alone deliberately does not reconcile native history
		select {
		case <-p.exited:
		default:
			t.Fatal("ordinary writer not reaped")
		}
		// A Pi stopped this soon after its start can leave the lock of its
		// model list behind (stopping-fresh-pi-orphans-lock). The fixture's
		// clock stands still, so the next Pi would wait for it for ever.
		if err := os.Remove(filepath.Join(home, ".pi", "agent", "models-store.json.lock")); err != nil && !os.IsNotExist(err) {
			t.Fatal(err)
		}
	}
	replay := func() []byte {
		t.Helper()
		p := launch("")
		prompt(p, "Ordinary owner message.")
		var wake struct{ Woken bool }
		ctx, cancel := context.WithTimeout(t.Context(), 5*time.Second)
		err := p.processRequest(ctx, map[string]any{"op": "scheduled_wake", "session_id": id, "generation": p.processGeneration, "wake": map[string]any{
			"id": "wk_0000000000000142", "at": now, "set_at": now, "fired_at": now, "note": "Check the fixture wheel.",
		}}, &wake)
		cancel()
		if err != nil || !wake.Woken {
			t.Fatalf("ordinary wake: %+v %v", wake, err)
		}
		settle(p)
		stop(p)
		sessions, err := nativeSessions(cfg)
		if err != nil || len(sessions) != 1 || sessions[0].id != id {
			t.Fatalf("ordinary history: count=%d error=%v", len(sessions), err)
		}
		path := sessions[0].path
		resumed := launch(path)
		prompt(resumed, "Ordinary owner message after restarting.")
		stop(resumed)
		b, err := os.ReadFile(path)
		if err != nil {
			t.Fatal(err)
		}
		if !bytes.Contains(b, []byte("Ordinary owner message after restarting.")) || !bytes.Contains(b, []byte(scheduledWakeMessageType)) || bytes.Count(b, []byte("Ordinary fixture reply.")) != 3 {
			t.Fatal("ordinary replay did not actually persist all three turns")
		}
		if err := os.Remove(path); err != nil {
			t.Fatal(err)
		}
		return b
	}
	with := replay()
	if err := os.Remove(module); err != nil {
		t.Fatal(err)
	}
	without := replay()
	if err := os.WriteFile(module, []byte("throw new Error('ordinary Pi must never import this module');\n"), 0600); err != nil {
		t.Fatal(err)
	}
	poisoned := replay()
	for _, got := range [][]byte{without, poisoned} {
		if !bytes.Equal(with, got) {
			a, b := bytes.Split(with, []byte("\n")), bytes.Split(got, []byte("\n"))
			for i := 0; i < min(len(a), len(b)); i++ {
				if !bytes.Equal(a[i], b[i]) {
					t.Fatalf("native record %d changed:\n%s\n%s", i+1, a[i], b[i])
				}
			}
			t.Fatalf("native record count changed: %d != %d", len(a), len(b))
		}
	}
}
