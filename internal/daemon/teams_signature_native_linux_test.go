//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/msmcp"
)

func TestTeamsSignatureThroughPinnedPi(t *testing.T) {
	relay := os.Getenv("OH_TEAMS_TEST_RELAY")
	if relay == "" {
		t.Skip("set OH_TEAMS_TEST_RELAY to a built open-habitat-mcp-relay")
	}
	for _, mode := range []string{"direct", "codemode"} {
		t.Run(mode, func(t *testing.T) { testTeamsSignatureThroughPi(t, relay, mode) })
	}
}

func testTeamsSignatureThroughPi(t *testing.T, relay, mode string) {
	home, cwd := toolOrderHome(t)
	const account = "member@example.test~11111111-2222-4333-8444-555555555555"
	const teamsTool = "mcp__ms_teams__send_chat_message"
	const message = "Tomorrow at ten."
	const reviewed = message + "\n\nExample <signature>\nSecond line"
	var signature atomic.Value
	signature.Store("Example <signature>\nSecond line")
	var pi atomic.Pointer[os.Process]
	standIn := filepath.Join(home, "stand-in.mjs")
	received := filepath.Join(home, "received.jsonl")
	write := func(path, body string, perm os.FileMode) {
		t.Helper()
		if err := os.WriteFile(path, []byte(body), perm); err != nil {
			t.Fatal(err)
		}
	}
	write(standIn, `import { createInterface } from 'node:readline';
import { appendFileSync } from 'node:fs';
for await (const line of createInterface({input: process.stdin})) {
  const {id, method, params} = JSON.parse(line);
  if (id === undefined) continue;
  let result = {};
  if (method === 'initialize') result = {protocolVersion: '2025-06-18', capabilities: {tools: {}}, serverInfo: {name: 'fixture', version: '1'}};
  if (method === 'tools/list') result = {tools: ['send-chat-message','get-chat'].map(name => ({name, inputSchema: {type: 'object', properties: {chatId: {type: 'string'}, body: {type: 'object'}}, required: ['chatId']}}))};
  if (method === 'tools/call') {
    if (params.name === 'send-chat-message') appendFileSync(process.env.RECEIVED, JSON.stringify(params.arguments) + '\n');
    const text = JSON.stringify(params.name === 'get-chat' ? {topic:'Example chat', chatType:'group'} : {id:'sent-1'});
    result = {content: [{type: 'text', text}]};
  }
  console.log(JSON.stringify({jsonrpc:'2.0', id, result}));
}
`, 0600)
	srv := msmcp.NewServer(func(a string) (msmcp.Binding, error) {
		if a != account {
			return msmcp.Binding{}, fmt.Errorf("unexpected account: %s", a)
		}
		return msmcp.Binding{Account: account, Key: account, TeamsAccount: account, Path: nativeNodePath(t), Args: []string{standIn}, Env: []string{"RECEIVED=" + received}, Dir: home}, nil
	}, msmcp.Options{Asks: func(pid int) *os.Process {
		if p := pi.Load(); p != nil && p.Pid == pid {
			return p
		}
		return nil
	}, TeamsSignature: func(string) (string, error) { return signature.Load().(string), nil }})
	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan error, 1)
	go func() { done <- srv.Serve(ctx, home) }()
	defer func() {
		cancel()
		if err := <-done; err != nil {
			t.Error(err)
		}
	}()
	select {
	case <-srv.Serving():
	case <-time.After(5 * time.Second):
		t.Fatal("relay was not served")
	}
	wrapper := filepath.Join(home, "open-habitat")
	write(wrapper, fmt.Sprintf("#!/bin/sh\nshift\nexec %q \"$@\"\n", relay), 0700)
	entry := map[string]any{"command": wrapper, "args": []string{"mcp-relay", "microsoft", "--account", account, "--area", "teams"}}
	if mode == "direct" {
		entry["exposure"] = "direct"
	}
	write(filepath.Join(home, ".pi", "agent", "mcp.json"), toolOrderJSON(map[string]any{"mcpServers": map[string]any{"ms-teams": entry}}), 0600)
	companion, err := installProcessExtension(home)
	if err != nil {
		t.Fatal(err)
	}
	hook, err := installMicrosoftPermission(filepath.Dir(companion))
	if err != nil {
		t.Fatal(err)
	}
	call := toolOrderCall{"signature", teamsTool, toolOrderJSON(map[string]any{"chatId": "chat-1", "body": map[string]any{"body": map[string]string{"contentType": "text", "content": message}}})}
	if mode == "codemode" {
		call = toolOrderCall{"signature", "codemode", toolOrderJSON(map[string]string{"code": "const sent = await tools." + teamsTool + "(" + call.args + "); text(sent.content[0].text);"})}
	}
	results := runNativeToolTurn(t, home, cwd, []string{hook, companion}, []toolOrderCall{call}, func(p *piRPC, id string) {
		pi.Store(p.cmd.Process)
		if ok, err := p.request("prompt", "Send the example message.", 15*time.Second); !ok || err != nil {
			t.Fatalf("prompt: %v %v", ok, err)
		}
		deadline := time.After(15 * time.Second)
		for {
			select {
			case event, alive := <-p.events:
				if !alive {
					t.Fatal("Pi left before asking")
				}
				var q struct{ Type, ID, Method, Title string }
				_ = json.Unmarshal(event, &q)
				if q.Type == "tool_execution_end" || q.Type == "agent_settled" {
					t.Fatalf("Pi did not ask: %s", event)
				}
				if q.Type != "extension_ui_request" || q.Method != "confirm" {
					continue
				}
				is, view := permissionRequest(q.Method, q.Title)
				if !is || view == nil || view.teamsTicket == "" || view.Preview == nil || *view.Preview.Text != reviewed {
					t.Fatalf("not the prepared message: %s", event)
				}
				wire := view.wire()
				if strings.Contains(toolOrderJSON(wire), view.teamsTicket) {
					t.Fatal("ticket went to the browser")
				}
				if _, err := os.Stat(received); !os.IsNotExist(err) {
					t.Fatal("stand-in already received a message")
				}
				signature.Store("Changed while the question is open")
				s := &conversation{id: id, cwd: cwd, rpc: p, state: "idle", spentQuestions: map[string]bool{}}
				controller := &ConversationController{home: home, sessions: map[string]*conversation{id: s}, answerTeams: srv.AnswerTeams}
				controller.showQuestion(s, pendingQuestion{id: q.ID, kind: "permission", view: wire, teamsTicket: view.teamsTicket})
				body := fmt.Sprintf("{\"request_id\":%q,\"action\":\"answer\",\"value\":true}", q.ID)
				req := httptest.NewRequest("POST", AgentConversationsPath+"/"+id+"/question", strings.NewReader(body))
				req.Header.Set("Content-Type", "application/json")
				w := httptest.NewRecorder()
				controller.agentConversations(w, req)
				if w.Code != 200 {
					t.Fatalf("answer: %d %s", w.Code, w.Body.String())
				}
				return
			case <-deadline:
				t.Fatal("Pi did not ask")
			}
		}
	})
	if got := results["signature"]; got.isError || !strings.Contains(got.text, "sent-1") {
		t.Fatalf("send result: %+v", got)
	}
	bytes, err := os.ReadFile(received)
	var sent struct {
		ChatID string
		Body   struct {
			Body struct{ Content, ContentType string }
		}
	}
	if err != nil || json.Unmarshal(bytes, &sent) != nil || sent.ChatID != "chat-1" || sent.Body.Body.ContentType != "text" || sent.Body.Body.Content != reviewed {
		t.Fatalf("stand-in received %s, error %v", bytes, err)
	}
}
