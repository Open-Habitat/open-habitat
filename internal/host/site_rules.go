package host

import (
	"encoding/json"
	"slices"
	"strconv"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

func (s Site) ruleDeclarations() (siterules.Declarations, error) {
	d := siterules.EmptyDeclarations()
	if s.Rules != nil {
		d.Version = s.Rules.Version
		if err := s.Rules.Validate(); err != nil {
			return d, siteError("$.rules", err.Error())
		}
		d.Entries = append(d.Entries, s.Rules.Entries...)
	}
	add := func(id siterules.ID, v any) error {
		if slices.ContainsFunc(d.Entries, func(e siterules.Entry) bool { return e.ID == id }) {
			return siteError("$.rules", "duplicate declaration for "+string(id))
		}
		b, _ := json.Marshal(v)
		d.Entries = append(d.Entries, siterules.Entry{Key: siterules.Key{For: siterules.Everyone, ID: id}, Value: b})
		return nil
	}
	if s.Editor != nil && s.Editor.Extensions != nil {
		if err := add(siterules.EditorExtensions, *s.Editor.Extensions); err != nil {
			return d, err
		}
	}
	if s.Views != nil && s.Views.LinkMaxDays != nil {
		if err := add(siterules.PublicLinks, *s.Views.LinkMaxDays); err != nil {
			return d, err
		}
	}
	if r := s.ScheduledRuns; r != nil {
		// The legacy enabled field is required, so even true with an omitted
		// maximum is a declaration (of the catalog default, 20).
		limit := siterules.DefaultScheduleLimit
		if !r.Enabled {
			limit = 0
		} else if r.MaxActive != nil {
			limit = *r.MaxActive
		}
		if err := add(siterules.ScheduledRuns, limit); err != nil {
			return d, err
		}
	}
	for _, e := range d.Entries {
		if e.ID == siterules.PublicLinks && s.Views == nil {
			return d, siteError("$.rules", "public_links requires configured views")
		}
		if id := siterules.UnknownExperiment(e); id != "" {
			return d, siteError("$.rules", "experiments names "+strconv.Quote(id)+", which this release does not have; remove it from the list")
		}
		if e.ID == siterules.SharedConversations && s.Multiplayer == nil {
			return d, siteError("$.rules", "shared_conversations requires the configured multiplayer key")
		}
		if (e.ID == siterules.EditorExtensions || e.ID == siterules.Editor) && s.Editor == nil {
			return d, siteError("$.rules", string(e.ID)+" requires the installed editor profile")
		}
	}
	return d, nil
}

// Only file declarations feed the old consumers, never a browser choice.
// Remove each bridge when that consumer switches to the live snapshot.
func explicitSiteRule[T any](s Site, id siterules.ID) (T, bool) {
	var value T
	if s.Rules != nil {
		for _, e := range s.Rules.Entries {
			if e.ID == id {
				err := json.Unmarshal(e.Value, &value)
				return value, err == nil
			}
		}
	}
	return value, false
}
