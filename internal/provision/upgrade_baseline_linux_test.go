//go:build linux

package provision

import (
	"context"
	"errors"
	"path/filepath"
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
	if got := w.provideCompanions(ctx, ""); len(got) != 2 {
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
	w2.provideCompanions(ctx, "202")
	if got, e := verifyBrokerPreserved(ctx, dir2, owner2, base2); e != nil || len(got) != 1 {
		t.Fatalf("partial migration: %+v %v", got, e)
	}
}

func TestUpgradeFencesUndeclaredBrokerChanges(t *testing.T) {
	ctx := context.Background()
	cases := map[string]func(t *testing.T, dir string){
		"generation advanced without a migration": func(t *testing.T, dir string) {
			put(t, dir, "bindings.json", `{"version":1,"generation":4,"bindings":[{"id":"101","uid":32000,"username":"ada"},{"id":"202","uid":32001,"username":"bea"}]}`)
			put(t, dir, "head.json", `{"version":1,"epoch":1,"generation":4}`)
		},
		"companion without its generation": func(t *testing.T, dir string) {
			put(t, dir, "bindings.json", `{"version":1,"generation":3,"bindings":[{"id":"101","uid":32000,"username":"ada","companion_uid":995},{"id":"202","uid":32001,"username":"bea"}]}`)
		},
		"person's UID changed beside a companion": func(t *testing.T, dir string) {
			put(t, dir, "bindings.json", `{"version":1,"generation":4,"bindings":[{"id":"101","uid":32002,"username":"ada","companion_uid":995},{"id":"202","uid":32001,"username":"bea"}]}`)
			put(t, dir, "head.json", `{"version":1,"epoch":1,"generation":4}`)
		},
		"person renamed": func(t *testing.T, dir string) {
			put(t, dir, "bindings.json", `{"version":1,"generation":3,"bindings":[{"id":"101","uid":32000,"username":"ann"},{"id":"202","uid":32001,"username":"bea"}]}`)
		},
		"person removed": func(t *testing.T, dir string) {
			put(t, dir, "bindings.json", `{"version":1,"generation":4,"bindings":[{"id":"101","uid":32000,"username":"ada"}]}`)
			put(t, dir, "head.json", `{"version":1,"epoch":1,"generation":4}`)
		},
		"person added": func(t *testing.T, dir string) {
			put(t, dir, "bindings.json", `{"version":1,"generation":4,"bindings":[{"id":"101","uid":32000,"username":"ada"},{"id":"202","uid":32001,"username":"bea"},{"id":"303","uid":32002,"username":"cid"}]}`)
			put(t, dir, "head.json", `{"version":1,"epoch":1,"generation":4}`)
		},
		"admission changed": func(t *testing.T, dir string) {
			put(t, dir, "allowlist.json", `{"version":1,"epoch":1,"ids":[{"id":"101"}]}`)
		},
	}
	for name, change := range cases {
		t.Run(name, func(t *testing.T) {
			dir, owner, _, _ := preCompanionBroker(t)
			base, e := captureBrokerBaseline(ctx, dir, owner)
			if e != nil {
				t.Fatal(e)
			}
			change(t, dir)
			if got, e := verifyBrokerPreserved(ctx, dir, owner, base); e == nil {
				t.Fatalf("accepted an undeclared change: %+v", got)
			}
		})
	}
	// A companion already recorded before the upgrade may not change: only
	// subjects the baseline lists without one may gain one.
	dir, owner, w, c := preCompanionBroker(t)
	w.Executor = c
	w.provideCompanions(ctx, "")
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
