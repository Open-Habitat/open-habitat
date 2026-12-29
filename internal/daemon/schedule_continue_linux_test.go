//go:build linux

package daemon

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"hash/fnv"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/core"
)

func continuedFixtureSchedule(t *testing.T, h *heldHarness, id string, due time.Time) schedule {
	t.Helper()
	scheduleAdmissionTestHome(t, h.root)
	v := readScheduleTestFile(t, h.root)
	s := &v.Schedules[0]
	s.WorkspaceID, s.Model, s.Thinking = h.workspace, "openai/scheduled", "high"
	s.RunCount, s.NextAt = 1, stamp(due)
	s.Runs = []scheduleRun{{N: 1, State: "done", Trigger: "schedule", AgentID: "pi:" + id, DueAt: stamp(due.Add(-24 * time.Hour)), StartedAt: stamp(due.Add(-24 * time.Hour))}}
	if err := saveSchedules(h.root, v); err != nil {
		t.Fatal(err)
	}
	return *s
}

func latestContinued(t *testing.T, h *heldHarness) scheduleRun {
	t.Helper()
	v, err := readSchedules(h.root)
	if err != nil || len(v.Schedules) != 1 || len(v.Schedules[0].Runs) == 0 {
		t.Fatalf("schedule record unavailable: %v", err)
	}
	for i := len(v.Schedules[0].Runs) - 1; i >= 0; i-- {
		if r := v.Schedules[0].Runs[i]; r.continued() || r.Reason == "conversation_busy" {
			return r
		}
	}
	return scheduleRun{}
}

// The loopback HTTP fixture uses the same seed and delay cap as the browser
// harness. Every barrier below still asserts the causal order, even at zero
// jitter; the jitter varies the RPC/provider/event interleaving around it.
func continuedReplyJitter(n int) time.Duration {
	ms, _ := strconv.Atoi(os.Getenv("OH_REPLY_DELAY_MS"))
	if ms <= 0 {
		return 0
	}
	h := fnv.New32a()
	_, _ = fmt.Fprintf(h, "%s:%d", os.Getenv("OH_REPLY_SEED"), n)
	return time.Duration(h.Sum32()%uint32(ms+1)) * time.Millisecond
}

func TestContinuedScheduleNativeRestoresAndDrains(t *testing.T) {
	for _, mode := range []string{"success", "fallback", "abort", "restart", "owner-unavailable", "owner-replacement", "shared", "rewind", "memory", "note-failed", "overflow", "live-fit", "live-oversize", "week"} {
		t.Run(mode, func(t *testing.T) {
			h := newHeldHarness(t)
			ownerUnavailable := mode == "owner-unavailable" || mode == "owner-replacement"
			liveBatch := mode == "live-fit" || mode == "live-oversize"
			week := mode == "week"
			batch := strings.Repeat("Fixture tool data. ", 950)
			if mode == "live-oversize" {
				batch = strings.Repeat("Fixture tool data. ", 6500)
			}
			pkg, _ := filepath.Abs("pi-device-test/node_modules/@earendil-works/pi-coding-agent")
			if _, err := os.Stat(filepath.Join(pkg, "dist/bundle/cli.js")); err != nil {
				t.Fatalf("pinned Pi test dependency unavailable: %v; run scripts/prepare-pi-test-deps.sh", err)
			}
			node, err := exec.LookPath("node")
			if err != nil {
				t.Fatal(err)
			}
			ext, err := installProcessExtension(t.TempDir())
			if err != nil {
				t.Fatal(err)
			}
			wrapper := filepath.Join(h.root, "pi-fixture")
			args := fmt.Sprintf("#!/bin/sh\nexec '%s' \"$@\" --extension '%s'", node, ext)
			if mode == "restart" || ownerUnavailable {
				fault := filepath.Join(h.root, "restart-fault.mjs")
				if err := os.WriteFile(fault, []byte(`import {existsSync, writeFileSync} from 'node:fs';
export default pi => pi.on('session_start', (_event, ctx) => {
  const file = process.env.HOME + '/restore-write-interrupted';
  const append = ctx.sessionManager.appendModelChange;
  ctx.sessionManager.appendModelChange = function(provider, model) {
    if (model === 'owner' && !existsSync(file) && this.getBranch().some(e => e.customType === 'oh-schedule-settled')) {
      writeFileSync(file, '1');
      process.exit(91);
    }
    return append.call(this, provider, model);
  };
});
`), 0600); err != nil {
					t.Fatal(err)
				}
				args += fmt.Sprintf(" --extension '%s'", fault)
			}
			if mode == "rewind" {
				ext := filepath.Join(h.root, "rewind-choice.mjs")
				if err := os.WriteFile(ext, []byte(`export default pi => pi.registerCommand('fixture-owner-choice', {
  handler: async (target, ctx) => {
    const result = await ctx.navigateTree(target.trim(), { summarize: false });
    if (result.cancelled) throw new Error('fixture rewind cancelled');
    if (!await pi.setModel(ctx.modelRegistry.find('openai', 'alternate'))) throw new Error('fixture model missing');
    pi.setThinkingLevel('medium');
  },
});
`), 0600); err != nil {
					t.Fatal(err)
				}
				args += fmt.Sprintf(" --extension '%s'", ext)
			}
			if liveBatch {
				tool := filepath.Join(h.root, "batch-tool.mjs")
				fixture := fmt.Sprintf(`export default pi => {
  pi.registerTool({name: 'fixture_batch', label: 'Fixture batch',
    description: 'Return synthetic data', parameters: {type: 'object', properties: {}},
    execute: async () => ({content: [{type: 'text', text: %q}], details: {}}),
  });
  // Require a real Pi compaction cancellation, not a cut never attempted.
  pi.on('session_compact_failed', event => {
    if (event.reason === 'threshold' && event.aborted) pi.appendEntry('fixture-cut-cancelled', {});
  });
};`, batch)
				if err := os.WriteFile(tool, []byte(fixture), 0600); err != nil {
					t.Fatal(err)
				}
				args += fmt.Sprintf(" --extension '%s'", tool)
			}
			if err := os.WriteFile(wrapper, []byte(args+"\n"), 0700); err != nil {
				t.Fatal(err)
			}
			h.runtime = &core.PiRuntimeConfig{Node: wrapper, Entry: filepath.Join(pkg, "dist/index.js"), Manifest: filepath.Join(pkg, "package.json")}
			type message struct {
				Role    string          `json:"role"`
				Content json.RawMessage `json:"content"`
			}
			type request struct {
				Model    string    `json:"model"`
				Thinking string    `json:"reasoning_effort"`
				Messages []message `json:"messages"`
			}
			isNote := func(body request) bool {
				for _, msg := range body.Messages {
					if strings.Contains(string(msg.Content), "Create compact memory for a recurring conversation") {
						return true
					}
				}
				return false
			}
			requests := make(chan request, 16)
			letScheduleEnd := make(chan struct{})
			var endOnce sync.Once
			end := func() { endOnce.Do(func() { close(letScheduleEnd) }) }
			var providerCalls atomic.Int32
			provider := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				var body request
				if r.URL.Path != "/v1/chat/completions" || json.NewDecoder(r.Body).Decode(&body) != nil {
					t.Error("unexpected fixture provider request")
					w.WriteHeader(400)
					return
				}
				requests <- body
				n := providerCalls.Add(1)
				time.Sleep(continuedReplyJitter(int(n)))
				if body.Model == "scheduled" && (mode == "memory" || mode == "note-failed" || week) && isNote(body) {
					// The isolated note call uses the provider without start hooks
					// or tools, and receives the old native source key as data.
					content := `{"invalid":true}`
					if mode == "memory" || week {
						var input string
						var evidence struct{ Evidence []struct{ Key string } }
						last := body.Messages[len(body.Messages)-1].Content
						if json.Unmarshal(last, &input) != nil {
							var blocks []struct{ Text string }
							if err := json.Unmarshal(last, &blocks); err == nil && len(blocks) == 1 {
								input = blocks[0].Text
							}
						}
						if json.Unmarshal([]byte(input), &evidence) != nil || len(evidence.Evidence) == 0 {
							t.Error("no native sources in note prompt")
						} else {
							content = fmt.Sprintf(`{"rows":[{"text":"A fictional open matter.","refs":[%q]}]}`, evidence.Evidence[0].Key)
						}
					}
					w.Header().Set("Content-Type", "text/event-stream")
					for _, choice := range []map[string]any{
						{"index": 0, "delta": map[string]string{"role": "assistant", "content": content}, "finish_reason": nil},
						{"index": 0, "delta": map[string]string{}, "finish_reason": "stop"},
					} {
						chunk, _ := json.Marshal(map[string]any{"id": "note-fixture", "object": "chat.completion.chunk", "created": 0,
							"model": body.Model, "choices": []any{choice}, "usage": map[string]int{"prompt_tokens": 9, "completion_tokens": 7, "total_tokens": 16}})
						fmt.Fprintf(w, "data: %s\n\n", chunk)
					}
					fmt.Fprint(w, "data: [DONE]\n\n")
					return
				}
				if body.Model == "scheduled" {
					select {
					case <-letScheduleEnd:
					case <-r.Context().Done():
						return
					}
					if liveBatch && n == 2 {
						w.Header().Set("Content-Type", "text/event-stream")
						fmt.Fprint(w, `data: {"id":"batch","object":"chat.completion.chunk","created":0,"model":"scheduled","choices":[{"index":0,"delta":{"role":"assistant","tool_calls":[{"index":0,"id":"call_batch","type":"function","function":{"name":"fixture_batch","arguments":"{}"}}]},"finish_reason":null}]}`+"\n\n")
						fmt.Fprint(w, `data: {"id":"batch","object":"chat.completion.chunk","created":0,"model":"scheduled","choices":[{"index":0,"delta":{},"finish_reason":"tool_calls"}],"usage":{"prompt_tokens":240,"completion_tokens":8,"total_tokens":248}}`+"\n\ndata: [DONE]\n\n")
						return
					}
					if mode == "overflow" {
						w.Header().Set("Content-Type", "application/json")
						w.WriteHeader(http.StatusBadRequest)
						fmt.Fprint(w, `{"error":{"message":"This model's maximum context length is 32768 tokens","type":"invalid_request_error","code":"context_length_exceeded"}}`)
						return
					}
					if mode == "fallback" {
						w.Header().Set("Content-Type", "application/json")
						w.WriteHeader(http.StatusTooManyRequests)
						fmt.Fprint(w, `{"error":{"message":"Synthetic rate limit exceeded","type":"rate_limit_error"}}`)
						return
					}
				}
				w.Header().Set("Content-Type", "text/event-stream")
				answer := "fixture answer from " + body.Model
				if week && body.Model == "scheduled" {
					answer += strings.Repeat(" Inspected another blue bicycle.", 360)
				}
				for i, delta := range []map[string]string{{"role": "assistant", "content": answer}, {}} {
					var finish any
					if i == 1 {
						finish = "stop"
					}
					b, _ := json.Marshal(map[string]any{"id": "synthetic", "object": "chat.completion.chunk", "created": 0, "model": body.Model,
						"choices": []any{map[string]any{"index": 0, "delta": delta, "finish_reason": finish}},
						"usage":   map[string]int{"prompt_tokens": 240, "completion_tokens": 8, "total_tokens": 248}})
					fmt.Fprintf(w, "data: %s\n\n", b)
				}
				fmt.Fprint(w, "data: [DONE]\n\n")
			}))
			defer provider.Close()
			defer end()
			if err := os.MkdirAll(filepath.Join(h.root, ".pi", "agent"), 0700); err != nil {
				t.Fatal(err)
			}
			h.setFile(".pi/agent/auth.json", `{"openai":{"type":"api_key","key":"sk-fixture-not-a-key"}}`)
			settings := `{"defaultProvider":"openai","defaultModel":"owner","defaultThinkingLevel":"low","retry":{"enabled":false}}`
			if liveBatch {
				settings = strings.TrimSuffix(settings, "}") + `,"compaction":{"reserveTokens":22000,"keepRecentTokens":1000}}`
			} else if mode == "memory" {
				settings = strings.TrimSuffix(settings, "}") + `,"compaction":{"keepRecentTokens":200}}`
			}
			h.setFile(".pi/agent/settings.json", settings)
			const ownerCatalog = `{"id":"owner","name":"Owner","reasoning":true},`
			window := 128_000
			if mode == "memory" || mode == "note-failed" || liveBatch || week {
				window = 26_000
			}
			modelJSON := fmt.Sprintf(`{"providers":{"openai":{"baseUrl":%q,"api":"openai-completions","authHeader":true,"models":[%s{"id":"scheduled","name":"Scheduled","reasoning":true,"contextWindow":%d},{"id":"alternate","name":"Alternate","reasoning":true}]}}}`, provider.URL+"/v1", ownerCatalog, window)
			h.setFile(".pi/agent/models.json", modelJSON)
			c, stop := h.daemon()
			defer stop()
			c.FixtureSetCatalogModel(func(_, _, _ string) (string, bool, error) { return "available", true, nil })
			if _, err := applyPreferences(h.root, preferencesWrite{Experimental: map[string]bool{"schedule-continuation": true}}); err != nil {
				t.Fatal(err)
			}
			if !week {
				c.scheduleContinues = func(schedule) bool { return true }
			}
			readProvider := func(want string) request {
				t.Helper()
				select {
				case got := <-requests:
					if got.Model != want {
						t.Fatalf("provider used %q, want %q (%+v)", got.Model, want, latestContinued(t, h))
					}
					return got
				case <-time.After(15 * time.Second):
					run := latestContinued(t, h)
					if run.Admission != nil {
						t.Logf("attempt: %+v; memory: %+v", run.Admission.latest(), run.Admission.latest().Memory)
					}
					t.Fatalf("no request on %q; schedule record: %+v", want, run)
				}
				return request{}
			}
			if week {
				end()
				qualifyContinuedWeek(t, h, c, func() (note, corrected, priorReport bool) {
					got := readProvider("scheduled")
					for _, m := range got.Messages {
						text := string(m.Content)
						corrected = corrected || strings.Contains(text, "The owner corrected the weekly report.")
						priorReport = priorReport || strings.Contains(text, "Inspected another blue bicycle.")
					}
					return isNote(got), corrected, priorReport
				})
				return
			}
			id := h.create(c)
			h.eventually("initial Pi ready", func() bool { _, s := h.status(c, id); return s.State == "idle" })
			seedText := "Personal seed message."
			if mode == "memory" || mode == "note-failed" {
				seedText += strings.Repeat(" Past bicycle inventory.", 2200)
			}
			if w := h.send(c, id, seedText, heldA); w.Code != 200 {
				t.Fatal(w.Body.String())
			}
			seed := readProvider("owner")
			h.eventually("initial Pi settled", func() bool {
				return c.liveSession(id) != nil && func() bool {
					c.mu.Lock()
					defer c.mu.Unlock()
					return c.continuedIdleLocked(c.sessions[id])
				}()
			})
			s := continuedFixtureSchedule(t, h, id, time.Now().Add(time.Hour))
			if mode == "fallback" || mode == "live-oversize" {
				if err := changeSchedules(h.root, func(v *schedulesFile) (bool, error) {
					v.Schedules[0].FallbackModel, v.Schedules[0].FallbackThinking = "openai/alternate", "medium"
					return true, nil
				}); err != nil {
					t.Fatal(err)
				}
			}
			if mode == "shared" {
				invite := memberControl{Action: "invite", Subject: "github:203", DisplayName: "Example Participant"}
				if _, _, status, code := c.changeMember(id, invite); status != 0 {
					t.Fatalf("test invitation: %d %s", status, code)
				}
			}
			if _, status, code := c.runNow(s.ID, "person"); status != 0 {
				t.Fatalf("run now: %d %s", status, code)
			}
			if mode == "memory" || mode == "note-failed" {
				if note := readProvider("scheduled"); !isNote(note) {
					t.Fatalf("expected isolated note request before native start: %+v", latestContinued(t, h).Admission.latest().Memory)
				}
			}
			scheduled := readProvider("scheduled")
			if mode != "shared" {
				r := httptest.NewRequest(http.MethodGet, "http://unix/status", nil)
				r.Header.Set(scheduleContinuationHeader, "1")
				w := httptest.NewRecorder()
				c.observe(w, r, id)
				var models struct {
					Owner  *piStartupChoice `json:"startup_choice"`
					Active *piStartupChoice `json:"active_schedule_model"`
				}
				if err := json.Unmarshal(w.Body.Bytes(), &models); err != nil || models.Active == nil || models.Active.Model != "scheduled" || models.Active.Thinking != "high" || models.Owner == nil || models.Owner.Model != "owner" {
					t.Fatalf("scoped status changed the owner choice or hid the working model: %s (%v)", w.Body, err)
				}
			}
			if liveBatch {
				end()
				if mode == "live-fit" {
					next := readProvider("scheduled")
					if !slices.ContainsFunc(next.Messages, func(m message) bool { return m.Role == "tool" && strings.Contains(string(m.Content), batch) }) {
						t.Fatal("next request lost the live tool result after the cancelled cut")
					}
				}
				h.eventually("live batch settled", func() bool { return latestContinued(t, h).State != "running" })
				run := latestContinued(t, h)
				if mode == "live-fit" && (run.State != "done" || providerCalls.Load() != 3) ||
					mode == "live-oversize" && (run.State != "failed" || run.Reason != scheduleContextTooLarge || providerCalls.Load() != 2) {
					t.Fatalf("live batch delivery or fit refusal: %+v; calls=%d", run, providerCalls.Load())
				}
				sessions, err := nativeSessions(c.nativeCfg())
				if err != nil {
					t.Fatal(err)
				}
				i := slices.IndexFunc(sessions, func(s nativeSession) bool { return s.id == strings.TrimPrefix(id, "pi:") })
				if i < 0 {
					t.Fatalf("no native history for %s", id)
				}
				raw, err := os.ReadFile(sessions[i].path)
				if err != nil || !bytes.Contains(raw, []byte(batch)) || !bytes.Contains(raw, []byte(`"customType":"fixture-cut-cancelled"`)) || bytes.Contains(raw, []byte(`"type":"compaction"`)) {
					t.Fatalf("live batch missing from raw history or unexpectedly compacted: %v", err)
				}
				if mode == "live-oversize" {
					h.eventually("owner route returned", func() bool {
						c.mu.Lock()
						defer c.mu.Unlock()
						return c.continuedIdleLocked(c.sessions[id])
					})
					if w := h.send(c, id, "Continue helping at the owner's larger window.", heldB); w.Code != 200 {
						t.Fatal(w.Body.String())
					}
					next := readProvider("owner")
					if !slices.ContainsFunc(next.Messages, func(m message) bool { return m.Role == "tool" && strings.Contains(string(m.Content), batch) }) {
						t.Fatal("owner could not continue with the original live tool result")
					}
				}
				return
			}
			if mode == "overflow" || mode == "memory" || mode == "note-failed" {
				end()
				h.eventually("continued attempt settled", func() bool { return latestContinued(t, h).State != "running" })
				run := latestContinued(t, h)
				memory := run.Admission.latest().Memory
				if memory == nil || !memory.MayStart || run.Admission.latest().Start == "" {
					t.Fatalf("missing distinct preparation and start: %+v %+v", run, memory)
				}
				if mode == "overflow" {
					if run.State != "failed" || run.Reason != scheduleContextTooLarge || providerCalls.Load() != 2 {
						t.Fatalf("provider-overflow start was replayed or not explained: %+v; calls=%d", run, providerCalls.Load())
					}
				} else {
					if run.State != "done" || memory.Usage == nil || memory.Usage.TotalTokens != 16 {
						t.Fatalf("note outcome replaced the run outcome or lost usage: %+v %+v", run, memory)
					}
					if sample := run.Admission.latest().MemorySample; sample == nil || sample.Growth == nil || *sample.Growth != 8 {
						t.Fatalf("missing growth of the scheduled reply, distinct from the note: %+v", sample)
					}
					seenNote := false
					for _, msg := range scheduled.Messages {
						seenNote = seenNote || strings.Contains(string(msg.Content), "A fictional open matter.")
					}
					wantNote := mode == "memory"
					if seenNote != wantNote || (memory.Checkpoint != "") != wantNote || (memory.State == "note_failed") == wantNote {
						t.Fatalf("wrong model projection or memory receipt: note=%t memory=%+v", seenNote, memory)
					}
					if wantNote {
						h.eventually("note writer released", func() bool {
							c.mu.Lock()
							defer c.mu.Unlock()
							return c.continuedIdleLocked(c.sessions[id])
						})
						note := c.scheduleNoteAt(id, memory.Checkpoint)
						if note == nil || len(note.Rows) != 1 || len(note.Rows[0].Sources) == 0 {
							t.Fatalf("managed note was not projected: %+v", note)
						}
						body, _ := json.Marshal(map[string]string{"base_checkpoint": memory.Checkpoint, "row": note.Rows[0].ID, "text": "The owner corrected the record."})
						revise := func(w http.ResponseWriter, r *http.Request) { c.reviseScheduleNote(w, r, id) }
						w := h.post(revise, string(body))
						var saved struct{ Checkpoint string }
						if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &saved) != nil {
							t.Fatalf("native correction: %d %s", w.Code, w.Body)
						}
						if corrected := c.scheduleNoteAt(id, saved.Checkpoint); corrected == nil || corrected.Revision != note.Revision+1 || corrected.Rows[0].Origin != "owner" || corrected.Rows[0].Text != "The owner corrected the record." || corrected.Rows[0].Sources[0] != note.Rows[0].Sources[0] {
							t.Fatalf("incorrect correction: %+v", corrected)
						}
						if w := h.post(revise, string(body)); w.Code != 409 || !strings.Contains(w.Body.String(), "stale_checkpoint") {
							t.Fatalf("another tab overwrote the new note: %d %s", w.Code, w.Body)
						}
						if w := h.send(c, id, strings.Repeat("The owner took a workshop inventory. ", 100), heldB); w.Code != 200 {
							t.Fatal(w.Body.String())
						}
						readProvider("owner")
						h.eventually("owner ready to compact", func() bool {
							c.mu.Lock()
							defer c.mu.Unlock()
							return c.continuedIdleLocked(c.sessions[id])
						})
						w = h.post(func(w http.ResponseWriter, r *http.Request) { c.compact(w, r, id) }, `{}`)
						if w.Code != 200 {
							t.Fatalf("the owner could not compact normally: %d %s", w.Code, w.Body)
						}
						readProvider("owner")
						source, err := c.noticeSource(id)
						if err != nil || source == nil {
							t.Fatalf("cannot read ordinary cut from history: %v", err)
						}
						latest := readNativeWindowSettled(source.path, h.cfg.UID, "", 1, "").lastCompaction
						if retained := c.scheduleNoteAt(id, latest); latest == saved.Checkpoint || retained == nil || retained.Rows[0].Text != "The owner corrected the record." || retained.Rows[0].Origin != "owner" {
							t.Fatalf("ordinary compaction displaced the authoritative correction: %s %+v", latest, retained)
						}
						if w := h.send(c, id, "What changed in the workshop?", heldC); w.Code != 200 {
							t.Fatal(w.Body.String())
						}
						afterCut := readProvider("owner")
						if !slices.ContainsFunc(afterCut.Messages, func(m message) bool {
							text := string(m.Content)
							return strings.Contains(text, "fixture answer from owner") && strings.Contains(text, "The owner corrected the record.")
						}) {
							t.Fatal("the next request lost either the ordinary summary or the exact correction")
						}
					}
				}
				return
			}
			if scheduled.Thinking != "high" {
				t.Fatalf("scheduled thinking: %q", scheduled.Thinking)
			}
			if mode == "shared" {
				run := latestContinued(t, h)
				if run.AgentID == "pi:"+id || run.AgentID == "" {
					t.Fatalf("run did not start in a fresh conversation: %+v", run)
				}
				for _, entry := range scheduled.Messages {
					if strings.Contains(string(entry.Content), id) || strings.Contains(string(entry.Content), "Personal seed message.") {
						t.Fatal("fresh run received content or a locator from the shared conversation")
					}
				}
				end()
				h.eventually("fresh run settled", func() bool { return latestContinued(t, h).State == "done" })
				source, err := c.noticeSource(id)
				if err != nil || source == nil {
					t.Fatalf("shared source unavailable: %v", err)
				}
				data, err := os.ReadFile(source.path)
				if err != nil || strings.Contains(string(data), "oh_schedule_admission") || strings.Contains(string(data), "fixture answer from scheduled") {
					t.Fatalf("schedule input or output was written to the shared conversation: %v", err)
				}
				return
			}
			if mode == "rewind" {
				end()
				h.eventually("settled scope released", func() bool {
					c.mu.Lock()
					defer c.mu.Unlock()
					return c.continuedIdleLocked(c.sessions[id])
				})
				run := latestContinued(t, h)
				live := c.liveSession(id)
				if ok, err := live.rpc.request("prompt", "/fixture-owner-choice "+run.Admission.latest().Start, 10*time.Second); err != nil || !ok {
					t.Fatalf("native rewind and selection: %v %v", ok, err)
				}
				choice, err := live.rpc.requestQueue("get_state", "", 5*time.Second)
				if err != nil || choice.Choice == nil || choice.Choice.Model != "alternate" || choice.Choice.Thinking != "medium" {
					t.Fatalf("explicit owner choice after rewind did not apply: %+v %v", choice, err)
				}
				source, err := c.noticeSource(id)
				if err != nil || source == nil {
					t.Fatalf("rewound history missing: %v", err)
				}
				var orphan, restored, start bool
				if err := walkNativeTail(source.path, h.cfg.UID, id, source.cwd, func(e nativeEntry) {
					var marker struct {
						CustomType string `json:"customType"`
					}
					if e.Type == "custom" && json.Unmarshal(e.Raw, &marker) == nil {
						orphan = orphan || marker.CustomType == "oh-schedule-model-owner"
						restored = restored || marker.CustomType == "oh-schedule-model-restored"
					}
					start = start || e.ID == run.Admission.latest().Start
				}); err != nil || !orphan || restored || start {
					t.Fatalf("rewind did not exercise a resurrected owner snapshot: %t %t %t %v", orphan, restored, start, err)
				}
				if w := h.send(c, id, "Personal words on the rewound branch.", heldB); w.Code != 200 {
					t.Fatal(w.Body.String())
				}
				if got := readProvider("alternate"); got.Thinking != "medium" {
					t.Fatalf("owner's thinking after rewind: %q", got.Thinking)
				}
				h.eventually("rewound person turn settled", func() bool {
					c.mu.Lock()
					defer c.mu.Unlock()
					return c.continuedIdleLocked(c.sessions[id])
				})
				_ = live.rpc.close()
				h.eventually("rewound writer reaped", func() bool { return h.stopped(c, id) })
				reopened, stopReopened := h.daemon()
				defer stopReopened()
				if w := h.send(reopened, id, "Personal words after restarting the rewound branch.", heldC); w.Code != 200 {
					t.Fatal(w.Body.String())
				}
				if got := readProvider("alternate"); got.Thinking != "medium" {
					t.Fatalf("restart reinstated an older choice: %q", got.Thinking)
				}
				return
			}
			if mode == "restart" || ownerUnavailable {
				// Freeze only daemon settlement: the real Pi may write its
				// finished reply but cannot receive a restoration RPC.
				c.wakeWork.Wait()
				run := latestContinued(t, h)
				c.starting(true, runKey(s.ID, run.N))
				c.mu.Lock()
				leaseEnded := c.sessions[id].scheduleLease.done
				c.mu.Unlock()
				const heldText = "My unsent words must survive the writer exit."
				if w := h.send(c, id, heldText, heldB); w.Code != 200 || h.receipt(c, id, heldB) != "held" {
					t.Fatalf("person's pre-exit send not held: %s", w.Body.String())
				}
				end()
				h.eventually("native attempt settled before daemon restoration", func() bool {
					span, ok := c.scheduleSpan(s, run)
					return ok && span.settle != ""
				})
				h.eventually("old writer reaped at the restore write", func() bool { return h.stopped(c, id) })
				select {
				case <-leaseEnded: // invitations on the old handle can proceed
				default:
					t.Fatal("reap stranded the old handle's lease completion")
				}
				if _, err := os.Stat(filepath.Join(h.root, "restore-write-interrupted")); err != nil {
					t.Fatalf("restart fault never fired: %v", err)
				}
				if ownerUnavailable {
					h.setFile(".pi/agent/models.json", strings.Replace(modelJSON, ownerCatalog, "", 1))
				}
				reopened, stopReopened := h.daemon()
				defer stopReopened()
				reopened.scheduleContinues = c.scheduleContinues
				reopened.settleRuns()
				reopened.wakeWork.Wait()
				if h.receipt(reopened, id, heldB) != "kept" {
					t.Fatal("an unplanned exit lost the person's held send")
				}
				input, _ := json.Marshal(map[string]any{"command_id": heldC, "message": heldText, "replaces": []string{heldB}})
				if w := h.post(func(w http.ResponseWriter, r *http.Request) { reopened.send(w, r, id) }, string(input)); w.Code != 200 {
					t.Fatalf("restart resend: %s", w.Body.String())
				}
				wantModel, wantThinking := "owner", seed.Thinking
				if ownerUnavailable {
					h.eventually("startup names the unavailable owner model and preserves the send", func() bool {
						reopened.mu.Lock()
						defer reopened.mu.Unlock()
						s := reopened.sessions[id]
						return s.startProblem == "schedule_owner_model_unavailable" && s.startupChoice != nil &&
							s.startupChoice.Model == "owner" && len(s.held) == 1 && s.held[0].text == heldText
					})
					select {
					case unexpected := <-requests:
						t.Fatalf("unavailable owner route sent on %q", unexpected.Model)
					default:
					}
					body := ""
					if mode == "owner-replacement" {
						wantModel, wantThinking = "alternate", "medium"
						body = `{"schedule_owner_choice":{"provider":"openai","model":"alternate","thinking":"medium"}}`
					} else {
						h.setFile(".pi/agent/models.json", modelJSON)
					}
					if w := h.post(func(w http.ResponseWriter, r *http.Request) { reopened.continueEnded(w, r, id) }, body); w.Code != 200 {
						t.Fatalf("retry after owner route returns: %s", w.Body.String())
					}
				}
				got := readProvider(wantModel)
				if got.Thinking != wantThinking {
					t.Fatalf("restart kept schedule thinking: %q, wanted %q", got.Thinking, wantThinking)
				}
				if mode == "owner-replacement" {
					h.eventually("recovered turn settled before reading the native file", func() bool {
						reopened.mu.Lock()
						defer reopened.mu.Unlock()
						return reopened.continuedIdleLocked(reopened.sessions[id])
					})
					// _startRun can save thinking of its own. Prove the explicit
					// replacement was already durable when recovery retired the scope.
					source, err := reopened.noticeSource(id)
					if err != nil || source == nil {
						t.Fatalf("recovered native history missing: %v", err)
					}
					admission := latestContinued(t, h).Admission.ID
					var restorationFound bool
					var restoredThinking string
					if err := walkNativeTail(source.path, h.cfg.UID, id, source.cwd, func(e nativeEntry) {
						var entry struct {
							Thinking   string `json:"thinkingLevel"`
							CustomType string `json:"customType"`
							Data       struct {
								Admission string `json:"admission_id"`
							} `json:"data"`
						}
						if json.Unmarshal(e.Raw, &entry) != nil {
							return
						}
						if entry.CustomType == "oh-schedule-model-restored" && entry.Data.Admission == admission {
							restorationFound = true
						}
						// The walk is newest first: only an entry older than the
						// marker can prove startup saved the selection.
						if restorationFound && restoredThinking == "" && e.Type == "thinking_level_change" {
							restoredThinking = entry.Thinking
						}
					}); err != nil || restoredThinking != wantThinking {
						t.Fatalf("thinking at restoration marker = %q, want %q (read error: %v)", restoredThinking, wantThinking, err)
					}
				}
				encoded, _ := json.Marshal(got.Messages)
				if strings.Count(string(encoded), heldText) != 1 {
					t.Fatal("the explicitly resent words did not reach Pi exactly once")
				}
				if run := latestContinued(t, h); run.State != "done" || run.Admission.latest().Settle == "" {
					t.Fatalf("settled native attempt lost on restart: %+v", run)
				}
				return
			}
			// Normal Send and stale Steer (and a repeat of each ID) race into
			// the same lease. No one can bypass it with an idle/active guess.
			var wg sync.WaitGroup
			for _, tc := range []struct{ kind, id, words string }{{"send", heldB, "Later person words A"}, {"steer", heldC, "Later person words B"}} {
				wg.Go(func() {
					body, _ := json.Marshal(map[string]string{"command_id": tc.id, "message": tc.words})
					for range 2 {
						w := h.post(func(w http.ResponseWriter, r *http.Request) { c.sendKind(w, r, id, tc.kind) }, string(body))
						if w.Code != 200 || h.receipt(c, id, tc.id) != "held" {
							t.Errorf("%s not held: %d %s", tc.kind, w.Code, w.Body.String())
						}
					}
				})
			}
			wg.Wait()
			if mode == "abort" {
				w := h.post(func(w http.ResponseWriter, r *http.Request) { c.abort(w, r, id) }, fmt.Sprintf(`{"command_id":%q}`, heldD))
				if w.Code != 200 {
					t.Fatalf("stop: %s", w.Body.String())
				}
			} else {
				end()
			}
			if mode == "fallback" {
				if got := readProvider("alternate"); got.Thinking != "medium" {
					t.Fatalf("fallback thinking: %q", got.Thinking)
				}
			}
			after := readProvider("owner")
			if seed.Thinking != "low" || after.Thinking != seed.Thinking {
				t.Fatalf("owner thinking was not restored: seed=%q next=%q", seed.Thinking, after.Thinking)
			}
			var words strings.Builder
			for _, entry := range after.Messages {
				if entry.Role == "user" {
					words.Write(entry.Content)
				}
			}
			for _, want := range []string{"Later person words A", "Later person words B"} {
				if strings.Count(words.String(), want) != 1 {
					t.Fatalf("expected one copy of %q in provider input: %s", want, words.String())
				}
			}
			h.eventually("restored person turn settled", func() bool {
				c.mu.Lock()
				defer c.mu.Unlock()
				return c.continuedIdleLocked(c.sessions[id])
			})
			run := latestContinued(t, h)
			wantState := "done"
			if mode == "abort" {
				wantState = "failed"
			}
			if run.State != wantState || run.AgentID != "pi:"+id || run.Admission.latest().Settle == "" {
				t.Fatalf("run result: %+v", run)
			}
			if a := run.Admission.Attempts; mode == "fallback" && (len(a) != 2 || a[0].Settle == "" ||
				a[0].Start == a[1].Start || a[1].Model != "openai/alternate" || run.FallbackReason != "provider_rate_limit") {
				t.Fatalf("fallback lost the original start or its own route: %+v", a)
			}
			sources, err := nativeSessions(c.nativeCfg())
			if err != nil || len(sources) != 1 {
				t.Fatalf("expected one native session, got %d: %v", len(sources), err)
			}
			selection := latestNativeModel(sources[0].path, h.cfg.UID, id, sources[0].cwd)
			if selection == nil || selection.Model != "owner" {
				t.Fatalf("scope wrote temporary route on the selected branch: %+v", selection)
			}
			data, err := os.ReadFile(sources[0].path)
			if err != nil {
				t.Fatal(err)
			}
			for _, row := range strings.Split(strings.TrimSpace(string(data)), "\n") {
				if strings.Contains(row, `"type":"model_change"`) && !strings.Contains(row, `"modelId":"owner"`) ||
					strings.Contains(row, `"type":"thinking_level_change"`) && !strings.Contains(row, `"thinkingLevel":"low"`) {
					t.Fatalf("scope wrote a temporary selection: %s", row)
				}
			}
			end()
		})
	}
}

func readyContinuedFixture(t *testing.T, beforeLaunch ...func(*heldHarness)) (*heldHarness, *ConversationController, string) {
	t.Helper()
	h := newHeldHarness(t)
	for _, prepare := range beforeLaunch {
		prepare(h)
	}
	c, stop := h.daemon()
	t.Cleanup(stop)
	id := h.create(c)
	h.converse(c, id, "Personal seed message.", heldA)
	h.eventually("settled source ready for admission", func() bool {
		c.mu.Lock()
		defer c.mu.Unlock()
		return c.continuedIdleLocked(c.sessions[id])
	})
	return h, c, id
}

func fixtureScheduleLease() *continuedScheduleLease {
	id, _ := uuid()
	return &continuedScheduleLease{id: id, done: make(chan struct{})}
}

// Advance only the scheduler's wall clock; each due occurrence still uses
// the controller, scoped admission, native writer and a real Pi request.
func qualifyContinuedWeek(t *testing.T, h *heldHarness, c *ConversationController, request func() (note, corrected, priorReport bool)) {
	t.Helper()
	var clock atomic.Int64
	base := time.Now().UTC().Truncate(24 * time.Hour).Add(6 * time.Hour)
	clock.Store(base.Add(-time.Hour).Unix())
	c.wakeClock = func() time.Time { return time.Unix(clock.Load(), 0).UTC() }
	scheduleAdmissionTestHome(t, h.root)
	var s schedule
	if err := changeSchedules(h.root, func(file *schedulesFile) (bool, error) {
		v := &file.Schedules[0]
		v.WorkspaceID, v.Model, v.Thinking = h.workspace, "openai/scheduled", "high"
		v.Every, v.Time, v.Zone, v.ConversationMode = "daily", "06:00", "UTC", "continue"
		v.NextAt, v.Runs, v.RunCount = stamp(base), nil, 0
		s = *v
		return true, nil
	}); err != nil {
		t.Fatal(err)
	}
	var target string
	var corrected, correctionSeen bool
	starts := map[string]bool{}
	for day := range 8 {
		due := base.AddDate(0, 0, day)
		clock.Store(due.Add(s.spread() + time.Second).Unix())
		if n := c.processDueSchedules(t.Context()); n != 1 {
			t.Fatalf("day %d: reserved %d runs, want one", day+1, n)
		}
		note, usesCorrection, priorReport := request()
		if note {
			note, usesCorrection, priorReport = request()
		}
		if note || usesCorrection != (corrected && day < 7) || day == 7 && priorReport {
			t.Fatalf("day %d: unexpected request note=%v correction=%v prior report=%v", day+1, note, usesCorrection, priorReport)
		}
		correctionSeen = correctionSeen || usesCorrection
		h.eventually("daily occurrence settled", func() bool {
			r := latestContinued(t, h)
			return r.N == day+1 && r.State != "running"
		})
		run := latestContinued(t, h)
		attempt := run.Admission.latest()
		if run.State != "done" || run.Trigger != "schedule" || run.DueAt != stamp(due) || attempt.Start == "" || attempt.Settle == "" || starts[attempt.Start] {
			t.Fatalf("day %d: lost, repeated or unanchored occurrence: %+v %+v", day+1, run, attempt)
		}
		starts[attempt.Start] = true
		if day == 0 {
			target = run.AgentID
		}
		if (run.AgentID == target) != (day < 7) {
			t.Fatalf("day %d: wrong destination %s", day+1, run.AgentID)
		}
		id := strings.TrimPrefix(run.AgentID, "pi:")
		if live := c.liveSession(id); live != nil {
			h.eventually("daily admission released", func() bool {
				c.mu.Lock()
				defer c.mu.Unlock()
				return live.scheduleLease == nil
			})
		}
		if m := attempt.Memory; !corrected && m != nil && m.State == "condensed" && m.Checkpoint != "" {
			if m.Before < m.WorkingLimit || m.After >= m.WorkingLimit {
				t.Fatalf("compaction did not bring the week back under pressure: %+v", m)
			}
			view := c.scheduleNoteAt(id, m.Checkpoint)
			if view == nil || len(view.Rows) != 1 || len(view.Rows[0].Sources) == 0 {
				t.Fatalf("day %d: note has no report source: %+v", day+1, view)
			}
			body, _ := json.Marshal(map[string]string{"base_checkpoint": m.Checkpoint, "row": view.Rows[0].ID, "text": "The owner corrected the weekly report."})
			w := h.post(func(w http.ResponseWriter, r *http.Request) { c.reviseScheduleNote(w, r, id) }, string(body))
			if w.Code != 200 {
				t.Fatalf("correct weekly note on day %d: %d %s", day+1, w.Code, w.Body)
			}
			corrected = true
		}
		if day == 6 {
			if !correctionSeen {
				t.Fatal("the week's later requests did not inherit the owner's correction")
			}
			source, err := c.noticeSource(id)
			if err != nil || source == nil {
				t.Fatalf("find archive observation: %v", err)
			}
			body, _ := json.Marshal(map[string]any{"workspace_id": h.workspace, "archived": true, "previous_archive": "active", "observation_token": archiveObservation(readNativeHeader(source.path, h.cfg.UID))})
			if w := h.post(func(w http.ResponseWriter, r *http.Request) { c.archive(w, r, id) }, string(body)); w.Code != 200 {
				t.Fatalf("archive after the seventh run: %d %s", w.Code, w.Body)
			}
		}
	}
	if n := c.processDueSchedules(t.Context()); n != 0 {
		t.Fatalf("recheck repeated day eight: %d", n)
	}
}

func TestContinuedScheduleChoosesLatestStartedRunOnly(t *testing.T) {
	h, c, id := readyContinuedFixture(t)
	due := time.Date(2026, 12, 4, 9, 0, 0, 0, time.UTC)
	s := continuedFixtureSchedule(t, h, id, due)
	gone := "pi:00000000-0000-4000-8000-000000000075"
	s.Runs = append(s.Runs,
		scheduleRun{N: 2, State: "failed", Reason: "start_unavailable", AgentID: gone},
		scheduleRun{State: "skipped", Reason: "missed"},
	)
	if got := c.previousContinuedRun(s, 4); got == nil || got.N != 1 {
		t.Fatalf("an unstarted legacy run hid the real target: %+v", got)
	}
	a, err := reserveScheduleAdmission()
	if err != nil {
		t.Fatal(err)
	}
	a.Attempts[0].Start = "durable-anchor"
	missing := scheduleRun{N: 3, State: "failed", Reason: "interrupted", AgentID: gone, Admission: a}
	s.Runs = append(s.Runs, missing)
	if got := c.previousContinuedRun(s, 4); got == nil || got.N != 3 {
		t.Fatalf("the newest started run lost to an older conversation: %+v", got)
	}
	if live, status := c.claimContinuedTarget(t.Context(), h.workspace, strings.TrimPrefix(gone, "pi:"), fixtureScheduleLease()); live != nil || status != scheduleTargetFresh {
		t.Fatalf("a deleted candidate should start fresh, not select an older run: %v %s", live != nil, status)
	}
}

func TestContinuedScheduleClaimVsPersonSend(t *testing.T) {
	h, c, id := readyContinuedFixture(t)
	h.setFile("prompt-hold", "1")
	defer h.setFile("prompt-hold", "")
	lease := fixtureScheduleLease()
	gate := make(chan struct{})
	var live *conversation
	var problem string
	var response *httptest.ResponseRecorder
	var wg sync.WaitGroup
	wg.Go(func() { <-gate; live, problem = c.claimContinuedTarget(t.Context(), h.workspace, id, lease) })
	wg.Go(func() { <-gate; response = h.send(c, id, "One person turn after the race", heldB) })
	close(gate)
	wg.Wait()
	if response.Code != 200 {
		t.Fatalf("person's send lost admission: %d %s", response.Code, response.Body.String())
	}
	if live != nil {
		if h.receipt(c, id, heldB) != "held" || len(h.prompts()) != 1 {
			t.Fatal("send crossed an admitted schedule")
		}
		c.releaseContinuedTarget(live, lease)
	} else if problem != scheduleTargetBusy {
		t.Fatalf("schedule did not wait for accepted person turn: %s", problem)
	}
	h.setFile("prompt-hold", "")
	h.eventually("only one person prompt reaches Pi", func() bool { return h.receipt(c, id, heldB) == "accepted" && len(h.prompts()) == 2 })
}

func TestContinuedScheduleWaitingExpiryAndConcurrentRunNow(t *testing.T) {
	h, c, id := readyContinuedFixture(t)
	c.scheduleContinues = func(schedule) bool { return true }
	c.FixtureSetCatalogModel(func(_, _, _ string) (string, bool, error) { return "available", true, nil })
	var now atomic.Value
	due := time.Date(2026, 12, 4, 9, 0, 0, 0, time.UTC)
	now.Store(due.Add(4 * time.Minute))
	c.wakeClock = func() time.Time { return now.Load().(time.Time) }
	s := continuedFixtureSchedule(t, h, id, due)
	h.setFile("prompt-hold", "1")
	defer h.setFile("prompt-hold", "")
	if w := h.send(c, id, "Person is still working", heldB); w.Code != 200 {
		t.Fatal(w.Body.String())
	}
	h.eventually("person's turn reached Pi", func() bool { return len(h.prompts()) == 2 })
	gate := make(chan struct{})
	var dueFired, nowStatus int
	var nowCode string
	var wg sync.WaitGroup
	wg.Go(func() { <-gate; dueFired = c.processDueSchedules(t.Context()) })
	wg.Go(func() { <-gate; _, nowStatus, nowCode = c.runNow(s.ID, "person") })
	close(gate)
	wg.Wait()
	c.wakeWork.Wait()
	if dueFired == 1 && (nowStatus != 409 || nowCode != "run_in_progress") || dueFired == 0 && nowStatus != 0 {
		t.Fatalf("two or no runs reserved: due=%d manual=%d/%s", dueFired, nowStatus, nowCode)
	}
	waiting := latestContinued(t, h)
	if waiting.N != 2 || waiting.State != "running" || !waiting.continued() || waiting.AgentID != "" || waiting.Admission.latest().DispatchAt != "" {
		t.Fatalf("expected one durable unstarted occurrence: %+v", waiting)
	}
	v, err := readSchedules(h.root)
	if err != nil || v.SchemaVersion != 2 || !parseStamp(waiting.Admission.ExpiresAt).Equal(parseStamp(v.Schedules[0].NextAt)) {
		t.Fatalf("waiting run deadline must be next due, not next due plus spread: %v %+v %+v", err, waiting, v)
	}
	// Use a new controller to prove expiry and waiting are not just a live
	// handle. Leave the synthetic user's turn held throughout this check.
	now.Store(parseStamp(waiting.Admission.ExpiresAt))
	restarted := scheduleTestRestart(h.root)
	restarted.wakeClock, restarted.scheduleContinues = c.wakeClock, c.scheduleContinues
	restarted.settleRuns()
	restarted.wakeWork.Wait()
	missed := latestContinued(t, h)
	if missed.State != "skipped" || missed.Reason != "conversation_busy" || missed.AgentID != "" || missed.Admission != nil || len(h.prompts()) != 2 {
		t.Fatalf("expiry admitted input or misreported the miss: %+v", missed)
	}
}

func TestContinuedScheduleDoesNotStartOverBusyNativeWork(t *testing.T) {
	h, c, id := readyContinuedFixture(t)
	s := c.liveSession(id)
	for _, busy := range []struct {
		name string
		set  func(*conversation, bool)
	}{
		{"compaction", func(s *conversation, on bool) { s.compacting = on }},
		{"reload", func(s *conversation, on bool) { s.reloading = on }},
		{"rewind", func(s *conversation, on bool) { s.rewinding = on }},
		{"wake", func(s *conversation, on bool) { s.waking = on }},
		{"native queue", func(s *conversation, on bool) {
			s.queueFollowUp = nil
			if on {
				s.queueFollowUp = []string{"person's next words"}
			}
		}},
		{"blocking question", func(s *conversation, on bool) {
			s.questionID = ""
			if on {
				s.questionID = "live-question"
			}
		}},
	} {
		t.Run(busy.name, func(t *testing.T) {
			c.mu.Lock()
			busy.set(s, true)
			c.mu.Unlock()
			defer func() { c.mu.Lock(); busy.set(s, false); c.mu.Unlock() }()
			if live, status := c.claimContinuedTarget(t.Context(), h.workspace, id, fixtureScheduleLease()); live != nil || status != scheduleTargetBusy {
				t.Fatalf("claim crossed %s: %v %s", busy.name, live != nil, status)
			}
		})
	}
}

func TestContinuedScheduleClaimVsCompactionAndRewind(t *testing.T) {
	for _, operation := range []string{"compact", "rewind"} {
		t.Run(operation, func(t *testing.T) {
			h, c, id := readyContinuedFixture(t, func(h *heldHarness) {
				const before = `    elif r["type"]=="set_model":`
				const paused = `    elif r["type"] in ("compact", "get_commands") and os.path.exists(os.path.join(home,"native-write-barrier")):
        open(os.path.join(home,"native-write-began"),"w").write(r["type"])
        while os.path.exists(os.path.join(home,"native-write-barrier")): time.sleep(.005)
        out(dict(type="response",id=r["id"],command=r["type"],success=False,error="Nothing to compact"))
`
				script := strings.Replace(heldFakePi, before, paused+before, 1)
				if script == heldFakePi {
					t.Fatal("fixture hook did not match")
				}
				if err := os.WriteFile(h.runtime.Node, []byte(script), 0700); err != nil {
					t.Fatal(err)
				}
			})
			control := func() *httptest.ResponseRecorder {
				if operation == "compact" {
					return h.post(func(w http.ResponseWriter, r *http.Request) { c.compact(w, r, id) }, `{}`)
				}
				return h.post(func(w http.ResponseWriter, r *http.Request) { c.rewind(w, r, id) }, `{"action":"rewind","entry_key":"fixture-anchor","conversation":true}`)
			}
			h.setFile("native-write-barrier", "1")
			defer h.setFile("native-write-barrier", "")
			started := make(chan struct{})
			done := make(chan *httptest.ResponseRecorder, 1)
			go func() { <-started; done <- control() }()
			close(started)
			lease := fixtureScheduleLease()
			live, status := c.claimContinuedTarget(t.Context(), h.workspace, id, lease)
			if live != nil {
				select {
				case w := <-done:
					if w.Code != 409 || len(h.lines("native-write-began")) != 0 {
						t.Fatalf("%s crossed the claimed lease: %d %s", operation, w.Code, w.Body.String())
					}
				case <-time.After(5 * time.Second):
					t.Fatalf("%s entered native while the schedule owned it", operation)
				}
				c.releaseContinuedTarget(live, lease)
			} else {
				if status != scheduleTargetBusy {
					t.Fatalf("claim: %s", status)
				}
				h.eventually("person's native control reaches its writer before the schedule", func() bool { return len(h.lines("native-write-began")) != 0 })
				if again, status := c.claimContinuedTarget(t.Context(), h.workspace, id, fixtureScheduleLease()); again != nil || status != scheduleTargetBusy {
					t.Fatalf("schedule crossed live %s: %v %s", operation, again != nil, status)
				}
				h.setFile("native-write-barrier", "")
				select {
				case <-done:
				case <-time.After(5 * time.Second):
					t.Fatal("native control did not release its writer")
				}
			}
		})
	}
}

func TestContinuedScheduleClearDuringSettleKeepsLease(t *testing.T) {
	h, c, id := readyContinuedFixture(t, func(h *heldHarness) {
		const before = `    elif r["type"]=="clear_queue":`
		const barrier = `
        open(os.path.join(home,"clear-entered"),"w").write("1")
        while os.path.exists(os.path.join(home,"hold-clear")): time.sleep(.005)
`
		script := strings.Replace(heldFakePi, before, before+barrier, 1)
		if script == heldFakePi {
			t.Fatal("fixture hook did not match")
		}
		if err := os.WriteFile(h.runtime.Node, []byte(script), 0700); err != nil {
			t.Fatal(err)
		}
	})
	lease := fixtureScheduleLease()
	live, status := c.claimContinuedTarget(t.Context(), h.workspace, id, lease)
	if live == nil || status != "" {
		t.Fatalf("claim: %s", status)
	}
	defer c.releaseContinuedTarget(live, lease)
	c.mu.Lock()
	live.state, live.settled, live.runActive = "accepted", false, true
	c.mu.Unlock()
	h.setFile("hold-clear", "1")
	defer h.setFile("hold-clear", "")
	result := make(chan *httptest.ResponseRecorder, 1)
	go func() {
		result <- h.post(func(w http.ResponseWriter, r *http.Request) { c.clearQueue(w, r, id) }, fmt.Sprintf(`{"command_id":%q}`, heldB))
	}()
	h.eventuallyWithin(3*time.Second, "clear RPC accepted before native settle", func() bool { return len(h.lines("clear-entered")) != 0 })
	c.mu.Lock()
	live.settled, live.runActive = true, false // agent_settled while queue receipt is still pending
	c.mu.Unlock()
	h.setFile("hold-clear", "")
	select {
	case w := <-result:
		if w.Code != 200 {
			t.Fatalf("clear queue: %d %s", w.Code, w.Body.String())
		}
	case <-time.After(5 * time.Second):
		t.Fatal("clear did not return after settling")
	}
	c.mu.Lock()
	stillProtected := live.state == "pending" && live.scheduleLease == lease && heldActivity(live) == "turn" && !recapIdle(live) && !handoffIdle(live)
	c.mu.Unlock()
	if !stillProtected {
		t.Fatal("clear_queue exposed the unfinished schedule hand-back")
	}
}

func TestContinuedScheduleClaimVsSharing(t *testing.T) {
	h, c, id := readyContinuedFixture(t)
	invite := memberControl{Action: "invite", Subject: "github:203", DisplayName: "Example Participant"}
	lease := fixtureScheduleLease()
	gate := make(chan struct{})
	var live *conversation
	var problem string
	var status int
	var code string
	var wg sync.WaitGroup
	wg.Go(func() { <-gate; live, problem = c.claimContinuedTarget(t.Context(), h.workspace, id, lease) })
	wg.Go(func() { <-gate; _, _, status, code = c.changeMember(id, invite) })
	close(gate)
	wg.Wait()
	if live == nil {
		if status != 0 || problem != scheduleTargetFresh {
			t.Fatalf("sharing and claim did not serialize: claim=%s invite=%d/%s", problem, status, code)
		}
	} else {
		members, err := loadMembership(h.root)
		if status != 409 || code != "schedule_admitted" || members.Conversations["pi:"+id] != nil || err != nil {
			t.Fatalf("invitation published inside claim: %d %s %v", status, code, err)
		}
		c.releaseContinuedTarget(live, lease)
		if _, _, status, code = c.changeMember(id, invite); status != 0 {
			t.Fatalf("invitation did not proceed after release: %d %s", status, code)
		}
	}
	if other, problem := c.claimContinuedTarget(t.Context(), h.workspace, id, fixtureScheduleLease()); other != nil || problem != scheduleTargetFresh {
		t.Fatalf("invited conversation was still eligible: %v %s", other != nil, problem)
	}
}

func TestContinuedScheduleClaimVsHandoff(t *testing.T) {
	h, c, id := readyContinuedFixture(t)
	destID := h.create(c)
	h.eventually("successor ready", func() bool { _, s := h.status(c, destID); return s.State == "idle" })
	from, dest := c.liveSession(id), c.liveSession(destID)
	key, _ := uuid()
	o := &handoffAttempt{handoffOffer: handoffOffer{handoffOfferRequest: handoffOfferRequest{Key: key, Title: "Next fixtures", Preview: "Carry the fixture", Prompt: "Resume the fixture"}}}
	c.mu.Lock()
	o.generation, o.commands = from.turnGeneration, len(from.commands)
	from.handoff, dest.handoffOpening = o, true
	c.mu.Unlock()
	state, err := loadVisibility(h.root)
	if err != nil || putHandoffOffers(state, id, handoffOffers{Offer: &o.handoffOffer}) != nil || saveVisibility(h.root, state) != nil {
		t.Fatal("prepare handoff offer")
	}
	link := handoffLink{From: id, To: destID, Key: key}
	lease := fixtureScheduleLease()
	gate := make(chan struct{})
	var live *conversation
	var problem, handoff string
	var wg sync.WaitGroup
	wg.Go(func() { <-gate; live, problem = c.claimContinuedTarget(t.Context(), h.workspace, id, lease) })
	wg.Go(func() { <-gate; handoff = c.claimHandoff(t.Context(), from, dest, o, link) })
	close(gate)
	wg.Wait()
	if live != nil {
		if handoff != "handoff_stale" {
			t.Fatalf("handoff claimed an admitted schedule: %s", handoff)
		}
		c.releaseContinuedTarget(live, lease)
		if handoff = c.claimHandoff(t.Context(), from, dest, o, link); handoff != "" {
			t.Fatalf("handoff after release: %s", handoff)
		}
	} else if handoff != "" || problem != scheduleTargetBusy {
		t.Fatalf("claim crossed an incomplete handoff: claim=%s handoff=%s", problem, handoff)
	}
	if other, problem := c.claimContinuedTarget(t.Context(), h.workspace, id, fixtureScheduleLease()); other != nil || problem != scheduleTargetBusy {
		t.Fatalf("durable incomplete handoff: %v %s", other != nil, problem)
	}
	state, err = loadVisibility(h.root)
	link.ContinuedTitle = "Next fixtures"
	if err != nil || putHandoff(state, link) != nil || saveVisibility(h.root, state) != nil {
		t.Fatal("commit handoff")
	}
	if other, problem := c.claimContinuedTarget(t.Context(), h.workspace, id, fixtureScheduleLease()); other != nil || problem != scheduleTargetFresh {
		t.Fatalf("open source remained eligible after handoff: %v %s", other != nil, problem)
	}
}

func TestContinuedScheduleClaimVsArchive(t *testing.T) {
	h, c, id := readyContinuedFixture(t)
	source, err := c.noticeSource(id)
	if err != nil || source == nil {
		t.Fatalf("missing source: %v", err)
	}
	archive := func(on bool) *httptest.ResponseRecorder {
		previous := "archived"
		if on {
			previous = "active"
		}
		body, _ := json.Marshal(map[string]any{"workspace_id": h.workspace, "archived": on, "previous_archive": previous, "observation_token": archiveObservation(readNativeHeader(source.path, h.cfg.UID))})
		return h.post(func(w http.ResponseWriter, r *http.Request) { c.archive(w, r, id) }, string(body))
	}
	lease := fixtureScheduleLease()
	gate := make(chan struct{})
	var live *conversation
	var problem string
	var archived *httptest.ResponseRecorder
	var wg sync.WaitGroup
	wg.Go(func() { <-gate; live, problem = c.claimContinuedTarget(t.Context(), h.workspace, id, lease) })
	wg.Go(func() { <-gate; archived = archive(true) })
	close(gate)
	wg.Wait()
	if live != nil {
		if archived.Code != 409 {
			t.Fatalf("archive crossed the admitted turn: %d %s", archived.Code, archived.Body.String())
		}
		c.releaseContinuedTarget(live, lease)
		archived = archive(true)
	} else if problem != scheduleTargetBusy && problem != scheduleTargetFresh {
		t.Fatalf("claim raced archive: %s", problem)
	}
	if archived.Code != 200 {
		t.Fatalf("archive: %d %s", archived.Code, archived.Body.String())
	}
	if other, problem := c.claimContinuedTarget(t.Context(), h.workspace, id, fixtureScheduleLease()); other != nil || problem != scheduleTargetFresh {
		t.Fatalf("archived source remained eligible: %v %s", other != nil, problem)
	}
	if restored := archive(false); restored.Code != 200 {
		t.Fatalf("restore: %d %s", restored.Code, restored.Body.String())
	}
	lease = fixtureScheduleLease()
	ctx, cancel := context.WithTimeout(t.Context(), 15*time.Second)
	defer cancel()
	live, problem = c.claimContinuedTarget(ctx, h.workspace, id, lease)
	if live == nil || problem != "" {
		t.Fatalf("still-latest restored source did not reopen: %v %s", live != nil, problem)
	}
	c.releaseContinuedTarget(live, lease)
	if w := h.post(func(w http.ResponseWriter, r *http.Request) { c.stop(w, r, id) }, ""); w.Code != 200 {
		t.Fatalf("stop before synthetic removal: %s", w.Body.String())
	}
	h.eventually("writer reaped before removal", func() bool { return h.stopped(c, id) })
	if err := os.Remove(source.path); err != nil {
		t.Fatal(err)
	}
	if other, problem := c.claimContinuedTarget(t.Context(), h.workspace, id, fixtureScheduleLease()); other != nil || problem != scheduleTargetFresh {
		t.Fatalf("deleted source remained eligible: %v %s", other != nil, problem)
	}
}
