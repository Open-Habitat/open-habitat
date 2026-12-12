//go:build linux

package daemon

import (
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

func TestStopDialogThroughPinnedPi(t *testing.T) {
	for _, scenario := range []string{"owner", "participant", "deferred native turn"} {
		t.Run(scenario, func(t *testing.T) {
			deferred := scenario == "deferred native turn"
			c, guest, header := joinedGuest(t)
			id := memberConv
			if _, ok := c.joinMember(id, ville); !ok {
				t.Fatal("join failed")
			}
			cwd, _, err := c.shareableConversation(id)
			if err != nil {
				t.Fatal(err)
			}
			var modelCalls atomic.Int32
			provider := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
				modelCalls.Add(1)
				w.Header().Set("Content-Type", "text/event-stream")
				fmt.Fprint(w, `data: {"id":"synthetic","object":"chat.completion.chunk","created":0,"model":"fake","choices":[{"index":0,"delta":{"role":"assistant","content":"Done."},"finish_reason":null}]}`+"\n\n")
				fmt.Fprint(w, `data: {"id":"synthetic","object":"chat.completion.chunk","created":0,"model":"fake","choices":[{"index":0,"delta":{},"finish_reason":"stop"}]}`+"\n\ndata: [DONE]\n\n")
			}))
			defer provider.Close()
			models := fmt.Sprintf(`{"providers":{"fixture":{"baseUrl":%q,"api":"openai-completions","apiKey":"synthetic","models":[{"id":"fake","name":"Fake"}]}}}`, provider.URL+"/v1")
			if err := os.WriteFile(filepath.Join(c.home, ".pi", "agent", "models.json"), []byte(models), 0600); err != nil {
				t.Fatal(err)
			}
			hook := filepath.Join(c.home, "stop-dialog.mjs")
			if err := os.WriteFile(hook, fmt.Appendf(nil, `
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
export default (pi) => {
  const deferred = %t;
  let turn = 0;
  pi.on('agent_settled', (event) => {
    if (deferred && turn === 1 && event.aborted) pi.sendUserMessage('Native follow-on');
  });
  pi.on('agent_start', async (_event, ctx) => {
    turn++;
    if (deferred && turn === 2) {
      const answer = await ctx.ui.input('Follow-on question');
      writeFileSync(join(ctx.cwd, 'follow-on-answer'), JSON.stringify(answer ?? null));
    }
    if (turn !== 1) return;
    const [edit, confirmed] = await Promise.all([
      ctx.ui.editor('Edit plan', 'original'),
      ctx.ui.confirm('Continue?', 'Confirm next step'),
    ]);
    const choice = await ctx.ui.select('Choose next step', ['one', 'two']);
    writeFileSync(join(ctx.cwd, 'dialog-result'), JSON.stringify([edit, confirmed, choice]));
  });
};
`, deferred), 0600); err != nil {
				t.Fatal(err)
			}
			cli, err := filepath.Abs("pi-device-test/node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js")
			if err != nil {
				t.Fatal(err)
			}
			// Use the shared history fixture for route authorization and a real
			// Pi subprocess for turn control, without writing over that history.
			p, err := launchPiRPCCommand(nativeNodePath(t), []string{cli, "--no-session", "--provider", "fixture", "--model", "fake", "--thinking", "off", "--extension", hook}, c.home, cwd, []string{"PATH=/usr/bin:/bin"}, nil, nil, "")
			if err != nil {
				t.Fatal(err)
			}
			s := &conversation{id: id, cwd: cwd, rpc: p, state: "idle", commands: map[string]bool{}}
			c.mu.Lock()
			c.sessions[id] = s
			c.mu.Unlock()
			drained := make(chan struct{})
			go func() { defer close(drained); c.drain(s) }()
			defer func() { _ = p.close(); <-drained }()
			waitFor := func(description string, ready func() bool) {
				t.Helper()
				deadline := time.Now().Add(5 * time.Second)
				for {
					c.mu.Lock()
					ok := ready()
					c.mu.Unlock()
					if ok {
						return
					}
					if time.Now().After(deadline) {
						t.Fatalf("timed out waiting for %s", description)
					}
					time.Sleep(10 * time.Millisecond)
				}
			}
			ownerRoute := http.HandlerFunc(c.agentConversations)
			ownerBase, guestBase := AgentConversationsPath+"/"+id, "/guest/v1/conversations/"+id
			prompt := func(text string) string {
				t.Helper()
				cmd, _ := uuid()
				body := fmt.Sprintf(`{"command_id":%q,"message":%q}`, cmd, text)
				if code, reply := guestDo(t, ownerRoute, "POST", ownerBase+"/send", body, ""); code != 200 {
					t.Fatalf("send: %d %s", code, reply)
				}
				return cmd
			}
			promptID := prompt("Start the blocked turn")
			var requestID string
			waitFor("the editor and queued confirmation", func() bool {
				requestID = s.questionID
				return s.state == "accepted" && s.questionKind == "editor" && requestID != "" && len(s.queuedQuestions) == 1
			})
			ownerStatus, beforeStop := guestDo(t, ownerRoute, "GET", ownerBase+"/status", "", "")
			answer := fmt.Sprintf(`{"request_id":%q,"action":"answer","value":"not the owner's answer"}`, requestID)
			if code, body := guestDo(t, guest, "POST", guestBase+"/question", answer, header); code != 404 {
				t.Fatalf("guest answer: %d %s", code, body)
			}
			commandID, _ := uuid()
			h, path, body, participant := ownerRoute.ServeHTTP, ownerBase+"/abort", fmt.Sprintf(`{"command_id":%q}`, commandID), ""
			if scenario == "participant" {
				h, path, body, participant = guest.ServeHTTP, guestBase+"/abort", "", header
			}
			if code, reply := guestDo(t, http.HandlerFunc(h), "POST", path, body, participant); code != 200 {
				t.Fatalf("abort admission: %d %s", code, reply)
			}
			if deferred {
				var followOnID string
				waitFor("the independent follow-on question during abort", func() bool {
					followOnID = s.questionID
					return s.aborting && followOnID != "" && s.questionKind == "input"
				})
				reply := fmt.Sprintf(`{"request_id":%q,"action":"answer","value":"owner reply"}`, followOnID)
				if code, body := guestDo(t, ownerRoute, "POST", ownerBase+"/question", reply, ""); code != 200 {
					t.Fatalf("owner answer to independent turn: %d %s", code, body)
				}
			}
			waitFor("Stop to finish on the same connection", func() bool {
				return !s.aborting && s.state == "idle" && s.settled && s.questionID == ""
			})
			if ownerStatus != 200 || !strings.Contains(beforeStop, `"run_active":true`) {
				t.Fatalf("blocked turn did not expose Stop in owner status: %d %s", ownerStatus, beforeStop)
			}
			if code, body := guestDo(t, ownerRoute, "POST", ownerBase+"/question", answer, ""); code != 409 {
				t.Fatalf("old owner answer: %d %s", code, body)
			}
			wantModelCalls := int32(0)
			if deferred {
				wantModelCalls = 1
				if got, err := os.ReadFile(filepath.Join(cwd, "follow-on-answer")); err != nil || string(got) != `"owner reply"` {
					t.Fatalf("independent question got %q (%v)", got, err)
				}
			}
			got, err := os.ReadFile(filepath.Join(cwd, "dialog-result"))
			if err != nil || string(got) != "[null,false,null]" || modelCalls.Load() != wantModelCalls {
				t.Fatalf("stopped turn: replies %q (%v), model calls %d", got, err, modelCalls.Load())
			}
			c.mu.Lock()
			cmd, ack := s.command, s.ack
			c.mu.Unlock()
			wantID := commandID
			if scenario == "participant" {
				wantID = promptID
			}
			if cmd != wantID || ack != "accepted" {
				t.Fatalf("owner receipt after %s Stop: %q, %q", scenario, cmd, ack)
			}
			prompt("A new turn after Stop")
			waitFor("the next turn to settle", func() bool { return s.state == "idle" && s.settled && modelCalls.Load() == wantModelCalls+1 })
			if reply, err := p.requestQueue("get_state", "", 4*time.Second); err != nil || !reply.Accepted {
				t.Fatalf("transport not reusable: %+v, %v", reply, err)
			}
		})
	}
}
