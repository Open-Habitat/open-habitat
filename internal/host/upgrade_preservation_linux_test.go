//go:build linux

package host

import (
	"context"
	"errors"
	"reflect"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/provision"
)

// preservationUpgrade runs the upgrade owner's proof and preservation code
// over a broker that a successor's first start changes after activation.
// The broker comparison itself is provision's (TestUpgradeAcceptsThe
// SuccessorsCompanionMigration runs it on a real pre-companion ledger);
// here the broker answers as provision does for each state.
type preservationBroker struct{ state string }

var preCompanionBaseline = provision.BrokerBaseline{Version: 1, Digest: strings.Repeat("e", 64), WithoutCompanion: []string{"101", "202"}}

func (b *preservationBroker) upgrade(req UpgradeRequest) *nativeUpgrade {
	return &nativeUpgrade{request: req,
		captureBroker: func(context.Context) (provision.BrokerBaseline, error) { return preCompanionBaseline, nil },
		verifyBroker: func(_ context.Context, got provision.BrokerBaseline) ([]provision.BrokerMigration, error) {
			if !reflect.DeepEqual(got, preCompanionBaseline) {
				return nil, provision.ErrBrokerChanged
			}
			switch b.state {
			case "baseline":
				return []provision.BrokerMigration{}, nil
			case "companions":
				return []provision.BrokerMigration{{Name: "companion_uid", Subject: "101"}, {Name: "companion_uid", Subject: "202"}}, nil
			}
			return nil, provision.ErrBrokerChanged
		},
		gatewayDigest: func(string, uint32) (string, error) { return "absent", nil },
	}
}

func preservationDriver(t *testing.T, b *preservationBroker, firstStart string) (upgradeDriver, UpgradeRequest, *[]string) {
	d, req, events, _ := upgradeTestDriver(t)
	var n *nativeUpgrade
	d.prepare = func(ctx context.Context, l *Lock, o Operation) error {
		// Each invocation is a fresh owner process: the proof comes from disk.
		n = b.upgrade(req)
		e := n.prepare(ctx, l, o)
		if e != nil && n.proof.OperationID == "" && (o.Phase == "started" || o.Phase == "quiescing") {
			return nil // no proof yet; prepare's release checks are not under test
		}
		return e
	}
	d.steps = []upgradeStep{
		{"quiescing", func(ctx context.Context, l *Lock, o Operation) error {
			if n.proof.OperationID == "" {
				users := []upgradeUser{{Name: "ada", UID: 32000, GID: 32000, Admitted: true, UserUnits: []string{}}, {Name: "bea", UID: 32001, GID: 32001, Admitted: true, UserUnits: []string{}}}
				if e := n.recordProof(ctx, l, o, users); e != nil {
					return e
				}
			}
			return n.preserved(ctx)
		}},
		{"activating", func(ctx context.Context, _ *Lock, _ Operation) error {
			if e := n.preserved(ctx); e != nil {
				return e
			}
			b.state = firstStart // the successor broker's first start
			return nil
		}},
		{"verifying", func(ctx context.Context, _ *Lock, _ Operation) error { return n.preserved(ctx) }},
		{"verified", func(ctx context.Context, _ *Lock, _ Operation) error { return n.preserved(ctx) }},
	}
	return d, req, events
}

func TestUpgradeWithExistingPeopleCompletesThroughCompanionMigration(t *testing.T) {
	b := &preservationBroker{state: "baseline"}
	d, req, _ := preservationDriver(t, b, "companions")
	r, e := executeUpgrade(context.Background(), req, d)
	if e != nil || r.Outcome != "upgraded" || r.Operation.Status != "completed" {
		t.Fatalf("%+v %v", r, e)
	}
	// A crash after the first start resumes from the durable proof.
	b = &preservationBroker{state: "baseline"}
	d, req, events := preservationDriver(t, b, "companions")
	req.Progress = func(p string) error {
		if p == "verifying" {
			return errors.New("crash after the first start")
		}
		return nil
	}
	if r, e = executeUpgrade(context.Background(), req, d); e == nil || r.EntryClosure != "verified_closed" || b.state != "companions" {
		t.Fatalf("%+v %v %v", r, e, *events)
	}
	req.Progress = nil
	if r, e = executeUpgrade(context.Background(), req, d); e != nil || r.Outcome != "upgraded" {
		t.Fatalf("resume %+v %v", r, e)
	}
}

func TestUpgradeFencesAnUndeclaredBrokerChange(t *testing.T) {
	b := &preservationBroker{state: "baseline"}
	d, req, events := preservationDriver(t, b, "undeclared")
	r, e := executeUpgrade(context.Background(), req, d)
	if !errors.Is(e, ErrRecovery) || r.EntryClosure != "verified_closed" || r.Operation.Phase != "verifying" || (*events)[len(*events)-1] != "fence" {
		t.Fatalf("%+v %v %v", r, e, *events)
	}
	// The same approved plan does not get past it either.
	*events = nil
	if r, e = executeUpgrade(context.Background(), req, d); !errors.Is(e, ErrRecovery) || r.Outcome == "upgraded" || (*events)[len(*events)-1] != "fence" {
		t.Fatalf("re-run %+v %v %v", r, e, *events)
	}
}
