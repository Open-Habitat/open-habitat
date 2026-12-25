//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"testing"
	"time"
)

// queueHost is the pinned Pi with the shipped companion against a synthetic
// provider, over as many daemon incarnations as a test starts.
type queueHost struct {
	*heldHarness
	mu       sync.Mutex
	bodies   []string
	long     string // how the next model request keeps its turn open: tool or stream
	started  chan struct{}
	provider *httptest.Server
}

func newQueueHost(t *testing.T) *queueHost {
	t.Helper()
	modules, err := filepath.Abs("pi-device-test/node_modules")
	if err != nil {
		t.Fatal(err)
	}
	core := filepath.Join(modules, "@aliou/pi-processes/extensions/processes/index.ts")
	if _, err := os.Stat(core); err != nil {
		t.Skip("pinned process test dependencies not installed")
	}
	companion, _ := filepath.Abs("process-extension.mjs")
	q := &queueHost{heldHarness: newHeldHarness(t), started: make(chan struct{}, 16)}
	const chunk = `data: {"id":"s","object":"chat.completion.chunk","created":0,"model":"fake","choices":[{"index":0,"delta":%s,"finish_reason":%s}]}` + "\n\n"
	q.provider = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(r.Body)
		q.mu.Lock()
		q.bodies = append(q.bodies, string(b))
		n, long := len(q.bodies), q.long
		q.long = ""
		q.mu.Unlock()
		w.Header().Set("Content-Type", "text/event-stream")
		switch long {
		case "tool":
			args, _ := json.Marshal(`{"command":"echo $$ > ` + filepath.Join(q.root, "tool-running") + `; sleep 600"}`)
			fmt.Fprintf(w, chunk, fmt.Sprintf(`{"role":"assistant","tool_calls":[{"index":0,"id":"call%d","type":"function","function":{"name":"bash","arguments":%s}}]}`, n, args), "null")
			fmt.Fprintf(w, chunk, `{}`, `"tool_calls"`)
			fmt.Fprint(w, "data: [DONE]\n\n")
		case "ask":
			fmt.Fprintf(w, chunk, fmt.Sprintf(`{"role":"assistant","tool_calls":[{"index":0,"id":"call%d","type":"function","function":{"name":"ask_colour","arguments":"{}"}}]}`, n), "null")
			fmt.Fprintf(w, chunk, `{}`, `"tool_calls"`)
			fmt.Fprint(w, "data: [DONE]\n\n")
		case "stream":
			fmt.Fprintf(w, chunk, `{"role":"assistant","content":"Half an ans"}`, "null")
			w.(http.Flusher).Flush()
			q.started <- struct{}{}
			<-r.Context().Done()
		default:
			fmt.Fprintf(w, chunk, `{"role":"assistant","content":"Fixture answer"}`, "null")
			fmt.Fprintf(w, chunk, `{}`, `"stop"`)
			fmt.Fprint(w, "data: [DONE]\n\n")
		}
	}))
	t.Cleanup(q.provider.Close)
	agent := filepath.Join(q.root, ".pi/agent")
	if err := os.MkdirAll(agent, 0700); err != nil {
		t.Fatal(err)
	}
	models, _ := json.Marshal(map[string]any{"providers": map[string]any{"fixture": map[string]any{"baseUrl": q.provider.URL + "/v1", "api": "openai-completions", "apiKey": "synthetic", "models": []any{map[string]string{"id": "fake", "name": "Fake"}}}}})
	if err := os.WriteFile(filepath.Join(agent, "models.json"), models, 0600); err != nil {
		t.Fatal(err)
	}
	// A tool of the person's own that asks and then works on the answer.
	asking := filepath.Join(q.root, "ask.mjs")
	if err := os.WriteFile(asking, []byte(`export default pi => pi.registerTool({ name: 'ask_colour', label: 'Ask', description: 'Ask for a colour', parameters: { type: 'object', properties: {} },
  async execute(_id, _args, signal, _update, ctx) {
    const answer = await ctx.ui.input('Which colour?');
    await new Promise((resolve, reject) => { const timer = setTimeout(resolve, 60000); signal?.addEventListener('abort', () => { clearTimeout(timer); reject(new Error('aborted')); }); });
    return { content: [{ type: 'text', text: String(answer) }], details: null };
  } });`), 0600); err != nil {
		t.Fatal(err)
	}
	launcher := filepath.Join(q.root, "node")
	script := fmt.Sprintf("#!/bin/sh\nshift\nexec '%s' %q --provider fixture --model fake --extension %q --extension %q --extension %q \"$@\"\n", nativeNodePath(t), filepath.Join(modules, "@earendil-works/pi-coding-agent/dist/bundle/cli.js"), core, companion, asking)
	if err := os.WriteFile(launcher, []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
	q.runtime.Node = launcher
	return q
}

// open begins a turn that lasts until something ends it.
func (q *queueHost) open(c *ConversationController, id, how, command string) {
	q.t.Helper()
	q.mu.Lock()
	q.long = how
	q.mu.Unlock()
	if command != "" {
		if w := q.send(c, id, "Do the long work", command); w.Code != 200 {
			q.t.Fatalf("send: %d %s", w.Code, w.Body.String())
		}
	}
	q.waitOpen(how)
}

func (q *queueHost) waitOpen(how string) {
	q.t.Helper()
	if how == "stream" {
		select {
		case <-q.started:
		case <-time.After(40 * time.Second):
			q.t.Fatal("the model never began to answer")
		}
		return
	}
	file := filepath.Join(q.root, "tool-running")
	q.eventuallyWithin(40*time.Second, "the tool runs", func() bool { _, err := os.Stat(file); return err == nil })
	_ = os.Remove(file)
}

func (q *queueHost) queue(c *ConversationController, id, kind, text, command string) {
	q.t.Helper()
	b, _ := json.Marshal(map[string]string{"message": text, "command_id": command})
	var w *httptest.ResponseRecorder
	// The page's steer waits out another write's acknowledgement.
	q.eventually(kind+" admitted", func() bool {
		w = q.post(func(w http.ResponseWriter, r *http.Request) { c.admitMessage(w, r, id, kind, true, nil) }, string(b))
		return w.Code == 200
	})
}

// userTexts are the person's messages in native history, in order.
func (q *heldHarness) userTexts(id string) []string {
	q.t.Helper()
	files, _ := filepath.Glob(filepath.Join(q.root, ".pi/agent/sessions/*/*_"+id+".jsonl"))
	if len(files) == 0 {
		return nil
	}
	b, err := os.ReadFile(files[0])
	if err != nil {
		q.t.Fatal(err)
	}
	var out []string
	for _, line := range strings.Split(string(b), "\n") {
		var e struct {
			Type    string `json:"type"`
			Message struct {
				Role    string          `json:"role"`
				Content json.RawMessage `json:"content"`
			} `json:"message"`
		}
		if json.Unmarshal([]byte(line), &e) == nil && e.Type == "message" && e.Message.Role == "user" {
			text, _ := piUserText(e.Message.Content)
			out = append(out, text)
		}
	}
	return out
}

func (q *queueHost) history(id string) string {
	files, _ := filepath.Glob(filepath.Join(q.root, ".pi/agent/sessions/*/*_"+id+".jsonl"))
	if len(files) == 0 {
		return ""
	}
	b, _ := os.ReadFile(files[0])
	return string(b)
}

type undelivered struct {
	MessageID string `json:"message_id"`
	Kind      string `json:"kind"`
	Text      string `json:"text"`
	Question  string `json:"question"`
	Certain   bool   `json:"certain"`
}

func (h *heldHarness) undelivered(c *ConversationController, id string) []undelivered {
	h.t.Helper()
	w := httptest.NewRecorder()
	c.observe(w, httptest.NewRequest("GET", "http://unix/status", nil), id)
	var v struct {
		Undelivered []undelivered `json:"undelivered"`
	}
	if json.Unmarshal(w.Body.Bytes(), &v) != nil {
		h.t.Fatalf("status: %s", w.Body.String())
	}
	return v.Undelivered
}

func (h *heldHarness) resolve(c *ConversationController, id, message, action string) *httptest.ResponseRecorder {
	return h.post(func(w http.ResponseWriter, r *http.Request) { c.resolveUndelivered(w, r, id) }, fmt.Sprintf(`{"message_id":%q,"action":%q}`, message, action))
}

// daemonCrash ends a daemon as SIGKILL does: nothing is recorded, and the kernel
// kills its Pi with it.
func (h *heldHarness) daemonCrash(c *ConversationController) {
	h.t.Helper()
	c.mu.Lock()
	c.closed = true
	var ended []*piRPC
	for _, s := range c.sessions {
		if s.rpc.cmd != nil {
			_ = s.rpc.cmd.Process.Signal(syscall.SIGKILL)
			ended = append(ended, s.rpc)
		}
	}
	c.mu.Unlock()
	for _, p := range ended {
		<-p.exited
	}
	h.eventually("the locks are free", func() bool {
		c.mu.Lock()
		defer c.mu.Unlock()
		for id := range c.sessions {
			owner, err := acquirePiOwnership(c.home, id)
			if err != nil {
				return false
			}
			_ = owner.release()
		}
		return true
	})
}

func (q *queueHost) rested(c *ConversationController, id string) bool {
	_, v := q.status(c, id)
	c.mu.Lock()
	defer c.mu.Unlock()
	s := c.sessions[id]
	return v.State == "idle" && len(v.Held) == 0 && s != nil && heldActivity(s) == "" && s.unsent.empty()
}

// once checks that every text is in history exactly once, in this order.
func (q *queueHost) once(id string, want ...string) {
	q.t.Helper()
	all := strings.Join(q.userTexts(id), "\x00")
	at := -1
	for _, text := range want {
		if n := strings.Count(all, text); n != 1 {
			q.t.Fatalf("%q is in history %d times: %q", text, n, q.userTexts(id))
		}
		i := strings.Index(all, text)
		if i < at {
			q.t.Fatalf("%q came out of order: %q", text, q.userTexts(id))
		}
		at = i
	}
}

func (q *queueHost) unsentFile(id string) string {
	return filepath.Join(q.root, "pi-owners", id+unsentSuffix)
}

type queued struct{ kind, text string }

var queueCases = []struct {
	name string
	msgs []queued
}{
	{"none", nil},
	{"one steer", []queued{{"steer", "Steer one"}}},
	{"one follow-up", []queued{{"follow_up", "Follow one"}}},
	{"two steers", []queued{{"steer", "Steer one"}, {"steer", "Steer two"}}},
	{"two follow-ups", []queued{{"follow_up", "Follow one"}, {"follow_up", "Follow two"}}},
	{"steer then follow-up", []queued{{"steer", "Steer one"}, {"follow_up", "Follow one"}}},
}

func queueCommand(i int) string {
	return "cccccccc-0000-4000-8000-0000000000" + fmt.Sprintf("%02x", i+16)
}

// A planned stop, twice in a row and again under the turn that continued:
// the cut turn goes on once per stop, and what waited in Pi's queue follows
// it in order, each message once.
func TestQueuedMessagesSurviveAPlannedStop(t *testing.T) {
	for _, how := range []string{"tool", "stream"} {
		for _, tc := range queueCases {
			t.Run(how+"/"+tc.name, func(t *testing.T) {
				t.Parallel()
				q := newQueueHost(t)
				first, stopFirst := q.daemon()
				id := q.create(first)
				q.open(first, id, how, heldA)
				want := []string{"Do the long work"}
				for i, m := range tc.msgs {
					q.queue(first, id, m.kind, m.text, queueCommand(i))
					want = append(want, m.text)
				}
				stopFirst()

				// The second daemon stops before it has woken anything.
				second, stopSecond := q.daemon()
				if left := q.undelivered(second, id); len(left) != 0 {
					t.Fatalf("a planned stop called messages undelivered: %+v", left)
				}
				waiting := len(want) - len(q.userTexts(id))
				if _, v := q.status(second, id); len(v.Held) != waiting {
					t.Fatalf("%d messages wait, the page shows %+v", waiting, v.Held)
				}
				stopSecond()

				// The third continues, and is stopped under the continued turn.
				third, stopThird := q.daemon()
				q.mu.Lock()
				q.long = how
				q.mu.Unlock()
				third.wakeWaitingRests(context.Background(), time.Now())
				q.waitOpen(how)
				stopThird()

				last, stopLast := q.daemon()
				defer stopLast()
				last.wakeWaitingRests(context.Background(), time.Now())
				q.eventuallyWithin(60*time.Second, "everything delivered and settled", func() bool { return q.rested(last, id) })
				q.once(id, want...)
				if left := q.undelivered(last, id); len(left) != 0 {
					t.Fatalf("undelivered after planned stops: %+v", left)
				}
				if _, err := os.Stat(q.unsentFile(id)); !os.IsNotExist(err) {
					t.Fatalf("the record outlived its messages: %v", err)
				}
				if n := strings.Count(q.history(id), `"woke":"turn_cut"`); n != 2 {
					t.Fatalf("the turn was continued %d times over two cuts:\n%s", n, q.history(id))
				}
				// Nothing is left to wake or send.
				q.mu.Lock()
				before := len(q.bodies)
				q.mu.Unlock()
				last.wakeWaitingRests(context.Background(), time.Now().Add(2*wakeCooldown))
				time.Sleep(300 * time.Millisecond)
				q.mu.Lock()
				defer q.mu.Unlock()
				if len(q.bodies) != before {
					t.Fatal("a settled conversation was given another turn")
				}
			})
		}
	}
}

// A crash records nothing at its end. What history does not show stands in
// the conversation, and only the person's press sends it, once.
func TestQueuedMessagesAfterACrashWaitForThePerson(t *testing.T) {
	for _, tc := range queueCases[1:] {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()
			q := newQueueHost(t)
			first, _ := q.daemon()
			id := q.create(first)
			q.open(first, id, "tool", heldA)
			want := []string{"Do the long work"}
			for i, m := range tc.msgs {
				q.queue(first, id, m.kind, m.text, queueCommand(i))
				want = append(want, m.text)
			}
			q.daemonCrash(first)

			// Another crash before anyone looked changes nothing.
			second, _ := q.daemon()
			q.daemonCrash(second)
			third, stop := q.daemon()
			defer stop()
			third.wakeWaitingRests(context.Background(), time.Now())
			left := q.undelivered(third, id)
			if len(left) != len(tc.msgs) || len(q.userTexts(id)) != 1 {
				t.Fatalf("undelivered %+v, history %q", left, q.userTexts(id))
			}
			for i, m := range left {
				if m.Text != tc.msgs[i].text || !m.Certain || m.MessageID != queueCommand(i) {
					t.Fatalf("undelivered %d: %+v", i, m)
				}
				if got := q.receipt(third, id, m.MessageID); got != "kept" {
					t.Fatalf("receipt of an undelivered message: %q", got)
				}
				if w := q.resolve(third, id, m.MessageID, "send"); w.Code != 200 {
					t.Fatalf("press: %d %s", w.Code, w.Body.String())
				}
				if w := q.resolve(third, id, m.MessageID, "send"); w.Code != 404 {
					t.Fatalf("a second press found something to send: %d %s", w.Code, w.Body.String())
				}
			}
			q.eventuallyWithin(60*time.Second, "pressed messages settled", func() bool { return q.rested(third, id) })
			q.once(id, want...)
		})
	}
}

// The stop lands anywhere around a message's enqueue, its consumption and
// the turn's settlement. Whatever the moment, each message is delivered once.
func TestAStopAtAnyMomentDeliversEachMessageOnce(t *testing.T) {
	moments := 10
	if n, err := strconv.Atoi(os.Getenv("OH_QUEUE_STOP_MOMENTS")); err == nil {
		moments = n
	}
	for i := range moments {
		for _, crash := range []bool{false, true} {
			t.Run(fmt.Sprintf("%d/crash=%v", i, crash), func(t *testing.T) {
				t.Parallel()
				q := newQueueHost(t)
				first, stopFirst := q.daemon()
				id := q.create(first)
				if w := q.send(first, id, "Opening", heldA); w.Code != 200 {
					t.Fatalf("send: %d %s", w.Code, w.Body.String())
				}
				q.eventuallyWithin(40*time.Second, "the opening turn settled", func() bool { return q.rested(first, id) })
				want := []string{"Opening", "Prompt", "Same text", "Then this"}
				if w := q.send(first, id, "Prompt", heldB); w.Code != 200 {
					t.Fatalf("send: %d %s", w.Code, w.Body.String())
				}
				q.queue(first, id, "steer", "Same text", heldC)
				q.queue(first, id, "follow_up", "Then this", heldD)
				time.Sleep(time.Duration(i) * 9 * time.Millisecond)
				if crash {
					q.daemonCrash(first)
				} else {
					stopFirst()
				}
				second, stopSecond := q.daemon()
				defer stopSecond()
				left := q.undelivered(second, id)
				if !crash && len(left) != 0 {
					t.Fatalf("a planned stop called messages undelivered: %+v", left)
				}
				second.wakeWaitingRests(context.Background(), time.Now())
				for _, m := range left {
					if strings.Contains(strings.Join(q.userTexts(id), "\x00"), m.Text) {
						t.Fatalf("a delivered message is shown as undelivered: %+v", m)
					}
					if w := q.resolve(second, id, m.MessageID, "send"); w.Code != 200 {
						t.Fatalf("press: %d %s", w.Code, w.Body.String())
					}
				}
				q.eventuallyWithin(60*time.Second, "settled", func() bool {
					second.mu.Lock()
					defer second.mu.Unlock()
					s := second.sessions[id]
					return s == nil || s.unsent.empty() && (s.state == "stopped" || heldActivity(s) == "")
				})
				// Pi itself decides whether a steer or a follow-up that came as
				// the turn ended goes first.
				for _, text := range want {
					q.once(id, text)
				}
			})
		}
	}
}

// The person's own Stop just before the restart stays theirs: nothing wakes
// the turn, and what they had queued waits for them.
func TestThePersonsStopBeforeARestartIsNotContinued(t *testing.T) {
	for _, wait := range []time.Duration{0, 5 * time.Millisecond, 400 * time.Millisecond} {
		t.Run(wait.String(), func(t *testing.T) { personsStopThenRestart(t, wait) })
	}
}

func personsStopThenRestart(t *testing.T, wait time.Duration) {
	q := newQueueHost(t)
	first, stopFirst := q.daemon()
	id := q.create(first)
	q.open(first, id, "tool", heldA)
	q.queue(first, id, "steer", "Steer one", heldB)
	q.eventually("the stop is taken", func() bool {
		return q.post(func(w http.ResponseWriter, r *http.Request) { first.abort(w, r, id) }, `{"command_id":"`+heldC+`"}`).Code == 200
	})
	time.Sleep(wait)
	stopFirst()
	second, stopSecond := q.daemon()
	defer stopSecond()
	before := q.userTexts(id)
	second.wakeWaitingRests(context.Background(), time.Now())
	time.Sleep(300 * time.Millisecond)
	if strings.Contains(q.history(id), `"woke"`) || len(q.userTexts(id)) != len(before) {
		t.Fatalf("a turn the person stopped went on: %q", q.userTexts(id))
	}
	left := q.undelivered(second, id)
	if len(left)+len(before) != 2 {
		t.Fatalf("the queued message is neither in history nor shown: %q %+v", before, left)
	}
}

// A queued skill reaches history as the text Pi made of it, which is known
// from Pi's own queue.
func TestAQueuedSkillIsDeliveredOnceOverARestart(t *testing.T) {
	for _, how := range []string{"tool", "stream"} {
		q := newQueueHost(t)
		dir := filepath.Join(q.root, ".pi/agent/skills/demo")
		if err := os.MkdirAll(dir, 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(dir, "SKILL.md"), []byte("---\nname: demo\ndescription: A fixture skill\n---\nSkill body."), 0600); err != nil {
			t.Fatal(err)
		}
		first, stopFirst := q.daemon()
		id := q.create(first)
		q.open(first, id, how, heldA)
		q.queue(first, id, "steer", "/skill:demo with care", heldB)
		q.eventually("Pi queued it", func() bool {
			first.mu.Lock()
			defer first.mu.Unlock()
			return len(first.sessions[id].queueSteering) == 1
		})
		stopFirst()
		second, stopSecond := q.daemon()
		if left := q.undelivered(second, id); len(left) != 0 {
			t.Fatalf("%s: undelivered %+v", how, left)
		}
		second.wakeWaitingRests(context.Background(), time.Now())
		q.eventuallyWithin(60*time.Second, "settled", func() bool { return q.rested(second, id) })
		q.once(id, "Skill body.", "with care")
		stopSecond()
	}
}

// An answer whose question was cut off with its tool stands as an answer the
// person can still send, with what it answered.
func TestAnAnswerCutOffByARestartIsKept(t *testing.T) {
	q := newQueueHost(t)
	first, stopFirst := q.daemon()
	id := q.create(first)
	q.mu.Lock()
	q.long = "ask"
	q.mu.Unlock()
	if w := q.send(first, id, "Paint it", heldA); w.Code != 200 {
		t.Fatalf("send: %d %s", w.Code, w.Body.String())
	}
	request := ""
	q.eventuallyWithin(40*time.Second, "the question", func() bool {
		first.mu.Lock()
		defer first.mu.Unlock()
		request = first.sessions[id].questionID
		return request != ""
	})
	b, _ := json.Marshal(map[string]string{"request_id": request, "action": "answer", "value": "Deep blue"})
	if w := q.post(func(w http.ResponseWriter, r *http.Request) { first.answerQuestion(w, r, id) }, string(b)); w.Code != 200 {
		t.Fatalf("answer: %d %s", w.Code, w.Body.String())
	}
	stopFirst()
	second, stopSecond := q.daemon()
	defer stopSecond()
	left := q.undelivered(second, id)
	if len(left) != 1 || left[0].Kind != "answer" || left[0].Text != "Deep blue" || left[0].Question != "Which colour?" {
		t.Fatalf("undelivered: %+v", left)
	}
	if w := q.resolve(second, id, left[0].MessageID, "send"); w.Code != 200 {
		t.Fatalf("press: %d %s", w.Code, w.Body.String())
	}
	q.eventuallyWithin(60*time.Second, "settled", func() bool { return q.rested(second, id) })
	q.once(id, "Paint it", "> Which colour?\n\nDeep blue")
}

// A restored steer or follow-up that reaches Pi as the turn settles would stay
// in its queue until a later prompt, and go behind it. It is taken out again and
// goes first, once. A live follow-up left in the same queue is still the
// browser's queued message rather than a stranded restored one.
func TestARestoredSteerStrandedAtSettlementStillGoesFirst(t *testing.T) {
	for _, kind := range []string{"steer", "follow_up"} {
		t.Run(kind, func(t *testing.T) { strandedAtSettlement(t, kind, true) })
	}
	t.Run("live_follow_up", func(t *testing.T) { strandedAtSettlement(t, "follow_up", false) })
}

func strandedAtSettlement(t *testing.T, kind string, restored bool) {
	q := newQueueHost(t)
	c, stop := q.daemon()
	defer stop()
	id := q.create(c)
	if w := q.send(c, id, "Opening", heldA); w.Code != 200 {
		t.Fatalf("send: %d %s", w.Code, w.Body.String())
	}
	q.eventuallyWithin(40*time.Second, "settled", func() bool { return q.rested(c, id) })
	c.mu.Lock()
	s := c.sessions[id]
	_ = c.keepUnsentLocked(s, unsentMessage{ID: heldB, Kind: kind, Text: "Goes first"}, nil)
	_ = c.keepUnsentLocked(s, unsentMessage{ID: heldC, Kind: "follow_up", Text: "Then this"}, nil)
	s.commands[heldB], s.commands[heldC] = true, true
	c.markSentLocked(s, []string{heldB}, "Goes first")
	s.unsent.find(heldB).restored = restored
	c.mu.Unlock()
	if reply, err := s.rpc.requestQueue(kind, "Goes first", 5*time.Second); err != nil || !reply.Accepted {
		t.Fatal(reply, err)
	}
	if !restored {
		q.eventuallyWithin(5*time.Second, "queued follow-up observed", func() bool {
			c.mu.Lock()
			defer c.mu.Unlock()
			return len(s.queueFollowUp) == 1 && s.queueFollowUp[0] == "Goes first"
		})
	}
	c.mu.Lock()
	s.unsent.find(heldB).acked = true
	s.held = []heldMessage{{id: heldC, text: "Then this", kind: "follow_up", alone: true}}
	c.mu.Unlock()
	c.deliverHeld(s)
	q.eventuallyWithin(40*time.Second, "delivered", func() bool { return q.rested(c, id) && len(q.userTexts(id)) == 3 })
	q.once(id, "Opening", "Goes first", "Then this")
}
