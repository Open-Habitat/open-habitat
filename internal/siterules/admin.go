package siterules

import (
	"encoding/json"
	"fmt"
	"slices"
	"time"

	"github.com/open-habitat/open-habitat/internal/subject"
)

// AdminState never goes into the public snapshot. Only an effective browser
// choice is attributed; a declaration can shadow a choice without disclosing it.
type AdminState struct {
	Revision uint64      `json:"revision"`
	Rows     []AdminFact `json:"rows"`
}

type AdminFact struct {
	Fact
	By string `json:"by,omitempty"`
	At string `json:"at,omitempty"`
}

func (s AdminState) Valid() bool {
	if s.Revision == 0 || len(s.Rows) != len(catalog) {
		return false
	}
	seen := map[ID]bool{}
	for _, row := range s.Rows {
		e := Edit{Revision: s.Revision, Key: row.Key, Value: row.Value}
		if _, err := e.EffectiveValue(); err != nil || len(row.Value) == 0 || seen[row.ID] {
			return false
		}
		seen[row.ID] = true
		switch row.Source {
		case FromBrowser:
			t, err := time.Parse(time.RFC3339Nano, row.At)
			if !subject.Valid(row.By) || err != nil || t.IsZero() || t.UTC().Format(time.RFC3339Nano) != row.At {
				return false
			}
		case Declared, Default:
			if row.By != "" || row.At != "" {
				return false
			}
		default:
			return false
		}
	}
	return true
}

// Value decodes a typed fact from a validated runtime snapshot.
func Value[T any](s Snapshot, id ID) (T, Source, error) {
	var v T
	for _, f := range s.Entries {
		if f.ID == id && f.For == Everyone {
			if err := json.Unmarshal(f.Value, &v); err != nil {
				return v, "", ErrUnavailable
			}
			return v, f.Source, nil
		}
	}
	return v, "", ErrUnavailable
}

type Bounds struct {
	Min     *int              `json:"min,omitempty"`
	Max     *int              `json:"max,omitempty"`
	Choices []json.RawMessage `json:"choices,omitempty"`
	// Routes are the members a set may name; "all" is the unlimited value.
	Routes []RouteChoice `json:"routes,omitempty"`
	// Members is the same for a set of plain IDs.
	Members []string `json:"members,omitempty"`
}

const (
	DefaultScheduleLimit = 20
	MaxScheduleLimit     = 100
)
const MaxPublicLinkDays = 365

func Allowed(id ID) Bounds {
	switch id {
	case ScheduledRuns, PublicLinks:
		low, high := 0, MaxScheduleLimit
		if id == PublicLinks {
			high = MaxPublicLinkDays
		}
		return Bounds{Min: &low, Max: &high}
	case AIProviders:
		return Bounds{Routes: aiRouteChoices()}
	case AIOwnKeys, MailAccounts, Editor, ReadPage, OwnMachines, ServerHistory:
		return Bounds{Choices: []json.RawMessage{json.RawMessage(`true`), json.RawMessage(`false`)}}
	case GoogleMaxLevel, DropboxMaxLevel:
		levels := googleLevels
		if id == DropboxMaxLevel {
			levels = dropboxLevels
		}
		b := Bounds{}
		for _, v := range levels {
			b.Choices = append(b.Choices, json.RawMessage(fmt.Sprintf("%q", v)))
		}
		return b
	case MicrosoftMaxLevel:
		b := Bounds{}
		for _, v := range microsoftLevels {
			b.Choices = append(b.Choices, json.RawMessage(fmt.Sprintf("%q", v)))
		}
		return b
	case ExperimentSet:
		return Bounds{Members: experimentIDs()}
	case ServerBrowser:
		return Bounds{Choices: []json.RawMessage{json.RawMessage(`"full"`), json.RawMessage(`"nosave"`), json.RawMessage(`"off"`)}}
	case SharedConversations:
		return Bounds{Choices: []json.RawMessage{json.RawMessage(`"full"`), json.RawMessage(`"talk"`), json.RawMessage(`"off"`)}}
	case EditorExtensions:
		return Bounds{Choices: []json.RawMessage{json.RawMessage(`"gallery"`), json.RawMessage(`"builtin"`)}}
	case FileOfferMaxBytes:
		b := Bounds{}
		for _, n := range fileOfferChoices {
			b.Choices = append(b.Choices, json.RawMessage(fmt.Sprint(n)))
		}
		return b
	default:
		return Bounds{}
	}
}

// Edit is the typed intent; attribution is not an edit field. An omitted
// value resets the choice. An explicit null is not a value or a reset.
type Edit struct {
	Revision uint64 `json:"revision"`
	Key
	Value json.RawMessage `json:"value,omitempty"`
}

func (e Edit) EffectiveValue() (json.RawMessage, error) {
	if e.Revision == 0 || e.For != Everyone {
		return nil, ErrInvalid
	}
	for _, s := range catalog {
		if s.id != e.ID {
			continue
		}
		if e.Value == nil {
			return json.RawMessage(s.value), nil
		}
		if UnknownExperiment(Entry{e.Key, e.Value}) != "" {
			return nil, ErrInvalid
		}
		return s.parse(e.Value)
	}
	return nil, ErrUnsupported
}

func (s AdminState) Preview(e Edit) (json.RawMessage, bool, error) {
	v, err := e.EffectiveValue()
	if err != nil {
		return nil, false, err
	}
	if e.Revision != s.Revision {
		return nil, false, ErrConflict
	}
	i := slices.IndexFunc(s.Rows, func(f AdminFact) bool { return f.Key == e.Key })
	if i < 0 {
		return nil, false, ErrUnavailable
	}
	f := s.Rows[i]
	if f.Source == Declared {
		return nil, false, ErrDeclared
	}
	switch e.ID {
	case AIProviders:
		return v, narrowerAIProviders(f.Value, v), nil
	case AIOwnKeys, MailAccounts, Editor, ReadPage, OwnMachines, ServerHistory:
		return v, string(f.Value) == "true" && string(v) == "false", nil
	case MicrosoftMaxLevel:
		return v, narrowerMicrosoft(f.Value, v), nil
	case GoogleMaxLevel, DropboxMaxLevel:
		return v, narrowerCloud(f.Value, v), nil
	case ExperimentSet:
		return v, narrowerExperiments(f.Value, v), nil
	case ServerBrowser:
		rank := func(b json.RawMessage) int {
			return slices.IndexFunc(browserModes, func(m BrowserMode) bool { return string(b) == fmt.Sprintf("%q", m) })
		}
		return v, rank(v) > rank(f.Value), nil
	case SharedConversations:
		return v, narrowerShared(f.Value, v), nil
	case EditorExtensions:
		return v, string(f.Value) == `"gallery"` && string(v) == `"builtin"`, nil
	}
	var before, after int64
	if json.Unmarshal(f.Value, &before) != nil || json.Unmarshal(v, &after) != nil {
		return nil, false, ErrInvalid
	}
	return v, after < before, nil
}
