package siterules

import (
	"encoding/json"
	"slices"
)

const MicrosoftMaxLevel ID = "microsoft.max_level"

type MicrosoftLevel string

const (
	MicrosoftFull   MicrosoftLevel = "full"
	MicrosoftNoSend MicrosoftLevel = "nosend"
	MicrosoftDrafts MicrosoftLevel = "drafts"
	MicrosoftRead   MicrosoftLevel = "read"
	MicrosoftOff    MicrosoftLevel = "off"
)

var microsoftLevels = []MicrosoftLevel{MicrosoftFull, MicrosoftNoSend, MicrosoftDrafts, MicrosoftRead, MicrosoftOff}

func validMicrosoftLevel(v MicrosoftLevel) bool { return slices.Contains(microsoftLevels, v) }

// Allows only suitable modes; off is never a connection level.
func (v MicrosoftLevel) Allows(level MicrosoftLevel) bool {
	i, j := slices.Index(microsoftLevels, v), slices.Index(microsoftLevels, level)
	return i >= 0 && j >= i && level != MicrosoftOff
}

// MicrosoftCeiling reads the applied rule. Older snapshots predate the rule;
// an unreadable snapshot is not the same as a missing declaration.
func MicrosoftCeiling(s Snapshot, err error) MicrosoftLevel {
	if err != nil {
		return MicrosoftOff
	}
	for _, f := range s.Entries {
		if f.ID == MicrosoftMaxLevel {
			var v MicrosoftLevel
			if json.Unmarshal(f.Value, &v) == nil && validMicrosoftLevel(v) {
				return v
			}
			return MicrosoftOff
		}
	}
	return MicrosoftFull
}

func narrowerMicrosoft(before, after json.RawMessage) bool {
	var a, b MicrosoftLevel
	_ = json.Unmarshal(before, &a)
	_ = json.Unmarshal(after, &b)
	return slices.Index(microsoftLevels, b) > slices.Index(microsoftLevels, a)
}
