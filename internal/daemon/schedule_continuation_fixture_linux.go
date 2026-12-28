//go:build linux

package daemon

import (
	"bytes"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

// FixtureSeedScheduleContinuation sets up a small, stopped native history for
// the browser lab. Preparing real notes and sending real runs are covered by
// the pinned-Pi tests, not by the lab's synthetic Pi.
func (c *ConversationController) FixtureSeedScheduleContinuation() (string, error) {
	if !c.fixture || !c.fixtureScheduleContinuation.Load() {
		return "", errors.New("continuation fixture unavailable")
	}
	workspace := ""
	for _, place := range c.discover(c.cfg).Entries {
		if place.Name == "ordinary-dir" || place.Name == "muistiinpanot" {
			workspace = workspaceID(c.cfg, place)
			break
		}
	}
	if workspace == "" {
		return "", errors.New("synthetic continuation workspace missing")
	}
	ws, cwd, err := c.workspaceFD(workspace)
	if err != nil {
		return "", err
	}
	defer ws.Close()
	id, _ := uuid()
	sid, err := newScheduleID()
	if err != nil {
		return "", err
	}
	owner, err := acquirePiOwnership(c.home, id)
	if err != nil {
		return "", err
	}
	defer owner.release()
	if err := owner.markBrowser(workspace, cwd); err != nil {
		return "", err
	}
	// The product does not convert an ordinary Pi into a multiplayer one.
	// Give this synthetic origin an existing sharing binding so the lab can
	// show the warning at the invitation boundary without loosening it.
	if err := saveMultiplayerModel(c.home, id, "gpt-example"); err != nil {
		return "", err
	}
	at := time.Date(2026, 12, 14, 4, 30, 0, 0, time.UTC)
	s := schedule{ID: sid, WorkspaceID: workspace, Name: "Pyöräpajan aamukatsaus", Prompt: "Kokoa pyöräpajan avoimet asiat ja päivän uudet tehtävät.",
		Every: "daily", Time: "06:30", Zone: "Europe/Helsinki", Notify: "always", State: "active", ConversationMode: "continue",
		CreatedBy: scheduleChange{At: stamp(at), What: "created"}, Model: "openai-codex/schedule-fixture"}
	s.NextAt = stamp(s.cadence().next(c.wakeNow().Add(24 * time.Hour)))
	var b bytes.Buffer
	enc := json.NewEncoder(&b)
	_ = enc.Encode(map[string]any{"type": "session", "version": 3, "id": id, "timestamp": stamp(at), "cwd": cwd})
	var parent any
	appendEntry := func(key string, fields map[string]any) {
		fields["id"], fields["parentId"], fields["timestamp"] = key, parent, stamp(at)
		parent = key
		_ = enc.Encode(fields)
	}
	appendEntry("name", map[string]any{"type": "session_info", "name": "Pyöräpajan aamukatsaus"})
	for n, answer := range []string{"Kanervan akun tarve on auki. Koulun huoltotarjous on 37 euroa.", "Koulu pyysi tarjousta vielä kahdelle pyörälle.", "Uudet renkaat saapuivat. Vara-avain on vihreässä kaapissa."} {
		at = at.Add(24 * time.Hour)
		a, err := reserveScheduleAdmission()
		if err != nil {
			return "", err
		}
		key := strconv.Itoa(n + 1)
		a.ExpiresAt = stamp(at.Add(time.Hour))
		a.Attempts[0] = scheduleAttempt{DispatchAt: stamp(at), Start: "start-" + key, Settle: "settle-" + key, Model: s.Model}
		run := scheduleRun{N: n + 1, DueAt: stamp(at), StartedAt: stamp(at), EndedAt: stamp(at.Add(35 * time.Second)), State: "done", Trigger: "schedule", AgentID: "pi:" + id, Model: new(s.Model), Admission: a}
		prompt, ok := scheduleRunPrompt(s, run, s.previousRun())
		if !ok {
			return "", errors.New("invalid fixture prompt")
		}
		appendEntry(a.Attempts[0].Start, map[string]any{"type": "message", "message": map[string]any{"role": "user", "content": prompt}})
		appendEntry("report-"+key, map[string]any{"type": "message", "message": map[string]any{"role": "assistant", "content": []map[string]string{{"type": "text", "text": answer}}, "provider": "openai-codex", "model": "schedule-fixture"}})
		appendEntry(a.Attempts[0].Settle, map[string]any{"type": "custom", "customType": "synthetic-settlement"})
		s.Runs = append(s.Runs, run)
	}
	s.RunCount = len(s.Runs)
	at = at.Add(24 * time.Hour)
	s.Runs = append(s.Runs, scheduleRun{DueAt: stamp(at), State: "skipped", Reason: "conversation_busy"})
	note := map[string]any{"kind": "oh-schedule-memory", "schema_version": 1, "revision": 1, "reason": "kept_less_than_three_days", "shortTail": true,
		"limit": map[string]string{"kind": "run_forecast", "route": "openai-codex/schedule-fixture"},
		"rows": []scheduleNoteRow{
			{ID: "11111111-1111-4111-8111-111111111111", Origin: "model", Text: "Koulun huoltotarjous on 37 euroa.", Sources: []string{"report-1"}},
			{ID: "22222222-2222-4222-8222-222222222222", Origin: "model", Text: "Koulu pyysi tarjousta vielä kahdelle pyörälle.", Sources: []string{"report-2"}},
			{ID: "33333333-3333-4333-8333-333333333333", Origin: "model", Text: "Vara-avain on vihreässä kaapissa.", Sources: []string{"report-3"}},
		},
	}
	appendEntry("memory-1", map[string]any{"type": "compaction", "firstKeptEntryId": "start-3", "tokensBefore": 93000, "summary": "Synthetic schedule note.", "details": note})
	dir := filepath.Join(c.home, ".pi", "agent", "sessions", "--"+strings.ReplaceAll(strings.Trim(cwd, "/"), "/", "-")+"--")
	if err := os.MkdirAll(dir, 0700); err != nil {
		return "", err
	}
	if err := os.WriteFile(filepath.Join(dir, "2026-12-14T06-30-00-000Z_"+id+".jsonl"), b.Bytes(), 0600); err != nil {
		return "", err
	}
	if err := changeSchedules(c.home, func(v *schedulesFile) (bool, error) {
		v.Schedules = append(v.Schedules, s)
		return true, nil
	}); err != nil {
		return "", err
	}
	c.scheduleChanged()
	return sid, nil
}
