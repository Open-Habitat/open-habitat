//go:build linux

package daemon

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// A real Pi extension, not a crafted RPC request: its result records exactly
// what the native editor promise resolves to after the browser-facing POST.
func TestEditorQuestionThroughPinnedPi(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("requires nonroot")
	}
	cli, err := filepath.Abs("pi-device-test/node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(cli); err != nil {
		t.Fatalf("pinned Pi test dependency: %v", err)
	}
	home := t.TempDir()
	cwd := filepath.Join(home, "workspace")
	agentDir := filepath.Join(home, ".pi", "agent")
	for _, dir := range []string{cwd, agentDir} {
		if err := os.MkdirAll(dir, 0700); err != nil {
			t.Fatal(err)
		}
	}
	provider := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		fmt.Fprint(w, `data: {"id":"synthetic","object":"chat.completion.chunk","created":0,"model":"fake","choices":[{"index":0,"delta":{"role":"assistant","content":"Done."},"finish_reason":null}]}`+"\n\n")
		fmt.Fprint(w, `data: {"id":"synthetic","object":"chat.completion.chunk","created":0,"model":"fake","choices":[{"index":0,"delta":{},"finish_reason":"stop"}]}`+"\n\ndata: [DONE]\n\n")
	}))
	defer provider.Close()
	models := fmt.Sprintf(`{"providers":{"fixture":{"baseUrl":%q,"api":"openai-completions","apiKey":"synthetic","models":[{"id":"fake","name":"Fake"}]}}}`, provider.URL+"/v1")
	if err := os.WriteFile(filepath.Join(agentDir, "models.json"), []byte(models), 0600); err != nil {
		t.Fatal(err)
	}
	hook := filepath.Join(home, "editor.mjs")
	if err := os.WriteFile(hook, []byte(`
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
export default (pi) => {
  let turn = 0;
  pi.on('agent_start', async (_event, ctx) => {
    turn++;
    const prefill = turn === 3 ? 'x'.repeat(8191) + '🪶 tail' : 'one\n<em>two</em>';
    const edit = ctx.ui.editor('Edit <plan>', prefill);
    // Pi's editor has no timeout option. A caller can stop awaiting it
    // and finish the turn; the daemon must retire that request at settlement.
    if (turn === 4) {
      const expiry = async () => {
        for (let i = 0; i < 400 && !existsSync(join(ctx.cwd, 'expire')); i++) await sleep(25);
        return 'expired';
      };
      writeFileSync(join(ctx.cwd, 'result.json'), JSON.stringify(await Promise.race([edit, expiry()])));
    } else {
      writeFileSync(join(ctx.cwd, 'result.json'), JSON.stringify((await edit) ?? null));
    }
  });
};
`), 0600); err != nil {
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
	p, err := launchPiRPCCommand(nativeNodePath(t), []string{cli, "--provider", "fixture", "--model", "fake", "--thinking", "off", "--extension", hook}, home, cwd, []string{"PATH=/usr/bin:/bin"}, owner, ws, "ws_example123")
	if err != nil {
		t.Fatal(err)
	}
	defer p.close()
	s := &conversation{id: id, cwd: cwd, rpc: p, state: "idle", commands: map[string]bool{}}
	c := &ConversationController{home: home, sessions: map[string]*conversation{id: s}, journal: newEventJournal()}
	go c.drain(s)

	post := func(requestID, action string, val json.RawMessage, want int) {
		t.Helper()
		body, err := json.Marshal(struct {
			RequestID string          `json:"request_id"`
			Action    string          `json:"action"`
			Value     json.RawMessage `json:"value,omitempty"`
		}{requestID, action, val})
		if err != nil {
			t.Fatal(err)
		}
		req := httptest.NewRequest("POST", AgentConversationsPath+"/"+id+"/question", bytes.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		c.agentConversations(w, req)
		if w.Code != want {
			t.Fatalf("%s: got %d %s, want %d", action, w.Code, w.Body, want)
		}
	}

	var spent string
	for _, tc := range []struct {
		prefill, action, result string
		truncated               bool
	}{
		{"one\n<em>two</em>", "answer", `"changed\nsecond line"`, false},
		{"one\n<em>two</em>", "answer", `""`, false},
		{strings.Repeat("x", 8191), "cancel", "null", true},
		{"one\n<em>two</em>", "expire", `"expired"`, false},
	} {
		resultFile := filepath.Join(cwd, "result.json")
		c.mu.Lock()
		s.settled = false
		c.mu.Unlock()
		if ok, err := p.request("prompt", "Edit this plan", 15*time.Second); err != nil || !ok {
			t.Fatalf("Pi prompt acceptance: %v, %v", ok, err)
		}
		var requestID string
		var question map[string]any
		for deadline := time.Now().Add(10 * time.Second); time.Now().Before(deadline); time.Sleep(10 * time.Millisecond) {
			c.mu.Lock()
			requestID, question = s.questionID, s.question
			c.mu.Unlock()
			if requestID != "" {
				break
			}
		}
		editor, ok := question["editor"].(editorQuestionView)
		if requestID == "" || question["question_kind"] != "editor" || question["prompt"] != "Edit <plan>" || !ok || editor.Prefill != tc.prefill || editor.Truncated != tc.truncated {
			t.Fatalf("unexpected editor question: %v", question)
		}
		if spent != "" {
			post(spent, "answer", json.RawMessage(`"old reply"`), 409)
		}
		post(requestID, "answer", json.RawMessage(`null`), 400)
		if tc.truncated {
			post(requestID, "answer", json.RawMessage(`"incomplete replacement"`), 400)
		}
		if tc.action == "expire" {
			if err := os.WriteFile(filepath.Join(cwd, "expire"), nil, 0600); err != nil {
				t.Fatal(err)
			}
		} else {
			var value json.RawMessage
			if tc.action == "answer" {
				value = json.RawMessage(tc.result)
			}
			post(requestID, tc.action, value, 200)
		}
		settled := false
		for deadline := time.Now().Add(10 * time.Second); time.Now().Before(deadline); time.Sleep(10 * time.Millisecond) {
			c.mu.Lock()
			settled = s.settled && s.question == nil
			c.mu.Unlock()
			if settled {
				break
			}
		}
		if !settled {
			t.Fatal("Pi did not settle with the editor retired")
		}
		if tc.action == "expire" {
			post(requestID, "answer", json.RawMessage(`"too late"`), 409)
		}
		if got, err := os.ReadFile(resultFile); err != nil || string(got) != tc.result {
			t.Fatalf("Pi editor resolved to %q (%v), want %s", got, err, tc.result)
		}
		if err := os.Remove(resultFile); err != nil {
			t.Fatal(err)
		}
		spent = requestID
	}
	_, frames := questionEvents(c)
	if len(frames) != 4 {
		t.Fatalf("got %d question events, want 4", len(frames))
	}
	validateEventFrames(t, frames)
}
