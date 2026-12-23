package siterules

import (
	"encoding/json"
	"errors"
	"testing"
)

func TestAIRuleValues(t *testing.T) {
	for in, want := range map[string]string{
		`"all"`: `"all"`, `[]`: `[]`, ` ["openai","openai-codex"] `: `["openai-codex","openai"]`,
		`"openai"`: "", `["all"]`: "", `["openai","openai"]`: "", `[null]`: "", `null`: "", `true`: "", `["OpenAI"]`: "",
	} {
		got, err := Edit{Revision: 1, Key: Key{Everyone, AIProviders}, Value: json.RawMessage(in)}.EffectiveValue()
		if string(got) != want || (err != nil) != (want == "") {
			t.Errorf("%s: %s %v", in, got, err)
		}
	}
	for _, in := range []string{`null`, `0`, `"false"`} {
		if _, err := (Edit{Revision: 1, Key: Key{Everyone, AIOwnKeys}, Value: json.RawMessage(in)}).EffectiveValue(); !errors.Is(err, ErrInvalid) {
			t.Errorf("own keys %s: %v", in, err)
		}
	}
}

func TestAIProvidersNarrowing(t *testing.T) {
	for _, tc := range []struct {
		before, after string
		narrower      bool
	}{
		{`"all"`, `["openai"]`, true}, {`["openai"]`, `"all"`, false}, {`["openai"]`, `[]`, true},
		{`["openai"]`, `["openai-codex","openai"]`, false}, {`["openai"]`, `["openai-codex"]`, true}, {`[]`, `["openai"]`, false},
	} {
		if narrowerAIProviders(json.RawMessage(tc.before), json.RawMessage(tc.after)) != tc.narrower {
			t.Errorf("%+v", tc)
		}
	}
}

func aiSnapshot(providers, ownKeys string) Snapshot {
	d := EmptyDeclarations()
	d.Entries = append(d.Entries, Entry{Key{Everyone, AIProviders}, json.RawMessage(providers)}, Entry{Key{Everyone, AIOwnKeys}, json.RawMessage(ownKeys)})
	facts, _ := Resolve(d, EmptyBrowser())
	return Snapshot{Version: Version, Revision: 1, Entries: facts}
}

func TestAILimits(t *testing.T) {
	only := AILimits(aiSnapshot(`["openai","openai-codex"]`, `true`), nil)
	noKeys := AILimits(aiSnapshot(`"all"`, `false`), nil)
	unread := AILimits(Snapshot{}, ErrUnavailable)
	for name, tc := range map[string]struct {
		limits   AI
		provider string
		own      bool
		want     string
	}{
		"subscription kept out":        {only, "claude-bridge", false, RouteOff},
		"site key kept out":            {only, "anthropic", false, RouteOff},
		"listed subscription":          {only, "openai-codex", false, ""},
		"listed key":                   {only, "openai", true, ""},
		"unregistered provider":        {only, "example", true, RouteOff},
		"personal key":                 {noKeys, "openai", true, OwnKeyOff},
		"site key":                     {noKeys, "openai", false, ""},
		"plan that uses a key":         {noKeys, "zai", true, ""},
		"subscription without own key": {noKeys, "claude-bridge", true, ""},
		"unread rules":                 {unread, "openai-codex", false, RulesUnknown},
		"a value nobody set":           {AI{}, "openai", false, RouteOff},
	} {
		if got := tc.limits.Off(tc.provider, tc.own); got != tc.want {
			t.Errorf("%s: %q, want %q", name, got, tc.want)
		}
	}
	defaults, _ := Resolve(EmptyDeclarations(), EmptyBrowser())
	for name, s := range map[string]Snapshot{"no rules": {}, "defaults": {Revision: 1, Entries: defaults}} {
		if limits := AILimits(s, nil); limits.Limited() || !limits.AllRoutes() {
			t.Errorf("%s limits a site without rules", name)
		}
	}
}

// Every earlier release's exact catalog stays readable, and nothing between.
func TestEarlierCatalogs(t *testing.T) {
	facts, _ := Resolve(EmptyDeclarations(), EmptyBrowser())
	through := func(g int) []Fact {
		out := []Fact{}
		for i, f := range facts {
			if catalog[i].since <= g {
				out = append(out, f)
			}
		}
		return out
	}
	encode := func(entries []Fact) []byte {
		b, _ := json.Marshal(Snapshot{Version: Version, Revision: 3, Entries: entries})
		return b
	}
	for g := 1; g < generation; g++ {
		b := encode(through(g))
		if s, err := ParseEarlierSnapshot(b); err != nil || len(s.Entries) != len(through(g)) {
			t.Errorf("generation %d: %+v %v", g, s, err)
		}
		if _, err := ParseSnapshot(b); err == nil {
			t.Errorf("generation %d passed for the current catalog", g)
		}
		if _, err := ParseEarlierSnapshot(encode(through(g)[1:])); err == nil {
			t.Errorf("generation %d with a rule missing was read", g)
		}
	}
	if _, err := ParseEarlierSnapshot(encode(facts)); err == nil {
		t.Error("the current catalog passed for an earlier one")
	}
}
