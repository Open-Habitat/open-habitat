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
  pi.registerCommand('fixture-held', {
    handler: async (_args, ctx) => writeFileSync(join(ctx.cwd, 'held'), 'delivered'),
  });
  pi.registerCommand('fixture-dialog', {
    handler: async (kind, ctx) => {
      let answer;
      if (kind === 'editor') answer = await ctx.ui.editor('Edit plan', 'original');
      if (kind === 'select') answer = await ctx.ui.select('Choose', ['one', 'two']);
      if (kind === 'confirm') answer = await ctx.ui.confirm('Continue?', 'Proceed');
      writeFileSync(join(ctx.cwd, 'result.json'), JSON.stringify(answer ?? null));
    },
  });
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

	post := func(t *testing.T, requestID, action string, val json.RawMessage, want int) {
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
			post(t, spent, "answer", json.RawMessage(`"old reply"`), 409)
		}
		post(t, requestID, "answer", json.RawMessage(`null`), 400)
		if tc.truncated {
			post(t, requestID, "answer", json.RawMessage(`"incomplete replacement"`), 400)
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
			post(t, requestID, tc.action, value, 200)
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
			post(t, requestID, "answer", json.RawMessage(`"too late"`), 409)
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

	for _, tc := range []struct {
		kind, action, value, result string
		waitPastReceipt             bool
	}{
		{"editor", "answer", `"changed\nsecond line"`, `"changed\nsecond line"`, true},
		{"select", "answer", `"two"`, `"two"`, false},
		{"confirm", "answer", `true`, `true`, false},
		{"editor", "cancel", "", `null`, false},
	} {
		t.Run("slash/"+tc.kind+"/"+tc.action, func(t *testing.T) {
			commandID, _ := uuid()
			ids := []string{commandID}
			c.mu.Lock()
			c.beginPrompt(s, "send", ids)
			c.mu.Unlock()
			finished := make(chan struct{})
			go func() {
				defer close(finished)
				c.finishPrompt(s, "send", ids, "/fixture-dialog "+tc.kind, nil, "idle", false, nil)
			}()
			var requestID string
			for deadline := time.Now().Add(10 * time.Second); time.Now().Before(deadline); time.Sleep(10 * time.Millisecond) {
				c.mu.Lock()
				requestID = s.questionID
				questionKind := s.questionKind
				c.mu.Unlock()
				if requestID != "" {
					if questionKind != tc.kind {
						t.Fatalf("question kind %s, want %s", questionKind, tc.kind)
					}
					break
				}
			}
			if requestID == "" {
				t.Fatal("slash command did not ask a question")
			}
			if tc.waitPastReceipt {
				select {
				case <-finished:
					t.Fatal("prompt finished while the handler was still awaiting its editor")
				case <-time.After(promptRequestTimeout(nil) + 100*time.Millisecond):
				}
			}
			var heldID string
			if tc.action == "cancel" {
				// Model a message already held behind the pending command.
				// There is no agent_settled event to trigger its dispatch.
				heldID, _ = uuid()
				c.mu.Lock()
				s.held = append(s.held, heldMessage{id: heldID, text: "/fixture-held"})
				c.mu.Unlock()
			}
			post(t, spent, "answer", json.RawMessage(`"old reply"`), 409)
			post(t, requestID, tc.action, json.RawMessage(tc.value), 200)
			select {
			case <-finished:
			case <-time.After(5 * time.Second):
				t.Fatal("no correlated prompt receipt after the answer")
			}
			if heldID != "" {
				var heldAck string
				for deadline := time.Now().Add(5 * time.Second); time.Now().Before(deadline); time.Sleep(10 * time.Millisecond) {
					c.mu.Lock()
					heldAck = s.receipts[heldID]
					c.mu.Unlock()
					if heldAck == "accepted" {
						break
					}
				}
				if heldAck != "accepted" {
					t.Fatalf("held slash command was not delivered: %s", heldAck)
				}
				if got, err := os.ReadFile(filepath.Join(cwd, "held")); err != nil || string(got) != "delivered" {
					t.Fatalf("held slash command result: %q, %v", got, err)
				}
			}
			c.mu.Lock()
			ack, state := s.receipts[commandID], s.state
			c.mu.Unlock()
			if ack != "accepted" || state != "idle" {
				t.Fatalf("completed slash command: ack=%s state=%s", ack, state)
			}
			post(t, requestID, tc.action, json.RawMessage(tc.value), 409)
			resultFile := filepath.Join(cwd, "result.json")
			if got, err := os.ReadFile(resultFile); err != nil || string(got) != tc.result {
				t.Fatalf("Pi dialog resolved to %q (%v), want %s", got, err, tc.result)
			}
			if err := os.Remove(resultFile); err != nil {
				t.Fatal(err)
			}
			spent = requestID
		})
	}
}
