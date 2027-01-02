//go:build linux

package daemon

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"strconv"
	"strings"
	"time"

	"github.com/open-habitat/open-habitat/internal/agentblock"
	"github.com/open-habitat/open-habitat/internal/scheduleblock"
)

// The companion's resume message (process-extension.mjs) and its details are
// the only record that the agent was told about a cut-off process.
const catchUpMessageType = "oh-resume-catch-up"

// branchProcess is a process the active Pi branch saw start and never saw end.
// pi-processes records every end it would wake or inform the agent about; a
// stop the agent made is its own tool result. Graceful Pi shutdown kills
// processes as intentional stops, which leave no record, so a process like
// this from an earlier Pi was cut off when that Pi stopped. A browser stop is
// also intentional and indistinguishable here (result.md, decisions).
type branchProcess struct {
	ID, Name, Command string
	Start             int64
	Wakes, Reported   bool
	// The person stopped Pi while it ran (the companion's personStopType
	// entry): it was cut off by their choice, which no wake overrules.
	PersonStopped bool
}

// The companion appends this custom entry when the person stops Pi.
const personStopType = "oh-person-stop"

// The companion appends this custom entry when the daemon stops a Pi whose
// turn runs because the daemon itself is stopping (a restart or an upgrade).
// Pi then saves the turn as aborted, which without the mark reads as the
// person's stop.
const restartStopType = "oh-restart-stop"

// The next Pi's companion appends this entry when it finds that mark still
// open. Whatever stands between the two was written by the stopped Pi on its
// way down, also a steering message it took off its queue then: who stopped
// the turn is decided by the mark, not by what Pi wrote after it.
const restartEndType = "oh-restart-end"

// restartStopWindow (ms) outlasts any stop: a Pi is killed within ten seconds
// of the mark (piRPC.close).
const restartStopWindow = 30_000

// Reload stops these jobs by the person's choice without ending Pi.
const reloadStopType = "oh-reload-process-stop"
const nestedProcessResultType = "oh-nested-process-result"

type interruptedProcess struct {
	ID      string   `json:"id"`
	Name    string   `json:"name"`
	Preview string   `json:"command_preview"`
	Start   int64    `json:"started_at"`
	Reason  string   `json:"reason"`
	Wakes   bool     `json:"wakes_agent"`
	RunIDs  []string `json:"run_ids"`
}

// branchScan is what the active branch says about Pi's processes and about
// what the agent has already been told: the same facts process-extension.mjs
// (branchFacts) reads from Pi's own branch when Pi starts.
type branchScan struct {
	schedule  scheduleSpan
	open      []branchProcess
	questions []openQuestion
	// runs holds the `run_id:state` keys of the Taskfleet runs earlier
	// catch-ups reported.
	runs map[string]bool
	// activityAt is the last conversation entry on the active branch, not
	// the last write to the native ledger. A usage entry can extend the
	// branch without acknowledging anything or making a stopped turn recent.
	activityAt time.Time
	// useDays are the UTC calendar dates on the active branch where the person
	// wrote their own message (not a scheduled, agent or participant input),
	// and useLatest is their newest time in Unix ms. The workspace quick
	// choices read these instead of reading histories a second time.
	useDays    map[string]bool
	useLatest  int64
	incomplete bool
	// turnCut says the branch's last message leaves a turn unfinished: a
	// prompt, a tool call or a tool result the model never answered. Pi
	// stopped in the middle of that work.
	turnCut bool
	// restartCut says the daemon's own graceful stop cut that turn: its
	// restart mark is followed by a reply Pi aborted or by unfinished work
	// (the companion's branchFacts.restartCut). A crash leaves no mark and
	// the person's stop reads as theirs.
	restartCut bool
	// turnError says the branch's last message is a reply that ended in an
	// error: the provider failed the turn and Pi gave up on it.
	turnError bool
	// Initial assistant error in the dedicated schedule conversation, if
	// no other input, turn ending, or wake could have intervened.
	runFailure   *scheduleFailureFact
	runFailureAt int64
	runInputAt   int64
	// firstPersonAt is the first person input on the active branch, kept
	// when a later Pi retry error resets the initial-turn fields.
	firstPersonAt int64
	// finalFailure is the newest failed assistant reply on the active branch,
	// cleared by a later reply or input. It is what a schedule's fallback
	// decides on after Pi's own retries have ended.
	finalFailure   *scheduleFailureFact
	finalFailureAt int64
	// laterInput says a second person message followed the first: the
	// fallback resend is a new turn in the same conversation.
	laterInput bool
	// producedOutput says an assistant reply on the branch produced visible
	// text or called a tool; a failed assistant notice does not count.
	producedOutput bool
	// reply is the entry ID of the branch's last message when that message
	// is the model's finished answer, so the turn ended and waits for the
	// person; replyAt is its time, Unix ms. Empty after an error, an abort
	// or unfinished work. replyRefused says the answer is the rule
	// extension's refusal, not model work done.
	reply        string
	replyAt      int64
	replyRefused bool
	// turnAt is when the person began the branch's latest turn, Unix ms: the
	// time of the newest person message that follows a finished turn (or
	// opens the branch). A steer into an open turn does not begin one, and an
	// agent wake-up is not the person's message. 0 when none.
	turnAt int64
	// turnPerson says the active turn was begun by the person's own message:
	// a native user message that is not another agent's or a scheduled run's
	// block, nor another participant's custom message. A steer keeps the
	// origin; an answer, a stop or a wake clears it.
	turnPerson bool
	// Unlike turnAt, this also counts input steered into an open turn.
	lastInputAt int64
	// refused and works say, per AI provider, when the branch last met a
	// provider refusing the sign-in and when a reply last came from it,
	// Unix ms. The snapshot weighs them against each other and against the
	// provider's credential store to tell whether a sign-in is refused now.
	refused map[string]int64
	works   map[string]int64
	// Newest reply from the personal Claude route, including an attempted
	// turn that failed. Whether it worked is a separate observation.
	claudeAt int64
}

func scanBranchProcesses(b []byte) []branchProcess {
	return scanBranch(b).open
}

// scanBranch reads only process lifecycle and catch-up facts from the current
// leaf's ancestry. Commands stay daemon-side; callers project a preview.
func scanBranch(b []byte) branchScan {
	return scanBranchStream(bytes.NewReader(b), false)
}

// scanBranchFile scans one stable pass over a native session file.
func scanBranchFile(path string, uid int) (branchScan, bool) {
	return scanBranchFileWithRunEvidence(path, uid, false)
}

func scanBranchFileWithRunEvidence(path string, uid int, runEvidence bool) (branchScan, bool) {
	var scan branchScan
	_, ok := readNativeStream(path, uid, func(r io.Reader) { scan = scanBranchStream(r, runEvidence) })
	return scan, ok && !scan.incomplete
}

// scanBranchFileContext reads the same branch facts for the background
// workspace-use scan, stopping within a file when the daemon stops.
func scanBranchFileContext(ctx context.Context, path string, uid int) (branchScan, bool) {
	var scan branchScan
	_, ok := readNativeStreamContext(ctx, path, uid, func(r io.Reader) { scan = scanBranchStream(r, false) })
	return scan, ok && !scan.incomplete
}

// Native bookkeeping stays in the ancestry without speaking for the turn.
// Match the companion's branchFacts and the reverse activity reader. The
// moved-runs line is bookkeeping: it must not hide a kept worker's result
// from the rest card or catch-up.
func conversationActivity(typ, role, customType string, display bool) bool {
	if typ == "custom_message" && customType == runsMovedMessageType {
		return false
	}
	return typ == "message" && role != "" && role != "system" && (role != "custom" || display) ||
		typ == "custom_message" && display
}

// messageProduced says an assistant message contains visible text or a tool
// call. On a failed reply, provider error notices (a whole limit notice, the
// error message's own text, or its colon-separated tail) are not something
// the agent produced; streamed text before the error still is.
func messageProduced(content json.RawMessage, errorMessage string, failed bool) bool {
	errorText := strings.TrimSpace(errorMessage)
	producedText := func(text string) bool {
		text = strings.TrimSpace(text)
		notice := text == errorText || errorText != "" && strings.HasSuffix(errorText, ": "+text) || providerLimitNotice(text)
		return text != "" && (!failed || !notice)
	}
	var plain string
	if json.Unmarshal(content, &plain) == nil {
		return producedText(plain)
	}
	var blocks []struct {
		Type string `json:"type"`
		Text string `json:"text"`
	}
	if json.Unmarshal(content, &blocks) != nil {
		return false
	}
	for _, b := range blocks {
		if b.Type == "text" && producedText(b.Text) || b.Type == "toolCall" {
			return true
		}
	}
	return false
}

func scanBranchStream(r io.Reader, runEvidence bool) branchScan {
	return scanBranchStreamForSchedule(r, runEvidence, nil, scheduleAttempt{})
}

func scanBranchStreamForSchedule(r io.Reader, runEvidence bool, admission *scheduleNativeAdmission, saved scheduleAttempt) branchScan {
	type fact struct {
		id, parent   string
		start        *branchProcess
		ended        string
		reloadStops  []nativeProcess
		movedStops   []runsMovedStopped
		movedRuns    []string
		reported     []string
		runs         []string
		replaceStart string
		at           int64
		activityAt   time.Time
		personStop   bool
		restartStop  bool
		restartEnd   bool
		catchUp      bool // Habitat's catch-up, which opens a woken run
		message      bool // a conversation message, which ends (or not) a turn
		open         bool // that message leaves its turn unfinished
		ruleReply    bool // the rule extension's refusal message
		aborted      bool // an assistant reply Pi saved as aborted
		assistant    bool // a native model reply, even when it contains no output
		quotedAnswer bool // a native quoted reply, not an explicit question close
		person       bool // that message is the person's (role user)
		ownPerson    bool // that person's message is their own, not another agent's or a schedule's
		failed       bool // that message is a reply the provider failed
		failure      *scheduleFailureFact
		answer       bool // that message is the model's finished answer
		halted       bool // that message is a reply Pi aborted or failed
		provider     string
		refused      bool // the provider refused the sign-in
		works        bool // the provider answered (an answer or a tool call)
		produced     bool // the agent produced text or called a tool
		silent       silentNative
		question     *questionChange
	}
	facts := []fact{}
	parents := map[string]string{}
	var spanFacts []scheduleSpanFact
	badSpanRecord := false
	leaf := ""
	visit := func(line []byte) bool {
		var e struct {
			ID         string          `json:"id"`
			Type       string          `json:"type"`
			Timestamp  string          `json:"timestamp"`
			ParentID   *string         `json:"parentId"`
			CustomType string          `json:"customType"`
			Display    bool            `json:"display"`
			Data       json.RawMessage `json:"data"`
			Details    json.RawMessage `json:"details"`
			Message    *struct {
				Role         string          `json:"role"`
				Display      bool            `json:"display"`
				ToolName     string          `json:"toolName"`
				Provider     string          `json:"provider"`
				Model        string          `json:"model"`
				StopReason   string          `json:"stopReason"`
				ErrorMessage string          `json:"errorMessage"`
				CustomType   string          `json:"customType"`
				Content      json.RawMessage `json:"content"`
				Details      json.RawMessage `json:"details"`
				Admission    json.RawMessage `json:"oh_schedule_admission"`
			} `json:"message"`
		}
		if json.Unmarshal(line, &e) != nil || !entryIDPattern.MatchString(e.ID) {
			badSpanRecord = true
			return true
		}
		if e.Type == "session" {
			return true
		}
		f := fact{id: e.ID}
		var entry nativeEntry
		if json.Unmarshal(line, &entry) == nil {
			entry.Raw = line
			f.silent = silentFact(entry)
			if e.CustomType == openQuestionType {
				if change, ok := readQuestionChange(entry); ok {
					f.question = &change
				}
			} else if e.Message != nil && e.Message.Role == "user" {
				if bytes.Contains(entry.Message, []byte("question-clarification")) {
					text, _ := nativeUserText(entry.Message)
					if key, _, ask, ok := parseClarification(text); ok {
						f.question = &questionChange{Action: "ask", openQuestion: openQuestion{EntryKey: key}, ask: &ask}
					}
				}
				if f.question == nil && bytes.Contains(entry.Message, []byte("reply-to entry=")) {
					if key := quotedQuestionAnswer(entry.Message); key != "" {
						f.quotedAnswer = true
						f.question = &questionChange{Action: "close", openQuestion: openQuestion{EntryKey: key}}
					}
				}
			}
		}
		if e.Type == "custom_message" && e.CustomType == participantMessageType {
			f.message, f.open, f.person = true, true, true
		}
		if e.Type == "custom_message" && e.CustomType == "oh-ai-rule" && e.Display ||
			e.Type == "message" && e.Message != nil && e.Message.Role == "custom" && e.Message.CustomType == "oh-ai-rule" && e.Message.Display {
			// Habitat's rule refusal is what the person reads as this turn's
			// answer; the empty aborted reply Pi appends for it is not.
			f.message, f.open, f.ruleReply, f.answer = true, false, true, true
		}
		customType, details := e.CustomType, e.Details
		if e.Type == "message" && e.Message != nil {
			customType, details = e.Message.CustomType, e.Message.Details
		}
		if t, err := time.Parse(time.RFC3339Nano, e.Timestamp); err == nil {
			f.at = t.UnixMilli()
			role, display := "", e.Display
			if e.Type == "message" && e.Message != nil {
				role, display = e.Message.Role, e.Message.Display
			}
			if conversationActivity(e.Type, role, customType, display) {
				f.activityAt = t
			}
		}
		if e.ParentID != nil {
			f.parent = *e.ParentID
		}
		parents[e.ID] = f.parent
		leaf = e.ID
		if e.Type == "message" && e.Message != nil {
			// Only the turn's own messages decide; the person's `!command`
			// and Habitat's custom messages are not the agent's answer.
			switch e.Message.Role {
			case "user", "toolResult":
				f.message, f.open = true, true
				f.person = e.Message.Role == "user"
				f.ownPerson = f.person
				if f.ownPerson {
					if text, ok := nativeUserText(entry.Message); ok {
						if _, _, ok := agentblock.Parse(text); ok {
							f.ownPerson = false
						}
						if _, _, ok := scheduleblock.Parse(text); ok {
							f.ownPerson = false
						}
					}
				}
				if e.Message.Role == "toolResult" {
					f.produced = true
				}
			case "bashExecution":
				f.produced = true
			case "assistant":
				f.assistant = true
				f.message, f.open = true, e.Message.StopReason == "toolUse"
				// A stop while a tool runs is saved as an error; it is the
				// person's abort, not a failure.
				stop := piStopReason(e.Message.StopReason, e.Message.ErrorMessage)
				f.failed = stop == "error"
				f.aborted = stop == "aborted" && noReplyContent(e.Message.Content)
				f.halted = stop == "error" || stop == "aborted"
				f.answer = !f.open && stop != "error" && stop != "aborted"
				if messageProduced(e.Message.Content, e.Message.ErrorMessage, stop == "error" || stop == "aborted") {
					f.produced = true
				}
				if piConversationProvider(e.Message.Provider) {
					f.provider = e.Message.Provider
					f.refused = f.failed && modelAuthFailure(e.Message.ErrorMessage)
					f.works = stop != "error" && stop != "aborted"
					if runEvidence && f.failed && f.at > 0 {
						f.failure = scheduleFailureFromProvider(f.provider, e.Message.Model, e.Message.ErrorMessage, time.UnixMilli(f.at))
					}
				}
			}
		}
		switch {
		case e.Type == "custom" && e.CustomType == nestedProcessResultType,
			e.Type == "message" && e.Message != nil && e.Message.Role == "toolResult" && e.Message.ToolName == "process":
			var d struct {
				Schema  int           `json:"schema_version"`
				Action  string        `json:"action"`
				Process nativeProcess `json:"process"`
				Notify  struct {
					OnSuccess string `json:"onSuccess"`
					OnFailure string `json:"onFailure"`
				} `json:"notify"`
				Result struct {
					OK   bool `json:"ok"`
					Info struct {
						ID string `json:"id"`
					} `json:"info"`
				} `json:"result"`
			}
			if e.Type == "custom" {
				details = e.Data
			}
			if json.Unmarshal(details, &d) != nil || e.Type == "custom" && d.Schema != 1 {
				break
			}
			if d.Action == "start" && processIDPattern.MatchString(d.Process.ID) && d.Process.Start > 0 {
				// A silent success leaves no record, so its absence proves nothing.
				if d.Notify.OnSuccess == "ignore" {
					f.replaceStart = d.Process.ID
				} else {
					f.start = &branchProcess{ID: d.Process.ID, Name: d.Process.Name, Command: d.Process.Command, Start: d.Process.Start, Wakes: d.Notify.OnSuccess == "turn" || d.Notify.OnFailure == "turn"}
				}
			} else if d.Action == "stop" && d.Result.OK && processIDPattern.MatchString(d.Result.Info.ID) {
				// A failed stop (timeout, error) leaves the process live.
				f.ended = d.Result.Info.ID
			}
		case customType == "ad-process:notification":
			var d struct {
				Kind string `json:"kind"`
				ID   string `json:"processId"`
			}
			if json.Unmarshal(details, &d) == nil && (d.Kind == "success" || d.Kind == "failure" || d.Kind == "crash" || d.Kind == "killed") {
				f.ended = d.ID
			}
		case e.Type == "custom" && e.CustomType == personStopType:
			f.personStop = true
		case e.Type == "custom" && e.CustomType == restartStopType:
			f.restartStop = true
		case e.Type == "custom" && e.CustomType == restartEndType:
			f.restartEnd = true
		case e.Type == "custom" && e.CustomType == reloadStopType:
			var d struct {
				Schema    int             `json:"schema_version"`
				Processes []nativeProcess `json:"processes"`
			}
			if json.Unmarshal(e.Data, &d) == nil && d.Schema == 1 {
				f.reloadStops = d.Processes
			}
		case e.Type == "custom_message" && customType == runsMovedMessageType:
			var d struct {
				Schema  int                `json:"schema_version"`
				Runs    []runsMovedRun     `json:"runs"`
				Stopped []runsMovedStopped `json:"stopped_processes"`
			}
			if json.Unmarshal(details, &d) == nil {
				for _, p := range d.Stopped {
					if processIDPattern.MatchString(p.ID) && p.StartTime > 0 {
						f.movedStops = append(f.movedStops, p)
					}
				}
				for _, r := range d.Runs {
					if taskfleetIDPattern.MatchString(r.RunID) {
						f.movedRuns = append(f.movedRuns, r.RunID)
					}
				}
			}
		case e.Type == "custom_message" && customType == catchUpMessageType:
			f.catchUp = true
			var d struct {
				Processes []struct {
					ID    string `json:"id"`
					Start int64  `json:"startTime"`
				} `json:"processes"`
				Spinoffs []struct {
					ID    string `json:"run_id"`
					State string `json:"state"`
					Round int    `json:"round"`
				} `json:"spinoffs"`
			}
			if json.Unmarshal(details, &d) == nil {
				for _, p := range d.Processes {
					f.reported = append(f.reported, p.ID+":"+strconv.FormatInt(p.Start, 10))
				}
				for _, r := range d.Spinoffs {
					f.runs = append(f.runs, catchUpKey(r.ID, r.State, r.Round))
				}
			}
		}
		if admission != nil {
			x := scheduleSpanFact{id: f.id, parent: f.parent, at: f.at, activity: !f.activityAt.IsZero() || e.CustomType == rewindMarkerType,
				input: f.person || scheduleForeignInput(customType, details), produced: f.produced, reply: f.answer, refused: f.ruleReply,
				failed: f.failed, aborted: f.halted && !f.failed, incomplete: f.open, failure: f.failure,
				stop: f.personStop || f.restartStop || f.restartEnd, question: f.question,
				closesQuestions: f.answer || f.halted || f.personStop || f.catchUp}
			if e.Type == "message" && e.Message != nil && e.Message.Role == "user" {
				x.admission = decodeScheduleNative[scheduleNativeAdmission](e.Message.Admission)
			}
			if e.Type == "custom" && e.CustomType == scheduleSettleType {
				x.settle = decodeScheduleNative[scheduleNativeSettle](e.Data)
			}
			spanFacts = append(spanFacts, x)
		} else {
			facts = append(facts, f)
		}
		return true
	}
	// As a line scanner would, read up to an unreadable record and also try
	// a final record without its newline.
	tail, err := eachNativeLine(r, visit)
	if err != nil {
		return branchScan{incomplete: true}
	}
	if admission != nil {
		if badSpanRecord {
			return branchScan{incomplete: true}
		}
		// Use only complete lines. A torn settlement proves no completion;
		// a torn write after a complete one might be another person's turn.
		span := readScheduleSpan(spanFacts, leaf, *admission, saved)
		if len(tail) != 0 {
			span.later, span.outcome.attention = true, true
		}
		return branchScan{schedule: span}
	}
	if len(tail) > 0 {
		visit(tail)
	}
	active := map[string]bool{}
	for node := leaf; node != "" && !active[node]; node = parents[node] {
		active[node] = true
	}
	// Pi keeps the quoted answer in the transcript even when Stop cuts the
	// model before output. Such a quote does not close the question. Walk
	// back to the preceding output/reply so a later abort cannot reopen it.
	cut := false
	for i := len(facts) - 1; i >= 0; i-- {
		f := &facts[i]
		if !active[f.id] {
			continue
		}
		switch {
		case f.assistant:
			cut = f.aborted
		case f.produced || f.ruleReply || f.restartStop || f.restartEnd || f.catchUp:
			cut = false
		case cut && f.quotedAnswer:
			f.question = nil
		}
	}
	// IDs are unique among one Pi's live processes and pi-processes may reuse
	// an ended one, so an end closes the latest open start of that ID.
	open := map[string]*branchProcess{}
	order := []*branchProcess{}
	reported := map[string]bool{}
	scan := branchScan{runs: map[string]bool{}, refused: map[string]int64{}, works: map[string]int64{}}
	var restartedAt int64
	// The daemon's restart mark is ahead of the reply Pi aborted on its way
	// down, within the run it cut; the first such reply uses it up, as does the
	// end entry of the Pi that started next.
	restarted := false
	// A verified silent turn closes its turn and is otherwise as if it had
	// not happened: the reply, failure and turn start from before its input
	// stand, so silence neither raises nor clears attention.
	var silent silentChain
	type beforeInput struct {
		reply           string
		replyAt, turnAt int64
		turnPerson      bool
		turnError       bool
		replyRefused    bool
		activityAt      time.Time
	}
	var before beforeInput
	var firstInputAt int64
	initialTurnClosed := false
	personInputs := 0
	afterRule := false
	for _, f := range facts {
		if !active[f.id] {
			continue
		}
		if f.ownPerson && f.at > 0 {
			if scan.useDays == nil {
				scan.useDays = map[string]bool{}
			}
			scan.useDays[time.UnixMilli(f.at).UTC().Format("2006-01-02")] = true
			if f.at > scan.useLatest {
				scan.useLatest = f.at
			}
		}
		if f.produced {
			scan.producedOutput = true
		}
		if f.question != nil {
			scan.questions = applyQuestionChange(scan.questions, *f.question)
		}
		if f.answer || f.halted || f.personStop || f.catchUp {
			settleQuestionThreads(scan.questions)
		}
		if silent.next(f.silent) {
			initialTurnClosed = true
			scan.runFailure, scan.runFailureAt, scan.runInputAt = nil, 0, 0
			scan.finalFailure, scan.finalFailureAt = nil, 0
			scan.turnCut, scan.restartCut, restarted = false, false, false
			scan.reply, scan.replyAt, scan.turnAt, scan.turnError, scan.replyRefused = before.reply, before.replyAt, before.turnAt, before.turnError, before.replyRefused
			scan.turnPerson = before.turnPerson
			scan.activityAt = before.activityAt // the input stays visible, the silent reply and result do not
		}
		if !f.activityAt.IsZero() {
			scan.activityAt = f.activityAt
		}
		if f.message && f.person {
			personInputs++
			if personInputs == 1 {
				scan.firstPersonAt = f.at
			}
			if personInputs > 1 {
				scan.laterInput = true
			}
			before = beforeInput{scan.reply, scan.replyAt, scan.turnAt, scan.turnPerson, scan.turnError, scan.replyRefused, scan.activityAt}
			initialTurnClosed = initialTurnClosed || firstInputAt != 0 || f.at <= 0
			if !initialTurnClosed {
				firstInputAt = f.at
			}
		}
		if f.restartStop {
			restarted, restartedAt = true, f.at
		}
		if f.person && restarted && restartedAt > 0 && f.at > restartedAt+restartStopWindow {
			// Long after that Pi was gone: a Pi without the companion, in a
			// terminal, went on with the session.
			restarted = false
		}
		if f.restartEnd {
			scan.restartCut = scan.restartCut || restarted && scan.turnCut
			restarted = false
		}
		// An automatic wake opens its run with Habitat's catch-up, not with
		// the person's message: the mark belongs to the run before it.
		// A catch-up told the agent of the cut, and the person's own stop
		// overrules it: neither leaves the cut for a later wake.
		if f.catchUp || f.personStop {
			initialTurnClosed = true
			scan.runFailure, scan.runFailureAt, scan.runInputAt = nil, 0, 0
			scan.finalFailure, scan.finalFailureAt = nil, 0
			restarted = false
			scan.restartCut = false
			scan.turnPerson = false
		}
		if f.provider == claudeProvider {
			scan.claudeAt = max(scan.claudeAt, f.at)
		}
		if f.refused {
			scan.refused[f.provider] = max(scan.refused[f.provider], f.at)
		}
		if f.works {
			scan.works[f.provider] = max(scan.works[f.provider], f.at)
		}
		if f.ruleReply {
			afterRule = true
		}
		if f.message && afterRule && f.aborted && !f.ruleReply {
			// Pi's empty aborted reply to the rule extension's refusal; the
			// refusal above already ended the turn.
			afterRule = false
		} else if f.message {
			afterRule = false
			wasOpen := scan.turnCut
			if f.person {
				scan.lastInputAt = max(scan.lastInputAt, f.at)
				if !wasOpen {
					scan.turnAt = f.at
				}
			}
			if !wasOpen {
				// Only a message that opens a turn decides whose turn it is; a
				// steer into an open turn keeps its origin.
				scan.turnPerson = f.ownPerson
			}
			// A person's message does not end the stop's scope: Pi takes a
			// queued steer into history while it stops. The next Pi's end
			// entry does.
			// A reply the restart aborted or failed leaves its turn cut, not
			// stopped by the person nor failed by the provider.
			cut := restarted && f.halted
			if cut {
				restarted = false
			}
			scan.turnCut, scan.turnError = f.open || cut, f.failed && !cut
			if !f.open {
				scan.turnPerson = false
			}
			scan.runFailure, scan.runFailureAt, scan.runInputAt = nil, 0, 0
			if !initialTurnClosed && firstInputAt > 0 && f.at >= firstInputAt && scan.turnError {
				scan.runFailure, scan.runFailureAt, scan.runInputAt = f.failure, f.at, firstInputAt
			}
			scan.finalFailure, scan.finalFailureAt = nil, 0
			if scan.turnError && f.failed && f.failure != nil {
				scan.finalFailure, scan.finalFailureAt = f.failure, f.at
			}
			// A later assistant message is not proof of a retry: a new
			// turn can also start without another person message.
			initialTurnClosed = initialTurnClosed || !f.open
			scan.restartCut = cut
			scan.reply, scan.replyAt, scan.replyRefused = "", 0, false
			if f.answer {
				scan.reply, scan.replyAt, scan.replyRefused = f.id, f.at, f.ruleReply
			}
			if f.ruleReply {
				afterRule = true
			}
		}
		for _, key := range f.runs {
			scan.runs[key] = true
		}
		if f.personStop {
			for _, p := range open {
				p.PersonStopped = true
			}
		}
		switch {
		case f.start != nil:
			open[f.start.ID] = f.start
			order = append(order, f.start)
		case f.replaceStart != "":
			delete(open, f.replaceStart)
		case f.ended != "":
			delete(open, f.ended)
		}
		for _, stopped := range f.reloadStops {
			if p := open[stopped.ID]; p != nil && p.Start == stopped.Start {
				delete(open, stopped.ID)
			}
		}
		for _, stopped := range f.movedStops {
			if p := open[stopped.ID]; p != nil && p.Start == stopped.StartTime {
				delete(open, stopped.ID)
			}
		}
		if len(f.movedRuns) > 0 {
			moved := map[string]bool{}
			for _, id := range f.movedRuns {
				moved[id] = true
			}
			for id, p := range open {
				ops := taskfleetWaitOperands(p.Command)
				if len(ops) == 0 {
					continue
				}
				allMoved := true
				for _, op := range ops {
					if !taskfleetIDPattern.MatchString(op) || !moved[op] {
						allMoved = false
						break
					}
				}
				if allMoved {
					delete(open, id)
				}
			}
		}
		for _, key := range f.reported {
			reported[key] = true
		}
	}
	scan.restartCut = scan.restartCut || restarted && scan.turnCut
	scan.open = []branchProcess{}
	for _, p := range order {
		if open[p.ID] == p {
			p.Reported = reported[p.ID+":"+strconv.FormatInt(p.Start, 10)]
			scan.open = append(scan.open, *p)
		}
	}
	return scan
}

// interruptedProcesses projects the cut-off processes the agent has not yet
// been told about. Only starts before the current Pi launched are certainly
// dead: Pi's processes end with it (pi-processes on shutdown, systemd's cgroup
// on a daemon stop). Starts before this daemon started were cut off by its
// restart; later ones by a Pi stop within this daemon's lifetime.
func interruptedProcesses(open []branchProcess, before, daemonStarted int64) []interruptedProcess {
	result := []interruptedProcess{}
	for i := len(open) - 1; i >= 0 && len(result) < 20; i-- {
		p := open[i]
		if p.Reported || p.Start >= before || p.Name == "" {
			continue
		}
		reason := "pi_stopped"
		if p.Start < daemonStarted {
			reason = "server_restart"
		}
		ids := taskfleetWait(p.Command)
		if ids == nil {
			ids = []string{}
		}
		result = append(result, interruptedProcess{p.ID, prefixBytes(p.Name, 200), commandPreview(p.Command), p.Start, reason, p.Wakes, ids})
	}
	return result
}
