//go:build linux

package daemon

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestPinnedPiDrainsAnAlreadyRotatedRefreshOnClose(t *testing.T) {
	t.Run("ordinary", func(t *testing.T) { testPinnedPiRefreshEnd(t, false, false) })
	t.Run("side", func(t *testing.T) { testPinnedPiRefreshEnd(t, true, false) })
}

func TestPinnedPiHardKillBeforeRefreshReplyHasSameOutcomeForSideAndOrdinary(t *testing.T) {
	t.Run("ordinary", func(t *testing.T) { testPinnedPiRefreshEnd(t, false, true) })
	t.Run("side", func(t *testing.T) { testPinnedPiRefreshEnd(t, true, true) })
}

func testPinnedPiRefreshEnd(t *testing.T, side, hardKill bool) {
	t.Helper()
	cli, err := filepath.Abs("pi-device-test/node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(cli); err != nil {
		t.Fatal("prepare pinned Pi test dependencies first: ", err)
	}
	// The apparent JWT has only a fixture account claim and never leaves the
	// test. The loopback server accepts the refresh token once, then holds the
	// replacement beyond Habitat's former four-second termination deadline.
	accessToken := func(version string) string {
		claim := `{"https://api.openai.com/auth":{"chatgpt_account_id":"fictional-account"},"version":"` + version + `"}`
		return "fixture." + base64.StdEncoding.EncodeToString([]byte(claim)) + ".not-a-signature"
	}
	entered, release := make(chan struct{}), make(chan struct{})
	var once sync.Once
	var calls atomic.Int32
	reply := func() { once.Do(func() { close(release) }) }
	provider := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/token" || r.Method != "POST" || r.ParseForm() != nil || r.Form.Get("refresh_token") != "fixture-once" || calls.Add(1) != 1 {
			http.Error(w, "unexpected synthetic request", 401)
			return
		}
		close(entered)
		<-release
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{"access_token": accessToken("new"), "refresh_token": "fixture-replacement", "expires_in": 3600})
	}))
	defer provider.Close()
	defer reply()
	home := t.TempDir()
	agent := filepath.Join(home, ".pi", "agent")
	if err := os.MkdirAll(agent, 0700); err != nil {
		t.Fatal(err)
	}
	auth := filepath.Join(agent, "auth.json")
	seed := func(expires time.Time) {
		t.Helper()
		data, _ := json.Marshal(map[string]any{"openai-codex": map[string]any{"type": "oauth", "access": accessToken("old"), "refresh": "fixture-once", "expires": expires.UnixMilli(), "accountId": "fictional-account"}})
		if err := os.WriteFile(auth+".fixture", data, 0600); err != nil {
			t.Fatal(err)
		}
		if err := os.Rename(auth+".fixture", auth); err != nil {
			t.Fatal(err)
		}
	}
	seed(time.Now().Add(time.Hour))
	if err := os.WriteFile(filepath.Join(agent, "settings.json"), []byte(`{"transport":"sse"}`), 0600); err != nil {
		t.Fatal(err)
	}
	stub := filepath.Join(home, "stub-provider.mjs")
	if err := os.WriteFile(stub, []byte(fmt.Sprintf(`
export default function installStubProvider() {
  // Run after Pi's first HTTP dispatcher setup, which replaces global fetch.
  const fetchLocal = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.origin === 'https://auth.openai.com' && url.pathname === '/oauth/token') return fetchLocal(%q, init);
    return Promise.resolve(new Response('synthetic endpoint unavailable', {status: 400}));
  };
}
`, provider.URL+"/token")), 0600); err != nil {
		t.Fatal(err)
	}
	args := []string{cli, "--provider", "openai-codex", "--model", "gpt-5.5", "--no-extensions", "--extension", stub, "--no-mcp", "--no-context-files"}
	var owner *piOwnership
	var workspace *os.File
	workspaceID := ""
	if side {
		id, _ := uuid()
		owner, err = acquirePiOwnership(home, id)
		if err != nil {
			t.Fatal(err)
		}
		defer owner.release()
		workspaceID = "ws_example123"
		if err := owner.markBrowser(workspaceID, home); err != nil {
			t.Fatal(err)
		}
		workspace, err = os.Open(home)
		if err != nil {
			t.Fatal(err)
		}
		defer workspace.Close()
		companion, err := installProcessExtension(t.TempDir())
		if err != nil {
			t.Fatal(err)
		}
		args = append(args, "--extension", companion)
	} else {
		args = append(args, "--no-session")
	}
	p, err := launchPiRPCCommand(nativeNodePath(t), args, home, home,
		[]string{"PATH=/usr/bin:/bin", "PI_OFFLINE=1", "TMPDIR=" + home, "HTTP_PROXY=http://127.0.0.1:9", "HTTPS_PROXY=http://127.0.0.1:9", "NO_PROXY=127.0.0.1"}, owner, workspace, workspaceID)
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
	if ok, err := p.request("get_state", "", 8*time.Second); !ok || err != nil {
		t.Fatalf("pinned Pi did not start: %v %v", ok, err)
	}
	seed(time.Now().Add(-time.Minute))
	if side {
		ctx, cancel := context.WithTimeout(context.Background(), 12*time.Second)
		defer cancel()
		go func() {
			_ = p.processRequest(ctx, map[string]string{
				"op": "side_answer", "session_id": owner.id, "generation": p.processGeneration, "question": "Synthetic side refresh test",
			}, nil)
		}()
	} else if ok, err := p.request("prompt", "Synthetic refresh test", 8*time.Second); !ok || err != nil {
		t.Fatalf("fixture prompt was not accepted: %v %v", ok, err)
	}
	select {
	case <-entered:
	case <-time.After(5 * time.Second):
		t.Fatal("pinned Pi did not reach the one-use refresh endpoint")
	}
	if hardKill {
		if err := p.cmd.Process.Kill(); err != nil {
			t.Fatal(err)
		}
		select {
		case <-p.exited:
		case <-time.After(5 * time.Second):
			t.Fatal("fixture Pi was not reaped after SIGKILL")
		}
		// The provider spent the old token, but the client never received its
		// replacement. Neither ingress can recover it; both retain the same
		// complete old store without truncation or a temporary side credential.
		assertPinnedFixtureRefresh(t, auth, "fixture-once", calls.Load())
		return
	}
	first, second := make(chan struct{}), make(chan struct{})
	go func() { _ = p.closeForArchive(); close(first) }()
	select {
	case <-p.stoppingOutput:
	case <-time.After(6 * time.Second):
		t.Fatal("Pi close did not start")
	}
	go func() { _ = p.close(); close(second) }()
	select {
	case <-p.exited:
		t.Fatal("Pi exited before the already-rotated token could be saved")
	case <-time.After(4200 * time.Millisecond):
	}
	reply()
	for _, done := range []<-chan struct{}{first, second} {
		select {
		case <-done:
		case <-time.After(7 * time.Second):
			t.Fatal("Pi did not finish its native shutdown")
		}
	}
	assertPinnedFixtureRefresh(t, auth, "fixture-replacement", calls.Load())
}

func assertPinnedFixtureRefresh(t *testing.T, auth, want string, calls int32) {
	t.Helper()
	data, err := os.ReadFile(auth)
	if err != nil {
		t.Fatal(err)
	}
	var stored map[string]struct{ Refresh string }
	if json.Unmarshal(data, &stored) != nil || stored["openai-codex"].Refresh != want || calls != 1 {
		t.Fatal("one-use refresh was not saved to the canonical fixture store")
	}
}
