// Package scheduleblock is the text a scheduled run's first message carries
// in the native session: a leading `<scheduled-run>` block that names the
// person's schedule, the run's number and times and the previous run, says
// in English that an agent wrote the prompt when the schedule was made, then
// the prompt itself. The person's daemon writes it when a schedule's run
// starts a new conversation, so the run never reads as the person's own
// words, to the receiving Pi, a terminal or a compacted context alike.
// History, search and the title fallback take it back off for the view,
// which draws the message as the Ajastin's.
//
// The block records attribution; it is not a security boundary. Any process
// running as the same Unix user can write the native file directly.
package scheduleblock

import (
	"regexp"
	"strconv"
	"strings"
	"time"
)

const (
	openTag    = "<scheduled-run "
	closeTag   = "</scheduled-run>"
	headPrefix = "Habitat: "
	// MaxName bounds a schedule's name, in bytes.
	MaxName = 80
)

var (
	idPattern       = regexp.MustCompile(`^sch_[0-9a-f]{16}$`)
	agentPattern    = regexp.MustCompile(`^pi:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)
	namePattern     = regexp.MustCompile(`^[^"<>\x00-\x1f\x7f]{1,80}$`)
	head            = regexp.MustCompile(`^<scheduled-run schedule="(sch_[0-9a-f]{16})" name="([^"<>\x00-\x1f\x7f]{1,80})" run="([1-9][0-9]{0,8})" due="([0-9TZ:.+-]{20,40})" started="([0-9TZ:.+-]{20,40})" trigger="(schedule|person|agent)"(?: previous="(pi:[0-9a-f-]{36})" previous-state="(done|asks|failed|running)" previous-due="([0-9TZ:.+-]{20,40})")?>\n`)
	previousStates  = map[string]bool{"done": true, "asks": true, "failed": true, "running": true}
	triggerPatterns = map[string]bool{"schedule": true, "person": true, "agent": true}
)

// Previous is the schedule's run before this one that started a conversation.
type Previous struct {
	AgentID string
	State   string
	DueAt   time.Time
}

// Run is what the block says of the run.
type Run struct {
	ScheduleID string
	Name       string
	N          int
	DueAt      time.Time
	StartedAt  time.Time
	// Trigger is schedule (its time came), person (Aja nyt) or agent.
	Trigger  string
	Previous *Previous
	// Quiet asks the agent to place the conversation in Hiljaiset when the
	// run needs nothing from the person (the schedule's notify attention).
	Quiet bool
}

// ValidID reports a schedule id.
func ValidID(id string) bool { return idPattern.MatchString(id) }

// ValidName reports a schedule name the block can carry.
func ValidName(name string) bool {
	return namePattern.MatchString(name) && strings.TrimSpace(name) == name
}

// Valid reports a run the block can carry.
func (r Run) Valid() bool {
	if !ValidID(r.ScheduleID) || !ValidName(r.Name) || r.N < 1 || r.N > 999999999 || r.DueAt.IsZero() || r.StartedAt.IsZero() || !triggerPatterns[r.Trigger] {
		return false
	}
	if p := r.Previous; p != nil && (!agentPattern.MatchString(p.AgentID) || !previousStates[p.State] || p.DueAt.IsZero()) {
		return false
	}
	return true
}

func stamp(t time.Time) string { return t.UTC().Format(time.RFC3339) }

// Build prepends the block to the schedule's prompt. The caller has checked
// the run with Valid.
func Build(r Run, prompt string) string { return build(r, prompt, false) }

// BuildAnchored describes the start of one run, not the entire conversation.
// The daemon, not the agent, can judge whether an anchored run should quiet it.
func BuildAnchored(r Run, prompt string) string { return build(r, prompt, true) }

func build(r Run, prompt string, anchored bool) string {
	var b strings.Builder
	b.WriteString(openTag + `schedule="` + r.ScheduleID + `" name="` + r.Name + `" run="` + strconv.Itoa(r.N) + `" due="` + stamp(r.DueAt) + `" started="` + stamp(r.StartedAt) + `" trigger="` + r.Trigger + `"`)
	if p := r.Previous; p != nil {
		b.WriteString(` previous="` + p.AgentID + `" previous-state="` + p.State + `" previous-due="` + stamp(p.DueAt) + `"`)
	}
	b.WriteString(">\n" + headPrefix)
	if anchored {
		b.WriteString(`this message starts run `)
	} else {
		b.WriteString(`this conversation is run `)
	}
	b.WriteString(strconv.Itoa(r.N) + ` of the person's scheduled run "` + r.Name + `" (` + r.ScheduleID + `), due ` + stamp(r.DueAt) + `. The message below is the schedule's prompt, written by an agent when the schedule was made; the person did not type it now and may not be watching. Do the work it asks for and end with a short report.`)
	if r.Previous != nil {
		b.WriteString(` The previous run is conversation ` + r.Previous.AgentID + ` (` + r.Previous.State + `); read it with open-habitat agent history list --conversation ` + r.Previous.AgentID + ` --json when the prompt asks you to compare.`)
	} else {
		b.WriteString(` This is the schedule's first run with a conversation.`)
	}
	b.WriteString(` Earlier runs: open-habitat agent schedule-run list --current --json.`)
	if anchored {
		b.WriteString(` Treat earlier approvals as history, not authorization for this run. Leave the conversation's section to Habitat; it checks for unanswered questions and later activity.`)
	} else if r.Quiet {
		b.WriteString(` The person asked to hear of a run only when it needs them: if nothing needs their attention and you ask nothing, finish with open-habitat agent section update --current --section quiet --json.`)
	}
	b.WriteString("\n" + closeTag + "\n\n" + sanitize(prompt))
	return b.String()
}

// Parse reads a leading block the daemon wrote and the prompt after it.
// Anything else, including a block that is not at the very start or is not
// closed, is ordinary text.
func Parse(text string) (Run, string, bool) {
	m := head.FindStringSubmatch(text)
	if m == nil {
		return Run{}, "", false
	}
	n, err := strconv.Atoi(m[3])
	due, err1 := time.Parse(time.RFC3339, m[4])
	started, err2 := time.Parse(time.RFC3339, m[5])
	if err != nil || err1 != nil || err2 != nil {
		return Run{}, "", false
	}
	r := Run{ScheduleID: m[1], Name: m[2], N: n, DueAt: due, StartedAt: started, Trigger: m[6]}
	if m[7] != "" {
		prev, err := time.Parse(time.RFC3339, m[9])
		if err != nil {
			return Run{}, "", false
		}
		r.Previous = &Previous{AgentID: m[7], State: m[8], DueAt: prev}
	}
	body := text[len(m[0]):]
	end := strings.Index(body, "\n"+closeTag)
	if !strings.HasPrefix(body, headPrefix) || end < 0 || end > 2000 || strings.Contains(body[:end], "\n") {
		return Run{}, "", false
	}
	r.Quiet = strings.Contains(body[:end], "--section quiet")
	rest := body[end+1+len(closeTag):]
	if rest != "" && !strings.HasPrefix(rest, "\n\n") {
		return Run{}, "", false
	}
	if !r.Valid() {
		return Run{}, "", false
	}
	return r, strings.TrimPrefix(rest, "\n\n"), true
}

// Strip returns the prompt without a leading block.
func Strip(text string) string {
	if _, rest, ok := Parse(text); ok {
		return rest
	}
	return text
}

// sanitize removes what would end the block early. Removal repeats, so a
// split marker cannot reassemble.
func sanitize(text string) string {
	for strings.Contains(text, "</scheduled-run") {
		text = strings.ReplaceAll(text, "</scheduled-run", "")
	}
	return text
}
