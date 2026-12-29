package siterules

import (
	"encoding/json"
	"testing"

	"github.com/open-habitat/open-habitat/internal/experimental"
)

func TestExperimentRuleValues(t *testing.T) {
	key := Key{Everyone, ExperimentSet}
	for in, want := range map[string]string{
		`"all"`: `"all"`, `[]`: `[]`, `["site-text","microsoft-folder-pin"]`: `["microsoft-folder-pin"]`, `["site-text"]`: `[]`,
		`["never-shipped"]`: "", `["site-text","never-shipped"]`: "", `["site-text","site-text"]`: "", `"site-text"`: "", `[null]`: "", `null`: "", `true`: "",
	} {
		got, err := Edit{Revision: 1, Key: key, Value: json.RawMessage(in)}.EffectiveValue()
		if string(got) != want || (err != nil) != (want == "") {
			t.Errorf("%s: %s %v", in, got, err)
		}
	}
	every, _ := json.Marshal(Allowed(ExperimentSet).Members)
	if got, err := (Edit{Revision: 1, Key: key, Value: every}).EffectiveValue(); err != nil || string(got) != string(every) || len(every) > 1000 {
		t.Errorf("the whole set as one choice: %s %v", got, err)
	}
}

// Experiments end. A rule stored when one existed keeps the rest readable.
func TestExperimentRuleOutlivesAnExperiment(t *testing.T) {
	d := EmptyDeclarations()
	d.Entries = append(d.Entries, Entry{Key{Everyone, ExperimentSet}, json.RawMessage(`["ended-experiment","site-text","microsoft-folder-pin"]`)})
	facts, err := Resolve(d, EmptyBrowser())
	if err != nil {
		t.Fatal(err)
	}
	raw, _ := json.Marshal(Snapshot{Version: Version, Revision: 3, Entries: facts})
	s, err := ParseSnapshot(raw)
	if err != nil {
		t.Fatal(err)
	}
	limits := ExperimentsAllowed(s, nil)
	if limits.Allows("site-text") || !limits.Allows("microsoft-folder-pin") || limits.Allows("ended-experiment") {
		t.Fatalf("%+v", limits)
	}
	if UnknownExperiment(d.Entries[0]) != "ended-experiment" {
		t.Fatal("a new declaration of an ended experiment is not named")
	}
	// A graduated feature's ID is accepted and dropped from a declaration.
	configured := Edit{Revision: 1, Key: Key{Everyone, ExperimentSet}, Value: json.RawMessage(`["multiplayer","site-text","new-shell","workspace-header-c2a","agent-show"]`)}
	if UnknownExperiment(Entry{configured.Key, configured.Value}) != "" {
		t.Fatal("a new declaration of a graduated experiment is refused")
	}
	if got, err := configured.EffectiveValue(); err != nil || string(got) != `[]` {
		t.Fatalf("graduated experiment in a declaration: %s %v", got, err)
	}
}

func TestExperimentsAllowed(t *testing.T) {
	unread := ExperimentsAllowed(Snapshot{}, ErrUnavailable)
	earlier := ExperimentsAllowed(Snapshot{Revision: 1}, nil)
	for _, f := range experimental.List() {
		if !earlier.Allows(f.ID) {
			t.Errorf("%s limited by a snapshot from before the rule", f.ID)
		}
		if unread.Allows(f.ID) {
			t.Errorf("%s allowed under unreadable rules", f.ID)
		}
	}
	for _, tc := range []struct {
		before, after string
		narrower      bool
	}{{`"all"`, `["multiplayer"]`, true}, {`["multiplayer"]`, `"all"`, false}, {`["multiplayer"]`, `["multiplayer","site-text","new-shell"]`, false}, {`["multiplayer"]`, `["site-text"]`, true}} {
		if narrowerExperiments(json.RawMessage(tc.before), json.RawMessage(tc.after)) != tc.narrower {
			t.Errorf("%+v", tc)
		}
	}
}

func TestSharedConversationsMode(t *testing.T) {
	at := func(value string) Snapshot {
		return Snapshot{Revision: 1, Entries: []Fact{{Entry: Entry{Key{Everyone, SharedConversations}, json.RawMessage(value)}}}}
	}
	for _, tc := range []struct {
		s    Snapshot
		err  error
		want SharedMode
	}{{at(`"full"`), nil, SharedFull}, {at(`"talk"`), nil, SharedTalk}, {at(`"off"`), nil, SharedOff}, {at(`"other"`), nil, SharedOff}, {Snapshot{}, nil, SharedFull}, {Snapshot{}, ErrUnavailable, SharedOff}} {
		if got := SharedConversationsMode(tc.s, tc.err); got != tc.want {
			t.Errorf("%+v: %s", tc, got)
		}
	}
	for _, tc := range []struct {
		before, after string
		narrower      bool
	}{{`"full"`, `"talk"`, true}, {`"talk"`, `"off"`, true}, {`"off"`, `"full"`, false}, {`"talk"`, `"full"`, false}} {
		if narrowerShared(json.RawMessage(tc.before), json.RawMessage(tc.after)) != tc.narrower {
			t.Errorf("%+v", tc)
		}
	}
}
