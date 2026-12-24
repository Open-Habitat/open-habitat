package siterules

import (
	"encoding/json"
	"errors"
	"fmt"
	"testing"
)

func TestMicrosoftCeilingRankAndPreview(t *testing.T) {
	key := Key{Everyone, MicrosoftMaxLevel}
	raw := func(v MicrosoftLevel) json.RawMessage { return json.RawMessage(fmt.Sprintf("%q", v)) }
	for i, ceiling := range microsoftLevels {
		for j, level := range microsoftLevels {
			if ceiling.Allows(level) != (j >= i && level != MicrosoftOff) {
				t.Errorf("%q allows %q incorrectly", ceiling, level)
			}
			state := AdminState{Revision: 1, Rows: []AdminFact{{Fact: Fact{Entry: Entry{key, raw(ceiling)}, Source: FromBrowser}}}}
			_, narrowing, err := state.Preview(Edit{Revision: 1, Key: key, Value: raw(level)})
			if err != nil || narrowing != (j > i) {
				t.Errorf("change from %q to %q: narrowing=%t, %v", ceiling, level, narrowing, err)
			}
			state.Rows[0].Source = Declared
			if _, _, err = state.Preview(Edit{Revision: 1, Key: key}); !errors.Is(err, ErrDeclared) {
				t.Errorf("locked declaration %q reset answer %v", ceiling, err)
			}
		}
	}
	for _, v := range []string{`"READ"`, `"app_folder"`, `null`, `false`, `5`, `[]`} {
		if _, err := (Edit{Revision: 1, Key: key, Value: json.RawMessage(v)}).EffectiveValue(); err == nil {
			t.Errorf("accepted %s", v)
		}
	}
	if got := MicrosoftCeiling(Snapshot{}, nil); got != MicrosoftFull {
		t.Fatal("older snapshot", got)
	}
	if got := MicrosoftCeiling(Snapshot{}, ErrUnavailable); got != MicrosoftOff {
		t.Fatal("unreadable snapshot", got)
	}
}
