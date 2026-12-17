//go:build linux

package daemon

import (
	"encoding/json"
	"strings"

	"github.com/open-habitat/open-habitat/internal/replyblock"
)

const openQuestionType = "oh-open-question"
const maxOpenQuestions = 12

type openQuestion struct {
	EntryKey string   `json:"entry_key"`
	OpenedAt string   `json:"opened_at"`
	Text     string   `json:"text"`
	Options  []string `json:"options,omitempty"`
}

type questionChange struct {
	Version int    `json:"schema_version"`
	Action  string `json:"action"`
	openQuestion
}

func readQuestionChange(e nativeEntry) (questionChange, bool) {
	var record struct {
		CustomType string         `json:"customType"`
		Data       questionChange `json:"data"`
	}
	if e.Type != "custom" || json.Unmarshal(e.Raw, &record) != nil || record.CustomType != openQuestionType || record.Data.Version != 1 {
		return questionChange{}, false
	}
	q := record.Data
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
