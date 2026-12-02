//go:build linux

package host

import (
	"context"
	"errors"
	"os"
	"strings"
	"testing"
)

// crashAt leaves an operation running at phase, entry closed.
func crashAt(t *testing.T, d upgradeDriver, req UpgradeRequest, phase string) UpgradeResult {
	t.Helper()
	req.Progress = func(p string) error {
		if p == phase {
			return errors.New("crash boundary")
		}
		return nil
	}
	r, e := executeUpgrade(context.Background(), req, d)
	if e == nil || errors.Is(e, ErrRecovery) || r.Operation == nil || r.Operation.Phase != phase {
		t.Fatalf("%+v %v", r, e)
	}
	return r
}

func TestUpgradeRecoveryReasonsTellTheCausesApart(t *testing.T) {
	t.Run("inputs changed", func(t *testing.T) {
		d, req, _, _ := upgradeTestDriver(t)
		crashAt(t, d, req, "activating")
		before, _ := os.ReadFile(d.journal + "/active.json")
		d.binding = func(context.Context, string) (string, error) { return strings.Repeat("9", 64), nil }
		r, e := executeUpgrade(context.Background(), req, d)
		if !errors.Is(e, ErrRecovery) || r.Recovery == nil || *r.Recovery != (UpgradeRecovery{Reason: "inputs_changed"}) {
			t.Fatalf("%+v %v", r.Recovery, e)
		}
		// Refused before the operation is adopted: its record is untouched.
		if after, _ := os.ReadFile(d.journal + "/active.json"); string(after) != string(before) {
			t.Fatal("rewrote the operation of a refused resume")
		}
	})
	t.Run("plan mismatch", func(t *testing.T) {
		d, req, _, _ := upgradeTestDriver(t)
		crashAt(t, d, req, "verifying")
		l, e := openOperationLock(context.Background(), d.journal, d.owner, d.now)
		if e != nil {
			t.Fatal(e)
		}
		_, _, e = l.resumeUpgrade(strings.Repeat("b", 64), strings.Repeat("f", 64))
		l.Close()
		if r, ok := RecoveryOf(e); !ok || r.Reason != "plan_mismatch" {
			t.Fatalf("%+v %v", r, e)
		}
	})
	t.Run("publication split", func(t *testing.T) {
		d, req, _, _ := upgradeTestDriver(t)
		crashAt(t, d, req, "quiescing")
		b, e := os.ReadFile(d.journal + "/active.json")
		if e != nil {
			t.Fatal(e)
		}
		if e = os.WriteFile(d.journal+"/active.json.next", b, 0600); e != nil {
			t.Fatal(e)
		}
		r, e := executeUpgrade(context.Background(), req, d)
		if !errors.Is(e, ErrRecovery) || r.Recovery == nil || r.Recovery.Reason != "publication_split" {
			t.Fatalf("%+v %v", r.Recovery, e)
		}
	})
	t.Run("acceptance incomplete is recorded and cleared by a later advance", func(t *testing.T) {
		d, req, _, _ := upgradeTestDriver(t)
		accepted := false
		d.verifyComplete = func(context.Context, *Lock, Operation) (bool, error) { return accepted, nil }
		r, e := executeUpgrade(context.Background(), req, d)
		want := UpgradeRecovery{Reason: "acceptance_incomplete"}
		if !errors.Is(e, ErrRecovery) || r.Recovery == nil || *r.Recovery != want || r.EntryClosure != "verified_closed" {
			t.Fatalf("%+v %v", r, e)
		}
		o, e := showOperation(d.journal, r.Operation.ID, d.owner)
		if e != nil || o.RecoveryReason != want.Reason || o.Phase != "verified" || o.Status != "running" {
			t.Fatalf("journal %+v %v", o, e)
		}
		// The recorded reason authorizes nothing: the same approval resumes
		// only once acceptance holds, and completion clears the reason.
		accepted = true
		r, e = executeUpgrade(context.Background(), req, d)
		if e != nil || r.Outcome != "upgraded" || r.Recovery != nil || r.Operation.RecoveryReason != "" {
			t.Fatalf("resume %+v %v", r, e)
		}
	})
}

func TestRecoveryRecordValidation(t *testing.T) {
	for _, r := range []UpgradeRecovery{{}, {"plan_mismatch", ""}, {"preservation_mismatch", "broker.binding:101"}, {"preservation_unreadable", "gateway.sessions"}, {"preservation_mismatch", "broker"}} {
		if !validRecovery(r) {
			t.Fatal("refused", r)
		}
	}
	for _, r := range []UpgradeRecovery{{"made_up", ""}, {"plan_mismatch", "broker"}, {"preservation_mismatch", ""}, {"preservation_mismatch", "broker.binding:../x"}, {"", "broker"}} {
		if validRecovery(r) {
			t.Fatal("accepted", r)
		}
	}
	// Only an upgrade's record may carry one.
	o := Operation{SchemaVersion: 1, ID: strings.Repeat("1", 32), Kind: "apply", PlanID: strings.Repeat("a", 64), Phase: "started", Status: "running", Seq: 1, StartedAt: "2026-01-01T00:00:00Z", UpdatedAt: "2026-01-01T00:00:00Z", Target: Release{"1.0.0", strings.Repeat("c", 64)}}
	if !o.valid() {
		t.Fatal("fixture invalid")
	}
	o.RecoveryReason = "plan_mismatch"
	if o.valid() {
		t.Fatal("apply record carried an upgrade recovery reason")
	}
}

// An operation begun but never quiescing has closed nothing; resuming it,
// even immediately and without a countdown, refuses over a removal under
// way just as a fresh start does.
func TestUpgradeResumedBeforeTheStopRefusesARemovalUnderWay(t *testing.T) {
	d, req, events, _ := upgradeTestDriver(t)
	req.Immediate = true
	prepare := d.prepare
	d.prepare = func(context.Context, *Lock, Operation) error { return errors.New("failed before the stop") }
	r, e := executeUpgrade(context.Background(), req, d)
	if e == nil || r.Operation == nil || r.Operation.Phase != "started" || len(*events) != 1 {
		t.Fatalf("%+v %v %v", r, e, *events)
	}
	d.prepare = prepare
	removing := true
	d.removing = func(context.Context) (bool, error) { return removing, nil }
	*events = nil
	r, e = executeUpgrade(context.Background(), req, d)
	if !errors.Is(e, ErrRemovalUnderWay) || r.EntryClosure != "" || len(*events) != 0 || r.Operation.Phase != "started" {
		t.Fatalf("%+v %v %v", r, e, *events)
	}
	removing = false
	if r, e = executeUpgrade(context.Background(), req, d); e != nil || r.Outcome != "upgraded" {
		t.Fatalf("after the removal %+v %v", r, e)
	}
}
