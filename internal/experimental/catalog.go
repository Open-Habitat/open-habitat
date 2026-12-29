// Package experimental owns the release's experimental-feature catalog shared
// with the Settings cards. Saved preferences remain the daemon's responsibility.
package experimental

import (
	_ "embed"
	"encoding/json"
)

//go:embed catalog.json
var source []byte

const SideAnswerID = "side-answer"
const ScheduleContinuationID = "schedule-continuation"
const WorkspaceSubscriptionsID = "workspace-subscriptions"

type Text struct {
	FI string `json:"fi"`
	EN string `json:"en"`
}

type Feature struct {
	ID          string `json:"id"`
	Landed      bool   `json:"landed"`
	Title       Text   `json:"title"`
	Description Text   `json:"description"`
}

var features = func() []Feature {
	type copy struct {
		Features map[string]struct {
			Name string
			Desc string
		}
	}
	var catalog struct {
		Features []Feature
		FI       copy
		EN       copy
	}
	if err := json.Unmarshal(source, &catalog); err != nil {
		panic(err)
	}
	seen := map[string]bool{}
	for i := range catalog.Features {
		f := &catalog.Features[i]
		fi, en := catalog.FI.Features[f.ID], catalog.EN.Features[f.ID]
		if seen[f.ID] || fi.Name == "" || en.Name == "" || fi.Desc == "" || en.Desc == "" {
			panic("invalid experimental catalog")
		}
		seen[f.ID] = true
		f.Title = Text{fi.Name, en.Name}
		f.Description = Text{fi.Desc, en.Desc}
	}
	return catalog.Features
}()

func List() []Feature { return append([]Feature{}, features...) }

// Withheld reports a catalogued experiment this release does not offer.
// Unknown IDs are not withheld: older preferences include graduated switches.
func Withheld(id string) bool {
	for _, feature := range features {
		if feature.ID == id {
			return !feature.Landed
		}
	}
	return false
}

func Known(id string) bool {
	for _, feature := range features {
		if feature.ID == id {
			return true
		}
	}
	return false
}

// retired names experiments an earlier release catalogued. An existing site
// rule or saved choice that names one stays readable and is ignored.
var retired = map[string]bool{
	"adaptive-rail":           true,
	"agent-agent-messages":    true,
	"agent-instructions":      true,
	"agent-show":              true,
	"agent-titles":            true,
	"attention-sound":         true,
	"conversation-handoff":    true,
	"conversation-times":      true,
	"explain-follow":          true,
	"explain-in-ordinary-use": true,
	"following-shares":        true,
	"internal-sharing":        true,
	"iprally-connect":         true,
	"line-review":             true,
	"model-picker-one-list":   true,
	"multiplayer":             true,
	"new-shell":               true,
	"new-since-away":          true,
	"open-question-pages":     true,
	"own-machines-ssh-config": true,
	"quick-model-choice":      true,
	"rail-state-motion":       true,
	"remote-browser":          true,
	"reply-display-hint":      true,
	"reply-to-message":        true,
	"rewind-conversation":     true,
	"scheduled-runs":          true,
	"server-history":          true,
	"server-resources":        true,
	"server-update-bell":      true,
	"site-api-keys":           true,
	"site-rules":              true,
	"site-text":               true,
	"sounds-active-device":    true,
	"subscription-usage":      true,
	"terminal-copy-on-select": true,
	"wake-as-chip":            true,
	"web-search-protected":    true,
	"worker-chain-row":        true,
	"workspace-header-c2a":    true,
	"worktree-cleanup-rule":   true,
}

func Retired(id string) bool { return retired[id] }
