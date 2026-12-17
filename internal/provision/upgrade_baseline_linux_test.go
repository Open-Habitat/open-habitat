//go:build linux

package provision

import (
	"context"
	"errors"
	"path/filepath"
	"slices"
	"testing"
)

// preCompanionBroker is a broker as a release without companions left it:
// two committed, admitted people, ledger and head at generation 3, the
// ledger in that release's exact bytes (no companion_uid field).
func preCompanionBroker(t *testing.T) (string, uint32, Writer, *companionFake) {
	t.Helper()
	p, owner, policy := installFixture(t)
	ctx := context.Background()
	if _, e := initializeBroker(ctx, p, "broker", policy, []string{"101", "202"}, owner, nil); e != nil {
		t.Fatal(e)
	}
	dir := filepath.Join(p, "broker")
	put(t, dir, "bindings.json", `{"version":1,"generation":3,"bindings":[{"id":"101","uid":32000,"username":"ada"},{"id":"202","uid":32001,"username":"bea"}]}`)
	put(t, dir, "head.json", `{"version":1,"epoch":1,"generation":3}`)
	h := &fakeHost{occupied: map[string]bool{}, uids: map[uint32]bool{}}
	w := NewWriter(dir, policy.UIDMin, policy.UIDMax, h)
	w.owner = owner
	return dir, owner, w, &companionFake{fakeHost: h, next: 994}
}

func TestUpgradeAcceptsTheSuccessorsCompanionMigration(t *testing.T) {
	dir, owner, w, c := preCompanionBroker(t)
	ctx := context.Background()
	base, e := captureBrokerBaseline(ctx, dir, owner)
	if e != nil || len(base.WithoutCompanion) != 2 {
		t.Fatalf("%+v %v", base, e)
	}
	before, e := inspectInstallation(ctx, dir, owner)
	if e != nil {
		t.Fatal(e)
	}
	if got, e := verifyBrokerPreserved(ctx, dir, owner, base); e != nil || len(got) != 0 {
		t.Fatalf("unchanged broker: %v %v", got, e)
	}
	// The successor broker's first start, as production runs it.
	w.Executor = c
	if got := w.provideCompanions(ctx, "", nil); len(got) != 2 {
		t.Fatalf("provided %+v", got)
	}
	if l := ledgerOf(t, w); l.Generation != 5 || l.Bindings[0].CompanionUID == 0 || l.Bindings[1].CompanionUID == 0 {
		t.Fatalf("ledger %+v", l)
	}
	// The raw token an upgrade used to compare changes with the migration.
	if s, e := inspectInstallation(ctx, dir, owner); e != nil || s.Generation != 5 || s.Token == before.Token {
		t.Fatalf("%+v %v", s, e)
	}
	got, e := verifyBrokerPreserved(ctx, dir, owner, base)
	if e != nil || len(got) != 2 || got[0] != (BrokerMigration{"companion_uid", "101"}) || got[1] != (BrokerMigration{"companion_uid", "202"}) {
		t.Fatalf("declared migration refused: %+v %v", got, e)
	}
	// A partial migration (one companion could not be created) is the same
	// declared change for fewer people.
	dir2, owner2, w2, c2 := preCompanionBroker(t)
	base2, _ := captureBrokerBaseline(ctx, dir2, owner2)
	w2.Executor = c2
	w2.provideCompanions(ctx, "202", nil)
	if got, e := verifyBrokerPreserved(ctx, dir2, owner2, base2); e != nil || len(got) != 1 {
		t.Fatalf("partial migration: %+v %v", got, e)
	}
}

func TestUpgradeFencesUndeclaredBrokerChanges(t *testing.T) {
	ctx := context.Background()
	// Each refusal names the records that differ, by name only, so that an
	// operator can tell an admission change from a binding or ledger change.
	type change struct {
		apply func(t *testing.T, dir string)
		named []string
	}
	cases := map[string]change{
		"generation advanced without a migration": {named: []string{"ledger_head", "ledger"}, apply: func(t *testing.T, dir string) {
			put(t, dir, "bindings.json", `{"version":1,"generation":4,"bindings":[{"id":"101","uid":32000,"username":"ada"},{"id":"202","uid":32001,"username":"bea"}]}`)
			put(t, dir, "head.json", `{"version":1,"epoch":1,"generation":4}`)
		}},
		"companion without its generation": {named: []string{"ledger_head", "ledger"}, apply: func(t *testing.T, dir string) {
			put(t, dir, "bindings.json", `{"version":1,"generation":3,"bindings":[{"id":"101","uid":32000,"username":"ada","companion_uid":995},{"id":"202","uid":32001,"username":"bea"}]}`)
		}},
		"person's UID changed beside a companion": {named: []string{"binding:101"}, apply: func(t *testing.T, dir string) {
			put(t, dir, "bindings.json", `{"version":1,"generation":4,"bindings":[{"id":"101","uid":32002,"username":"ada","companion_uid":995},{"id":"202","uid":32001,"username":"bea"}]}`)
			put(t, dir, "head.json", `{"version":1,"epoch":1,"generation":4}`)
		}},
		"person renamed": {named: []string{"binding:101"}, apply: func(t *testing.T, dir string) {
			put(t, dir, "bindings.json", `{"version":1,"generation":3,"bindings":[{"id":"101","uid":32000,"username":"ann"},{"id":"202","uid":32001,"username":"bea"}]}`)
		}},
		"person removed": {named: []string{"ledger_head", "ledger", "binding:202"}, apply: func(t *testing.T, dir string) {
			put(t, dir, "bindings.json", `{"version":1,"generation":4,"bindings":[{"id":"101","uid":32000,"username":"ada"}]}`)
			put(t, dir, "head.json", `{"version":1,"epoch":1,"generation":4}`)
		}},
		"person added": {named: []string{"ledger_head", "ledger", "binding:303"}, apply: func(t *testing.T, dir string) {
			put(t, dir, "bindings.json", `{"version":1,"generation":4,"bindings":[{"id":"101","uid":32000,"username":"ada"},{"id":"202","uid":32001,"username":"bea"},{"id":"303","uid":32002,"username":"cid"}]}`)
			put(t, dir, "head.json", `{"version":1,"epoch":1,"generation":4}`)
		}},
		"admission changed": {named: []string{"admission"}, apply: func(t *testing.T, dir string) {
			put(t, dir, "allowlist.json", `{"version":1,"epoch":1,"ids":[{"id":"101"}]}`)
		}},
	}
	for name, c := range cases {
		t.Run(name, func(t *testing.T) {
			dir, owner, _, _ := preCompanionBroker(t)
			base, e := captureBrokerBaseline(ctx, dir, owner)
			if e != nil {
				t.Fatal(e)
			}
			c.apply(t, dir)
			got, e := verifyBrokerPreserved(ctx, dir, owner, base)
			var changed *BrokerChangedError
			if !errors.As(e, &changed) || !errors.Is(e, ErrBrokerChanged) {
				t.Fatalf("accepted or unnamed undeclared change: %+v %v", got, e)
			}
			if !slices.Equal(changed.Records, c.named) {
				t.Fatalf("named %v, want %v", changed.Records, c.named)
			}
			// A baseline without per-record digests still refuses, naming none.
			base.Records = nil
			if _, e = verifyBrokerPreserved(ctx, dir, owner, base); !errors.As(e, &changed) || len(changed.Records) != 0 {
				t.Fatalf("baseline without records: %v", e)
			}
		})
	}
	// A companion already recorded before the upgrade may not change: only
	// subjects the baseline lists without one may gain one.
	dir, owner, w, c := preCompanionBroker(t)
	w.Executor = c
	w.provideCompanions(ctx, "", nil)
	base, e := captureBrokerBaseline(ctx, dir, owner)
	if e != nil || len(base.WithoutCompanion) != 0 {
		t.Fatalf("%+v %v", base, e)
	}
	put(t, dir, "bindings.json", `{"version":1,"generation":5,"bindings":[{"id":"101","uid":32000,"username":"ada","companion_uid":990},{"id":"202","uid":32001,"username":"bea","companion_uid":996}]}`)
	if _, e := verifyBrokerPreserved(ctx, dir, owner, base); !errors.Is(e, ErrBrokerChanged) {
		t.Fatal("accepted a replaced companion", e)
	}
	if _, e := verifyBrokerPreserved(ctx, dir, owner, BrokerBaseline{Version: 2, Digest: base.Digest, WithoutCompanion: []string{}}); e == nil {
		t.Fatal("accepted an unknown baseline version")
	}
}
