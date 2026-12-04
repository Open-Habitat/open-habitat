//go:build linux

package provision

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"testing"
)

func TestRootRevokesAndReplacesLinkOwner(t *testing.T) {
	ctx := context.Background()
	w, h := grantWriter(t)
	if r := redeemSetup(w, mint(t, w, "ops").Secret, localSubject, "owner"); r.Failure != "" {
		t.Fatal(r)
	}
	recovery := mint(t, w, "")
	ledger, _ := os.ReadFile(filepath.Join(w.Dir, "bindings.json"))
	before := storedGrant(t, w)
	preview, err := changeLinkOwner(ctx, w.Dir, w.owner, localSubject, false)
	if err != nil || preview.Account != "owner" || preview.Revoked || storedGrant(t, w) != before {
		t.Fatalf("preview: %+v %v", preview, err)
	}
	if _, err = changeLinkOwner(ctx, w.Dir, w.owner, localSubject, true); err != nil {
		t.Fatal(err)
	}
	after, _ := os.ReadFile(filepath.Join(w.Dir, "bindings.json"))
	if string(ledger) != string(after) {
		t.Fatal("revocation rewrote the binding")
	}
	a := allowState(t, w.Dir)
	if a.admits(localSubject) || !a.revoked(localSubject) || a.owner(ledgerFile{}) != nil {
		t.Fatal(a)
	}
	if r := redeemRecovery(w, recovery.Secret, localSubject); r.Failure == "" {
		t.Fatal("old recovery still works")
	}
	if r := w.Handle(ctx, localRequest("ensure")); r.Route != nil {
		t.Fatal("old passkey can obtain a route")
	}
	h.stopErr = true
	if r := stopRevokedRequest(w); r.Failure == "" {
		t.Fatal("failed listener stop reported success")
	}
	h.stopErr = false
	if r := stopRevokedRequest(w); r.Failure != "" {
		t.Fatal(r)
	}
	replacement := mint(t, w, "ops")
	if replacement.Kind != GrantSetup {
		t.Fatal("next link is not setup")
	}
	if r := redeemSetup(w, replacement.Secret, localSubject2, "next-owner"); r.Failure != "" {
		t.Fatal(r)
	}
	nextRecovery := mint(t, w, "")
	if nextRecovery.Subject != localSubject2 {
		t.Fatal("replacement is not owner")
	}
	if old, err := changeLinkOwner(ctx, w.Dir, w.owner, localSubject, true); err != nil || !old.Revoked {
		t.Fatalf("retry: %+v %v", old, err)
	}
	if r := redeemRecovery(w, nextRecovery.Secret, localSubject2); r.Failure != "" {
		t.Fatal("old retry ended new owner's link", r)
	}
	a, l, err := readState(w.Dir, w.owner)
	if err != nil || !a.admits(localSubject2) || len(l.Bindings) != 2 {
		t.Fatalf("replacement: %+v %+v %v", a, l, err)
	}
}

func TestRootOwnerRefusals(t *testing.T) {
	ctx := context.Background()
	w, _ := grantWriter(t)
	if _, err := changeLinkOwner(ctx, w.Dir, w.owner, localSubject, true); !errors.Is(err, ErrLinkOwner) {
		t.Fatal(err)
	}
	if r := redeemSetup(w, mint(t, w, "").Secret, localSubject, "owner"); r.Failure != "" {
		t.Fatal(r)
	}
	a := allowState(t, w.Dir)
	a.IDs = append(a.IDs, allowed{ID: localSubject})
	put(t, w.Dir, "allowlist.json", string(marshal(a)))
	if _, err := changeLinkOwner(ctx, w.Dir, w.owner, localSubject, true); !errors.Is(err, ErrOwnerOtherAdmission) {
		t.Fatal(err)
	}
	if !allowState(t, w.Dir).linkAdmits(localSubject) {
		t.Fatal("refusal changed admission")
	}
}
