package siterules

import (
	"encoding/json"
	"slices"
)

const (
	GoogleMaxLevel  ID = "google.max_level"
	DropboxMaxLevel ID = "dropbox.max_level"
)

type CloudLevel string

const (
	CloudFull      CloudLevel = "full"
	CloudRead      CloudLevel = "read"
	CloudAppFolder CloudLevel = "app_folder"
	CloudOff       CloudLevel = "off"
)

var googleLevels = []CloudLevel{CloudFull, CloudRead, CloudOff}
var dropboxLevels = []CloudLevel{CloudFull, CloudRead, CloudAppFolder, CloudOff}

// Allows compares modes, not a ladder: Dropbox read and app_folder are
// incomparable (whole account without writes, or writes within one folder).
func (v CloudLevel) Allows(mode CloudLevel) bool {
	return (mode == CloudFull || mode == CloudRead || mode == CloudAppFolder) && (v == CloudFull || v == mode)
}

type CloudCeilings struct{ Google, Dropbox CloudLevel }

// CloudLimits reads both applied rules from one snapshot. An older snapshot
// defaults to Full, but an unreadable snapshot is not the same as absence.
func CloudLimits(s Snapshot, err error) CloudCeilings {
	if err != nil {
		return CloudCeilings{CloudOff, CloudOff}
	}
	out := CloudCeilings{CloudFull, CloudFull}
	for _, f := range s.Entries {
		var dest *CloudLevel
		var levels []CloudLevel
		switch f.ID {
		case GoogleMaxLevel:
			dest, levels = &out.Google, googleLevels
		case DropboxMaxLevel:
			dest, levels = &out.Dropbox, dropboxLevels
		default:
			continue
		}
		var value CloudLevel
		if json.Unmarshal(f.Value, &value) != nil || !slices.Contains(levels, value) {
			value = CloudOff
		}
		*dest = value
	}
	return out
}

func narrowerCloud(before, after json.RawMessage) bool {
	var a, b CloudLevel
	_ = json.Unmarshal(before, &a)
	_ = json.Unmarshal(after, &b)
	return a != CloudOff && a != b && b != CloudFull
}
