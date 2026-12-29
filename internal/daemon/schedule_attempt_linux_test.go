//go:build linux

package daemon

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
)

const spanAt = "2026-12-04T08:03:00Z"

func scheduleAdmissionTestHome(t *testing.T, home string) {
	t.Helper()
	dir := filepath.Join(home, ".local", "state", "open-habitat")
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	for _, name := range scheduleV030Files {
		b, err := os.ReadFile(filepath.Join("testdata/schedule-v030/before", name))
		if err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(dir, name), b, 0600); err != nil {
			t.Fatal(err)
		}
	}
	v, err := readSchedules(home)
	if err != nil || len(v.Schedules) != 1 || len(v.Schedules[0].Runs) != 1 {
		t.Fatalf("v0.3.0 fixture: %+v (%v)", v, err)
	}
	s := &v.Schedules[0]
	started := stamp(parseStamp(spanAt).Add(-3 * time.Minute))
	s.RunCount++
	s.Runs = append(s.Runs, scheduleRun{N: s.RunCount, DueAt: started, StartedAt: started, Model: new(s.Model),
		State: "running", AgentID: "pi:00000000-0000-4000-8000-000000000075", Trigger: "schedule"})
	if err := saveSchedules(home, v); err != nil {
		t.Fatal(err)
	}
}

func readScheduleTestFile(t *testing.T, home string) schedulesFile {
	t.Helper()
	v, err := readSchedules(home)
	if err != nil || len(v.Schedules) != 1 || len(v.Schedules[0].Runs) != 2 {
		t.Fatalf("synthetic schedule: %+v, %v", v, err)
	}
	return v
}

func scheduleTestRestart(home string) *ConversationController {
	return &ConversationController{home: home, cfg: transport.Config{Home: home, UID: os.Geteuid()}, wakeClock: func() time.Time { return parseStamp(spanAt) }}
}

func spanRecord(t *testing.T, id, parent, typ string, fields map[string]any) string {
	t.Helper()
	row := map[string]any{"type": typ, "id": id, "parentId": parent, "timestamp": spanAt}
	for k, v := range fields {
		row[k] = v
	}
	b, err := json.Marshal(row)
	if err != nil {
		t.Fatal(err)
	}
	return string(b) + "\n"
}

func spanMessage(t *testing.T, id, parent, role, stop string, content any, a *scheduleNativeAdmission) string {
	t.Helper()
	m := map[string]any{"role": role, "content": content, "stopReason": stop, "provider": "openai", "model": "fixture-primary"}
	if stop == "error" {
		m["errorMessage"] = `429 {"error":{"message":"Rate limit"}}`
	}
	if a != nil {
		m["oh_schedule_admission"] = a
	}
	return spanRecord(t, id, parent, "message", map[string]any{"message": m})
}

func spanMark(t *testing.T, id, parent, start string, key scheduleNativeAdmission, aborted bool) string {
	t.Helper()
	return spanRecord(t, id, parent, "custom", map[string]any{"customType": scheduleSettleType, "data": scheduleNativeSettle{scheduleNativeAdmission: key, Start: start, Aborted: &aborted}})
}

func spanQuestion(t *testing.T, id, parent string) string {
	t.Helper()
	return spanRecord(t, id, parent, "custom", map[string]any{"customType": openQuestionType, "data": map[string]any{"schema_version": 1, "action": "open", "text": "Order a spare wheel?"}})
}

func TestScheduleAttemptSpans(t *testing.T) {
	key := scheduleNativeAdmission{Version: 1, ID: "00000000-0000-4000-8000-000000000075", Attempt: 1, ScheduleID: "sch_abcdabcdabcdabcd", Run: 2}
	retryKey := key
	retryKey.Attempt++
	user := func(id, parent string, a *scheduleNativeAdmission) string {
		return spanMessage(t, id, parent, "user", "", "Count the bicycles.", a)
	}
	reply := func(id, parent string) string {
		return spanMessage(t, id, parent, "assistant", "stop", "Counted.", nil)
	}
	refusal := func(id, parent string) string { return spanMessage(t, id, parent, "assistant", "error", "", nil) }
	mark := func(id, parent string) string { return spanMark(t, id, parent, "today", key, false) }
	toolCall := []map[string]string{{"type": "toolCall", "name": "inspect", "id": "call-one"}}
	yesterday := user("old", "", nil) + spanMessage(t, "old-tool", "old", "assistant", "toolUse", toolCall, nil) +
		reply("old-reply", "old-tool") + spanQuestion(t, "old-question", "old-reply") + refusal("old-error", "old-question")
	today := yesterday + user("today", "old-error", &key)
	refused := today + refusal("today-error", "today") + mark("end", "today-error")
	answered := today + reply("today-reply", "today") + mark("end", "today-reply")
	closed := today + spanRecord(t, "close", "today", "custom", map[string]any{"customType": openQuestionType,
		"data": map[string]any{"schema_version": 1, "action": "close", "entry_key": "old-question"}})
	for _, tc := range []struct {
		name, ledger, state, reason, cause string
		key                                scheduleNativeAdmission
		empty, attention, later, ambiguous bool
	}{
		{name: "no start", ledger: yesterday},
		{name: "no settlement", ledger: today + reply("today-reply", "today")},
		{name: "no reply", ledger: today + mark("end", "today"), state: "failed", reason: "interrupted", empty: true, attention: true},
		{name: "old tools do not block fallback", ledger: refused, state: "failed", reason: "turn_error", cause: "provider_rate_limit", empty: true, attention: true},
		{name: "today's tool blocks fallback", ledger: today + spanMessage(t, "today-tool", "today", "assistant", "toolUse", toolCall, nil) + refusal("today-error", "today-tool") + mark("end", "today-error"), state: "failed", reason: "turn_error", cause: "provider_rate_limit", attention: true},
		{name: "abort blocks fallback despite error", ledger: today + refusal("today-error", "today") + spanMark(t, "end", "today-error", "today", key, true), state: "failed", reason: "interrupted", empty: true, attention: true},
		{name: "retry in same occurrence", key: retryKey, ledger: refused + user("retry", "end", &retryKey) + reply("retry-reply", "retry") + spanMark(t, "retry-end", "retry-reply", "retry", retryKey, false), state: "done", attention: true},
		{name: "inherited question is attention but not asks", ledger: answered, state: "done", attention: true},
		{name: "resolved question does not keep attention", ledger: closed + reply("today-reply", "close") + mark("end", "today-reply"), state: "done"},
		{name: "question replaced with updated facts", ledger: closed + spanQuestion(t, "replacement", "close") + reply("today-reply", "replacement") + mark("end", "today-reply"), state: "asks", attention: true},
		{name: "context recap is not another turn", ledger: today + spanRecord(t, "recap", "today", "custom_message", map[string]any{"customType": catchUpMessageType, "details": map[string]any{}}) + reply("today-reply", "recap") + mark("end", "today-reply"), state: "done", attention: true},
		{name: "autonomous wake is another input", ledger: today + spanRecord(t, "wake", "today", "custom_message", map[string]any{"customType": catchUpMessageType, "details": map[string]any{"woke": "turn_cut"}}) + reply("wake-reply", "wake") + mark("end", "wake-reply"), ambiguous: true},
		{name: "quiet when no unresolved questions or later action", ledger: user("today", "", &key) + reply("today-reply", "today") + mark("end", "today-reply"), state: "done"},
		{name: "later personal turn defeats quieting", ledger: user("today", "", &key) + reply("today-reply", "today") + mark("end", "today-reply") + user("person", "end", nil), state: "done", later: true, attention: true},
		{name: "new question", ledger: today + spanQuestion(t, "new-question", "today") + reply("today-reply", "new-question") + mark("end", "today-reply"), state: "asks", attention: true},
		{name: "later person's reply cannot settle the attempt", ledger: today + user("person", "today", nil) + reply("person-reply", "person") + mark("end", "person-reply"), ambiguous: true},
		{name: "later person's reply cannot clear the attempt's error", ledger: refused + user("person", "end", nil) + reply("person-reply", "person"), state: "failed", reason: "turn_error", cause: "provider_rate_limit", attention: true, empty: true, later: true},
		{name: "rewind off settled branch", ledger: answered + user("rewind", "old-reply", nil), state: "done", attention: true, later: true},
		{name: "rewind back to original settlement still suppresses quiet", ledger: answered + user("person", "end", nil) + spanRecord(t, "rewind", "end", "custom", map[string]any{"customType": rewindMarkerType}), state: "done", attention: true, later: true},
		{name: "settlement attached to the wrong start", ledger: today + spanMark(t, "end", "old-error", "today", key, false), ambiguous: true},
		{name: "duplicate start on another branch", ledger: answered + user("duplicate", "old-reply", &key), ambiguous: true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if tc.key.Attempt == 0 {
				tc.key = key
			}
			scan := scanBranchStreamForSchedule(strings.NewReader(tc.ledger), true, &tc.key, scheduleAttempt{}).schedule
			o := scan.outcome
			cause := ""
			if o.evidence != nil {
				cause = o.evidence.Cause
			}
			if scan.ambiguous != tc.ambiguous || scan.later != tc.later || o.state != tc.state || o.reason != tc.reason || cause != tc.cause || o.empty != tc.empty || o.attention != tc.attention {
				t.Fatalf("span: %+v; evidence cause %q", scan, cause)
			}
		})
	}
}

func writeScheduleSpanLedger(t *testing.T, home, cwd, agentID, entries string) {
	t.Helper()
	id := strings.TrimPrefix(agentID, "pi:")
	header, _ := json.Marshal(map[string]any{"type": "session", "version": 3, "id": id, "cwd": cwd, "timestamp": spanAt})
	path := filepath.Join(home, ".pi", "agent", "sessions", "--synthetic--", "2026-01-03T08-00-00-000Z_"+id+".jsonl")
	if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, append(header, []byte("\n"+entries)...), 0600); err != nil {
		t.Fatal(err)
	}
}

func TestScheduleAdmissionRestarts(t *testing.T) {
	for _, ordinal := range []int{1, 2} {
		for _, boundary := range []string{"reserved", "dispatched", "start_written", "start_recorded", "reply_written", "torn_settlement", "settlement_written", "outcome_recorded"} {
			t.Run(fmt.Sprintf("attempt_%d/%s", ordinal, boundary), func(t *testing.T) {
				home := t.TempDir()
				if boundary == "reserved" {
					env := "OH_SCHEDULE_COMPAT_V2"
					if ordinal == 2 {
						env = "OH_SCHEDULE_COMPAT_V2_RETRY"
					}
					if dir := os.Getenv(env); dir != "" {
						home = dir
					}
				}
				scheduleAdmissionTestHome(t, home)
				v := readScheduleTestFile(t, home)
				s := &v.Schedules[0]
				r := &s.Runs[1]
				a, err := reserveScheduleAdmission()
				if err != nil {
					t.Fatal(err)
				}
				r.Admission = a
				primaryKey := s.nativeAdmission(*r)
				if ordinal == 2 {
					a.Attempts[0] = scheduleAttempt{DispatchAt: r.StartedAt, Start: "primary", Settle: "primary-end"}
					a.Attempts = append(a.Attempts, scheduleAttempt{Model: "openai/fixture-backup", FallbackReason: "provider_rate_limit"})
				}
				if boundary != "reserved" {
					a.latest().DispatchAt = r.StartedAt
				}
				if boundary == "start_recorded" || boundary == "outcome_recorded" {
					a.latest().Start = "today"
				}
				key := s.nativeAdmission(*r)
				cwd := filepath.Join(home, "src", "synthetic")
				ledger := spanMessage(t, "old", "", "user", "", "Earlier", nil) + spanMessage(t, "old-reply", "old", "assistant", "stop", "Earlier reply", nil)
				parent := "old-reply"
				if ordinal == 2 {
					ledger += spanMessage(t, "primary", parent, "user", "", "Count the bicycles.", &primaryKey) +
						spanMessage(t, "primary-error", "primary", "assistant", "error", "", nil) + spanMark(t, "primary-end", "primary-error", "primary", primaryKey, false)
					parent = "primary-end"
				}
				switch boundary {
				case "start_written", "start_recorded", "reply_written", "torn_settlement", "settlement_written", "outcome_recorded":
					ledger += spanMessage(t, "today", parent, "user", "", "Count the bicycles.", &key)
				}
				if boundary == "reply_written" || boundary == "torn_settlement" || boundary == "settlement_written" || boundary == "outcome_recorded" {
					ledger += spanMessage(t, "today-reply", "today", "assistant", "stop", "Three bicycles", nil)
				}
				if boundary == "torn_settlement" {
					ledger += strings.TrimSuffix(spanMark(t, "end", "today-reply", "today", key, false), "\n")
				}
				if boundary == "settlement_written" || boundary == "outcome_recorded" {
					ledger += spanMark(t, "end", "today-reply", "today", key, false)
				}
				if boundary == "outcome_recorded" {
					r.State, r.EndedAt, a.latest().Settle = "done", spanAt, "end"
					ledger += spanMessage(t, "rewound", "old-reply", "user", "", "I rewound the branch", nil)
				}
				writeScheduleSpanLedger(t, home, cwd, r.AgentID, ledger)
				if err := saveSchedules(home, v); err != nil {
					t.Fatal(err)
				}
				// Every pass constructs a new daemon. Nothing in memory can act as
				// the receipt for the native write or supply a replacement one.
				for range 3 {
					c := scheduleTestRestart(home)
					c.settleRuns()
					value := readScheduleTestFile(t, home)
					if value.SchemaVersion != 2 {
						t.Fatalf("admission store version: %d", value.SchemaVersion)
					}
					run := value.Schedules[0].Runs[1]
					if boundary == "outcome_recorded" || boundary == "settlement_written" {
						if run.State != "done" || run.Admission.latest().Start != "today" || run.Admission.latest().Settle != "end" || run.EndedAt != spanAt {
							t.Fatalf("lost native proof after restart: %+v %+v", run, run.Admission.latest())
						}
					} else if boundary == "reserved" {
						if run.State != "running" || run.Admission.latest().DispatchAt != "" {
							t.Fatalf("restart lost a claim that is safe to recheck: %+v %+v", run, run.Admission.latest())
						}
					} else if run.State != "failed" || run.Reason != "interrupted" || run.Evidence != nil || run.Admission.latest().Settle != "" {
						t.Fatalf("restart fabricated success or replayed a send: %+v %+v", run, run.Admission.latest())
					}
					if boundary != "reserved" && boundary != "dispatched" && run.Admission.latest().Start != "today" {
						t.Fatalf("restart lost the durable start: %+v", run.Admission.Attempts)
					}
					if len(run.Admission.Attempts) != ordinal || ordinal == 2 && run.Admission.Attempts[0].Settle != "primary-end" {
						t.Fatalf("restart changed earlier attempt evidence: %+v", run.Admission.Attempts)
					}
				}
			})
		}
	}
}
