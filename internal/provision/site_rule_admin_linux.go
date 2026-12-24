//go:build linux

package provision

import (
	"context"
	"errors"
	"math"
	"slices"
	"time"

	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/internal/subject"
	"golang.org/x/sys/unix"
)

func adminRuleState(revision uint64, facts []siterules.Fact, choices siterules.Browser) siterules.AdminState {
	s := siterules.AdminState{Revision: revision, Rows: make([]siterules.AdminFact, 0, len(facts))}
	for _, f := range facts {
		row := siterules.AdminFact{Fact: f}
		if f.Source == siterules.FromBrowser {
			for _, c := range choices.Entries {
				if c.Key == f.Key {
					row.By, row.At = c.By, c.At
					break
				}
			}
		}
		s.Rows = append(s.Rows, row)
	}
	return s
}

// InspectSiteRules reads administrator attribution without performing recovery
// or editing any file. The CLI calls it as root; browsers use the broker peer.
func InspectSiteRules() (siterules.AdminState, error) { return installedRules().list() }

func (s rulesStore) list() (siterules.AdminState, error) {
	private, public, err := s.open(false)
	if err != nil {
		return siterules.AdminState{}, err
	}
	defer unix.Close(private)
	defer unix.Close(public)
	o, err := s.observe(private, public)
	if err != nil {
		return siterules.AdminState{}, siterules.ErrUnavailable
	}
	// Apply publishes the first record, an earlier release's catalog and a
	// missing public file. What observe refuses above needs an operator's eye.
	if o.committed == nil || o.earlierCatalog || o.repair {
		return siterules.AdminState{}, siterules.ErrApplyRequired
	}
	r := o.committed
	return adminRuleState(r.snapshot.Revision, r.snapshot.Entries, r.browser), nil
}

func (w Writer) handleSiteRuleAdmin(ctx context.Context, r Request) Reply {
	store := installedRules()
	if r.Operation == OpSiteRulesList {
		state, err := store.list()
		if errors.Is(err, siterules.ErrApplyRequired) {
			return failure(SiteRulesApply)
		}
		if err != nil {
			return failure(StateUnavailable)
		}
		return Reply{Version: 1, SiteRules: &state}
	}
	if r.SiteRule == nil {
		return failure(Invalid)
	}
	lock, err := hostLock(ctx, w.hostLockDir(), w.owner)
	if err != nil {
		return failure(HostBusy)
	}
	defer unix.Close(lock)
	state, err := store.editRule(ctx, *r.SiteRule, r.Actor, time.Now())
	switch {
	case errors.Is(err, siterules.ErrConflict):
		return failure(SiteRuleConflict)
	case errors.Is(err, siterules.ErrApplyRequired):
		return failure(SiteRulesApply)
	case errors.Is(err, siterules.ErrDeclared):
		return failure(SiteRuleDeclared)
	case errors.Is(err, siterules.ErrInvalid), errors.Is(err, siterules.ErrUnsupported):
		return failure(Invalid)
	case err != nil:
		return failure(StateUnavailable)
	default:
		return Reply{Version: 1, SiteRules: &state}
	}
}

// editRule uses the host operation lock, acquired by the caller, so neither
// apply nor another edit can intervene between validation and publication.
func (s rulesStore) editRule(ctx context.Context, edit siterules.Edit, actor string, now time.Time) (siterules.AdminState, error) {
	var none siterules.AdminState
	if !subject.Valid(actor) || now.IsZero() {
		return none, siterules.ErrInvalid
	}
	private, public, err := s.open(false)
	if err != nil {
		return none, err
	}
	defer unix.Close(private)
	defer unix.Close(public)
	o, err := s.observe(private, public)
	if err != nil {
		return none, err
	}
	if o.committed == nil || o.earlierCatalog {
		return none, siterules.ErrApplyRequired
	}
	if err := ctx.Err(); err != nil {
		return none, err
	}
	if err := s.recover(private, public, o); err != nil {
		return none, err
	}
	current := o.committed
	state := adminRuleState(current.snapshot.Revision, current.snapshot.Entries, current.browser)
	value, _, err := state.Preview(edit)
	if err != nil {
		return none, err
	}
	browser := current.browser
	i := slices.IndexFunc(browser.Entries, func(c siterules.Choice) bool { return c.Key == edit.Key })
	if edit.Value == nil && i < 0 || edit.Value != nil && i >= 0 && string(browser.Entries[i].Value) == string(value) {
		return state, nil
	}
	if state.Revision == math.MaxUint64 {
		return none, siterules.ErrUnavailable
	}
	browser.Entries = slices.Clone(browser.Entries)
	if i >= 0 {
		browser.Entries = slices.Delete(browser.Entries, i, i+1)
	}
	if edit.Value != nil {
		browser.Entries = append(browser.Entries, siterules.Choice{Entry: siterules.Entry{Key: edit.Key, Value: value}, By: actor, At: now.UTC().Format(time.RFC3339Nano)})
	}
	facts, err := siterules.Resolve(current.declared, browser)
	if err != nil {
		return none, err
	}
	revision := state.Revision + 1
	if err := s.commit(private, public, current.declared, marshal(browser), revision, current.siteText); err != nil {
		return none, err
	}
	return adminRuleState(revision, facts, browser), nil
}
