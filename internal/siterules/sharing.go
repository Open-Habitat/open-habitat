package siterules

import (
	"encoding/json"
	"slices"
)

// SharedMode is the shared_conversations rule: what other people may do in a
// person's conversation.
type SharedMode string

const (
	SharedFull SharedMode = "full" // the owner may also give full rights
	SharedTalk SharedMode = "talk" // people read and write; full rights are paused
	SharedOff  SharedMode = "off"  // nobody but the owner; memberships are kept
)

const multiplayerExperiment = "multiplayer"

var sharedModes = []SharedMode{SharedFull, SharedTalk, SharedOff}

// SharedConversationsMode reads the rule from what the runtime reader returned.
// Unreadable rules allow nobody; a snapshot from before the rule existed does
// not list it, and its default applies. Leaving the multiplayer experiment out
// closes shared conversations as "off" does.
func SharedConversationsMode(s Snapshot, err error) SharedMode {
	if err != nil {
		return SharedOff
	}
	if !ExperimentsAllowed(s, nil).Allows(multiplayerExperiment) {
		return SharedOff
	}
	for _, f := range s.Entries {
		if f.ID == SharedConversations {
			var mode SharedMode
			if json.Unmarshal(f.Value, &mode) != nil || !slices.Contains(sharedModes, mode) {
				return SharedOff
			}
			return mode
		}
	}
	return SharedFull
}

func narrowerShared(before, after json.RawMessage) bool {
	var a, b SharedMode
	return json.Unmarshal(before, &a) != nil || json.Unmarshal(after, &b) != nil ||
		slices.Index(sharedModes, b) > slices.Index(sharedModes, a)
}
