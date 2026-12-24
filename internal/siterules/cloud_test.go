package siterules

import (
	"encoding/json"
	"errors"
	"fmt"
	"testing"
)

func TestCloudCeilingsAndPreview(t *testing.T) {
	raw := func(v CloudLevel) json.RawMessage { return json.RawMessage(fmt.Sprintf("%q", v)) }
	for id, levels := range map[ID][]CloudLevel{GoogleMaxLevel: googleLevels, DropboxMaxLevel: dropboxLevels} {
		k := Key{Everyone, id}
		for _, before := range levels {
			for _, after := range levels {
				want := before != after && before != CloudOff && after != CloudFull
				state := AdminState{Revision: 1, Rows: []AdminFact{{Fact: Fact{Entry: Entry{k, raw(before)}, Source: FromBrowser}}}}
				_, narrow, err := state.Preview(Edit{Revision: 1, Key: k, Value: raw(after)})
				if err != nil || narrow != want {
					t.Errorf("%s: %s → %s: %t, %v", id, before, after, narrow, err)
				}
				state.Rows[0].Source = Declared
				if _, _, err := state.Preview(Edit{Revision: 1, Key: k}); !errors.Is(err, ErrDeclared) {
					t.Errorf("%s reset declaration: %v", id, err)
				}
			}
		}
		for _, value := range []string{`"READ"`, `"drafts"`, `null`, `false`, `[]`} {
			if _, err := (Edit{Revision: 1, Key: k, Value: json.RawMessage(value)}).EffectiveValue(); err == nil {
				t.Errorf("%s accepted %s", id, value)
			}
		}
	}
	if _, err := (Edit{Revision: 1, Key: Key{Everyone, GoogleMaxLevel}, Value: raw(CloudAppFolder)}).EffectiveValue(); err == nil {
		t.Fatal("Google has no app-folder registration")
	}
	if got := CloudLimits(Snapshot{}, nil); got != (CloudCeilings{CloudFull, CloudFull}) {
		t.Fatal(got)
	}
	if got := CloudLimits(Snapshot{}, ErrUnavailable); got != (CloudCeilings{CloudOff, CloudOff}) {
		t.Fatal(got)
	}
}
