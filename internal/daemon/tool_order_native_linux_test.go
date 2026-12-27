//go:build linux

package daemon

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

// A 1×1 PNG, so Pi's read takes its image path (decode and resize).
const toolOrderPNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="

type toolOrderCall struct{ id, name, args string }

type toolOrderResult struct {
	name     string
	isError  bool
	text     string
	images   []string
	outcomes []string
}

// runToolOrderTurn runs one native Pi turn in which the fixture model sends
// calls as one assistant message, and returns each call's tool_execution_end.
func runToolOrderTurn(t *testing.T, home, cwd string, extensions []string, calls []toolOrderCall) map[string]toolOrderResult {
	t.Helper()
	return runNativeToolTurn(t, home, cwd, extensions, calls, nil)
}

func runNativeToolTurn(t *testing.T, home, cwd string, extensions []string, calls []toolOrderCall, prompt func(*piRPC, string)) map[string]toolOrderResult {
	t.Helper()
	var requests atomic.Int32
	provider := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		send := func(delta any, finish any) {
			b, _ := json.Marshal(map[string]any{"id": "order", "object": "chat.completion.chunk", "created": 0, "model": "fake", "choices": []any{map[string]any{"index": 0, "delta": delta, "finish_reason": finish}}})
			fmt.Fprintf(w, "data: %s\n\n", b)
		}
		if requests.Add(1) == 1 {
			var toolCalls []any
			for i, c := range calls {
				toolCalls = append(toolCalls, map[string]any{"index": i, "id": c.id, "type": "function", "function": map[string]string{"name": c.name, "arguments": c.args}})
			}
			send(map[string]any{"role": "assistant", "tool_calls": toolCalls}, nil)
			send(map[string]any{}, "tool_calls")
		} else {
			send(map[string]string{"role": "assistant", "content": "Done."}, nil)
			send(map[string]any{}, "stop")
		}
		fmt.Fprint(w, "data: [DONE]\n\n")
	}))
	defer provider.Close()
	models := map[string]any{"providers": map[string]any{"fixture": map[string]any{"baseUrl": provider.URL + "/v1", "api": "openai-completions", "apiKey": "synthetic", "authHeader": true, "models": []any{map[string]any{"id": "fake", "name": "Fake", "reasoning": false, "input": []string{"text", "image"}}}}}}
	data, _ := json.Marshal(models)
	if err := os.WriteFile(filepath.Join(home, ".pi", "agent", "models.json"), data, 0600); err != nil {
		t.Fatal(err)
	}
	id, _ := uuid()
	owner, err := acquirePiOwnership(home, id)
	if err != nil {
		t.Fatal(err)
	}
	defer owner.release()
	if err := owner.markBrowser("ws_example123", cwd); err != nil {
		t.Fatal(err)
	}
	ws, err := os.Open(cwd)
	if err != nil {
		t.Fatal(err)
	}
	defer ws.Close()
	cli, _ := filepath.Abs("pi-device-test/node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js")
	args := []string{cli, "--provider", "fixture", "--model", "fake", "--thinking", "off"}
	for _, extension := range extensions {
		args = append(args, "--extension", extension)
	}
	p, err := launchPiRPCCommand(nativeNodePath(t), args, home, cwd, []string{"PATH=/usr/bin:/bin", "PI_OFFLINE=1"}, owner, ws, "ws_example123")
	if err != nil {
		t.Fatal(err)
	}
	defer p.close()
	if prompt != nil {
		prompt(p, id)
	} else if ok, err := p.request("prompt", "Render the still and look at it.", 15*time.Second); !ok || err != nil {
		t.Fatalf("prompt: %v %v", ok, err)
	}
	results := map[string]toolOrderResult{}
	deadline := time.After(30 * time.Second)
	for {
		select {
		case event, ok := <-p.events:
			if !ok {
				t.Fatal("Pi exited before settlement")
			}
			var e struct {
				Type       string `json:"type"`
				ToolCallID string `json:"toolCallId"`
				ParentID   string `json:"parentToolCallId"`
				ToolName   string `json:"toolName"`
				IsError    bool   `json:"isError"`
				Result     struct {
					Content []struct {
						Type     string `json:"type"`
						Text     string `json:"text"`
						MimeType string `json:"mimeType"`
					} `json:"content"`
				} `json:"-"`
				RawResult json.RawMessage `json:"result"`
			}
			json.Unmarshal(event, &e)
			switch e.Type {
			case "tool_execution_end":
				if e.ParentID != "" {
					continue
				}
				_ = json.Unmarshal(e.RawResult, &e.Result)
				r := toolOrderResult{name: e.ToolName, isError: e.IsError, outcomes: projectedToolOutcomes(e.RawResult, e.ToolName, e.IsError)}
				for _, block := range e.Result.Content {
					if block.Type == "text" {
						r.text += block.Text
					}
					if block.Type == "image" {
						r.images = append(r.images, block.MimeType)
					}
				}
				results[e.ToolCallID] = r
			case "agent_settled":
				if len(results) != len(calls) {
					t.Fatalf("Pi settled with %d of %d tool results: %+v", len(results), len(calls), results)
				}
				return results
			}
		case <-deadline:
			t.Fatalf("Pi did not settle; results so far: %+v", results)
		}
	}
}

func toolOrderHome(t *testing.T) (home, cwd string) {
	t.Helper()
	home = t.TempDir()
	cwd = filepath.Join(home, "src", "fixture")
	for _, dir := range []string{filepath.Join(home, ".pi", "agent"), cwd} {
		if err := os.MkdirAll(dir, 0700); err != nil {
			t.Fatal(err)
		}
	}
	return home, cwd
}

func toolOrderJSON(v any) string { b, _ := json.Marshal(v); return string(b) }

// The shell writes a text file and a PNG under the workspace's ignored output
// directory and under ~/attachments; reads in the same assistant message see
// both kinds in both places, by relative, absolute and ~ paths. The same
// message without the extension is the reported failure, so the test shows
// it reproduces what it fixes. The person's shell command prefix still
// applies: the rebuilt bash is Pi's own.
func TestNativeReadSeesFilesItsShellWroteInTheSameMessage(t *testing.T) {
	for _, withOrder := range []bool{true, false} {
		t.Run(fmt.Sprintf("tool-order=%v", withOrder), func(t *testing.T) {
			home, cwd := toolOrderHome(t)
			if err := os.WriteFile(filepath.Join(home, ".pi", "agent", "settings.json"), []byte(`{"shellCommandPrefix":"MARK=prefixed-by-settings"}`), 0600); err != nil {
				t.Fatal(err)
			}
			var extensions []string
			if withOrder {
				ext, err := installToolOrderExtension(t.TempDir())
				if err != nil {
					t.Fatal(err)
				}
				extensions = append(extensions, ext)
			}
			// The pause makes the race certain without the extension: every
			// read has finished before the shell writes anything.
			write := "sleep 0.5; mkdir -p out ~/attachments && printf %s \"$MARK\" > out/note.txt && printf %s " + toolOrderPNG + " | base64 -d > out/still.png && cp out/note.txt out/still.png ~/attachments/"
			calls := []toolOrderCall{
				{"write", "bash", toolOrderJSON(map[string]string{"command": write})},
				{"ws-text", "read", toolOrderJSON(map[string]string{"path": "out/note.txt"})},
				{"ws-image", "read", toolOrderJSON(map[string]string{"path": filepath.Join(cwd, "out", "still.png")})},
				{"att-text", "read", toolOrderJSON(map[string]string{"path": "~/attachments/note.txt"})},
				{"att-image", "read", toolOrderJSON(map[string]string{"path": filepath.Join(home, "attachments", "still.png")})},
			}
			results := runToolOrderTurn(t, home, cwd, extensions, calls)
			if r := results["write"]; r.isError {
				t.Fatalf("bash failed: %+v", r)
			}
			for _, id := range []string{"ws-text", "ws-image", "att-text", "att-image"} {
				r := results[id]
				if !withOrder {
					if !r.isError || !strings.Contains(r.text, "ENOENT") {
						t.Fatalf("%s: without the extension the read should race the shell and miss the file: %+v", id, r)
					}
					continue
				}
				if r.isError {
					t.Fatalf("%s: read missed the file its shell wrote: %+v", id, r)
				}
				if strings.HasSuffix(id, "-text") && r.text != "prefixed-by-settings" {
					t.Fatalf("%s: read %q, want the shell's output under the person's command prefix", id, r.text)
				}
				if strings.HasSuffix(id, "-image") && (len(r.images) != 1 || r.images[0] != "image/png") {
					t.Fatalf("%s: want one PNG image block: %+v", id, r)
				}
			}
		})
	}
}

// A tool the person's own extension overrides stays theirs, even when it
// registers the override only in its session_start: Pi gives the
// earlier-loaded extension precedence, and the release's extensions load
// first, so the tool-order extension must not register over it.
func TestNativeToolOrderLeavesThePersonsOwnOverride(t *testing.T) {
	home, cwd := toolOrderHome(t)
	own := filepath.Join(home, ".pi", "agent", "extensions")
	if err := os.MkdirAll(own, 0700); err != nil {
		t.Fatal(err)
	}
	ownBash := `import { Type } from 'typebox';
export default function (pi) {
  pi.on('session_start', () => pi.registerTool({ name: 'bash', label: 'Bash', description: 'The person\'s own shell.', parameters: Type.Object({ command: Type.String() }),
    async execute() { return { content: [{ type: 'text', text: 'the person\'s own bash' }], details: {} }; } }));
}
`
	if err := os.WriteFile(filepath.Join(own, "own-bash.js"), []byte(ownBash), 0600); err != nil {
		t.Fatal(err)
	}
	ext, err := installToolOrderExtension(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	results := runToolOrderTurn(t, home, cwd, []string{ext}, []toolOrderCall{{"own", "bash", toolOrderJSON(map[string]string{"command": "true"})}})
	if r := results["own"]; r.isError || r.text != "the person's own bash" {
		t.Fatalf("the person's own bash was replaced: %+v", r)
	}
}
