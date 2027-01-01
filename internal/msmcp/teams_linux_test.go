//go:build linux

package msmcp

import (
	"encoding/json"
	"os"
	"os/exec"
	"strings"
	"sync/atomic"
	"testing"
	"testing/synctest"
	"time"

	"github.com/open-habitat/open-habitat/internal/tooloutcome"
)

func TestPrepareTeamsContent(t *testing.T) {
	const sig = "Signed & <help>\nSecond line"
	for _, tc := range []struct {
		name, format, input, want string
	}{
		{"plain", "text", "Hello\r\nworld", "Hello\nworld\n\n" + sig},
		{"deduplicated", "text", "Hello\n\n" + sig + "\n", "Hello\n\n" + sig + "\n"},
		{"quoted", "text", "Quoted:\n> Signed & <help>\n> Second line", "Quoted:\n> Signed & <help>\n> Second line\n\n" + sig},
		{"HTML", "html", "<b>Hello</b>", "<b>Hello</b><br/><br/>Signed &amp; &lt;help&gt;<br/>Second line"},
		{"HTML deduplicated", "html", "<p>Hello</p><p>Signed &amp; &lt;help&gt;<br>Second line</p>\n  ", "<p>Hello</p><p>Signed &amp; &lt;help&gt;<br/>Second line</p>\n  "},
		{"HTML quote", "html", "<blockquote>Signed &amp; &lt;help&gt;<br>Second line", "<blockquote>Signed &amp; &lt;help&gt;<br/>Second line</blockquote><br/><br/>Signed &amp; &lt;help&gt;<br/>Second line"},
		{"HTML hidden", "html", `<span hidden>Signed &amp; &lt;help&gt;<br>Second line</span>`, `<span hidden="">Signed &amp; &lt;help&gt;<br/>Second line</span><br/><br/>Signed &amp; &lt;help&gt;<br/>Second line`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			raw, _ := json.Marshal(teamsTestArgs("send-chat-message", tc.format, tc.input))
			checked, err := prepareTeamsArguments("send-chat-message", raw, sig)
			if err != nil {
				t.Fatal(err)
			}
			var got struct {
				Body struct {
					Body struct{ Content, ContentType string }
				}
			}
			_ = json.Unmarshal(checked, &got)
			if got.Body.Body.Content != tc.want || got.Body.Body.ContentType != tc.format {
				t.Fatalf("prepared = %+v, want %q (%s)", got.Body.Body, tc.want, tc.format)
			}
		})
	}
	raw, _ := json.Marshal(teamsTestArgs("send-chat-message", "text", strings.Repeat("界", 3999)))
	if _, err := prepareTeamsArguments("send-chat-message", raw, sig); err == nil || !strings.Contains(err.Error(), "does not fit") {
		t.Fatalf("oversized message was not plainly refused: %v", err)
	}
}

func teamsTestArgs(tool, format, body string) map[string]any {
	out := map[string]any{"body": map[string]any{"body": map[string]string{"contentType": format, "content": body}}}
	if tool == "send-chat-message" {
		out["chatId"] = "chat-1"
	} else {
		out["teamId"], out["channelId"] = "team-1", "channel-1"
		if tool == "reply-to-channel-message" {
			out["chatMessageId"] = "parent-1"
		}
	}
	return out
}

// prepareTeamsForTest uses the real ticket store without a socket or upstream
// child, so the pending and approved stages can use a synthetic clock.
func prepareTeamsForTest(t *testing.T, c *client, b Binding) (ticket string, frozen json.RawMessage, refusal string) {
	t.Helper()
	const tool = "send-chat-message"
	var reply struct {
		Result struct {
			Ticket    string
			Arguments json.RawMessage
		}
		Error rpcError
	}
	c.enqueue = func(line []byte) {
		if err := json.Unmarshal(line, &reply); err != nil {
			t.Fatal(err)
		}
	}
	params, err := json.Marshal(map[string]any{"name": tool, "arguments": teamsTestArgs(tool, "text", "Tomorrow at ten.")})
	if err != nil {
		t.Fatal(err)
	}
	c.prepareTeams(json.RawMessage(`1`), b, &meta{names: []string{tool}}, params)
	return reply.Result.Ticket, reply.Result.Arguments, reply.Error.Message
}

func TestTeamsApprovalWaitsForPerson(t *testing.T) {
	pi, err := os.FindProcess(os.Getpid())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = pi.Release() })
	synctest.Test(t, func(t *testing.T) {
		s := NewServer(nil, Options{TeamsSignature: func(string) (string, error) { return "Example signature", nil }})
		// The prepare relay is short-lived; delivery comes through another
		// connection from the same Pi.
		prepareRelay := &client{s: s, hello: Hello{Area: "teams"}, pi: pi}
		deliveryRelay := &client{s: s, pi: pi}
		binding := Binding{Account: "example", Key: "example", TeamsAccount: "example"}
		ticket, frozen, refusal := prepareTeamsForTest(t, prepareRelay, binding)
		if ticket == "" {
			t.Fatal(refusal)
		}
		time.Sleep(24 * time.Hour)
		later, _, refusal := prepareTeamsForTest(t, prepareRelay, binding)
		if later == "" {
			t.Fatal(refusal)
		}
		if !s.AnswerTeams(pi, ticket, true) || s.AnswerTeams(pi, ticket, true) {
			t.Fatal("the next-day answer did not approve exactly once")
		}
		marker := func(ticket string) json.RawMessage { return json.RawMessage(`{"body":"oh-teams:` + ticket + `"}`) }
		otherPi := &client{s: s, pi: &os.Process{Pid: pi.Pid}}
		if otherPi.takeTeams(binding, "send-chat-message", marker(ticket)) != nil {
			t.Fatal("an unrelated Pi with the same numeric PID could spend the approval")
		}
		if got := deliveryRelay.takeTeams(binding, "send-chat-message", marker(ticket)); string(got) != string(frozen) {
			t.Fatalf("next-day delivery = %s, want frozen message %s", got, frozen)
		}
		if deliveryRelay.takeTeams(binding, "send-chat-message", marker(ticket)) != nil {
			t.Fatal("next-day approval could be spent twice")
		}
		if !s.AnswerTeams(pi, later, true) {
			t.Fatal("the second question could not be approved")
		}
		time.Sleep(5*time.Minute + time.Second)
		if deliveryRelay.takeTeams(binding, "send-chat-message", marker(later)) != nil {
			t.Fatal("an unused approval outlived its five-minute send window")
		}
	})
}

func TestTeamsApprovalCapacityReclaimsEndedPi(t *testing.T) {
	cmd := exec.Command("sleep", "30")
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	defer func() {
		_ = cmd.Process.Kill()
		_ = cmd.Wait()
	}()
	live, err := os.FindProcess(os.Getpid())
	if err != nil {
		t.Fatal(err)
	}
	defer live.Release()
	s := NewServer(nil, Options{TeamsSignature: func(string) (string, error) { return "", nil }})
	c := &client{s: s, hello: Hello{Area: "teams"}, pi: cmd.Process}
	b := Binding{Account: "example", Key: "example", TeamsAccount: "example"}
	oldest, _, refusal := prepareTeamsForTest(t, c, b)
	if oldest == "" {
		t.Fatal(refusal)
	}
	c.pi = live
	for i := 1; i < teamsPendingLimit; i++ {
		if ticket, _, refusal := prepareTeamsForTest(t, c, b); ticket == "" {
			t.Fatalf("ticket %d: %s", i, refusal)
		}
	}
	if ticket, _, refusal := prepareTeamsForTest(t, c, b); ticket != "" || !strings.Contains(refusal, "Too many Teams messages") {
		t.Fatalf("live questions should hold all places: %q, %q", ticket, refusal)
	}
	if err := cmd.Process.Kill(); err != nil {
		t.Fatal(err)
	}
	_ = cmd.Wait()
	if s.AnswerTeams(cmd.Process, oldest, true) {
		t.Fatal("accepted an answer for an ended Pi")
	}
	if ticket, _, refusal := prepareTeamsForTest(t, c, b); ticket == "" {
		t.Fatalf("did not reclaim the ended Pi's place: %s", refusal)
	}
	if _, present := s.teams[oldest]; present || len(s.teams) != teamsPendingLimit {
		t.Fatal("only the ended Pi's question should have been replaced")
	}
}

func TestTeamsApprovalFreezesDeliveryAndSpendsOnce(t *testing.T) {
	var current atomic.Value
	current.Store("Example A")
	h := newHarness(t, Options{TeamsSignature: func(string) (string, error) { return current.Load().(string), nil }})
	pi := h.srv.opt.Asks(os.Getppid())
	cl := h.dial("a@example.test", "teams")
	prepare := func(tool string, args map[string]any) (string, json.RawMessage) {
		t.Helper()
		cl.request(1, teamsPrepareMethod, map[string]any{"name": tool, "arguments": args})
		msg := cl.next(5 * time.Second)
		var p struct {
			Ticket    string
			Arguments json.RawMessage
		}
		if json.Unmarshal(msg["result"], &p) != nil || len(p.Ticket) != 48 {
			t.Fatalf("prepare: %v (%s)", msg, errMessage(msg))
		}
		return p.Ticket, p.Arguments
	}
	expectRefused := func(client *mcpClient, tool string, args map[string]any) {
		t.Helper()
		msg := client.call(2, tool, args)
		if got := errMessage(msg); got != errTeamsApproval.Message {
			t.Fatalf("expected refusal, got %q", got)
		}
	}
	for i, tool := range []string{"send-chat-message", "send-channel-message", "reply-to-channel-message"} {
		var content = "See you tomorrow."
		format := "text"
		if i == 2 {
			format = "html"
			content = `See you tomorrow <at user-id="11111111-2222-4333-8444-555555555555">Example</at>`
		}
		current.Store("Example A")
		args := teamsTestArgs(tool, format, content)
		ticket, frozen := prepare(tool, args)
		if !strings.Contains(string(frozen), "Example A") || i == 2 && (!strings.Contains(string(frozen), `"mentions":[{"id":0`) || strings.Contains(string(frozen), "user-id")) {
			t.Fatalf("prepared preview data: %s", frozen)
		}
		expectRefused(cl, tool, args)
		marker := map[string]any{"body": "oh-teams:" + ticket, "chatId": "different", "teamId": "different", "channelId": "different"}
		expectRefused(cl, tool, marker)
		current.Store("Example B")
		if h.srv.AnswerTeams(&os.Process{Pid: pi.Pid}, ticket, true) || !h.srv.AnswerTeams(pi, ticket, true) {
			t.Fatal("only the asking Pi may receive the answer")
		}
		other := h.dial("b@example.test", "teams")
		expectRefused(other, tool, marker)
		wrongTool := "send-channel-message"
		if tool == wrongTool {
			wrongTool = "send-chat-message"
		}
		expectRefused(cl, wrongTool, marker)
		msg := cl.call(3, tool, marker)
		if errMessage(msg) != "" {
			t.Fatalf("send: %s", errMessage(msg))
		}
		actual := h.lines("teams")
		if len(actual) != i+1 || actual[i] != string(frozen) {
			t.Fatalf("stand-in received %v, want %s", actual, frozen)
		}
		expectRefused(cl, tool, marker)
	}
	tool := "send-chat-message"
	ticket, _ := prepare(tool, teamsTestArgs(tool, "text", "Lose upstream reply."))
	if !h.srv.AnswerTeams(pi, ticket, true) {
		t.Fatal("could not approve")
	}
	marker := map[string]any{"body": "oh-teams:" + ticket}
	response := cl.call(4, tool, marker)
	assertToolOutcome(t, response, tooloutcome.MicrosoftWrite, errUpstream.Message)
	expectRefused(cl, tool, marker)
	if count := len(h.lines("teams")); count != 4 {
		t.Fatalf("lost reply replayed: %d calls", count)
	}
	ticket, _ = prepare(tool, teamsTestArgs(tool, "text", "Denied."))
	if !h.srv.AnswerTeams(pi, ticket, false) || h.srv.AnswerTeams(pi, ticket, true) {
		t.Fatal("denial did not retire the prepared call")
	}
	expectRefused(cl, tool, map[string]any{"body": "oh-teams:" + ticket})
	if got := h.lines("teams"); len(got) != 4 {
		t.Fatal(got)
	}
}
