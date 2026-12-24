//go:build linux

package daemon

import (
	"encoding/json"
	"regexp"
	"strings"
)

const clarificationLimit = 2000

const clarificationIDPattern = `[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}`

var clarificationID = regexp.MustCompile(`^` + clarificationIDPattern + `$`)
var clarificationHead = regexp.MustCompile(`^<question-clarification question="([A-Za-z0-9_-]{1,128})" request="(` + clarificationIDPattern + `)">\n`)

// The owner prompt is the request record. Keep the question reference in the
// same native message so it survives Pi's queue, restart and branch changes.
func clarificationPrompt(key, id, question, text string) string {
	return `<question-clarification question="` + key + `" request="` + id + `">` + "\n" + strings.ReplaceAll(question, "</question-clarification>", "&lt;/question-clarification&gt;") + "\n</question-clarification>\n\n" + text
}

func parseClarification(text string) (key, question string, ask questionExchange, ok bool) {
	head := clarificationHead.FindStringSubmatch(text)
	if head == nil || !sessionIDPattern.MatchString(head[2]) {
		return
	}
	question, text, ok = strings.Cut(text[len(head[0]):], "\n</question-clarification>\n\n")
	if !ok || !boundedQuestionText(question, 1024) || !boundedQuestionText(text, 65536) {
		return "", "", questionExchange{}, false
	}
	return head[1], question, questionExchange{ID: head[2], Text: prefixBytes(text, clarificationLimit), State: "working"}, true
}

func clarificationBody(text string) (string, bool) {
	if _, _, _, ok := parseClarification(text); !ok {
		return "", false
	}
	_, body, _ := strings.Cut(text, "\n</question-clarification>\n\n")
	return body, true
}

func boundedQuestionText(text string, limit int) bool {
	return len(text) <= limit && strings.TrimSpace(text) != ""
}

type questionExchange struct {
	ID      string `json:"id"`
	Text    string `json:"text"`
	State   string `json:"state"`
	ReplyID string `json:"reply_id,omitempty"`
	Reply   string `json:"reply,omitempty"`
}

type questionThread struct {
	Thread              []questionExchange `json:"thread,omitempty"`
	PriorRecommendation *int               `json:"prior_recommendation,omitempty"`
	Withdrawn           string             `json:"withdrawn,omitempty"`
	Changed             bool               `json:"recommendation_changed,omitempty"`
	unsettled           int
}

type clarificationReply struct {
	Request            string `json:"clarification_id"`
	Reply              string `json:"reply"`
	Withdrawal         string `json:"withdrawal"`
	Recommended        *int
	setsRecommendation bool // explicit null clears the mark; an absent field is unchanged
	id                 string
}

func readClarificationReply(data json.RawMessage, id string) (*clarificationReply, bool) {
	var record struct {
		clarificationReply
		Recommendation json.RawMessage `json:"recommended"`
	}
	if !entryIDPattern.MatchString(id) || json.Unmarshal(data, &record) != nil {
		return nil, false
	}
	reply := record.clarificationReply
	reply.setsRecommendation = len(record.Recommendation) != 0
	if reply.setsRecommendation && json.Unmarshal(record.Recommendation, &reply.Recommended) != nil {
		return nil, false
	}
	if !clarificationID.MatchString(reply.Request) || !boundedQuestionText(reply.Reply, 4000) ||
		reply.Withdrawal != "" && (!boundedQuestionText(reply.Withdrawal, 1000) || reply.setsRecommendation) ||
		reply.Recommended != nil && (*reply.Recommended < 0 || *reply.Recommended > 5) {
		return nil, false
	}
	reply.id = id
	return &reply, true
}

func (q *openQuestion) applyClarification(c questionChange) {
	if q.Withdrawn != "" {
		return
	}
	if c.ask != nil {
		for _, ask := range q.Thread {
			if ask.ID == c.ask.ID {
				return
			}
		}
		q.Thread = append(q.Thread, *c.ask)
	}
	if reply := c.reply; reply != nil {
		for i := len(q.Thread) - 1; i >= 0; i-- {
			ask := &q.Thread[i]
			if ask.ID != reply.Request || ask.ReplyID != "" {
				continue
			}
			if reply.Recommended != nil && *reply.Recommended >= len(q.Options) {
				return
			}
			ask.Reply, ask.ReplyID, ask.State = reply.Reply, reply.id, "replied"
			if reply.setsRecommendation && !sameRecommendation(q.Recommended, reply.Recommended) {
				q.PriorRecommendation, q.Recommended, q.Changed = q.Recommended, reply.Recommended, true
			}
			q.Withdrawn = reply.Withdrawal
			return
		}
	}
}

func sameRecommendation(a, b *int) bool {
	if a == nil || b == nil {
		return a == b
	}
	return *a == *b
}

func (s *conversation) queuedClarifications() map[string][]questionExchange {
	pending := map[string][]questionExchange{}
	seen := map[string]bool{}
	add := func(text string) {
		key, _, ask, ok := parseClarification(text)
		if !ok || seen[ask.ID] {
			return
		}
		seen[ask.ID] = true
		ask.State = "queued"
		pending[key] = append(pending[key], ask)
	}
	for _, h := range s.held {
		add(h.text)
	}
	if !s.dead {
		for _, text := range s.queueTaken {
			add(text)
		}
		for _, texts := range [][]string{s.queueSteering, s.queueFollowUp} {
			for _, text := range texts {
				add(text)
			}
		}
		for _, text := range s.questionHandoffs {
			add(text)
		}
		for _, write := range s.questionWrites {
			add(write.text)
		}
	}
	return pending
}

func (s *conversation) clarificationInPiQueue() bool {
	for _, messages := range [][]string{s.queueSteering, s.queueFollowUp} {
		for _, text := range messages {
			if _, ok := clarificationBody(text); ok {
				return true
			}
		}
	}
	return false
}

func (c *ConversationController) questionClarifications(id string) map[string][]questionExchange {
	c.mu.Lock()
	defer c.mu.Unlock()
	if s := c.sessions[id]; s != nil {
		return s.queuedClarifications()
	}
	return nil
}

func settleQuestionThreads(list []openQuestion) {
	for i := range list {
		q := &list[i]
		for j := q.unsettled; j < len(q.Thread); j++ {
			if q.Thread[j].State == "working" {
				q.Thread[j].State = "unanswered"
			}
		}
		q.unsettled = len(q.Thread)
	}
}

// Keep the newest exchanges when the conversation exceeds the snapshot detail
// budget. The native conversation still contains the entire exchange history.
func projectQuestionThreads(questions, native []openQuestion, pending map[string][]questionExchange, active bool, budget *int) {
	for i := range questions {
		q, source := &questions[i], &native[i]
		q.Changed, q.PriorRecommendation = source.Changed, source.PriorRecommendation
		seen := map[string]bool{}
		for _, ask := range source.Thread {
			seen[ask.ID] = true
		}
		add := func(ask questionExchange) bool {
			if !active && ask.State == "working" {
				ask.State = "unanswered"
			}
			encoded, _ := json.Marshal(ask)
			if len(encoded)+1 > *budget {
				return false
			}
			*budget -= len(encoded) + 1
			q.Thread = append(q.Thread, ask)
			return true
		}
		if q.Withdrawn == "" {
			asks := pending[q.EntryKey]
			for j := len(asks) - 1; j >= 0; j-- {
				if ask := asks[j]; !seen[ask.ID] && !add(ask) {
					break
				}
			}
		}
		for j := len(source.Thread) - 1; j >= 0; j-- {
			if !add(source.Thread[j]) {
				break
			}
		}
		for a, b := 0, len(q.Thread)-1; a < b; a, b = a+1, b-1 {
			q.Thread[a], q.Thread[b] = q.Thread[b], q.Thread[a]
		}
	}
}

func questionWriteKey(text string) string {
	if _, _, ask, ok := parseClarification(text); ok {
		return "clarification:" + ask.ID
	}
	return answerWriteKey(text)
}
