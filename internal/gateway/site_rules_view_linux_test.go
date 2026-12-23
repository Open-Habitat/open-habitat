//go:build linux

package gateway

import (
	"encoding/json"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

type viewRuleBroker struct {
	Broker
	facts siterules.Snapshot
	err   error
}

func (b *viewRuleBroker) ReadSiteRulesSnapshot() (siterules.Snapshot, error) { return b.facts, b.err }

func TestSiteRulePublicLinksPauseAndClampExistingPublications(t *testing.T) {
	start := time.Date(2026, 1, 2, 3, 4, 5, 0, time.UTC)
	row := viewAddress{Created: start.Add(-5 * 24 * time.Hour), PublishedAt: start, PublicUntil: start.Add(10 * 24 * time.Hour), Frozen: "fixture"}
	now := start.Add(3 * 24 * time.Hour)
	b := &viewRuleBroker{}
	a := &Auth{cfg: OAuthConfig{ViewOrigin: "https://view-*.example.test", ViewLinkMaxDays: 10}, broker: b, now: func() time.Time { return now }}
	assert := func(expectedDays int, allowed bool) {
		t.Helper()
		days, clamp := a.viewLinkRule()
		if days != expectedDays || row.withinLinkRule(now, days, clamp) != allowed {
			t.Fatalf("days=%d clamp=%v want days=%d allowed=%v", days, clamp, expectedDays, allowed)
		}
	}
	assert(10, true) // installed configuration remains the pre-snapshot fallback
	b.facts = siterules.Snapshot{Revision: 2, Entries: []siterules.Fact{{Entry: siterules.Entry{Key: siterules.Key{For: siterules.Everyone, ID: siterules.PublicLinks}, Value: json.RawMessage(`2`)}, Source: siterules.FromBrowser}}}
	assert(2, false)
	if got := a.viewAddressReply(row); got.State != "expired" || got.PublicUntil != start.Add(48*time.Hour).Format(time.RFC3339) {
		t.Fatalf("owner did not see the effective deadline: %+v", got)
	}
	b.facts.Entries[0].Value = json.RawMessage(`4`)
	assert(4, true) // publication time, not address creation
	row.PublishedAt = time.Time{}
	assert(4, false) // conservative bound for an old publication
	b.facts.Entries[0].Value = json.RawMessage(`30`)
	assert(30, true)
	now = row.PublicUntil
	assert(30, false) // a wider rule cannot extend the original expiry
	now = start
	b.facts.Entries[0].Value = json.RawMessage(`0`)
	assert(0, false)
	b.facts.Entries[0].Value = json.RawMessage(`30`)
	b.err = siterules.ErrUnavailable
	assert(0, false)
}
