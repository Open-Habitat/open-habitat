//go:build linux

package daemon

import (
	"encoding/json"
	"strings"
	"unicode/utf8"

	"github.com/open-habitat/open-habitat/internal/replyblock"
)

const openQuestionType = "oh-open-question"
const maxOpenQuestions = 12
const questionPagesFeature = "open-question-pages"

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
}

func (q *openQuestion) omitDetails() {
	q.questionDetails = questionDetails{}
}

// The branch scan may be cached and reused. Mask a copy, and budget the
// encoded size so escaping agent text cannot turn the budget into a guess.
func snapshotQuestions(list []openQuestion, expanded bool, budget *int) []openQuestion {
	questions := append([]openQuestion(nil), list...)
	for i := range questions {
		q := &questions[i]
		if !expanded {
			q.omitDetails()
			continue
		}
		if q.Details == "" && len(q.Effects) == 0 && q.Recommended == nil && len(q.Ready) == 0 && len(q.Offers) == 0 {
			continue
		}
		encoded, _ := json.Marshal(q)
		if len(encoded) > *budget {
			q.omitDetails()
		} else {
			*budget -= len(encoded)
		}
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
	}
	if e.Type != "custom" || json.Unmarshal(e.Raw, &record) != nil || record.CustomType != openQuestionType ||
		json.Unmarshal(record.Data, &base) != nil || base.Version != 1 {
		return questionChange{}, false
	}
	q := questionChange{Version: base.Version, Action: base.Action, openQuestion: openQuestion{questionSummary: base.questionSummary}}
	switch q.Action {
	case "open":
		q.EntryKey, q.OpenedAt = e.ID, nativeTimestamp(e.Timestamp)
		if q.OpenedAt == "" || !entryIDPattern.MatchString(e.ID) || strings.TrimSpace(q.Text) == "" || len(q.Text) > 480 || len(q.Options) > 6 {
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
	case "close":
		if !entryIDPattern.MatchString(q.EntryKey) {
			return questionChange{}, false
		}
	default:
		return questionChange{}, false
	}
	return q, true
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

func applyQuestionChange(list []openQuestion, q questionChange) []openQuestion {
	for i, item := range list {
		if item.EntryKey == q.EntryKey {
			if q.Action == "close" {
				return append(list[:i], list[i+1:]...)
			}
			return list
		}
	}
	if q.Action == "open" && len(list) < maxOpenQuestions {
		return append(list, q.openQuestion)
	}
	return list
}
