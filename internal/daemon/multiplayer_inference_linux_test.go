//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/transport"
)

func TestExplicitMultiplayerStartRefusesWithoutServerPolicy(t *testing.T) {
	c, _ := archiveQueueFixture(t, nil)
	c.runtime = &core.PiRuntimeConfig{Node: "/bin/false"}
	if err := savePreferences(c.home, accountPreferences{Engine: "codemirror6", Experimental: map[string]bool{MultiplayerFeature: true}}); err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		fields, want string
		code         int
	}{
		{`"multiplayer":true`, multiplayerUnavailable, 503},
		{`"multiplayer":true,"provider":"openai-codex"`, "invalid_request", 400},
	} {
		r := httptest.NewRequest("POST", "http://unix/api/v1/conversations", strings.NewReader(`{"workspace_id":"ws_12345678",`+tc.fields+`}`))
		r.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		c.create(w, r)
		if w.Code != tc.code || !strings.Contains(w.Body.String(), `"code":"`+tc.want+`"`) || len(c.sessions) != 0 {
			t.Fatalf("unexpected start result: %d %s", w.Code, w.Body.String())
		}
	}
}

func TestMultiplayerPiUsesTopLevelToolsAndReasoning(t *testing.T) {
	home := t.TempDir()
	boot := t.TempDir()
	const model = "gpt-6-astra"
	ext, args, err := prepareMultiplayerPi(boot, home, home, model)
	if err != nil {
		t.Fatal(err)
	}
	// Observe the actual locked Pi request before it reaches the transport.
	// The replacement never performs network I/O or runs a tool.
	const capture = `import {writeFileSync} from 'node:fs';
export default function () {
  globalThis.fetch = async (input, init) => {
    const request = new Request(input, init);
    writeFileSync(process.env.CAPTURE, await request.text());
    return new Response('synthetic stop', {status: 400});
  };
}`
	if err := os.Chmod(ext[1], 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(ext[1], []byte(capture), 0600); err != nil {
		t.Fatal(err)
	}
	cli, err := filepath.Abs("pi-device-test/node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js")
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	path := filepath.Join(boot, "request.json")
	argv := append(append(append([]string{cli}, ext...), args...), "--no-session", "--thinking", "low", "--print", "synthetic prompt")
	cmd := exec.CommandContext(ctx, nativeNodePath(t), argv...)
	cmd.Dir = home
	cmd.Env = []string{"HOME=" + home, "PI_CODING_AGENT_DIR=" + boot, "PI_OFFLINE=1", "CAPTURE=" + path, "PATH=/usr/bin:/bin"}
	out, runErr := cmd.CombinedOutput()
	wire, err := os.ReadFile(path)
	if err != nil || ctx.Err() != nil {
		t.Fatalf("Pi emitted no request: %v %v %s", err, runErr, out)
	}
	var request struct {
		Model     string
		Tools     []struct{ Type string }
		Input     []struct{ Type string }
		Reasoning struct{ Effort string }
	}
	if err := json.Unmarshal(wire, &request); err != nil {
		t.Fatal(err)
	}
	if request.Model != model || len(request.Tools) == 0 || request.Reasoning.Effort != "low" {
		t.Fatalf("Pi did not emit top-level tools and effort: %s", wire)
	}
	for _, tool := range request.Tools {
		if tool.Type != "function" {
			t.Fatalf("Pi emitted a non-function tool: %s", tool.Type)
		}
	}
	for _, item := range request.Input {
		if item.Type == "additional_tools" || item.Type == "configuration_update" {
			t.Fatalf("Pi used an unsupported item: %s", item.Type)
		}
	}
}

func TestMultiplayerHistoryIsOutsideNativePiResumeAndCannotFallBack(t *testing.T) {
	home := t.TempDir()
	boot := t.TempDir()
	cwd := filepath.Join(home, "work")
	_, args, err := prepareMultiplayerPi(boot, home, cwd, "gpt-example")
	if err != nil {
		t.Fatal(err)
	}
	sessionDirIndex := slices.Index(args, "--session-dir")
	if sessionDirIndex < 0 || sessionDirIndex+1 >= len(args) {
		t.Fatalf("no explicit session directory: %v", args)
	}
	path := filepath.Join(args[sessionDirIndex+1], "native.jsonl")
	if strings.HasPrefix(path, filepath.Join(home, historyRoot)+string(filepath.Separator)) {
		t.Fatal("Pi would discover multiplayer history during an ordinary resume")
	}
	if err := os.WriteFile(path, []byte(`{"type":"session","version":3,"id":"`+memberConv+`","cwd":"`+cwd+`"}`+"\n"), 0600); err != nil {
		t.Fatal(err)
	}
	sessions, err := nativeSessions(transport.Config{Home: home, UID: os.Geteuid()})
	if err != nil || len(sessions) != 1 || sessions[0].id != memberConv {
		t.Fatalf("Habitat could not find the isolated Pi session: %v, %v", sessions, err)
	}
	owner, err := acquirePiOwnership(home, memberConv)
	if err != nil {
		t.Fatal(err)
	}
	defer owner.release()
	_, err = launchPiRPCSession("/bin/false", nil, home, cwd, nil, owner, nil, path, "ws_example123")
	if err == nil || !strings.Contains(err.Error(), "does not match its inference binding") {
		t.Fatalf("lost binding did not refuse before launching a child: %v", err)
	}
}
