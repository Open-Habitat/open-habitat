package siterules

import (
	"bytes"
	"encoding/json"
	"slices"

	"github.com/open-habitat/open-habitat/internal/experimental"
)

// RulesPageExperiment only shows administrators the page where this rule is
// changed, so the rule never takes it away: a browser choice that did could not
// be undone in the browser. It is no member of the set.
const RulesPageExperiment = "site-rules"

// standardExperiment is a feature everybody has by now. Its entry remains only
// for the choices people saved.
const standardExperiment = "workspace-header-c2a"

func experimentIDs() []string {
	ids := []string{}
	for _, f := range experimental.List() {
		if f.ID != RulesPageExperiment && f.ID != standardExperiment {
			ids = append(ids, f.ID)
		}
	}
	return ids
}

// parseExperiments accepts "all" or distinct IDs, in any order, and keeps those
// this release has, in the catalog's order. An empty list allows none. "all"
// also covers experiments a later release adds; a list never does. An ID the
// catalog no longer has is dropped rather than refused: experiments end, and a
// stored rule that named one must not make every rule unreadable. New values
// are checked by unknownExperiment as well.
func parseExperiments(b json.RawMessage) (json.RawMessage, error) {
	b = bytes.TrimSpace(b)
	if string(b) == `"all"` {
		return json.RawMessage(`"all"`), nil
	}
	named, err := namedExperiments(b)
	if err != nil {
		return nil, err
	}
	return json.Marshal(slices.DeleteFunc(experimentIDs(), func(id string) bool { return !named[id] }))
}

func namedExperiments(b json.RawMessage) (map[string]bool, error) {
	var given []*string
	if len(b) == 0 || b[0] != '[' || json.Unmarshal(b, &given) != nil {
		return nil, ErrInvalid
	}
	named := map[string]bool{}
	for _, id := range given {
		if id == nil || *id == "" || len(*id) > 64 || named[*id] {
			return nil, ErrInvalid
		}
		named[*id] = true
	}
	return named, nil
}

// UnknownExperiment names an ID in a new value that this release does not have,
// "" when there is none. A value read back from a store is not asked about.
func UnknownExperiment(e Entry) string {
	if e.ID != ExperimentSet {
		return ""
	}
	named, err := namedExperiments(bytes.TrimSpace(e.Value))
	if err != nil {
		return "" // "all", or refused by the parser
	}
	unknown := []string{}
	for id := range named {
		if !experimental.Known(id) && !experimental.Retired(id) {
			unknown = append(unknown, id)
		}
	}
	slices.Sort(unknown)
	return append(unknown, "")[0]
}

func narrowerExperiments(before, after json.RawMessage) bool {
	var old, next []string
	switch {
	case string(after) == `"all"`:
		return false
	case string(before) == `"all"`, json.Unmarshal(before, &old) != nil, json.Unmarshal(after, &next) != nil:
		return true
	}
	return slices.ContainsFunc(old, func(id string) bool { return !slices.Contains(next, id) })
}

// Experiments is the applied limit on experimental features. It masks a
// person's own choice and never makes one. The zero value allows none.
type Experiments struct {
	all bool
	ids []string
}

// EveryExperiment is a site without the rule.
func EveryExperiment() Experiments { return Experiments{all: true} }

// ExperimentsAllowed reads the rule from what the runtime reader returned.
// Unreadable rules allow none; a snapshot from before the rule existed does not
// list it, and its default applies.
func ExperimentsAllowed(s Snapshot, err error) Experiments {
	if err != nil {
		return Experiments{}
	}
	for _, f := range s.Entries {
		if f.ID == ExperimentSet {
			var out Experiments
			if string(f.Value) == `"all"` {
				return EveryExperiment()
			}
			if json.Unmarshal(f.Value, &out.ids) != nil {
				return Experiments{}
			}
			return out
		}
	}
	return EveryExperiment()
}

func (e Experiments) Allows(id string) bool {
	return e.all || id == RulesPageExperiment || id == standardExperiment || slices.Contains(e.ids, id)
}

// Excluded lists the catalog's experiments the rule leaves out.
func (e Experiments) Excluded() []string {
	return slices.DeleteFunc(experimentIDs(), e.Allows)
}
