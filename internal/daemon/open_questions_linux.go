//go:build linux

package daemon

import (
	"encoding/json"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/open-habitat/open-habitat/internal/replyblock"
)

const openQuestionType = "oh-open-question"
const maxOpenQuestions = 12
const questionPagesFeature = "open-question-pages"

// questionBeforeTurnHeader opts a browser into the snapshot projection's
// before_turn fact; an older closed snapshot schema rejects the whole reply.
const questionBeforeTurnHeader = "X-Open-Habitat-Question-Before-Turn"

// questionAnswerPendingHeader opts a browser into the snapshot projection's
// answer_pending fact. It is separate from the before_turn opt-in because a
// page that validates the older closed schema accepts before_turn but rejects
// this later field.
const questionAnswerPendingHeader = "X-Open-Habitat-Question-Answer-Pending"

type preparedAnswer struct {
	Question string `json:"question"`
	Answer   string `json:"answer"`
}

type questionSummary struct {
	EntryKey string   `json:"entry_key"`
	OpenedAt string   `json:"opened_at"`
	Text     string   `json:"text"`
	Options  []string `json:"options,omitempty"`
}

type questionDetails struct {
	Details     string           `json:"details,omitempty"`
	Effects     []string         `json:"effects,omitempty"`
	Recommended *int             `json:"recommended,omitempty"`
	Ready       []preparedAnswer `json:"ready,omitempty"`
	Offers      []string         `json:"offers,omitempty"`
}

type openQuestion struct {
	questionSummary
	questionDetails
	questionThread
	PendingAnswer *string `json:"pending_answer,omitempty"` // live projection, never a native record
	// BeforeTurn is a snapshot projection only: the question was opened before
	// the person's own message that began the running turn.
	BeforeTurn bool `json:"before_turn,omitempty"`
	// AnswerPending is a snapshot projection only: an answer to the question
	// is on its way to Pi (held, handed over, or queued behind its turn).
	AnswerPending bool `json:"answer_pending,omitempty"`
}

// markSnapshotQuestionsAnswerPending marks the open questions whose answer is
// already on its way. The browser decides what that means for the row; the
// fact stays a fact.
func markSnapshotQuestionsAnswerPending(questions []openQuestion, pending map[string]string) {
	if len(pending) == 0 {
		return
	}
	for i := range questions {
		q := &questions[i]
		if q.Withdrawn != "" {
			continue
		}
		if _, ok := pending[q.EntryKey]; ok {
			q.AnswerPending = true
		}
	}
}

// markQuestionsBeforeTurn marks the open questions that were opened before
// the person's own message that began the running turn. The browser decides
// what that means for the row; the fact stays a fact.
func markSnapshotQuestions(scan branchScan, questions []openQuestion, running bool) {
	if running && scan.turnPerson && scan.turnCut {
		markQuestionsBeforeTurn(questions, scan.turnAt)
	}
}

func markQuestionsBeforeTurn(questions []openQuestion, turnAt int64) {
	if turnAt <= 0 {
		return
	}
	for i := range questions {
		if questions[i].Withdrawn != "" {
			continue
		}
		opened, err := time.Parse(time.RFC3339Nano, questions[i].OpenedAt)
		if err == nil && opened.UnixMilli() < turnAt {
			questions[i].BeforeTurn = true
		}
	}
}

func (q *openQuestion) omitDetails() {
	q.questionDetails = questionDetails{}
}

// The branch scan may be cached and reused. Mask a copy, and budget the
// encoded size so escaping agent text cannot turn the budget into a guess.
func snapshotQuestions(list []openQuestion, expanded bool, budget *int, pending map[string]string) []openQuestion {
	questions := append([]openQuestion(nil), list...)
	for i := range questions {
		q := &questions[i]
		if !expanded {
			if q.Withdrawn != "" {
				continue
			}
			q.questionThread = questionThread{}
			q.omitDetails()
			continue
		}
		q.questionThread = questionThread{Withdrawn: q.Withdrawn} // projected separately
		if q.Details != "" || len(q.Effects) != 0 || q.Recommended != nil || len(q.Ready) != 0 || len(q.Offers) != 0 {
			encoded, _ := json.Marshal(q)
			if len(encoded) > *budget {
				q.omitDetails()
			} else {
				*budget -= len(encoded)
			}
		}
		if answer, exists := pending[q.EntryKey]; exists {
			answer = prefixBytes(answer, 2048)
			encoded, _ := json.Marshal(answer)
			if len(encoded) > *budget {
				answer = "" // Keep the answer fence visible even without a preview.
			} else {
				*budget -= len(encoded)
			}
			q.PendingAnswer = &answer
		}
	}
	if !expanded {
		out := questions[:0]
		for _, q := range questions {
			if q.Withdrawn == "" {
				out = append(out, q)
			}
		}
		return out
	}
	return questions
}

func (q openQuestion) validDetails() bool {
	if len(q.Details) > 4000 || len(q.Effects) != 0 && len(q.Effects) != len(q.Options) ||
		q.Recommended != nil && (*q.Recommended < 0 || *q.Recommended >= len(q.Options)) || len(q.Ready) > 3 {
		return false
	}
	for _, effect := range q.Effects {
		if utf8.RuneCountInString(effect) > 60 || strings.ContainsAny(effect, "\r\n") {
			return false
		}
	}
	for _, pair := range q.Ready {
		if strings.TrimSpace(pair.Question) == "" || len(pair.Question) > 480 || strings.TrimSpace(pair.Answer) == "" || len(pair.Answer) > 1600 {
			return false
		}
	}
	if len(q.Offers) > 3 {
		return false
	}
	for i, id := range q.Offers {
		if !viewIDPattern.MatchString(id) && !fileOfferIDPattern.MatchString(id) {
			return false
		}
		for _, prior := range q.Offers[:i] {
			if prior == id {
				return false
			}
		}
	}
	return true
}

type questionChange struct {
	Version int    `json:"schema_version"`
	Action  string `json:"action"`
	openQuestion
	ask   *questionExchange
	reply *clarificationReply
	// A question moved to another conversation closes with the destination.
	MovedTo string `json:"moved_to,omitempty"`
}

func readQuestionChange(e nativeEntry) (questionChange, bool) {
	var record struct {
		CustomType string          `json:"customType"`
		Data       json.RawMessage `json:"data"`
	}
	var base struct {
		Version int    `json:"schema_version"`
		Action  string `json:"action"`
		questionSummary
		MovedTo string `json:"moved_to"`
	}
	if e.Type != "custom" || json.Unmarshal(e.Raw, &record) != nil || record.CustomType != openQuestionType ||
		json.Unmarshal(record.Data, &base) != nil || base.Version != 1 {
		return questionChange{}, false
	}
	q := questionChange{Version: base.Version, Action: base.Action, openQuestion: openQuestion{questionSummary: base.questionSummary}}
	switch q.Action {
	case "open":
		// A moved question keeps its original key, so answers and quote links
		// name the same question in both conversations.
		key := e.ID
		if base.EntryKey != "" {
			if !entryIDPattern.MatchString(base.EntryKey) {
				return questionChange{}, false
			}
			key = base.EntryKey
		}
		q.EntryKey, q.OpenedAt = key, nativeTimestamp(e.Timestamp)
		if opened := nativeTimestamp(base.OpenedAt); opened != "" {
			q.OpenedAt = opened
		}
		if q.OpenedAt == "" || !entryIDPattern.MatchString(key) || strings.TrimSpace(q.Text) == "" || len(q.Text) > 480 || len(q.Options) > 6 {
			return questionChange{}, false
		}
		for _, option := range q.Options {
			if strings.TrimSpace(option) == "" || len(option) > 160 {
				return questionChange{}, false
			}
		}
		if json.Unmarshal(record.Data, &q.questionDetails) != nil || !q.openQuestion.validDetails() {
			q.omitDetails()
		}
	case "close", "clarify":
		if !entryIDPattern.MatchString(q.EntryKey) {
			return questionChange{}, false
		}
		if q.Action == "close" {
			if base.MovedTo != "" && !sessionIDPattern.MatchString(base.MovedTo) {
				return questionChange{}, false
			}
			q.MovedTo = base.MovedTo
		}
		if q.Action == "clarify" {
			var ok bool
			q.reply, ok = readClarificationReply(record.Data, e.ID)
			if !ok {
				return questionChange{}, false
			}
		}
	default:
		return questionChange{}, false
	}
	return q, true
}

func (c *ConversationController) questionAnswers(id string) map[string]string {
	c.mu.Lock()
	defer c.mu.Unlock()
	if s := c.sessions[id]; s != nil {
		return pendingReplies(c.home, s)
	}
	return nil
}

// pendingReplies projects Pi's queue and delivery handoffs, not a second
// record of answers. Caller holds the controller lock.
func pendingReplies(home string, s *conversation) map[string]string {
	pending := make(map[string]string)
	add := func(text string) {
		if key, _, answer, ok := replyblock.Parse(text); ok && strings.TrimSpace(answer) != "" {
			pending[key] = writtenText(home, text)
		}
	}
	for _, h := range s.held {
		if h.questionReply {
			add(h.text)
		}
	}
	if !s.dead {
		for _, text := range s.questionHandoffs {
			add(text)
		}
		for _, write := range s.questionWrites {
			add(write.text)
		}
		for _, texts := range [][]string{s.queueSteering, s.queueFollowUp} {
			for _, text := range texts {
				add(text)
			}
		}
	}
	return pending
}

func answerWriteKey(text string) string {
	key, _, _, _ := replyblock.Parse(text)
	return key
}

func (s *conversation) beginQuestionWrite(id, text string) {
	if key := questionWriteKey(text); key != "" {
		if s.questionWrites == nil {
			s.questionWrites = make(map[string]heldMessage)
		}
		s.questionWrites[key] = heldMessage{id: id, text: text}
	}
}

func (s *conversation) nativeQuestionWriteSeen(text string) {
	if len(s.questionWrites) != 0 {
		delete(s.questionWrites, questionWriteKey(text))
	}
}

// Leaving the queue could mean Pi selected the answer, even if a clear
// response lists it as removed. The hold lasts until settlement or until a
// safe clear takes the answer back; history then decides whether the
// question was answered.
func (s *conversation) keepQuestionHandoff(text string) {
	if key := questionWriteKey(text); key != "" {
		if s.questionHandoffs == nil {
			s.questionHandoffs = make(map[string]string)
		}
		s.questionHandoffs[key] = text
	}
}

// A clear that returns a text to the person takes back its hold on the
// question: Pi removed that copy, so the question offers its choices again
// and another answer may be sent. Between turn_end and the next assistant
// message_start Pi's loop may already have drained the answer into the turn
// it is preparing, so the hold waits for that event or settlement first.
func (s *conversation) releaseQuestionHandoff(text string) {
	key := questionWriteKey(text)
	if key == "" {
		return
	}
	if write, ok := s.questionWrites[key]; ok && write.text == text {
		delete(s.questionWrites, key)
	}
	if s.turnEnded {
		s.keepQuestionHandoff(text)
		if s.deferredQuestionHandoffs == nil {
			s.deferredQuestionHandoffs = make(map[string]string)
		}
		s.deferredQuestionHandoffs[key] = text
		return
	}
	if held, ok := s.questionHandoffs[key]; ok && held == text {
		delete(s.questionHandoffs, key)
	}
}

// deliveredQuestionRelease drops a deferred clear when Pi delivers that copy:
// it is an answer now, so the hold stays until history or settlement.
func (s *conversation) deliveredQuestionRelease(text string) {
	for key, pending := range s.deferredQuestionHandoffs {
		if pending == text {
			delete(s.deferredQuestionHandoffs, key)
		}
	}
}

// releaseDeferredQuestionHandoffs releases what a clear took back once Pi
// proves it did not deliver it: the next assistant message started, or the
// run settled.
func (s *conversation) releaseDeferredQuestionHandoffs() {
	for key, text := range s.deferredQuestionHandoffs {
		if held, ok := s.questionHandoffs[key]; ok && held == text {
			delete(s.questionHandoffs, key)
		}
	}
	s.deferredQuestionHandoffs = nil
}

func heldHasQuestionReply(list []heldMessage) bool {
	for _, h := range list {
		if h.questionReply {
			return true
		}
	}
	return false
}

func quotedQuestionAnswer(message json.RawMessage) string {
	text, ok := nativeUserText(message)
	if !ok {
		return ""
	}
	key, _, answer, ok := replyblock.Parse(text)
	if !ok || strings.TrimSpace(answer) == "" {
		return ""
	}
	return key
}

func hasOpenQuestion(list []openQuestion) bool {
	for _, q := range list {
		if q.Withdrawn == "" {
			return true
		}
	}
	return false
}

func applyQuestionChange(list []openQuestion, q questionChange) []openQuestion {
	for i, item := range list {
		if item.EntryKey == q.EntryKey {
			if q.Action == "close" {
				return append(list[:i], list[i+1:]...)
			}
			list[i].applyClarification(q)
			if item.Withdrawn == "" && list[i].Withdrawn != "" {
				// Retain withdrawals by when they happened, not when the
				// question was opened. An old question can be withdrawn now.
				latest := list[i]
				copy(list[i:], list[i+1:])
				list[len(list)-1] = latest
				withdrawn := 0
				for j := len(list) - 1; j >= 0; j-- {
					if list[j].Withdrawn != "" {
						withdrawn++
					}
					if withdrawn > maxOpenQuestions {
						return append(list[:j], list[j+1:]...)
					}
				}
			}
			return list
		}
	}
	if q.Action == "open" {
		count := 0
		for _, item := range list {
			if item.Withdrawn == "" {
				count++
			}
		}
		if count < maxOpenQuestions {
			return append(list, q.openQuestion)
		}
	}
	return list
}
