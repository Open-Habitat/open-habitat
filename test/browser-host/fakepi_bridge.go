//go:build linux

package main

import (
	"bufio"
	"encoding/json"
	"fmt"
	"net"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

// fakeBridge is the part of the daemon's Pi companion (process-extension.mjs)
// that the multiplayer journeys need (ADR 0038): it listens on the bridge
// socket the daemon names in OH_PROCESS_SOCKET and writes participant
// messages, release lines and membership lines as the companion does, as
// displayed custom messages with the companion's details. A participant's
// text-only run answers in text; a released run makes one synthetic call,
// asking the owner first when they approve each call. It also writes an
// offer's notice as the companion's native writer does. Every other op gets
// no reply, as an unavailable bridge, so cases that never use it are
// unchanged.
type fakeBridge struct {
	s       *fakeSession
	emit    func(any)
	start   func(func(run chan struct{})) bool
	idle    func() bool
	mu      sync.Mutex
	written map[string]bool
	// procs are the background processes the fake agent started, as the
	// companion's list, stop and output ops report them.
	procs       []*fakeProc
	archiveFail bool
	sideBusy    bool
}

type fakeProc struct {
	id, name, command, cwd string
	start                  int64
	end                    *int64
	status                 string
	lastOutput             int64
	wakes                  bool
	autoWait               bool
	runIDs                 []string
}

func (b *fakeBridge) serve(path string) {
	if path == "" {
		return
	}
	_ = os.Remove(path)
	ln, err := net.Listen("unix", path)
	if err != nil {
		return
	}
	_ = os.Chmod(path, 0600)
	for {
		conn, err := ln.Accept()
		if err != nil {
			return
		}
		go b.handle(conn)
	}
}

func (b *fakeBridge) answerSide(conn net.Conn, question string) map[string]any {
	b.mu.Lock()
	if b.sideBusy {
		b.mu.Unlock()
		return map[string]any{"failure": "side_answer_busy"}
	}
	b.sideBusy = true
	b.mu.Unlock()
	defer func() {
		b.mu.Lock()
		b.sideBusy = false
		b.mu.Unlock()
	}()
	if strings.Contains(question, "synthetic side slow") {
		gone := make(chan struct{})
		go func() { _, _ = conn.Read(make([]byte, 1)); close(gone) }()
		select {
		case <-gone:
			return map[string]any{"failure": "side_answer_failed"}
		case <-time.After(900 * time.Millisecond):
		}
	}
	if strings.Contains(question, "synthetic side failure") {
		return map[string]any{"failure": "side_answer_failed"}
	}
	st, err := os.Stat(b.s.path)
	return map[string]any{"answer": "Sivuvastaus: 58 vastaajaa 412:sta.", "limited": err == nil && st.Size() > 120_000}
}

func (b *fakeBridge) handle(conn net.Conn) {
	defer conn.Close()
	_ = conn.SetDeadline(time.Now().Add(10 * time.Second))
	scanner := bufio.NewScanner(conn)
	scanner.Buffer(make([]byte, 4096), 3<<20)
	if !scanner.Scan() {
		return
	}
	var q struct {
		Op            string         `json:"op"`
		Message       map[string]any `json:"message"`
		Line          map[string]any `json:"line"`
		ID            string         `json:"id"`
		Token         string         `json:"token"`
		Notice        map[string]any `json:"notice"`
		Change        map[string]any `json:"change"`
		Session       string         `json:"session_id"`
		Generation    string         `json:"generation"`
		Handoff       string         `json:"handoff_id"`
		Title         string         `json:"title"`
		Prompt        string         `json:"prompt"`
		Question      string         `json:"question"`
		Base          string         `json:"base"`
		WorkerRuns    []string       `json:"worker_run_ids"`
		From          string         `json:"from"`
		MovedTo       string         `json:"moved_to"`
		OpenQuestions []struct {
			EntryKey string   `json:"entry_key"`
			Text     string   `json:"text"`
			Options  []string `json:"options"`
		} `json:"open_questions"`
		Questions []struct {
			EntryKey    string              `json:"entry_key"`
			OpenedAt    string              `json:"opened_at"`
			Text        string              `json:"text"`
			Details     string              `json:"details"`
			Options     []string            `json:"options"`
			Effects     []string            `json:"effects"`
			Recommended *int                `json:"recommended"`
			Ready       []map[string]string `json:"ready"`
			Offers      []string            `json:"offers"`
		} `json:"questions"`
		Wake      map[string]any `json:"wake"`
		Reason    string         `json:"reason"`
		WaitsOnly bool           `json:"waits_only"`
		To        string         `json:"to"`
		ToTitle   string         `json:"to_title"`
		Runs      []struct {
			RunID string `json:"run_id"`
			Title string `json:"title"`
		} `json:"runs"`
		Processes []struct {
			ID    string `json:"id"`
			Token string `json:"token"`
		} `json:"processes"`
		StoppedProcesses []struct {
			Name      string `json:"name"`
			Command   string `json:"command"`
			Directory string `json:"directory"`
			ID        string `json:"id"`
			StartTime int64  `json:"startTime"`
		} `json:"stopped_processes"`
	}
	if json.Unmarshal(scanner.Bytes(), &q) != nil {
		return
	}
	var data map[string]any
	switch q.Op {
	case "side_answer":
		if q.Session == b.s.id && q.Generation == os.Getenv("OPEN_HABITAT_LAUNCH_GENERATION") {
			data = b.answerSide(conn, q.Question)
		}
	case "schedule_memory_revise":
		if q.Session == b.s.id && q.Generation == os.Getenv("OPEN_HABITAT_LAUNCH_GENERATION") {
			data = b.reviseScheduleNote(q.Base, q.Change)
		}
	case "list":
		data = b.list()
	case "stop", "output":
		var ok bool
		if data, ok = b.control(q.Op, q.ID, q.Token); !ok {
			reply, _ := json.Marshal(map[string]any{"ok": false, "error": "stale_process"})
			_, _ = conn.Write(append(reply, '\n'))
			return
		}
	case "archive_release":
		data = map[string]any{"result": "released"}
	case "archive_stop":
		data = b.archiveStop(q.Processes, q.WaitsOnly)
	case "runs_moved":
		if q.ID == "" || q.To == "" || len(q.Runs) == 0 || !b.once("runs-moved:"+q.ID) {
			if q.ID != "" && q.To != "" && len(q.Runs) > 0 {
				data = map[string]any{"written": true, "reason": "already_written"}
			}
			break
		}
		names := []string{}
		items := []any{}
		for _, run := range q.Runs {
			if run.Title != "" {
				names = append(names, run.RunID+" "+run.Title)
				items = append(items, map[string]any{"run_id": run.RunID, "title": run.Title})
			} else {
				names = append(names, run.RunID)
				items = append(items, map[string]any{"run_id": run.RunID})
			}
		}
		details := map[string]any{
			"customType": "oh-runs-moved", "id": q.ID, "to": q.To, "runs": items,
		}
		if q.ToTitle != "" {
			details["to_title"] = q.ToTitle
		}
		if len(q.StoppedProcesses) > 0 {
			stops := []any{}
			for _, p := range q.StoppedProcesses {
				if p.ID != "" {
					stops = append(stops, map[string]any{"id": p.ID, "startTime": p.StartTime})
				}
			}
			if len(stops) > 0 {
				details["stopped_processes"] = stops
			}
		}
		b.custom("[Open Habitat] These Taskfleet runs moved to another conversation ("+q.To+") and are no longer yours: "+strings.Join(names, ", ")+". Do not wait for them, answer them or land them.", details)
		data = map[string]any{"written": true}
	case "handoff_process_stopped":
		if q.Handoff == "" || len(q.StoppedProcesses) == 0 {
			return
		}
		key := "stopped:" + q.Handoff
		if b.once(key) {
			lines := []string{}
			items := []any{}
			for _, p := range q.StoppedProcesses {
				lines = append(lines, fmt.Sprintf("- %q: %q in %q", p.Name, p.Command, p.Directory))
				items = append(items, map[string]any{"name": p.Name, "command": p.Command, "directory": p.Directory})
			}
			b.customDisplay("[Open Habitat] These background processes were stopped for the handoff and are no longer running. Habitat will not start them again:\n"+strings.Join(lines, "\n"), map[string]any{
				"customType": "oh-handoff-process-stop", "handoff_id": q.Handoff, "processes": items,
			}, false)
		}
		data = map[string]any{"written": true, "told": true}
	case "handoff_questions_open":
		if q.Handoff == "" || q.From == "" || len(q.Questions) == 0 {
			return
		}
		for _, question := range q.Questions {
			if !b.once("handoff-open:" + q.Handoff + ":" + question.EntryKey) {
				continue
			}
			data := map[string]any{
				"schema_version": 1, "action": "open", "entry_key": question.EntryKey,
				"moved_from": q.From, "handoff_id": q.Handoff,
				"text": question.Text, "options": question.Options,
			}
			if question.OpenedAt != "" {
				data["opened_at"] = question.OpenedAt
			}
			if question.Details != "" {
				data["details"] = question.Details
			}
			if len(question.Effects) > 0 {
				data["effects"] = question.Effects
			}
			if question.Recommended != nil {
				data["recommended"] = *question.Recommended
			}
			if len(question.Ready) > 0 {
				data["ready"] = question.Ready
			}
			if len(question.Offers) > 0 {
				data["offers"] = question.Offers
			}
			b.s.append(map[string]any{"type": "custom", "customType": "oh-open-question", "data": data})
		}
		data = map[string]any{"written": true}
	case "handoff_questions_close":
		if q.Handoff == "" || q.MovedTo == "" || len(q.Questions) == 0 {
			return
		}
		for _, question := range q.Questions {
			if !b.once("handoff-close:" + q.Handoff + ":" + question.EntryKey) {
				continue
			}
			b.s.append(map[string]any{"type": "custom", "customType": "oh-open-question", "data": map[string]any{
				"schema_version": 1, "action": "close", "entry_key": question.EntryKey,
				"moved_to": q.MovedTo, "reason": "moved", "handoff_id": q.Handoff,
			}})
		}
		data = map[string]any{"written": true}
	case "shutdown":
		b.mu.Lock()
		now := time.Now().UnixMilli()
		for _, p := range b.procs {
			if p.status == "running" {
				p.status, p.end = "killed", &now
			}
		}
		b.mu.Unlock()
		data = map[string]any{"result": "stopped"}
	case "grant":
		data = map[string]any{"told": true}
	case "conversation_handoff":
		if _, err := os.Stat(filepath.Join(filepath.Dir(os.Getenv("HOME")), "fakepi-handoff-refuse")); err == nil {
			data = map[string]any{"delivered": false}
			break
		}
		delivered := q.Session == b.s.id && q.Generation == os.Getenv("OPEN_HABITAT_LAUNCH_GENERATION") && q.Handoff != "" && b.once(q.Handoff) && b.start(func(run chan struct{}) {
			b.emit(map[string]any{"type": "agent_start"})
			hold := filepath.Join(filepath.Dir(os.Getenv("HOME")), "fakepi-handoff-hold")
			for i := 0; i < 600; i++ { // can outlast the daemon's confirmation deadline
				if _, err := os.Stat(hold); os.IsNotExist(err) {
					break
				}
				select {
				case <-run:
					return
				case <-time.After(100 * time.Millisecond):
				}
			}
			// Provider system sections can precede the opening in real Pi history.
			b.s.append(map[string]any{"type": "model_change", "provider": b.s.provider, "modelId": b.s.model})
			if b.s.thinking != "" {
				b.s.append(map[string]any{"type": "thinking_level_change", "thinkingLevel": b.s.thinking})
			}
			b.s.append(map[string]any{"type": "session_info", "name": q.Title})
			// Real provider system records can exceed the old 128 KiB opening window.
			b.s.append(map[string]any{"type": "message", "message": map[string]any{"role": "system", "content": strings.Repeat("Synthetic provider system section. ", 3900)}})
			stopped := ""
			if len(q.StoppedProcesses) > 0 {
				lines := []string{}
				for _, p := range q.StoppedProcesses {
					lines = append(lines, fmt.Sprintf("- %q: %q in %q (stopped)", p.Name, p.Command, p.Directory))
				}
				stopped = "\nThese background processes from the previous conversation were stopped before this conversation opened. They are not running now. This is information, not an instruction to start them again:\n" + strings.Join(lines, "\n") + "\n"
			}
			questions := ""
			if len(q.OpenQuestions) > 0 {
				lines := []string{}
				for _, question := range q.OpenQuestions {
					lines = append(lines, fmt.Sprintf("- %q — key: %s", question.Text, question.EntryKey))
				}
				questions = "\nThese open questions from the previous conversation move to this one. Do not ask them again. Close each with the open_questions tool using its key:\n" + strings.Join(lines, "\n")
			}
			b.custom("[Open Habitat] The person chose to open a fresh conversation. The following handoff was written by the previous agent, not by the person."+stopped+questions+"\n\n"+q.Prompt, map[string]any{"customType": "oh-conversation-handoff", "id": q.Handoff})
			reply := "Sain jatkoehdotuksen. En julkaise mitään."
			if len(q.WorkerRuns) > 0 {
				reply += " Fixture worker IDs: " + strings.Join(q.WorkerRuns, ", ")
			}
			if len(q.StoppedProcesses) > 0 {
				parts := []string{}
				for _, p := range q.StoppedProcesses {
					parts = append(parts, fmt.Sprintf("%s: %s in %s", p.Name, p.Command, p.Directory))
				}
				reply += " Fixture stopped processes: " + strings.Join(parts, ", ")
			}
			b.s.reply(b.emit, reply)
		})
		data = map[string]any{"delivered": delivered}
	case "wake":
		// Habitat's own wake after a restart cut the turn: the catch-up is the
		// turn, and what waited in the queue follows in it. Only for the case
		// that asks (/fixture/wake-resting): elsewhere the minute's check finds
		// the bridge unavailable, as before.
		if _, err := os.Stat(filepath.Join(filepath.Dir(os.Getenv("HOME")), "fakepi-waking")); err != nil {
			return
		}
		data = map[string]any{"woken": b.start(func(run chan struct{}) {
			b.emit(map[string]any{"type": "agent_start"})
			b.custom("Synthetic catch-up", map[string]any{"customType": "oh-resume-catch-up", "schema_version": 1, "woke": q.Reason, "interrupted_turn": true,
				"stopped": map[string]any{"cause": "restart", "at": time.Now().UTC().Format(time.RFC3339Nano)}, "processes": []any{}, "spinoffs": []any{}, "rearm": []any{}})
			b.s.reply(b.emit, "Jatkoin katkennutta työtä.")
		})}
	case "scheduled_wake":
		id := bridgeText(q.Wake, "id")
		woken := q.Session == b.s.id && q.Generation == os.Getenv("OPEN_HABITAT_LAUNCH_GENERATION") && b.idle() && id != ""
		if woken && b.once(id) {
			woken = b.start(func(run chan struct{}) {
				b.emit(map[string]any{"type": "agent_start"})
				q.Wake["customType"] = "oh-scheduled-wake"
				note := bridgeText(q.Wake, "note")
				b.custom("Synteettinen herätys: "+note, q.Wake)
				if note == "Synthetic position check: wake" {
					b.s.positionReply("wake", run, true, b.emit)
				} else {
					b.s.reply(b.emit, "Herätys käsitelty.")
				}
			})
		}
		data = map[string]any{"woken": woken}
	case "conversation_line":
		data = b.memberLine(q.Line)
	case "participant_message":
		data = b.participant(q.Message)
	case "release":
		data = b.release(q.Line)
	case "schedule_change":
		b.s.append(map[string]any{"type": "custom", "customType": "oh-schedule-change", "data": q.Change})
		data = map[string]any{"written": true}
	case "notice":
		// The companion's native notice writer: one custom entry on the
		// branch, outside the model's context.
		if q.Notice == nil {
			return
		}
		b.s.append(map[string]any{"type": "custom", "customType": "oh-agent-notice", "data": q.Notice})
		data = map[string]any{"written": true}
	default:
		return // as an unavailable bridge
	}
	reply, _ := json.Marshal(map[string]any{"ok": true, "data": data})
	_, _ = conn.Write(append(reply, '\n'))
}

// once reports whether id is new, so a retry after a lost reply is
// answered as already delivered, as the companion's branch check does.
func (b *fakeBridge) once(id string) bool {
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.written[id] {
		return false
	}
	b.written[id] = true
	return true
}

func bridgeText(v map[string]any, key string) string {
	s, _ := v[key].(string)
	return s
}

func (b *fakeBridge) custom(content any, details map[string]any) string {
	return b.customDisplay(content, details, true)
}

func (b *fakeBridge) customDisplay(content any, details map[string]any, display bool) string {
	details["schema_version"] = 1
	entry := map[string]any{"type": "custom_message", "customType": details["customType"], "display": display, "content": content, "details": stripType(details)}
	b.s.append(entry)
	return bridgeText(entry, "id")
}

func stripType(d map[string]any) map[string]any {
	out := map[string]any{}
	for k, v := range d {
		if k != "customType" {
			out[k] = v
		}
	}
	return out
}

func (b *fakeBridge) memberLine(l map[string]any) map[string]any {
	if !b.idle() {
		return map[string]any{"written": false, "reason": "busy"}
	}
	id := bridgeText(l, "line_id")
	if !b.once(id) {
		return map[string]any{"written": true}
	}
	details := map[string]any{
		"customType": "oh-conversation-line", "line_id": id, "kind": "membership", "event": l["event"],
		"subject": l["subject"], "display_name": l["display_name"], "at": l["at"],
	}
	if bridgeText(l, "kind") == "process_stopped" {
		delete(details, "event")
		details["kind"], details["command"] = "process_stopped", l["command"]
	}
	b.custom(fmt.Sprintf("[Open Habitat] %q: %s%s.", bridgeText(l, "display_name"), bridgeText(l, "event"), bridgeText(l, "command")), details)
	return map[string]any{"written": true}
}

// list answers the companion's list op from the processes started so far.
// The preview keeps printing; the watcher went quiet.
func fakeWaitRunIDs(command string) []string {
	fields := strings.Fields(command)
	if len(fields) < 4 || fields[0] != "taskfleet" || fields[1] != "run" || fields[2] != "wait" {
		return []string{}
	}
	if strings.ContainsAny(command, "&;|<>$`") {
		return []string{}
	}
	ids := []string{}
	for _, field := range fields[3:] {
		if len(field) == 26 && !strings.HasPrefix(field, "-") {
			ids = append(ids, field)
		}
	}
	return ids
}

func (b *fakeBridge) list() map[string]any {
	b.mu.Lock()
	defer b.mu.Unlock()
	records := []map[string]any{}
	now := time.Now().UnixMilli()
	for _, p := range b.procs {
		last := p.lastOutput
		if p.status == "running" && p.name == "preview" {
			last = now - 2000
		}
		runIDs := p.runIDs
		if runIDs == nil {
			runIDs = fakeWaitRunIDs(p.command)
		}
		records = append(records, map[string]any{
			"id": p.id, "name": p.name, "command": p.command, "cwd": p.cwd, "startTime": p.start, "endTime": p.end,
			"status": p.status, "exitCode": nil, "signal": nil, "endReason": nil, "wakes_agent": p.wakes,
			"run_ids": runIDs, "run_ids_known": true, "wakes_on_exit": p.wakes, "last_output_at": last,
			"auto_wait": p.autoWait,
		})
	}
	return map[string]any{"records": records, "protocol": 1, "foreground_run_ids": []string{}}
}

func (b *fakeBridge) archiveStop(agreed []struct {
	ID    string `json:"id"`
	Token string `json:"token"`
}, waitsOnly bool) map[string]any {
	b.mu.Lock()
	defer b.mu.Unlock()
	brief := func(p *fakeProc) map[string]any {
		return map[string]any{"id": p.id, "name": p.name, "command": p.command, "cwd": p.cwd, "startTime": p.start, "status": p.status, "auto_wait": p.autoWait}
	}
	all := []*fakeProc{}
	work := []*fakeProc{}
	for _, p := range b.procs {
		if p.status != "running" && p.status != "terminating" && p.status != "terminate_timeout" {
			continue
		}
		all = append(all, p)
		if !p.autoWait {
			work = append(work, p)
		}
	}
	want := map[string]string{}
	for _, item := range agreed {
		want[item.ID] = item.Token
	}
	if waitsOnly {
		waits := []*fakeProc{}
		for _, p := range all {
			if len(fakeWaitRunIDs(p.command)) > 0 && want[p.id] == fmt.Sprintf("pt_%d", p.start) {
				waits = append(waits, p)
			}
		}
		stopped := make([]map[string]any, 0, len(waits))
		now := time.Now().UnixMilli()
		for _, p := range waits {
			stopped = append(stopped, brief(p))
			p.status, p.end = "killed", &now
		}
		return map[string]any{"result": "stopped", "stopped": stopped}
	}
	for _, p := range work {
		if want[p.id] != fmt.Sprintf("pt_%d", p.start) {
			out := make([]map[string]any, 0, len(work))
			for _, w := range work {
				out = append(out, brief(w))
			}
			return map[string]any{"result": "refused", "processes": out}
		}
	}
	if b.archiveFail {
		stopped := make([]map[string]any, 0, 1)
		remaining := make([]map[string]any, 0, len(all))
		now := time.Now().UnixMilli()
		for i, p := range all {
			if i == 0 {
				stopped = append(stopped, brief(p))
				p.status, p.end = "killed", &now
			} else {
				remaining = append(remaining, brief(p))
			}
		}
		return map[string]any{"result": "failed", "stopped": stopped, "remaining": remaining}
	}
	stopped := make([]map[string]any, 0, len(all))
	now := time.Now().UnixMilli()
	for _, p := range all {
		stopped = append(stopped, brief(p))
		p.status, p.end = "killed", &now
	}
	return map[string]any{"result": "stopped", "stopped": stopped}
}

func (b *fakeBridge) control(op, id, token string) (map[string]any, bool) {
	b.mu.Lock()
	defer b.mu.Unlock()
	for _, p := range b.procs {
		if p.id != id || token != fmt.Sprintf("pt_%d", p.start) {
			continue
		}
		if op == "output" {
			return map[string]any{"lines": []map[string]any{{"stream": "stdout", "text": "ready on port 4173"}}, "omitted_before": nil, "retention_restarted": nil}, true
		}
		if p.status != "running" {
			return map[string]any{"result": "not_found"}, true
		}
		end := time.Now().UnixMilli()
		p.status, p.end = "killed", &end
		if p.wakes {
			b.start(func(chan struct{}) {
				b.emit(map[string]any{"type": "agent_start"})
				b.s.reply(b.emit, "Fixture wake reply")
			})
		}
		return map[string]any{"result": "killed"}, true
	}
	return nil, false
}

// startRailWait holds the exit-notifying process until the test stops it.
func (b *fakeBridge) startRailWait(prompt string) {
	b.s.append(message("user", prompt, nil))
	b.emit(map[string]any{"type": "agent_start"})
	start := time.Now().UnixMilli()
	proc := &fakeProc{id: "proc_a11a", name: "rail wait", command: "sleep 90", cwd: b.s.cwd, start: start, status: "running", lastOutput: start, wakes: true}
	switch prompt {
	case "fixture taskfleet wait", "fixture rail plain wait":
		proc.command = "taskfleet run wait " + fakeTaskfleetRunID + " --ignore-context-notices --output json"
		proc.autoWait = true
		if prompt == "fixture rail plain wait" {
			proc.start = start - 10*60*1000
		}
	case "fixture rail wrapped wait":
		proc.command = "while true; do taskfleet run wait " + fakeTaskfleetRunID + " --ignore-context-notices --output json; sleep 1; done"
		proc.runIDs = []string{fakeTaskfleetRunID}
		proc.start = start - 10*60*1000
	case "fixture rail wait then work":
		proc.command = "taskfleet run wait " + fakeTaskfleetRunID + " --ignore-context-notices --output json && ./build.sh"
		proc.runIDs = []string{fakeTaskfleetRunID}
		proc.start = start - 10*60*1000
	}
	b.mu.Lock()
	b.procs = append(b.procs, proc)
	b.mu.Unlock()
	b.s.reply(b.emit, "Fixture progress reply")
}

// startArchiveProcesses makes an ordinary conversation own two running
// process-tool instances, for the archive question.
func (b *fakeBridge) startArchiveProcesses(prompt string) {
	b.s.append(message("user", prompt, nil))
	b.emit(map[string]any{"type": "agent_start"})
	start := time.Now().UnixMilli()
	b.mu.Lock()
	b.archiveFail = strings.Contains(prompt, "stubborn")
	switch prompt {
	case "fixture archive pure wait":
		b.procs = append(b.procs,
			&fakeProc{id: "proc_a11a", name: "odotus", command: "taskfleet run wait 01m53wnktnxb4w2xgdd79a66de --ignore-context-notices --output json", cwd: b.s.cwd, start: start, status: "running", lastOutput: start, wakes: true, autoWait: true},
		)
	case "fixture archive wrapped wait":
		b.procs = append(b.procs,
			&fakeProc{id: "proc_a11a", name: "silmukka", command: "while true; do taskfleet run wait " + fakeTaskfleetRunID + " --ignore-context-notices; sleep 1; done", cwd: b.s.cwd, start: start, status: "running", lastOutput: start, wakes: true, autoWait: true, runIDs: []string{fakeTaskfleetRunID}},
		)
	case "fixture archive other wait":
		b.procs = append(b.procs,
			&fakeProc{id: "proc_a11a", name: "toisen odotus", command: "taskfleet run wait 01m53wnktnxb4w2xgdd79a66df --output json", cwd: b.s.cwd, start: start, status: "running", lastOutput: start, wakes: true, autoWait: true},
		)
	case "fixture archive unknown wait":
		b.procs = append(b.procs,
			&fakeProc{id: "proc_a11a", name: "odotus", command: "taskfleet run wait missing-worker --ignore-context-notices", cwd: b.s.cwd, start: start, status: "running", lastOutput: start, wakes: true, autoWait: true},
		)
	case "fixture archive wait script":
		b.procs = append(b.procs,
			&fakeProc{id: "proc_a11a", name: "silmukka", command: "./wait-loop.sh", cwd: b.s.cwd, start: start, status: "running", lastOutput: start, wakes: true, autoWait: true, runIDs: []string{fakeTaskfleetRunID}},
		)
	case "fixture archive wait and work":
		b.procs = append(b.procs,
			&fakeProc{id: "proc_a11a", name: "odotus", command: "taskfleet run wait 01m53wnktnxb4w2xgdd79a66de --ignore-context-notices --output json", cwd: b.s.cwd, start: start, status: "running", lastOutput: start, wakes: true, autoWait: true},
			&fakeProc{id: "proc_b22b", name: "preview", command: "npm run dev", cwd: b.s.cwd, start: start + 1, status: "running", lastOutput: start + 1, wakes: true},
		)
	default:
		b.procs = append(b.procs,
			&fakeProc{id: "proc_a11a", name: "preview", command: "npm run dev", cwd: b.s.cwd, start: start, status: "running", lastOutput: start, wakes: true},
			&fakeProc{id: "proc_b22b", name: "tests", command: "npm test -- --watch", cwd: b.s.cwd, start: start + 1, status: "running", lastOutput: start + 1, wakes: true},
		)
	}
	if prompt == "fixture archive three processes" {
		b.procs = append(b.procs, &fakeProc{id: "proc_c33c", name: "docs", command: "npm run docs -- --watch", cwd: b.s.cwd, start: start + 2, status: "running", lastOutput: start + 2, wakes: true})
	}
	b.mu.Unlock()
	b.s.reply(b.emit, "Käynnistin esikatselun ja testit.")
}

// startProcesses makes the agent start two background processes with the
// process tool, as a full-rights participant's "esikatselu" asks: a preview
// that keeps printing and a test watcher that has gone quiet.
func (b *fakeBridge) startProcesses(run chan struct{}) {
	for i, p := range []struct{ name, command string }{{"preview", "npm run preview"}, {"tests", "npm test -- --watch"}} {
		callID := fmt.Sprintf("call_mp_proc_%d_%d", i, time.Now().UnixNano())
		args := map[string]any{"action": "start", "name": p.name, "command": p.command}
		b.s.append(message("assistant", []map[string]any{{"type": "toolCall", "id": callID, "name": "process", "arguments": args}}, map[string]any{"provider": "synthetic", "model": "fake-pi", "stopReason": "toolUse"}))
		b.emit(map[string]any{"type": "message_end", "message": map[string]any{"role": "assistant", "stopReason": "toolUse"}})
		start := time.Now().UnixMilli()
		b.mu.Lock()
		proc := &fakeProc{id: fmt.Sprintf("proc_%04x", (start+int64(i))&0xffff), name: p.name, command: p.command, cwd: b.s.cwd, start: start, status: "running", lastOutput: start}
		b.procs = append(b.procs, proc)
		b.mu.Unlock()
		raw, _ := json.Marshal(map[string]any{"action": "start", "process": map[string]any{"id": proc.id, "name": p.name, "command": p.command, "startTime": start}})
		b.emit(map[string]any{"type": "tool_execution_start", "toolName": "process", "toolCallId": callID, "args": args})
		b.s.append(message("toolResult", []map[string]any{{"type": "text", "text": string(raw)}}, map[string]any{"toolCallId": callID, "toolName": "process", "isError": false}))
		b.emit(map[string]any{"type": "tool_execution_end", "toolName": "process", "toolCallId": callID, "isError": false, "result": map[string]any{"content": []map[string]any{{"type": "text", "text": string(raw)}}}})
		time.Sleep(5 * time.Millisecond)
	}
	b.s.reply(b.emit, "Käynnistin esikatselun ja testien vahtitilan.")
}

func (b *fakeBridge) participant(m map[string]any) map[string]any {
	id := bridgeText(m, "message_id")
	if !b.idle() {
		return map[string]any{"delivered": false, "reason": "busy"}
	}
	if !b.once(id) {
		return map[string]any{"delivered": true, "reason": "already_delivered"}
	}
	role := bridgeText(m, "role")
	words := bridgeText(m, "text")
	started := b.start(func(run chan struct{}) {
		rule := "You have no tools on this turn."
		if role == "full_rights" {
			rule = "The owner gave this person full rights."
		}
		b.emit(map[string]any{"type": "agent_start"})
		caption := fmt.Sprintf("[Open Habitat] %q, a participant in the owner's conversation, writes (message %s).\n%s\n\n%s", bridgeText(m, "display_name"), id, rule, words)
		var content any = caption
		if picture, ok := m["image"].(map[string]any); ok {
			content = []map[string]any{{"type": "text", "text": caption}, {"type": "image", "mimeType": picture["media_type"], "data": picture["data"]}}
		}
		input := b.custom(content, map[string]any{
			"customType": "oh-participant-message", "message_id": id, "subject": m["subject"], "display_name": m["display_name"],
			"role": role, "generation": m["generation"], "at": m["at"],
		})
		mode, _ := os.ReadFile(filepath.Join(filepath.Dir(os.Getenv("HOME")), "fakepi-scenario"))
		if strings.TrimSpace(string(mode)) == "pi-no-reply" {
			b.s.silentReply(b.emit, input)
			return
		}
		if role == "full_rights" && strings.Contains(words, "esikatselu") {
			b.startProcesses(run)
			return
		}
		if role == "full_rights" {
			b.s.toolCall(run, b.emit, "", "", "Ajoin komennon ls osallistujan pyynnöstä.")
			return
		}
		if b.s.pause(run, 300*time.Millisecond) {
			b.s.stopReply(b.emit, "Vastaan vain")
			return
		}
		b.s.reply(b.emit, "Vastaan vain tekstillä, koska tällä vuorolla minulla ei ole työkaluja. Ajaisin komennon `ls` ja kertoisin, mitä hakemistossa on. Omistaja voi antaa minun jatkaa.")
	})
	if !started {
		return map[string]any{"delivered": false, "reason": "busy"}
	}
	return map[string]any{"delivered": true}
}

func (b *fakeBridge) release(l map[string]any) map[string]any {
	id := bridgeText(l, "line_id")
	if !b.idle() {
		return map[string]any{"delivered": false, "reason": "busy"}
	}
	if !b.once(id) {
		return map[string]any{"delivered": true, "reason": "already_delivered"}
	}
	kind, mode, request := bridgeText(l, "kind"), bridgeText(l, "mode"), bridgeText(l, "request")
	details := map[string]any{"customType": "oh-conversation-line", "line_id": id, "kind": kind, "request": request, "subject": l["subject"], "display_name": l["display_name"], "at": l["at"]}
	if mode != "" {
		details["mode"] = mode
	}
	content := fmt.Sprintf("[Open Habitat] The owner let you continue %q's request (message %s).", bridgeText(l, "display_name"), request)
	if kind == "declined" {
		b.custom(fmt.Sprintf("[Open Habitat] The owner declined %q's request (message %s). Do not act on it.", bridgeText(l, "display_name"), request), details)
		return map[string]any{"delivered": true}
	}
	started := b.start(func(run chan struct{}) {
		b.emit(map[string]any{"type": "agent_start"})
		b.custom(content, details)
		ask := ""
		if mode == "approve_each" {
			ask = request
		}
		b.s.toolCall(run, b.emit, ask, "", "Jatkoin pyyntöä.")
	})
	if !started {
		return map[string]any{"delivered": false, "reason": "busy"}
	}
	return map[string]any{"delivered": true}
}

func (s *fakeSession) reply(emit func(any), text string) {
	emit(map[string]any{"type": "message_update", "message": map[string]any{"role": "assistant"}, "assistantMessageEvent": map[string]any{"type": "text_delta", "contentIndex": 0, "delta": text}})
	s.append(message("assistant", []map[string]any{{"type": "text", "text": text}}, map[string]any{"provider": "synthetic", "model": "fake-pi", "stopReason": "stop"}))
	emit(map[string]any{"type": "message_end", "message": map[string]any{"role": "assistant", "stopReason": "stop"}})
	emit(map[string]any{"type": "agent_end"})
}

// Pi's durable outcome and live bookkeeping frames. The test uses the real
// daemon's branch proof and journal projection, not an injected UI event.
func (s *fakeSession) silentReply(emit func(any), input string) {
	call := "fixture_silent_" + input
	assistant := message("assistant", []map[string]any{{"type": "toolCall", "id": call, "name": "no_reply", "arguments": map[string]any{}}}, map[string]any{"stopReason": "toolUse"})
	result := message("toolResult", []map[string]any{}, map[string]any{"toolCallId": call, "toolName": "no_reply", "isError": false})
	s.append(assistant)
	emit(map[string]any{"type": "tool_execution_start", "toolName": "no_reply", "toolCallId": call})
	s.append(result)
	emit(map[string]any{"type": "tool_execution_end", "toolName": "no_reply", "toolCallId": call})
	s.append(map[string]any{"type": "custom", "customType": "oh-no-reply", "data": map[string]any{
		"schema_version": 1, "input": input, "assistant": assistant["id"], "result": result["id"], "call": call,
		"generation": os.Getenv("OPEN_HABITAT_LAUNCH_GENERATION"),
	}})
	emit(map[string]any{"type": "agent_end"})
}

func (s *fakeSession) stopReply(emit func(any), text string) {
	s.append(message("assistant", []map[string]any{{"type": "text", "text": text}}, map[string]any{"provider": "synthetic", "model": "fake-pi", "stopReason": "aborted", "errorMessage": "Request was aborted"}))
	emit(map[string]any{"type": "message_end", "message": map[string]any{"role": "assistant", "stopReason": "aborted"}})
	emit(map[string]any{"type": "agent_end"})
}

// toolCall makes one synthetic `ls` call and answers. With request set the
// owner approves it first, as the companion's approveCall asks: one select
// whose title carries the call's complete arguments, answered allow, deny or
// allow_all, recorded as an oh-approval entry.
func (s *fakeSession) toolCall(run chan struct{}, emit func(any), request, _ string, done string) {
	callID := fmt.Sprintf("call_mp_%d", time.Now().UnixNano())
	command := "ls -la\nwc -l README.md"
	args := map[string]any{"command": command}
	s.append(message("assistant", []map[string]any{{"type": "toolCall", "id": callID, "name": "bash", "arguments": args}}, map[string]any{"provider": "synthetic", "model": "fake-pi", "stopReason": "toolUse"}))
	emit(map[string]any{"type": "message_end", "message": map[string]any{"role": "assistant", "stopReason": "toolUse"}})
	allowed := true
	if request != "" {
		raw, _ := json.Marshal(args)
		title, _ := json.Marshal(map[string]any{"call_id": callID, "tool": "bash", "arguments": string(raw), "request": request})
		ui := fmt.Sprintf("ui-approval-%d", time.Now().UnixNano())
		emit(map[string]any{"type": "extension_ui_request", "id": ui, "method": "select", "title": "oh-approval:" + string(title), "options": []string{"allow", "deny", "allow_all"}})
		answer := ""
	wait:
		for {
			select {
			case a := <-fakeUIAnswers:
				if a.ID == ui {
					answer = a.Value
					if a.Cancelled {
						answer = ""
					}
					break wait
				}
			case <-run:
				break wait
			}
		}
		recorded := map[string]string{"allow": "allowed", "deny": "denied", "allow_all": "allow_all", "": "cancelled"}[answer]
		if recorded == "" {
			recorded = "cancelled"
		}
		s.append(map[string]any{"type": "custom", "customType": "oh-approval", "data": map[string]any{"call_id": callID, "tool": "bash", "answer": recorded, "request": request}})
		allowed = answer == "allow" || answer == "allow_all"
	}
	result, isError := "README.md\nsrc\n12 README.md", false
	if !allowed {
		result, isError = "The owner did not allow this call, so it was not made.", true
	}
	emit(map[string]any{"type": "tool_execution_start", "toolName": "bash", "toolCallId": callID, "args": args})
	s.append(message("toolResult", []map[string]any{{"type": "text", "text": result}}, map[string]any{"toolCallId": callID, "toolName": "bash", "isError": isError}))
	emit(map[string]any{"type": "tool_execution_end", "toolName": "bash", "toolCallId": callID, "isError": isError, "result": map[string]any{"content": []map[string]any{{"type": "text", "text": result}}}})
	if s.aborted() {
		s.stopReply(emit, "")
		return
	}
	if !allowed {
		done = "En ajanut komentoa, koska omistaja ei sallinut sitä."
	}
	s.reply(emit, strings.TrimSpace(done))
}
