package siterules

import (
	"encoding/json"
	"slices"
)

type BrowserMode string

const (
	BrowserFull   BrowserMode = "full"
	BrowserNoSave BrowserMode = "nosave"
	BrowserOff    BrowserMode = "off"
)

var browserModes = []BrowserMode{BrowserFull, BrowserNoSave, BrowserOff}

// ToolRules reads rules added together. An earlier, validated catalog has
// none of these facts; only a read failure or invalid value denies by default.
func ToolRules(s Snapshot, err error) (browser BrowserMode, editor, page bool, available bool) {
	if err != nil {
		return BrowserOff, false, false, false
	}
	browser, editor, page = BrowserFull, true, true
	for _, fact := range s.Entries {
		switch fact.ID {
		case ServerBrowser:
			if json.Unmarshal(fact.Value, &browser) != nil || !slices.Contains(browserModes, browser) {
				return BrowserOff, false, false, false
			}
		case Editor:
			if string(fact.Value) != "true" && string(fact.Value) != "false" {
				return BrowserOff, false, false, false
			}
			editor = string(fact.Value) == "true"
		case ReadPage:
			if string(fact.Value) != "true" && string(fact.Value) != "false" {
				return BrowserOff, false, false, false
			}
			page = string(fact.Value) == "true"
		}
	}
	return browser, editor, page, true
}
