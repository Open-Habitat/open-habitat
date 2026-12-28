//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/core"
)

const oldClaude = "claude-opus-5-5"
const newClaude = "claude-opus-5-6"

// Run the real Pi helper and Claude SDK, with one synthetic Claude executable
// for both auth status and the SDK initialization handshake. Files mark calls
// before any artificial wait, so the latency assertion doesn't depend on CPU.
func defaultCheckFixture(t testing.TB) (*PiDevice, func(string, string)) {
	t.Helper()
	if os.Geteuid() == 0 {
		t.Skip("requires an unprivileged UID")
	}
	home, root := t.TempDir(), t.TempDir()
	t.Setenv("HOME", home)
	for _, dir := range []string{".claude", ".pi/agent"} {
		if err := os.MkdirAll(filepath.Join(home, dir), 0700); err != nil {
			t.Fatal(err)
		}
	}
	write := func(name, text string) {
		t.Helper()
		if err := os.WriteFile(filepath.Join(home, name), []byte(text), 0600); err != nil {
			t.Fatal(err)
		}
	}
	write(".claude/.credentials.json", `{"claudeAiOauth":{"accessToken":"SYNTHETIC"}}`)
	write(".fixture-claude-models.json", `[{"value":"opus","resolvedModel":"`+newClaude+`"}]`)
	piModules, err := filepath.Abs("pi-device-test/node_modules")
	if err != nil {
		t.Fatal(err)
	}
	catalog, err := filepath.Abs("pi-device-test/fixtures/claude-catalog.mjs")
	if err != nil {
		t.Fatal(err)
	}
	node, err := exec.LookPath("node")
	if err != nil {
		t.Fatal(err)
	}
	bin := filepath.Join(root, "bin")
	if err := os.Mkdir(bin, 0700); err != nil {
		t.Fatal(err)
	}
	// Use the pinned SDK via a synthetic runtime layout, replacing only Claude.
	anthropic := filepath.Join(root, "node_modules/@anthropic-ai")
	claude := filepath.Join(claudeCodeDir(root), "claude")
	if err := os.MkdirAll(filepath.Dir(claude), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(filepath.Join(piModules, "@anthropic-ai/claude-agent-sdk"), filepath.Join(anthropic, "claude-agent-sdk")); err != nil {
		t.Fatal(err)
	}
	program := fmt.Sprintf(`#!/bin/sh
if [ "$1" = auth ]; then
  echo $$ >> "$HOME/auth.calls"
  if [ -f "$HOME/slow" ]; then sleep 0.6; fi
  while [ -f "$HOME/hold-auth" ]; do sleep 0.02; done
  printf '%%s\n' '{"loggedIn":true,"authMethod":"claude.ai"}'
else
  echo $$ >> "$HOME/sdk.calls"
  if [ -f "$HOME/slow" ]; then sleep 0.35; fi
  while [ -f "$HOME/hold-sdk" ]; do sleep 0.02; done
  exec %q %q "$@"
fi
`, node, catalog)
	if err := os.WriteFile(claude, []byte(program), 0700); err != nil {
		t.Fatal(err)
	}
	mock, err := filepath.Abs("pi-device-test/mock.mjs")
	if err != nil {
		t.Fatal(err)
	}
	wrapper := filepath.Join(bin, "node")
	if err := os.WriteFile(wrapper, fmt.Appendf(nil, "#!/bin/sh\nexec %q --import %q \"$@\"\n", node, mock), 0700); err != nil {
		t.Fatal(err)
	}
	pkg := filepath.Join(piModules, "@earendil-works/pi-coding-agent")
	return &PiDevice{Home: home, Node: wrapper, Entry: filepath.Join(pkg, "dist/index.js"), Manifest: filepath.Join(pkg, "package.json")}, write
}

func defaultCatalogRequest(p *PiDevice, method, body string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, "/api/v1/pi/models", strings.NewReader(body))
	if body != "" {
		r.Header.Set("Content-Type", "application/json")
	}
	w := httptest.NewRecorder()
	servePiModels(w, r, p)
	return w
}

func claudeSettings(model string, managed bool) string {
	provenance := ""
	if managed {
		provenance = fmt.Sprintf(`,"openHabitat":{"defaultModel":{"managed":%q}}`, model)
	}
	return fmt.Sprintf(`{"defaultProvider":"claude-bridge","defaultModel":%q%s}`, model, provenance)
}

func catalogReply(t *testing.T, w *httptest.ResponseRecorder) piModelsResponse {
	t.Helper()
	var result piModelsResponse
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &result) != nil {
		t.Fatalf("catalog response %d: %s", w.Code, w.Body)
	}
	return result
}

func claudeCalls(t testing.TB, p *PiDevice, name string) []string {
	t.Helper()
	data, err := os.ReadFile(filepath.Join(p.Home, name+".calls"))
	if err != nil && !os.IsNotExist(err) {
		t.Fatal(err)
	}
	return strings.Fields(string(data))
}

func awaitDefaultCheck(t *testing.T, ready func() bool) {
	t.Helper()
	for until := time.Now().Add(8 * time.Second); time.Now().Before(until); time.Sleep(15 * time.Millisecond) {
		if ready() {
			return
		}
	}
	t.Fatal("default check did not reach expected state")
}

func TestClaudeDefaultFastReadsAndConditionalActions(t *testing.T) {
	p, write := defaultCheckFixture(t)
	p.defaultChecks = newDefaultChecks(t.Context())
	t.Cleanup(p.defaultChecks.close)
	const settings = ".pi/agent/settings.json"
	get := func() piModelsResponse { return catalogReply(t, defaultCatalogRequest(p, "GET", "")) }
	counts := func(auth, sdk int) {
		t.Helper()
		if a, s := len(claudeCalls(t, p, "auth")), len(claudeCalls(t, p, "sdk")); a != auth || s != sdk {
			t.Fatalf("Claude auth/SDK calls = %d/%d, want %d/%d", a, s, auth, sdk)
		}
	}
	write(settings, claudeSettings(oldClaude, true))
	c := &ConversationController{home: p.Home, runtime: &core.PiRuntimeConfig{Node: p.Node, Entry: p.Entry, Manifest: p.Manifest}}
	start := func() {
		t.Helper()
		if choice, err := c.defaultStartupChoice(t.Context()); err != nil || choice == nil || choice.Model != oldClaude {
			t.Fatalf("start changed or refused the saved default: %+v, %v", choice, err)
		}
	}
	start()
	write(settings, claudeSettings(newClaude, true))
	if result := get(); result.DefaultCheckPending || result.DefaultUpdate != nil {
		t.Fatalf("ordinary catalog scheduled a check: %+v", result)
	}
	counts(0, 0)

	write(settings, claudeSettings(oldClaude, false))
	write("hold-auth", "")
	var tabs sync.WaitGroup
	reads := make(chan *httptest.ResponseRecorder, 5)
	for range cap(reads) {
		tabs.Go(func() { reads <- defaultCatalogRequest(p, "GET", "") })
	}
	tabs.Wait()
	close(reads)
	for w := range reads {
		if result := catalogReply(t, w); !result.DefaultCheckPending || result.DefaultUpdate != nil || *result.DefaultModel != oldClaude {
			t.Fatalf("catalog did not return saved model while auth was blocked: %+v", result)
		}
	}
	awaitDefaultCheck(t, func() bool { return len(claudeCalls(t, p, "auth")) == 1 })
	start()
	counts(1, 0)
	if err := os.Remove(filepath.Join(p.Home, "hold-auth")); err != nil {
		t.Fatal(err)
	}
	var offer *piDefaultUpdate
	awaitDefaultCheck(t, func() bool {
		r := get()
		offer = r.DefaultUpdate
		return !r.DefaultCheckPending && offer != nil
	})
	if offer.Kind != "offer" || offer.To != newClaude {
		t.Fatalf("wrong offer: %+v", offer)
	}
	for range 3 {
		r := get()
		if r.DefaultCheckPending || r.DefaultUpdate == nil || *r.DefaultUpdate != *offer {
			t.Fatalf("cached offer lost: %+v", r)
		}
	}
	counts(1, 1)

	// Accept must trust a fresh subscription check, not the displayed offer.
	write(".fixture-claude-models.json", `[]`)
	accept := defaultCatalogRequest(p, "POST", fmt.Sprintf(`{"default_update":"accept","notice":%q}`, offer.ID))
	if accept.Code != 409 || !strings.Contains(accept.Body.String(), "default_update_stale") {
		t.Fatalf("accepted an unavailable model: %d %s", accept.Code, accept.Body)
	}
	counts(2, 2)
	// Dismiss is conditional on the settings, not dependent on a running
	// provider or a surviving in-memory check (e.g. after daemon restart).
	p.defaultChecks.close()
	dismiss := catalogReply(t, defaultCatalogRequest(p, "POST", fmt.Sprintf(`{"default_update":"dismiss","notice":%q}`, offer.ID)))
	if dismiss.DefaultUpdate != nil || *dismiss.DefaultModel != oldClaude || get().DefaultCheckPending {
		t.Fatalf("dismiss changed the default or left a check pending: %+v", dismiss)
	}
	if again := defaultCatalogRequest(p, "POST", fmt.Sprintf(`{"default_update":"dismiss","notice":%q}`, offer.ID)); again.Code != 409 {
		t.Fatalf("dismiss acknowledged twice: %d %s", again.Code, again.Body)
	}
	counts(2, 2)
}

func TestClaudeDefaultBackgroundUndoAndShutdown(t *testing.T) {
	p, write := defaultCheckFixture(t)
	p.defaultChecks = newDefaultChecks(t.Context())
	t.Cleanup(p.defaultChecks.close)
	const settings = ".pi/agent/settings.json"
	get := func() piModelsResponse { return catalogReply(t, defaultCatalogRequest(p, "GET", "")) }
	write(settings, claudeSettings(oldClaude, true))
	if result := get(); !result.DefaultCheckPending || *result.DefaultModel != oldClaude {
		t.Fatalf("first read waited for the move: %+v", result)
	}
	var moved *piDefaultUpdate
	awaitDefaultCheck(t, func() bool {
		r := get()
		moved = r.DefaultUpdate
		return !r.DefaultCheckPending && moved != nil
	})
	if moved.Kind != "moved" || !moved.CanUndo {
		t.Fatalf("move receipt missing: %+v", moved)
	}
	undo := catalogReply(t, defaultCatalogRequest(p, "POST", fmt.Sprintf(`{"default_update":"undo","notice":%q}`, moved.ID)))
	if *undo.DefaultModel != oldClaude || undo.DefaultManaged || get().DefaultUpdate != nil || len(claudeCalls(t, p, "auth")) != 1 || len(claudeCalls(t, p, "sdk")) != 1 {
		t.Fatalf("undo did not restore the personal choice without provider calls: %+v", undo)
	}
	// A changed login must not reuse the previous result. Stop while its SDK
	// subprocess is outstanding, before it can return a catalog or move.
	write(settings, claudeSettings(oldClaude, true))
	write(".claude/.credentials.json", `{"claudeAiOauth":{"accessToken":"OTHER-SYNTHETIC"}}`)
	write("hold-sdk", "")
	if result := get(); !result.DefaultCheckPending || result.DefaultUpdate != nil {
		t.Fatalf("new login saw the old result: %+v", result)
	}
	var pid int
	awaitDefaultCheck(t, func() bool {
		calls := claudeCalls(t, p, "sdk")
		if len(calls) != 2 {
			return false
		}
		pid, _ = strconv.Atoi(calls[1])
		return pid > 0
	})
	p.defaultChecks.close()
	awaitDefaultCheck(t, func() bool {
		// An orphan may briefly be visible as an exited child until init reaps it.
		data, err := os.ReadFile(fmt.Sprintf("/proc/%d/stat", pid))
		_, state, _ := strings.Cut(string(data), ") ")
		return os.IsNotExist(err) || strings.HasPrefix(state, "Z ") || syscall.Kill(pid, 0) == syscall.ESRCH
	})
	if result := get(); result.DefaultCheckPending || result.DefaultUpdate != nil || *result.DefaultModel != oldClaude || !result.DefaultManaged {
		t.Fatalf("shutdown left a partial default move: %+v", result)
	}
}

func TestClaudeDefaultRereadsSettingsAfterProbe(t *testing.T) {
	p, write := defaultCheckFixture(t)
	p.defaultChecks = newDefaultChecks(t.Context())
	t.Cleanup(p.defaultChecks.close)
	const settings = ".pi/agent/settings.json"
	write(settings, claudeSettings(oldClaude, true))
	write("hold-sdk", "")
	get := func() piModelsResponse { return catalogReply(t, defaultCatalogRequest(p, "GET", "")) }
	if !get().DefaultCheckPending {
		t.Fatal("first read did not start check")
	}
	awaitDefaultCheck(t, func() bool { return len(claudeCalls(t, p, "sdk")) == 1 })
	// The same default just became personal. The locked commit must respect
	// the new ownership, not publish the automatic move it first considered.
	write(settings, claudeSettings(oldClaude, false))
	if err := os.Remove(filepath.Join(p.Home, "hold-sdk")); err != nil {
		t.Fatal(err)
	}
	p.defaultChecks.work.Wait()
	if r := get(); r.DefaultCheckPending || r.DefaultUpdate == nil || r.DefaultUpdate.Kind != "offer" || *r.DefaultModel != oldClaude {
		t.Fatalf("probe overwrote the latest settings: %+v", r)
	}
}

func TestClaudeDefaultUnknownCheckHasOneDelayedRetry(t *testing.T) {
	p, write := defaultCheckFixture(t)
	p.defaultChecks = newDefaultChecks(t.Context())
	t.Cleanup(p.defaultChecks.close)
	write(".pi/agent/settings.json", claudeSettings(oldClaude, true))
	// The child cannot give a native initialization response.
	write(".fixture-claude-models.json", `invalid`)
	get := func() piModelsResponse { return catalogReply(t, defaultCatalogRequest(p, "GET", "")) }
	ready := func(attempts int) bool {
		p.defaultChecks.mu.Lock()
		defer p.defaultChecks.mu.Unlock()
		e := p.defaultChecks.entry
		return e != nil && e.attempts == attempts && !e.running && !e.known
	}
	await := func(attempts int) { awaitDefaultCheck(t, func() bool { return ready(attempts) }) }
	advance := func() {
		p.defaultChecks.mu.Lock()
		p.defaultChecks.entry.retryAt = time.Now().Add(-time.Second)
		p.defaultChecks.mu.Unlock()
	}
	if !get().DefaultCheckPending {
		t.Fatal("first read did not start check")
	}
	await(1)
	if r := get(); r.DefaultCheckPending || r.DefaultUpdate != nil || len(claudeCalls(t, p, "sdk")) != 1 {
		t.Fatalf("an unknown answer retried immediately: %+v", r)
	}
	advance()
	if !get().DefaultCheckPending {
		t.Fatal("eligible read did not start delayed retry")
	}
	await(2)
	advance()
	if r := get(); r.DefaultCheckPending || r.DefaultUpdate != nil || *r.DefaultModel != oldClaude || len(claudeCalls(t, p, "sdk")) != 2 {
		t.Fatalf("retry budget did not stop, or an unknown answer moved the default: %+v", r)
	}
}

func BenchmarkClaudeDefaultCatalog(b *testing.B) {
	for _, model := range []string{newClaude, oldClaude} {
		b.Run(model, func(b *testing.B) {
			p, write := defaultCheckFixture(b)
			p.defaultChecks = newDefaultChecks(context.Background())
			b.Cleanup(p.defaultChecks.close)
			write(".pi/agent/settings.json", claudeSettings(model, false))
			write("slow", "")
			for b.Loop() {
				if w := defaultCatalogRequest(p, "GET", ""); w.Code != 200 {
					b.Fatalf("catalog failed: %d %s", w.Code, w.Body)
				}
			}
			p.defaultChecks.work.Wait() // b.Loop has stopped the read timer.
			b.ReportMetric(float64(len(claudeCalls(b, p, "auth"))), "auth_calls")
			b.ReportMetric(float64(len(claudeCalls(b, p, "sdk"))), "sdk_calls")
		})
	}
}
