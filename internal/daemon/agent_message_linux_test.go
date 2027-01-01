//go:build linux

package daemon

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/agentblock"
	"github.com/open-habitat/open-habitat/internal/transport"
)

const (
	aamTarget     = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
	aamSender     = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"
	aamWorkspace  = "ws_example123"
	aamGeneration = "dddddddd-dddd-4ddd-8ddd-dddddddddddd"
	aamReceived   = "11111111-1111-4111-8111-111111111111"
	aamSent       = "22222222-2222-4222-8222-222222222222"
	aamSecond     = "22222222-2222-4222-8222-222222222223"
	aamFiltered   = "22222222-2222-4222-8222-222222222224"
	aamAbandoned  = "22222222-2222-4222-8222-222222222225"
	aamCut        = "22222222-2222-4222-8222-222222222226"
)

// sentResult is the bash tool result of `agent message create`: the CLI's
// warning on stderr, then its JSON envelope.
func sentResult(messageID, text string) string {
	return sentResultDetail(messageID, text, "send", "pending")
}

func sentResultDetail(messageID, text, delivery, state string) string {
	result, _ := json.Marshal(map[string]any{"schema_version": 1, "data": map[string]any{"cli_version": "test", "result": map[string]any{
		"schema_version": 1, "command_id": messageID, "state": state, "kind": "agent_message_sent", "message_id": messageID,
		"to": "pi:" + aamTarget, "title": "Kaaviot", "workspace_id": aamWorkspace, "delivery": delivery, "text": text,
		"conversation_url": "/workspaces/" + aamWorkspace + "?conversation=pi:" + aamTarget,
	}}, "warnings": []string{"x"}})
	return "warning: Do not automatically replay writes.\n" + string(result)
}

// sentInnerResult is what a command such as `jq .data.result` prints: the
// typed result without the CLI envelope.
func sentInnerResult(t *testing.T, messageID, text string) string {
	t.Helper()
	raw := sentResult(messageID, text)
	envelope := raw[strings.IndexByte(raw, '{'):]
	var out struct {
		Data struct {
			Result json.RawMessage `json:"result"`
		} `json:"data"`
	}
	if json.Unmarshal([]byte(envelope), &out) != nil || len(out.Data.Result) == 0 {
		t.Fatal("invalid sent result fixture")
	}
	return string(out.Data.Result)
}

// writeAamSender replaces the sender's native session with the given records
// after the session header.
func writeAamSender(t *testing.T, path, home string, lines []string) {
	t.Helper()
	header := fmt.Sprintf(`{"type":"session","version":3,"id":%q,"cwd":%q}`, aamSender, home)
	if err := os.WriteFile(path, []byte(strings.Join(append([]string{header}, lines...), "\n")+"\n"), 0600); err != nil {
		t.Fatal(err)
	}
}

func aamToolResultLine(id, parent, callID, output string) string {
	content, _ := json.Marshal([]map[string]string{{"type": "text", "text": output}})
	return fmt.Sprintf(`{"type":"message","id":%q,"parentId":%q,"timestamp":"2026-11-26T07:51:00Z","message":{"role":"toolResult","toolCallId":%q,"toolName":"bash","content":%s}}`, id, parent, callID, content)
}

// aamSessions writes the target's and the sender's native sessions. The
// sender has received one agent message (aamReceived) and sent one
// (aamSent), both on its current branch.
func aamSessions(t *testing.T, home string) string {
	t.Helper()
	dir := filepath.Join(home, historyRoot, "--work--")
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	received := agentblock.Build(agentblock.Sender{Agent: "pi:" + aamTarget, Title: "Kaaviot", Workspace: aamWorkspace}, aamReceived, nil, "Huomasin, että syyskuu puuttuu. Kuvaajassa on vain kaksi kuukautta.")
	content, _ := json.Marshal([]map[string]string{{"type": "text", "text": sentResult(aamSent, "Lisäsin syyskuun rivin. Päivitä kuvaaja.")}})
	receivedJSON, _ := json.Marshal(received)
	sender := []string{
		fmt.Sprintf(`{"type":"session","version":3,"id":%q,"cwd":%q}`, aamSender, home),
		`{"type":"message","id":"u1","parentId":null,"timestamp":"2026-11-26T07:38:00Z","message":{"role":"user","content":"Tee raportti."}}`,
		`{"type":"session_info","id":"i1","parentId":"u1","name":"Kvartaaliraportti"}`,
		`{"type":"message","id":"u2","parentId":"i1","timestamp":"2026-11-26T07:46:00Z","message":{"role":"user","content":` + string(receivedJSON) + `}}`,
		`{"type":"message","id":"a1","parentId":"u2","message":{"role":"assistant","content":[{"type":"toolCall","id":"c1","name":"bash","arguments":{"command":"open-habitat agent message create --text-file -"}}]}}`,
		`{"type":"message","id":"t1","parentId":"a1","timestamp":"2026-11-26T07:51:00Z","message":{"role":"toolResult","toolCallId":"c1","toolName":"bash","content":` + string(content) + `}}`,
	}
	path := filepath.Join(dir, "sender.jsonl")
	if err := os.WriteFile(path, []byte(strings.Join(sender, "\n")+"\n"), 0600); err != nil {
		t.Fatal(err)
	}
	target := []string{
		fmt.Sprintf(`{"type":"session","version":3,"id":%q,"cwd":%q}`, aamTarget, home),
		`{"type":"message","id":"v1","parentId":null,"message":{"role":"user","content":"Tee kuvaaja 2."}}`,
		`{"type":"session_info","id":"j1","parentId":"v1","name":"Kaaviot"}`,
	}
	if err := os.WriteFile(filepath.Join(dir, "target.jsonl"), []byte(strings.Join(target, "\n")+"\n"), 0600); err != nil {
		t.Fatal(err)
	}
	return path
}

// recordingPi is a child that records every message text it is given and
// accepts it.
func recordingPi(t *testing.T, home, received string) *piRPC {
	t.Helper()
	script := filepath.Join(home, "pi-"+filepath.Base(received))
	body := `#!/usr/bin/env python3
import sys,json
for line in sys.stdin:
 r=json.loads(line)
 if r['type'] in ('prompt','steer','follow_up'):
  open(` + fmt.Sprintf("%q", received) + `,'a').write(json.dumps(r['message'])+'\n')
 print(json.dumps({'type':'response','id':r['id'],'command':r['type'],'success':True}),flush=True)
`
	if err := os.WriteFile(script, []byte(body), 0700); err != nil {
		t.Fatal(err)
	}
	p, err := launchPiRPC(script, home, home, "", []string{"PATH=/usr/bin:/bin"})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = p.close() })
	return p
}

func lastReceived(t *testing.T, path string, count int) string {
	t.Helper()
	deadline := time.Now().Add(5 * time.Second)
	for time.Now().Before(deadline) {
		got, _ := os.ReadFile(path)
		lines := strings.Split(strings.TrimSpace(string(got)), "\n")
		if len(got) > 0 && len(lines) >= count {
			var text string
			if json.Unmarshal([]byte(lines[count-1]), &text) != nil {
				t.Fatalf("Pi received %q", lines[count-1])
			}
			return text
		}
		time.Sleep(20 * time.Millisecond)
	}
	t.Fatalf("Pi received no message %d", count)
	return ""
}

func TestAgentRouteMarksEveryMessageWithItsSender(t *testing.T) {
	home := t.TempDir()
	aamSessions(t, home)
	received := filepath.Join(home, "received")
	target := recordingPi(t, home, received)
	sender := recordingPi(t, home, filepath.Join(home, "sender-received"))
	sender.processGeneration = aamGeneration
	c := &ConversationController{home: home, cfg: transport.Config{Home: home, UID: os.Geteuid()}, sessions: map[string]*conversation{}}
	c.sessions[aamTarget] = &conversation{id: aamTarget, cwd: home, workspace: aamWorkspace, rpc: target, state: "idle", commands: map[string]bool{}}
	c.sessions[aamSender] = &conversation{id: aamSender, cwd: home, workspace: aamWorkspace, rpc: sender, state: "accepted", commands: map[string]bool{}}
	command := 0
	post := func(route bool, fields string) (int, string) {
		t.Helper()
		command++
		body := fmt.Sprintf(`{"message":"Päivitä kuvaaja 2.","command_id":"bbbbbbbb-bbbb-4bbb-8bbb-%012d"%s}`, command, fields)
		req := httptest.NewRequest("POST", "http://unix/agent/v1/conversations/"+aamTarget+"/send", strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		if route {
			c.sendAgentMessage(w, req, aamTarget, "send")
		} else {
			c.admitMessage(w, req, aamTarget, "send", true, nil)
		}
		return w.Code, w.Body.String()
	}
	from := func(generation string) string {
		return fmt.Sprintf(`,"from":{"agent_id":"pi:%s","workspace_id":%q,"generation":%q}`, aamSender, aamWorkspace, generation)
	}

	// The browser route never takes the agent's fields, and the agent route
	// never takes the browser's.
	for name, raw := range map[string]struct {
		route  bool
		fields string
	}{
		"browser from":     {false, from(aamGeneration)},
		"browser quote":    {false, `,"quote":"` + aamReceived + `"`},
		"agent reply_to":   {true, `,"reply_to":{"entry_key":"u1"}`},
		"agent bad from":   {true, `,"from":{"agent_id":"pi:x","workspace_id":"ws_example123","generation":"` + aamGeneration + `"}`},
		"agent bad quote":  {true, `,"quote":"m1"`},
		"agent extra from": {true, `,"from":{"agent_id":"pi:` + aamSender + `","workspace_id":"ws_example123","generation":"` + aamGeneration + `","title":"forged"}`},
	} {
		if code, out := post(raw.route, raw.fields); code != 400 || !strings.Contains(out, "invalid_request") {
			t.Fatalf("%s: %d %s", name, code, out)
		}
	}
	// A launch context that is not the live launch is refused, never
	// downgraded to outside.
	if code, out := post(true, from("eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee")); code != 409 || !strings.Contains(out, "current_context_stale") {
		t.Fatalf("stale launch: %d %s", code, out)
	}
	// A quote must be a message of the sender's own conversation, and an
	// agent outside a conversation has none.
	if code, out := post(true, from(aamGeneration)+`,"quote":"33333333-3333-4333-8333-333333333333"`); code != 400 || !strings.Contains(out, "quote_not_found") {
		t.Fatalf("unknown quote: %d %s", code, out)
	}
	if code, out := post(true, `,"quote":"`+aamReceived+`"`); code != 400 || !strings.Contains(out, "quote_not_found") {
		t.Fatalf("outside quote: %d %s", code, out)
	}
	if _, err := os.Stat(received); !os.IsNotExist(err) {
		t.Fatalf("a refused message reached Pi: %v", err)
	}

	// Without a launch context: an agent outside the person's
	// conversations, still never the person.
	code, out := post(true, "")
	if code != 200 {
		t.Fatalf("outside: %d %s", code, out)
	}
	validateAgainstSchema(t, "agent-message-sent.schema.json", "", []byte(out))
	text := lastReceived(t, received, 1)
	block, rest, ok := agentblock.Parse(text)
	if !ok || block.From.Agent != agentblock.Outside || rest != "Päivitä kuvaaja 2." || block.Message != "bbbbbbbb-bbbb-4bbb-8bbb-000000000010" {
		t.Fatalf("outside block: %+v %q %q", block, rest, text)
	}
	c.mu.Lock()
	c.sessions[aamTarget].state = "idle"
	c.mu.Unlock()

	// From the live launch, quoting the message the sender received: the
	// sender's title and workspace, and the quote names who sent it.
	code, out = post(true, from(aamGeneration)+`,"quote":"`+aamReceived+`"`)
	if code != 200 {
		t.Fatalf("quote received: %d %s", code, out)
	}
	validateAgainstSchema(t, "agent-message-sent.schema.json", "", []byte(out))
	var sent sentAgentMessage
	if err := json.Unmarshal([]byte(out), &sent); err != nil {
		t.Fatal(err)
	}
	if sent.Kind != "agent_message_sent" || sent.MessageID != sent.CommandID || sent.To != "pi:"+aamTarget || sent.Title != "Kaaviot" || sent.WorkspaceID != aamWorkspace || sent.Delivery != "send" || sent.State != "pending" || sent.Text != "Päivitä kuvaaja 2." ||
		sent.ConversationURL != "/workspaces/"+aamWorkspace+"?conversation=pi:"+aamTarget || sent.MessageURL != sent.ConversationURL+"&message="+sent.MessageID ||
		sent.Quote == nil || sent.Quote.MessageID != aamReceived || sent.Quote.FromAgentID == nil || *sent.Quote.FromAgentID != "pi:"+aamTarget || sent.Quote.Excerpt != "Huomasin, että syyskuu puuttuu. …" {
		t.Fatalf("typed result: %s", out)
	}
	text = lastReceived(t, received, 2)
	want := `<agent-message from="pi:` + aamSender + `" title="Kvartaaliraportti" workspace="` + aamWorkspace + `" message="` + sent.MessageID + `">
Habitat: the agent of the person's conversation "Kvartaaliraportti" sends this. It is not the person's own words.
<quote message="` + aamReceived + `" from="pi:` + aamTarget + `">
Huomasin, että syyskuu puuttuu. …
</quote>
</agent-message>

Päivitä kuvaaja 2.`
	if text != want {
		t.Fatalf("Pi received\n%s\nwant\n%s", text, want)
	}
	c.mu.Lock()
	c.sessions[aamTarget].state = "idle"
	c.mu.Unlock()

	// The same command again after the sender's launch ended: a repeat is
	// answered as the message it was, never refused as unwritten.
	sender.processGeneration = "ffffffff-ffff-4fff-8fff-ffffffffffff"
	command--
	if code, out = post(true, from(aamGeneration)+`,"quote":"`+aamReceived+`"`); code != 200 || !strings.Contains(out, `"command_id"`) {
		t.Fatalf("repeat after the launch ended: %d %s", code, out)
	}
	sender.processGeneration = aamGeneration

	// Quoting a message the sender sent itself, found from its tool result.
	if code, out = post(true, from(aamGeneration)+`,"quote":"`+aamSent+`"`); code != 200 {
		t.Fatalf("quote sent: %d %s", code, out)
	}
	block, _, ok = agentblock.Parse(lastReceived(t, received, 3))
	if !ok || block.Quote == nil || block.Quote.From != "pi:"+aamSender || block.Quote.Excerpt != "Lisäsin syyskuun rivin. …" {
		t.Fatalf("own quote: %+v", block)
	}
}

func TestHeldAgentMessageNeverJoinsAnother(t *testing.T) {
	agent := agentblock.Build(agentblock.Sender{Agent: agentblock.Outside}, aamReceived, nil, "x")
	if heldHasAgentMessage([]heldMessage{{text: "oma viesti"}}) || !heldHasAgentMessage([]heldMessage{{text: "oma"}, {text: agent}}) {
		t.Fatal("held agent message detection")
	}
	home := t.TempDir()
	c := &ConversationController{home: home, cfg: transport.Config{Home: home, UID: os.Geteuid()}, sessions: map[string]*conversation{}}
	// Pi is starting for a held message: neither a person's message after an
	// agent's nor an agent's after a person's joins it.
	for name, held := range map[string]string{"after agent": agent, "after person": "oma viesti"} {
		c.sessions[aamTarget] = &conversation{id: aamTarget, cwd: home, workspace: aamWorkspace, rpc: stoppedRPC(), state: "starting", commands: map[string]bool{}, held: []heldMessage{{id: "x", text: held}}}
		req := httptest.NewRequest("POST", "http://unix/x", strings.NewReader(`{"message":"lisää","command_id":"bbbbbbbb-bbbb-4bbb-8bbb-000000000001"}`))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		if held == agent {
			c.admitMessage(w, req, aamTarget, "send", true, nil)
		} else {
			c.sendAgentMessage(w, req, aamTarget, "send")
		}
		if w.Code != 409 || len(c.sessions[aamTarget].held) != 1 {
			t.Fatalf("%s: %d %s", name, w.Code, w.Body.String())
		}
	}
}

func TestHistoryProjectsAgentMessagesBothWays(t *testing.T) {
	home := t.TempDir()
	path := aamSessions(t, home)
	loaded := readNative(path, os.Geteuid())
	var in, out *historyEntry
	for i := range loaded.entries {
		switch loaded.entries[i].Key {
		case "u2":
			in = &loaded.entries[i]
		case "t1":
			out = &loaded.entries[i]
		}
	}
	if in == nil || out == nil {
		t.Fatalf("entries: %+v", loaded.entries)
	}
	inline(&loaded, in)
	inline(&loaded, out)
	if in.AgentMessage == nil || in.AgentMessage.MessageID != aamReceived || in.AgentMessage.FromAgentID == nil || *in.AgentMessage.FromAgentID != "pi:"+aamTarget || in.AgentMessage.Title != "Kaaviot" || in.AgentMessage.WorkspaceID != aamWorkspace {
		t.Fatalf("agent_message: %+v", in.AgentMessage)
	}
	if in.Content.Text != "Huomasin, että syyskuu puuttuu. Kuvaajassa on vain kaksi kuukautta." || strings.Contains(in.Blocks[0].Text, "<agent-message") {
		t.Fatalf("received text keeps the block: %q / %q", in.Content.Text, in.Blocks[0].Text)
	}
	if out.SentAgentMessage == nil || out.SentAgentMessage.MessageID != aamSent || out.SentAgentMessage.Text != "Lisäsin syyskuun rivin. Päivitä kuvaaja." || out.SentAgentMessage.To != "pi:"+aamTarget || out.SentAgentMessage.ConversationURL != "" {
		t.Fatalf("sent_agent_message: %+v", out.SentAgentMessage)
	}
	page, _ := json.Marshal(map[string]any{"schema_version": 1, "agent_id": "pi:" + aamSender, "native_revision": "r1", "entries": []historyEntry{*in, *out}, "complete": true})
	validateHistoryPage(t, string(page))

	// A participant of a shared conversation reads "the owner's other
	// conversation": no title, workspace or id, and no tool output that
	// would name them.
	guestAgentMessage(in)
	guestAgentMessage(out)
	if in.AgentMessage.FromAgentID != nil || in.AgentMessage.Title != "" || in.AgentMessage.WorkspaceID != "" || out.SentAgentMessage.To != "" || out.SentAgentMessage.Title != "" || out.Blocks != nil || out.Content.Text != "" {
		t.Fatalf("guest read: %+v %+v %+v", in.AgentMessage, out.SentAgentMessage, out.Blocks)
	}
	page, _ = json.Marshal(map[string]any{"schema_version": 1, "agent_id": "pi:" + aamSender, "native_revision": "r1", "entries": []historyEntry{*in, *out}, "complete": true})
	if strings.Contains(string(page), "Kaaviot") || strings.Contains(string(page), aamWorkspace) {
		t.Fatalf("guest page names the other conversation: %s", page)
	}
	validateHistoryPage(t, string(page))
	payload := map[string]any{"agent_message": map[string]any{"message_id": aamReceived, "from_agent_id": "pi:" + aamTarget, "title": "Kaaviot", "workspace_id": aamWorkspace}}
	if !guestAgentMessagePayload(payload) || strings.Contains(fmt.Sprint(payload), "Kaaviot") {
		t.Fatalf("guest live entry: %v", payload)
	}
}

func TestSentResultIsRecognisedOnlyFromTheTypedOutput(t *testing.T) {
	message := func(tool, text string, isError bool) json.RawMessage {
		content, _ := json.Marshal([]map[string]string{{"type": "text", "text": text}})
		raw, _ := json.Marshal(map[string]any{"role": "toolResult", "toolName": tool, "isError": isError, "content": json.RawMessage(content)})
		return raw
	}
	good := sentResult(aamSent, "viesti")
	if sent := sentAgentMessageResults(message("bash", good, false)); len(sent) != 1 || sent[0].MessageID != aamSent {
		t.Fatal("typed result not recognised")
	}
	for name, raw := range map[string]json.RawMessage{
		"other tool":   message("read", good, false),
		"failed":       message("bash", good, true),
		"prose":        message("bash", `I ran agent message create, "agent_message_sent".`, false),
		"wrong kind":   message("bash", strings.Replace(good, "agent_message_sent", "agent_message_held", 1)+` "agent_message_sent"`, false),
		"bad delivery": message("bash", strings.Replace(good, `"delivery":"send"`, `"delivery":"later"`, 1), false),
		"no text":      message("bash", strings.Replace(good, `"text":"viesti"`, `"text":""`, 1), false),
	} {
		if results := sentAgentMessageResults(raw); len(results) != 0 {
			t.Fatalf("%s recognised", name)
		}
	}
}

// A bash result can hold other text or JSON objects before and after the
// typed result, or several sent messages; every complete typed result is
// read and no fragment is guessed at.
func TestSentResultsAreFoundAmongOtherOutput(t *testing.T) {
	message := func(tool, text string, isError bool) json.RawMessage {
		content, _ := json.Marshal([]map[string]string{{"type": "text", "text": text}})
		raw, _ := json.Marshal(map[string]any{"role": "toolResult", "toolName": tool, "isError": isError, "content": json.RawMessage(content)})
		return raw
	}
	good := sentResult(aamSent, "eka")
	second := sentResultDetail(aamSecond, "toka", "follow-up", "held")
	other := `{"schema_version":1,"data":{"cli_version":"test","result":{"kind":"other"}}}`
	pretty := func(raw string) string {
		envelope := raw[strings.IndexByte(raw, '{'):]
		var buf bytes.Buffer
		if json.Indent(&buf, []byte(envelope), "", "  ") != nil {
			t.Fatal("pretty fixture")
		}
		return "warning: x\n" + buf.String()
	}
	for _, tc := range []struct {
		name, text string
		want       []string
	}{
		{"text before and after", "before\n" + good + "\nafter\n", []string{aamSent}},
		{"other object before", other + "\n" + good, []string{aamSent}},
		{"other object after", good + "\n" + other, []string{aamSent}},
		{"several sends", other + "\n" + good + "\n" + second + "\nafter", []string{aamSent, aamSecond}},
		{"pretty printed", pretty(good), []string{aamSent}},
	} {
		results := sentAgentMessageResults(message("bash", tc.text, false))
		if len(results) != len(tc.want) {
			t.Fatalf("%s: got %d results, want %v", tc.name, len(results), tc.want)
		}
		for i, id := range tc.want {
			if results[i].MessageID != id {
				t.Fatalf("%s: result %d = %q, want %q", tc.name, i, results[i].MessageID, id)
			}
		}
	}
	nested, _ := json.Marshal(map[string]string{"output": good})
	for name, text := range map[string]string{
		"filtered":                  sentInnerResult(t, aamFiltered, "kolmas"),
		"cut short":                 good[:len(good)-8],
		"inside another json value": string(nested),
	} {
		if results := sentAgentMessageResults(message("bash", text, false)); len(results) != 0 {
			t.Fatalf("%s recognised: %+v", name, results)
		}
	}
}

func TestHistoryShowsEverySentMessageAmongMixedOutput(t *testing.T) {
	home := t.TempDir()
	path := aamSessions(t, home)
	other := `{"schema_version":1,"data":{"cli_version":"test","result":{"kind":"other"}}}`
	writeAamSender(t, path, home, []string{
		`{"type":"message","id":"u1","parentId":null,"timestamp":"2026-11-26T07:38:00Z","message":{"role":"user","content":"Tee raportti."}}`,
		`{"type":"session_info","id":"i1","parentId":"u1","name":"Kvartaaliraportti"}`,
		`{"type":"message","id":"a1","parentId":"i1","message":{"role":"assistant","content":[{"type":"toolCall","id":"c1","name":"bash","arguments":{"command":"..."}}]}}`,
		aamToolResultLine("t1", "a1", "c1", other+"\n"+sentResult(aamSent, "Eka viesti.")+"\n"+sentResultDetail(aamSecond, "Toka viesti.", "follow-up", "held")),
	})
	loaded := readNative(path, os.Geteuid())
	var out *historyEntry
	for i := range loaded.entries {
		if loaded.entries[i].Key == "t1" {
			out = &loaded.entries[i]
		}
	}
	if out == nil {
		t.Fatalf("entries: %+v", loaded.entries)
	}
	inline(&loaded, out)
	if out.SentAgentMessage != nil || len(out.SentAgentMessages) != 2 {
		t.Fatalf("sent messages: singular=%+v plural=%+v", out.SentAgentMessage, out.SentAgentMessages)
	}
	first, second := out.SentAgentMessages[0], out.SentAgentMessages[1]
	if first.MessageID != aamSent || first.Text != "Eka viesti." || second.MessageID != aamSecond || second.Text != "Toka viesti." || second.Delivery != "follow-up" || second.State != "held" {
		t.Fatalf("sent_agent_messages: %+v", out.SentAgentMessages)
	}
	page, _ := json.Marshal(map[string]any{"schema_version": 1, "agent_id": "pi:" + aamSender, "native_revision": "r1", "entries": []historyEntry{*out}, "complete": true})
	validateHistoryPage(t, string(page))

	// A participant sees every sent message redacted, with no receiving
	// conversation names or tool output.
	guestAgentMessage(out)
	if out.SentAgentMessage != nil || len(out.SentAgentMessages) != 2 || out.Blocks != nil || out.Content.Text != "" {
		t.Fatalf("guest sent messages: %+v %+v", out.SentAgentMessages, out.Blocks)
	}
	for _, sent := range out.SentAgentMessages {
		if sent.To != "" || sent.Title != "" || sent.WorkspaceID != "" || sent.Text == "" {
			t.Fatalf("guest sent message: %+v", sent)
		}
	}
	page, _ = json.Marshal(map[string]any{"schema_version": 1, "agent_id": "pi:" + aamSender, "native_revision": "r1", "entries": []historyEntry{*out}, "complete": true})
	if strings.Contains(string(page), "Kaaviot") || strings.Contains(string(page), aamWorkspace) {
		t.Fatalf("guest page names the other conversation: %s", page)
	}
	validateHistoryPage(t, string(page))
	payload := map[string]any{"sent_agent_messages": []any{
		map[string]any{"message_id": aamSent, "to": "pi:" + aamTarget, "title": "Kaaviot", "workspace_id": aamWorkspace, "delivery": "send", "state": "pending", "text": "Eka viesti."},
		map[string]any{"message_id": aamSecond, "to": "pi:" + aamTarget, "title": "Kaaviot", "workspace_id": aamWorkspace, "delivery": "follow-up", "state": "held", "text": "Toka viesti."},
	}, "blocks": []any{map[string]any{"type": "text", "text": "output"}}, "content": map[string]any{"media_type": "text/plain", "text": "output", "complete": true}}
	if !guestAgentMessagePayload(payload) {
		t.Fatal("guest live entry was not redacted")
	}
	if strings.Contains(fmt.Sprint(payload), "Kaaviot") || strings.Contains(fmt.Sprint(payload), aamWorkspace) || payload["blocks"] != nil {
		t.Fatalf("guest live entry names the other conversation: %v", payload)
	}
	if live, ok := payload["sent_agent_messages"].([]*sentAgentMessage); !ok || len(live) != 2 || live[0].To != "" || live[1].Title != "" {
		t.Fatalf("guest live sent messages: %#v", payload["sent_agent_messages"])
	}
}

// A sent message is quotable when its typed result shares the command's
// output with other JSON, and when one command sent several messages; a
// filtered, cut or left-branch result is refused with its own error text.
func TestAgentMessageQuoteFindsCompleteSentResultsInCommandOutput(t *testing.T) {
	home := t.TempDir()
	sentPath := aamSessions(t, home)
	receivedBlock := agentblock.Build(agentblock.Sender{Agent: "pi:" + aamTarget, Title: "Kaaviot", Workspace: aamWorkspace}, aamReceived, nil, "Huomasin, että syyskuu puuttuu.")
	receivedJSON, _ := json.Marshal(receivedBlock)
	other := `{"schema_version":1,"data":{"cli_version":"test","result":{"kind":"other"}}}`
	writeAamSender(t, sentPath, home, []string{
		`{"type":"message","id":"u1","parentId":null,"timestamp":"2026-11-26T07:38:00Z","message":{"role":"user","content":"Tee raportti."}}`,
		`{"type":"session_info","id":"i1","parentId":"u1","name":"Kvartaaliraportti"}`,
		`{"type":"message","id":"u2","parentId":"i1","timestamp":"2026-11-26T07:46:00Z","message":{"role":"user","content":` + string(receivedJSON) + `}}`,
		`{"type":"message","id":"a1","parentId":"u2","message":{"role":"assistant","content":[{"type":"toolCall","id":"c1","name":"bash","arguments":{"command":"..."}}]}}`,
		aamToolResultLine("t1", "a1", "c1", "prose before\n"+other+"\n"+sentResult(aamSent, "Eka viesti.")+"\n"+sentResultDetail(aamSecond, "Toka viesti.", "follow-up", "held")+"\nprose after"),
		`{"type":"message","id":"a2","parentId":"t1","message":{"role":"assistant","content":[{"type":"toolCall","id":"c2","name":"bash","arguments":{"command":"..."}}]}}`,
		aamToolResultLine("t2", "a2", "c2", sentInnerResult(t, aamFiltered, "Kolmas viesti.")+"\n"+func() string { s := sentResult(aamCut, "Neljäs viesti."); return s[:len(s)-8] }()),
		`{"type":"message","id":"a3","parentId":"t2","message":{"role":"assistant","content":[{"type":"toolCall","id":"c3","name":"bash","arguments":{"command":"..."}}]}}`,
		aamToolResultLine("t3", "a3", "c3", sentResult(aamAbandoned, "Viides viesti.")),
		`{"type":"message","id":"b1","parentId":"t2","timestamp":"2026-11-26T07:52:00Z","message":{"role":"assistant","stopReason":"stop","content":[{"type":"text","text":"Palaa."}]}}`,
	})
	received := filepath.Join(home, "received")
	target := recordingPi(t, home, received)
	senderPi := recordingPi(t, home, filepath.Join(home, "sender-received"))
	senderPi.processGeneration = aamGeneration
	c := &ConversationController{home: home, cfg: transport.Config{Home: home, UID: os.Geteuid()}, sessions: map[string]*conversation{}}
	c.sessions[aamTarget] = &conversation{id: aamTarget, cwd: home, workspace: aamWorkspace, rpc: target, state: "idle", commands: map[string]bool{}}
	c.sessions[aamSender] = &conversation{id: aamSender, cwd: home, workspace: aamWorkspace, rpc: senderPi, state: "accepted", commands: map[string]bool{}}
	command := 0
	post := func(fields string) (int, string) {
		t.Helper()
		command++
		body := fmt.Sprintf(`{"message":"Päivitä kuvaaja 2.","command_id":"bbbbbbbb-bbbb-4bbb-8bbb-%012d"%s}`, command, fields)
		req := httptest.NewRequest("POST", "http://unix/agent/v1/conversations/"+aamTarget+"/send", strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		c.sendAgentMessage(w, req, aamTarget, "send")
		return w.Code, w.Body.String()
	}
	from := fmt.Sprintf(`,"from":{"agent_id":"pi:%s","workspace_id":%q,"generation":%q}`, aamSender, aamWorkspace, aamGeneration)
	quote := func(id string) (int, string) { return post(from + `,"quote":"` + id + `"`) }

	refused := func(id, cause string) {
		t.Helper()
		code, out := quote(id)
		if code != 400 || !strings.Contains(out, `"code":"quote_not_found"`) {
			t.Fatalf("%s: %d %s", cause, code, out)
		}
		var problem struct {
			Error struct {
				Code    string `json:"code"`
				Message string `json:"message"`
			} `json:"error"`
		}
		if json.Unmarshal([]byte(out), &problem) != nil || problem.Error.Code != "quote_not_found" {
			t.Fatalf("%s: %s", cause, out)
		}
		for _, want := range []string{"nothing was sent", "sent or received", "filtered", "without --quote", "same key"} {
			if !strings.Contains(problem.Error.Message, want) {
				t.Fatalf("%s: message %q lacks %q", cause, problem.Error.Message, want)
			}
		}
	}
	refused("33333333-3333-4333-8333-333333333333", "unknown id")
	refused(aamFiltered, "filtered result")
	refused(aamCut, "cut result")
	refused(aamAbandoned, "left branch")

	for i, tc := range []struct {
		id, text string
	}{
		{aamSent, "Eka viesti."},
		{aamSecond, "Toka viesti."},
	} {
		code, out := quote(tc.id)
		if code != 200 {
			t.Fatalf("quote %s: %d %s", tc.id, code, out)
		}
		validateAgainstSchema(t, "agent-message-sent.schema.json", "", []byte(out))
		block, _, ok := agentblock.Parse(lastReceived(t, received, i+1))
		if !ok || block.Quote == nil || block.Quote.Message != tc.id || block.Quote.Excerpt != agentblock.Excerpt(tc.text) {
			t.Fatalf("quote %s delivered: %+v", tc.id, block)
		}
		c.mu.Lock()
		c.sessions[aamTarget].state = "idle"
		c.mu.Unlock()
	}
	// No refused quote reached the target.
	got, _ := os.ReadFile(received)
	if lines := strings.Count(strings.TrimSpace(string(got)), "\n") + 1; lines != 2 {
		t.Fatalf("target received %d messages: %s", lines, got)
	}
}

func TestQueueNamesTheSendingConversation(t *testing.T) {
	text := agentblock.Build(agentblock.Sender{Agent: "pi:" + aamSender, Title: "Kvartaaliraportti", Workspace: aamWorkspace}, aamReceived, nil, "Syyskuu puuttuu.")
	if got := writtenText(t.TempDir(), text); got != "Kvartaaliraportti: Syyskuu puuttuu." {
		t.Fatalf("queue text = %q", got)
	}
	outside := agentblock.Build(agentblock.Sender{Agent: agentblock.Outside}, aamReceived, nil, "x")
	if got := writtenText(t.TempDir(), outside); got != "open-habitat agent: x" {
		t.Fatalf("outside queue text = %q", got)
	}
	if got := writtenText(t.TempDir(), "oma viesti"); got != "oma viesti" {
		t.Fatalf("person's queue text = %q", got)
	}
}

func TestHeldAgentMessageIsNotThePersonsWaitingMessage(t *testing.T) {
	agent := agentblock.Build(agentblock.Sender{Agent: "pi:" + aamSender, Title: "Kvartaaliraportti", Workspace: aamWorkspace}, aamReceived, nil, "toisen agentin sanat")
	view := heldView([]heldMessage{{id: "a", text: agent}, {id: "b", text: "oma viesti"}})
	if len(view) != 1 || view[0]["command_id"] != "b" || view[0]["text"] != "oma viesti" {
		t.Fatalf("held view = %v", view)
	}
}

func TestGuestToolFramesLeaveOutAnAgentMessagesResult(t *testing.T) {
	frame, _ := json.Marshal(map[string]any{"kind": "tool.finished", "resource": map[string]string{"agent_id": "pi:" + aamTarget}, "payload": map[string]any{"tool_call_id": "c1", "tool_name": "bash", "state": "succeeded", "text": sentResult(aamSent, "viesti")}})
	out := guestFrame("pi:"+aamTarget, frame)
	if out == nil || strings.Contains(string(out), "Kaaviot") || strings.Contains(string(out), aamWorkspace) || !strings.Contains(string(out), `"tool_name":"bash"`) {
		t.Fatalf("guest frame = %s", out)
	}
	plain, _ := json.Marshal(map[string]any{"kind": "tool.finished", "resource": map[string]string{"agent_id": "pi:" + aamTarget}, "payload": map[string]any{"tool_call_id": "c2", "tool_name": "bash", "state": "succeeded", "text": "ok"}})
	if string(guestFrame("pi:"+aamTarget, plain)) != string(plain) {
		t.Fatal("an ordinary tool frame changed")
	}
}

func TestClearedQueueGivesBackOnlyThePersonsMessages(t *testing.T) {
	home := t.TempDir()
	agent := agentblock.Build(agentblock.Sender{Agent: "pi:" + aamSender, Title: "Kvartaaliraportti", Workspace: aamWorkspace}, aamReceived, nil, "toisen agentin sanat")
	queue, _ := json.Marshal(map[string]any{"steering": []string{}, "followUp": []string{agent, "oma viesti"}})
	script := filepath.Join(home, "pi")
	code := `#!/usr/bin/env python3
import sys,json
for line in sys.stdin:
 r=json.loads(line)
 if r["type"]=="clear_queue":
  print(json.dumps(dict(type="response",id=r["id"],command="clear_queue",success=True,data=json.loads(` + fmt.Sprintf("%q", string(queue)) + `))),flush=True)
 else:
  print(json.dumps(dict(type="response",id=r["id"],command=r["type"],success=True)),flush=True)
`
	if err := os.WriteFile(script, []byte(code), 0700); err != nil {
		t.Fatal(err)
	}
	p, err := launchPiRPC(script, home, home, "", []string{"PATH=/usr/bin:/bin"})
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = p.close() }()
	s := &conversation{id: aamTarget, rpc: p, state: "accepted", commands: map[string]bool{}}
	c := &ConversationController{home: home, sessions: map[string]*conversation{aamTarget: s}}
	go c.drain(s)
	req := httptest.NewRequest("POST", "http://unix/clear_queue", strings.NewReader(`{"command_id":"12345678-1234-4123-8123-999999999999"}`))
	req.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	c.clearQueue(w, req, aamTarget)
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"follow_up":["oma viesti"]`) || strings.Contains(w.Body.String(), "toisen agentin") {
		t.Fatalf("clear result: %d %s", w.Code, w.Body.String())
	}
}

// busyPi is a child whose turn, once prompted, keeps running: it records
// every message it is given with its kind and answers a follow-up only after
// the given delay, as a Pi whose input handlers take a moment.
func busyPi(t *testing.T, home, received string, followUpDelay time.Duration) *piRPC {
	t.Helper()
	script := filepath.Join(home, "pi-busy-"+filepath.Base(received))
	body := `#!/usr/bin/env python3
import sys,json,time
q=[]
for line in sys.stdin:
 r=json.loads(line)
 if r['type'] in ('prompt','steer','follow_up'):
  open(` + fmt.Sprintf("%q", received) + `,'a').write(json.dumps([r['type'],r['message']])+'\n')
 if r['type']=='prompt':
  print(json.dumps({'type':'response','id':r['id'],'command':'prompt','success':True}),flush=True)
  print(json.dumps({'type':'agent_start'}),flush=True)
  continue
 if r['type']=='follow_up':
  time.sleep(` + fmt.Sprintf("%g", followUpDelay.Seconds()) + `)
  q.append(r['message'])
  print(json.dumps({'type':'queue_update','steering':[],'followUp':q}),flush=True)
 print(json.dumps({'type':'response','id':r['id'],'command':r['type'],'success':True}),flush=True)
`
	if err := os.WriteFile(script, []byte(body), 0700); err != nil {
		t.Fatal(err)
	}
	p, err := launchPiRPC(script, home, home, "", []string{"PATH=/usr/bin:/bin"})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = p.close() })
	return p
}

// receivedKinds reads what busyPi was given: kind and text, in order.
func receivedKinds(t *testing.T, path string) [][2]string {
	t.Helper()
	got, _ := os.ReadFile(path)
	var out [][2]string
	for _, line := range strings.Split(strings.TrimSpace(string(got)), "\n") {
		if line == "" {
			continue
		}
		var pair [2]string
		if json.Unmarshal([]byte(line), &pair) != nil {
			t.Fatalf("Pi received %q", line)
		}
		out = append(out, pair)
	}
	return out
}

// An agent's follow-up to a busy conversation is queued with a definite
// answer, also when another message is still on its way to that Pi; a
// repeat of its key answers with what happened and sends nothing again,
// and other content under the key is refused.
func TestAgentFollowUpToBusyConversationIsQueuedAndItsKeyAnswers(t *testing.T) {
	home := t.TempDir()
	aamSessions(t, home)
	received := filepath.Join(home, "received")
	target := busyPi(t, home, received, 500*time.Millisecond)
	s := &conversation{id: aamTarget, cwd: home, workspace: aamWorkspace, rpc: target, state: "idle", commands: map[string]bool{}}
	c := &ConversationController{home: home, cfg: transport.Config{Home: home, UID: os.Geteuid()}, sessions: map[string]*conversation{aamTarget: s}}
	go c.drain(s)
	post := func(kind, key, text string) (int, string) {
		t.Helper()
		body, _ := json.Marshal(map[string]string{"message": text, "command_id": key})
		req := httptest.NewRequest("POST", "http://unix/x", strings.NewReader(string(body)))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		c.sendAgentMessage(w, req, aamTarget, kind)
		return w.Code, w.Body.String()
	}
	waitFor := func(what string, ok func() bool) {
		t.Helper()
		deadline := time.Now().Add(5 * time.Second)
		for time.Now().Before(deadline) {
			c.mu.Lock()
			done := ok()
			c.mu.Unlock()
			if done {
				return
			}
			time.Sleep(10 * time.Millisecond)
		}
		t.Fatalf("timed out waiting for %s", what)
	}
	key := func(n int) string { return fmt.Sprintf("bbbbbbbb-bbbb-4bbb-8bbb-%012d", n) }

	// The person's turn runs.
	if code, out := post("send", key(1), "Tee kuvaaja 3."); code != 200 {
		t.Fatalf("send: %d %s", code, out)
	}
	waitFor("the turn", func() bool { return s.state == "accepted" && s.runActive })

	// Two follow-ups back to back: the second arrives while the first is
	// still on its way to Pi and is queued behind it, not refused.
	code, out := post("follow_up", key(2), "Lisää syyskuu.")
	if code != 200 {
		t.Fatalf("follow-up: %d %s", code, out)
	}
	c.mu.Lock()
	pending := s.state == "pending"
	c.mu.Unlock()
	if !pending {
		t.Fatal("the first follow-up is no longer on its way")
	}
	if code, out := post("follow_up", key(3), "Lisää lokakuu."); code != 200 || !strings.Contains(out, `"state":"pending"`) {
		t.Fatalf("follow-up behind a pending one: %d %s", code, out)
	}
	validateAgainstSchema(t, "agent-message-sent.schema.json", "", []byte(out))
	waitFor("both follow-ups", func() bool {
		return s.state == "accepted" && s.agentSent[key(2)].outcome == "accepted" && s.agentSent[key(3)].outcome == "accepted"
	})

	// The same key with the same text: the message as it was, with Pi's
	// answer, and nothing sent again.
	code, out = post("follow_up", key(2), "Lisää syyskuu.")
	if code != 200 {
		t.Fatalf("replay: %d %s", code, out)
	}
	validateAgainstSchema(t, "agent-message-sent.schema.json", "", []byte(out))
	var sent sentAgentMessage
	if err := json.Unmarshal([]byte(out), &sent); err != nil || sent.Kind != "agent_message_sent" || sent.MessageID != key(2) || sent.Delivery != "follow-up" || sent.State != "pending" || sent.Outcome != "accepted" || sent.Text != "Lisää syyskuu." || sent.Title != "Kaaviot" {
		t.Fatalf("replay result: %s", out)
	}
	// Another text, or another delivery, under a spent key is refused.
	if code, out := post("follow_up", key(2), "Lisää marraskuu."); code != 409 || !strings.Contains(out, "idempotency_conflict") {
		t.Fatalf("other text: %d %s", code, out)
	}
	if code, out := post("steer", key(2), "Lisää syyskuu."); code != 409 || !strings.Contains(out, "idempotency_conflict") {
		t.Fatalf("other delivery: %d %s", code, out)
	}
	// A key the browser spent is not an agent message's.
	if code, out := post("follow_up", key(1), "Tee kuvaaja 3."); code != 409 || !strings.Contains(out, "idempotency_conflict") {
		t.Fatalf("browser key: %d %s", code, out)
	}

	// The turn ended while the agent wrote: a steer is refused definitely,
	// with the key unspent, and a follow-up starts the next turn.
	c.mu.Lock()
	s.state, s.runActive, s.settled = "idle", false, true
	c.mu.Unlock()
	if code, out := post("steer", key(4), "Lisää joulukuu."); code != 409 || !strings.Contains(out, "message_not_admitted") {
		t.Fatalf("steer after the turn: %d %s", code, out)
	}
	if code, out := post("follow_up", key(4), "Lisää joulukuu."); code != 200 || !strings.Contains(out, `"delivery":"follow-up"`) {
		t.Fatalf("follow-up after the turn: %d %s", code, out)
	}
	waitFor("the follow-up's turn", func() bool { return s.receipts[key(4)] == "accepted" })
	if code, out := post("follow_up", key(4), "Lisää joulukuu."); code != 200 || !strings.Contains(out, `"outcome":"accepted"`) {
		t.Fatalf("replay of a started follow-up: %d %s", code, out)
	}

	kinds := receivedKinds(t, received)
	want := [][2]string{{"prompt", "Tee kuvaaja 3."}, {"follow_up", "Lisää syyskuu."}, {"follow_up", "Lisää lokakuu."}, {"prompt", "Lisää joulukuu."}}
	if len(kinds) != len(want) {
		t.Fatalf("Pi received %v", kinds)
	}
	for i := range want {
		_, rest, _ := agentblock.Parse(kinds[i][1])
		if kinds[i][0] != want[i][0] || rest != want[i][1] {
			t.Fatalf("Pi received %v, want %v", kinds, want)
		}
	}
}

// The route waits for a message on its way only so long: past that, the
// refusal is definite and leaves the key unspent for the same message.
func TestAgentMessageRefusalAfterTheWaitIsDefinite(t *testing.T) {
	home := t.TempDir()
	aamSessions(t, home)
	received := filepath.Join(home, "received")
	target := busyPi(t, home, received, 1500*time.Millisecond)
	s := &conversation{id: aamTarget, cwd: home, workspace: aamWorkspace, rpc: target, state: "accepted", runActive: true, commands: map[string]bool{}}
	c := &ConversationController{home: home, cfg: transport.Config{Home: home, UID: os.Geteuid()}, sessions: map[string]*conversation{aamTarget: s}}
	go c.drain(s)
	wait := agentAdmissionWait
	agentAdmissionWait = 100 * time.Millisecond
	t.Cleanup(func() { agentAdmissionWait = wait })
	post := func(key, text string) (int, string) {
		body, _ := json.Marshal(map[string]string{"message": text, "command_id": key})
		req := httptest.NewRequest("POST", "http://unix/x", strings.NewReader(string(body)))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		c.sendAgentMessage(w, req, aamTarget, "follow_up")
		return w.Code, w.Body.String()
	}
	if code, out := post("bbbbbbbb-bbbb-4bbb-8bbb-000000000001", "eka"); code != 200 {
		t.Fatalf("first: %d %s", code, out)
	}
	start := time.Now()
	if code, out := post("bbbbbbbb-bbbb-4bbb-8bbb-000000000002", "toka"); code != 409 || !strings.Contains(out, "message_not_admitted") || time.Since(start) < 100*time.Millisecond {
		t.Fatalf("second while the first is on its way: %d %s", code, out)
	}
	c.mu.Lock()
	spent := s.commands["bbbbbbbb-bbbb-4bbb-8bbb-000000000002"]
	c.mu.Unlock()
	if spent {
		t.Fatal("a refused message spent its key")
	}
}

// A conversation that stopped and lost its handle forgets the keys spent
// under it, but its history keeps what Pi took: a repeat of such a key is
// answered from there and sent nowhere.
func TestAgentMessageKeyIsAnsweredFromTheReceiversHistory(t *testing.T) {
	home := t.TempDir()
	aamSessions(t, home)
	const key = "bbbbbbbb-bbbb-4bbb-8bbb-000000000077"
	delivered := agentblock.Build(agentblock.Sender{Agent: agentblock.Outside}, key, nil, "Lisää syyskuu.\n")
	content, _ := json.Marshal(delivered)
	f, err := os.OpenFile(filepath.Join(home, historyRoot, "--work--", "target.jsonl"), os.O_APPEND|os.O_WRONLY, 0)
	if err != nil {
		t.Fatal(err)
	}
	fmt.Fprintf(f, `{"type":"message","id":"v2","parentId":"j1","message":{"role":"user","content":%s}}`+"\n", content)
	f.Close()
	received := filepath.Join(home, "received")
	target := recordingPi(t, home, received)
	// The new handle knows no keys, and its Pi is idle: a follow-up would
	// start a turn.
	s := &conversation{id: aamTarget, cwd: home, workspace: aamWorkspace, rpc: target, state: "idle", commands: map[string]bool{}}
	c := &ConversationController{home: home, cfg: transport.Config{Home: home, UID: os.Geteuid()}, sessions: map[string]*conversation{aamTarget: s}}
	post := func(text string) (int, string) {
		body, _ := json.Marshal(map[string]string{"message": text, "command_id": key})
		req := httptest.NewRequest("POST", "http://unix/x", strings.NewReader(string(body)))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		c.sendAgentMessage(w, req, aamTarget, "follow_up")
		return w.Code, w.Body.String()
	}
	if code, out := post("Lisää syyskuu.\n"); code != 200 || !strings.Contains(out, `"outcome":"accepted"`) || !strings.Contains(out, `"message_id":"`+key+`"`) {
		t.Fatalf("repeat from history: %d %s", code, out)
	}
	if code, out := post("Lisää lokakuu.\n"); code != 409 || !strings.Contains(out, "idempotency_conflict") {
		t.Fatalf("other text from history: %d %s", code, out)
	}
	time.Sleep(100 * time.Millisecond)
	if _, err := os.Stat(received); !os.IsNotExist(err) {
		t.Fatalf("a repeated key reached Pi again: %v", err)
	}
}

func TestHistoryCarriesTheAgentsTextAndAttachmentPaths(t *testing.T) {
	for _, tc := range []struct {
		stored, text string
		want         bool
	}{
		{"Katso /api/v1/attachments/x", "Katso /api/v1/attachments/x", true},
		{"Katso /api/v1/attachments/x\nAttachment path: /home/a/attachments/x", "Katso /api/v1/attachments/x", true},
		{"a\nAttachment path: /p/1\nAttachment path: /p/2", "a", true},
		{"a and more", "a", false},
		{"b", "a", false},
	} {
		if got := historyCarries(tc.stored, tc.text); got != tc.want {
			t.Errorf("historyCarries(%q, %q) = %v", tc.stored, tc.text, got)
		}
	}
}
