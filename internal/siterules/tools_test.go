package siterules

import (
	"encoding/json"
	"errors"
	"testing"
)

func TestToolRulesAreIndependentAndFailClosed(t *testing.T) {
	for _, b := range browserModes {
		for _, e := range []bool{false, true} {
			for _, p := range []bool{false, true} {
				entry := func(id ID, v any) Fact {
					raw, _ := json.Marshal(v)
					return Fact{Entry: Entry{Key: Key{Everyone, id}, Value: raw}, Source: Declared}
				}
				facts := Snapshot{Entries: []Fact{entry(ServerBrowser, b), entry(Editor, e), entry(ReadPage, p)}}
				if got, editor, page, known := ToolRules(facts, nil); got != b || editor != e || page != p || !known {
					t.Fatalf("%s %v %v => %s %v %v %v", b, e, p, got, editor, page, known)
				}
				if got, editor, page, known := ToolRules(facts, errors.New("unreadable")); got != BrowserOff || editor || page || known {
					t.Fatal("cached allowance after read failure")
				}
			}
		}
	}
	if browser, editor, page, known := ToolRules(Snapshot{}, nil); browser != BrowserFull || !editor || !page || !known {
		t.Fatal("changed defaults")
	}
}
