//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"fmt"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"sync/atomic"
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
	ext, args, err := prepareMultiplayerPi(boot, home, home, "openai", model)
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

func TestMultiplayerPiAnthropicSearch(t *testing.T) {
	for _, model := range []string{"claude-sonnet-4-6", "claude-fable-5-2"} {
		t.Run(model, func(t *testing.T) { testMultiplayerPiAnthropicSearch(t, model) })
	}
}

func testMultiplayerPiAnthropicSearch(t *testing.T, model string) {
	home, boot := t.TempDir(), t.TempDir()
	socket := filepath.Join(boot, "mp.sock")
	var scopeRefused atomic.Bool
	const sourceURL = "https://source.example/a(b)?x=1&copy;"
	const unsafeURL = "javascript:alert(1)"
	ln, err := net.Listen("unix", socket)
	if err != nil {
		t.Fatal(err)
	}
	srv := &http.Server{Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/models" {
			fmt.Fprintf(w, `{"provider":"anthropic","models":[%q],"default_model":%q}`, model, model)
			return
		}
		var request struct {
			Model     string
			Stream    bool
			Fallbacks json.RawMessage
			Tools     []struct {
				Type, Name string
				Defer      json.RawMessage `json:"defer_loading"`
			}
		}
		if r.Method != "POST" || r.URL.String() != "/v1/messages" || r.Header.Get("x-api-key") != "" || r.Header.Get("Authorization") != "" || json.NewDecoder(r.Body).Decode(&request) != nil || request.Model != model || !request.Stream || len(request.Fallbacks) != 0 {
			t.Error("Pi did not relay the Anthropic streaming search request without credentials")
			http.Error(w, "unexpected request", 400)
			return
		}
		search := false
		for _, tool := range request.Tools {
			if len(tool.Defer) != 0 {
				t.Error("Pi emitted deferred tools the holder cannot accept")
			}
			search = search || tool.Type == "web_search_20250305" && tool.Name == "web_search"
		}
		if !search {
			t.Error("Pi did not request Anthropic hosted search")
		}
		if scopeRefused.Load() {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(400)
			fmt.Fprint(w, `{"type":"error","error":{"type":"invalid_request_error","message":"server_model_key_refused: The server's model key was refused. Ask your administrator."}}`)
			return
		}
		w.Header().Set("Content-Type", "text/event-stream")
		for _, data := range []string{
			fmt.Sprintf(`{"type":"message_start","message":{"id":"msg_test","type":"message","role":"assistant","model":%q,"content":[],"stop_reason":null,"stop_sequence":null,"usage":{"input_tokens":8,"output_tokens":0}}}`, model),
			`{"type":"content_block_start","index":0,"content_block":{"type":"server_tool_use","id":"srvtoolu_test","name":"web_search","input":{}}}`,
			`{"type":"content_block_stop","index":0}`,
			`{"type":"content_block_start","index":1,"content_block":{"type":"text","text":""}}`,
			`{"type":"content_block_delta","index":1,"delta":{"type":"text_delta","text":"synthetic search answer"}}`,
			fmt.Sprintf(`{"type":"content_block_delta","index":1,"delta":{"type":"citations_delta","citation":{"type":"web_search_result_location","url":%q,"title":"UNTRUSTED_TITLE","encrypted_index":"PRIVATE_CITATION_METADATA","cited_text":"UNTRUSTED_QUOTE"}}}`, sourceURL),
			fmt.Sprintf(`{"type":"content_block_delta","index":1,"delta":{"type":"citations_delta","citation":{"type":"web_search_result_location","url":%q}}}`, sourceURL),
			fmt.Sprintf(`{"type":"content_block_delta","index":1,"delta":{"type":"citations_delta","citation":{"type":"web_search_result_location","url":%q}}}`, unsafeURL),
			`{"type":"content_block_stop","index":1}`,
			`{"type":"message_delta","delta":{"stop_reason":"end_turn","stop_sequence":null},"usage":{"output_tokens":4}}`,
			`{"type":"message_stop"}`,
		} {
			var event struct{ Type string }
			_ = json.Unmarshal([]byte(data), &event)
			fmt.Fprintf(w, "event: %s\ndata: %s\n\n", event.Type, data)
		}
	})}
	go func() { _ = srv.Serve(ln) }()
	t.Cleanup(func() { _ = srv.Close(); _ = ln.Close() })
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	if uid := os.Geteuid(); uid > 0 {
		if m, p, problem := resolveMultiplayerModel(ctx, "", uid, socket); m != model || p != "anthropic" || problem != "" {
			t.Fatalf("holder model policy = %q, %q, %q", m, p, problem)
		}
	}
	ext, args, err := prepareMultiplayerPi(boot, home, home, "anthropic", model)
	if err != nil {
		t.Fatal(err)
	}
	// Use the production bootstrap, with only its socket redirected to this
	// test's private listener. The SDK still constructs the real wire request.
	if err := os.Chmod(ext[1], 0600); err != nil {
		t.Fatal(err)
	}
	source := strings.Replace(string(multiplayerBootstrap), "'"+multiplayerSocket+"'", fmt.Sprintf("%q", socket), 1)
	if err := os.WriteFile(ext[1], []byte(source), 0600); err != nil {
		t.Fatal(err)
	}
	cli, err := filepath.Abs("pi-device-test/node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js")
	if err != nil {
		t.Fatal(err)
	}
	base := append(append(append([]string{cli}, ext...), args...), "--thinking", "low")
	printTurn := func(mode ...string) ([]byte, error) {
		argv := append(append(slices.Clone(base), mode...), "--print", "synthetic prompt")
		cmd := exec.CommandContext(ctx, nativeNodePath(t), argv...)
		cmd.Dir = home
		cmd.Env = []string{"HOME=" + home, "PI_CODING_AGENT_DIR=" + boot, "PI_OFFLINE=1", "OH_MULTIPLAYER_MODEL=" + model, "OH_MULTIPLAYER_PROVIDER=anthropic", "PATH=/usr/bin:/bin"}
		return cmd.CombinedOutput()
	}
	sessionPath := filepath.Join(args[slices.Index(args, "--session-dir")+1], "search.jsonl")
	out, err := printTurn("--mode", "json", "--session", sessionPath)
	if err != nil {
		t.Fatalf("Pi did not consume the Anthropic SSE stream: %v %s", err, out)
	}
	var live []historyBlock
	for _, line := range strings.Split(string(out), "\n") {
		var frame struct {
			Type    string
			Message struct {
				Role    string
				Content []historyBlock
			}
		}
		if json.Unmarshal([]byte(line), &frame) == nil && frame.Type == "message_end" && frame.Message.Role == "assistant" {
			live = frame.Message.Content
		}
	}
	checkCitations := func(where string, blocks []historyBlock) {
		t.Helper()
		var textBlocks []string
		for _, block := range blocks {
			if block.Type == "text" {
				textBlocks = append(textBlocks, block.Text)
			}
		}
		const answer = "[1](<https://source.example/a(b)?x=1&amp;copy;>)\n\nsynthetic search answer"
		if !slices.Equal(textBlocks, []string{answer}) {
			t.Errorf("%s: expected one reply with the escaped source link and the answer, got %q", where, textBlocks)
		}
	}
	checkCitations("live", live)
	reopened := readNativeRetaining(sessionPath, os.Geteuid(), func(_ string, project func() historyEntry) (historyEntry, bool) { return project(), true })
	if reopened.state != "readable" {
		t.Fatalf("could not reopen native history: %s", reopened.state)
	}
	var stored []historyBlock
	for _, entry := range reopened.entries {
		if entry.Kind == "assistant" {
			stored = entry.Blocks
		}
	}
	checkCitations("reopened", stored)
	scopeRefused.Store(true)
	out, err = printTurn("--no-session")
	if !strings.Contains(string(out), "server_model_key_refused: The server's model key was refused. Ask your administrator.") {
		t.Fatalf("Pi discarded the refusal from the holder: %v %s", err, out)
	}
}

func TestMultiplayerHistoryIsInNativePiCatalog(t *testing.T) {
	home := t.TempDir()
	boot := t.TempDir()
	cwd := filepath.Join(home, "work")
	_, args, err := prepareMultiplayerPi(boot, home, cwd, "anthropic", "claude-sonnet-4-6")
	if err != nil {
		t.Fatal(err)
	}
	sessionDirIndex := slices.Index(args, "--session-dir")
	if sessionDirIndex < 0 || sessionDirIndex+1 >= len(args) {
		t.Fatalf("no explicit session directory: %v", args)
	}
	path := filepath.Join(args[sessionDirIndex+1], "native.jsonl")
	if !strings.HasPrefix(path, filepath.Join(home, historyRoot)+string(filepath.Separator)) {
		t.Fatal("Pi would not discover multiplayer history during an ordinary resume")
	}
	if err := os.WriteFile(path, []byte(`{"type":"session","version":3,"id":"`+memberConv+`","cwd":"`+cwd+`"}`+"\n"), 0600); err != nil {
		t.Fatal(err)
	}
	sessions, err := nativeSessions(transport.Config{Home: home, UID: os.Geteuid()})
	if err != nil || len(sessions) != 1 || sessions[0].id != memberConv {
		t.Fatalf("Habitat could not find the multiplayer Pi session: %v, %v", sessions, err)
	}
}
