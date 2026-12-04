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
type preservationBroker struct {
	state string
	// gateway answers the gateway state digests; afterStart replaces it at
	// the successor's first start. Both default to absent files.
	gateway, afterStart func(name string) (string, error)
}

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
			case "unreadable":
				return nil, provision.ErrInvalid
			}
			return nil, &provision.BrokerChangedError{Records: []string{"admission", "binding:202"}}
		},
		gatewayDigest: func(name string, _ uint32) (string, error) {
			if b.gateway != nil {
				return b.gateway(name)
			}
			return "absent", nil
		},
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
			if b.afterStart != nil {
				b.gateway = b.afterStart
			}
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
	// The stop names the first differing record, in the result and in the
	// operation record, so the operator need not infer it from the phase.
	want := UpgradeRecovery{Reason: "preservation_mismatch", Record: "broker.admission"}
	if r.Recovery == nil || *r.Recovery != want || r.Operation.RecoveryReason != want.Reason || r.Operation.RecoveryRecord != want.Record {
		t.Fatalf("recovery %+v %+v", r.Recovery, r.Operation)
	}
	if o, e := showOperation(d.journal, r.Operation.ID, d.owner); e != nil || o != *r.Operation {
		t.Fatalf("journal %+v %v", o, e)
	}
	// The same approved plan does not get past it either.
	*events = nil
	if r, e = executeUpgrade(context.Background(), req, d); !errors.Is(e, ErrRecovery) || r.Outcome == "upgraded" || (*events)[len(*events)-1] != "fence" || r.Recovery == nil || *r.Recovery != want {
		t.Fatalf("re-run %+v %v %v", r, e, *events)
	}
}

func TestUpgradePreservationReasonsNameTheRecord(t *testing.T) {
	cases := map[string]struct {
		firstStart string
		gateway    func(name string) (string, error)
		want       UpgradeRecovery
	}{
		"broker unreadable": {firstStart: "unreadable", want: UpgradeRecovery{"preservation_unreadable", "broker"}},
		"gateway file changed": {firstStart: "companions", gateway: func(name string) (string, error) {
			if name == "sessions.json" {
				return "changed", nil
			}
			return "absent", nil
		}, want: UpgradeRecovery{"preservation_mismatch", "gateway.sessions"}},
		"passkeys changed": {firstStart: "companions", gateway: func(name string) (string, error) {
			if name == "local-identities.json" {
				return "changed", nil
			}
			return "absent", nil
		}, want: UpgradeRecovery{"preservation_mismatch", "gateway.local-identities"}},
		"passkeys unreadable": {firstStart: "companions", gateway: func(name string) (string, error) {
			if name == "local-identities.json" {
				return "", ErrTrust
			}
			return "absent", nil
		}, want: UpgradeRecovery{"preservation_unreadable", "gateway.local-identities"}},
		"gateway file unreadable": {firstStart: "companions", gateway: func(name string) (string, error) {
			if name == "administration.json" {
				return "", ErrTrust
			}
			return "absent", nil
		}, want: UpgradeRecovery{"preservation_unreadable", "gateway.administration"}},
	}
	for name, c := range cases {
		t.Run(name, func(t *testing.T) {
			b := &preservationBroker{state: "baseline", afterStart: c.gateway}
			d, req, _ := preservationDriver(t, b, c.firstStart)
			r, e := executeUpgrade(context.Background(), req, d)
			if !errors.Is(e, ErrRecovery) || r.Recovery == nil || *r.Recovery != c.want || r.Operation.RecoveryReason != c.want.Reason || r.Operation.RecoveryRecord != c.want.Record {
				t.Fatalf("%+v %+v %v", r.Recovery, r.Operation, e)
			}
			if o, err := showOperation(d.journal, r.Operation.ID, d.owner); err != nil || o != *r.Operation {
				t.Fatalf("durable recovery %+v %v", o, err)
			}
			if r, e = executeUpgrade(context.Background(), req, d); !errors.Is(e, ErrRecovery) || r.Recovery == nil || *r.Recovery != c.want {
				t.Fatalf("fresh owner retry %+v %v", r, e)
			}
		})
	}
}

func TestUpgradePreservesExistingPasskeysAndDetectsLoss(t *testing.T) {
	for _, lost := range []bool{false, true} {
		t.Run(map[bool]string{false: "preserved", true: "lost"}[lost], func(t *testing.T) {
			b := &preservationBroker{state: "baseline", gateway: func(name string) (string, error) {
				if name == "local-identities.json" {
					return strings.Repeat("a", 64), nil
				}
				return "absent", nil
			}}
			if lost {
				b.afterStart = func(string) (string, error) { return "absent", nil }
			}
			d, req, _ := preservationDriver(t, b, "companions")
			r, err := executeUpgrade(context.Background(), req, d)
			if lost {
				want := UpgradeRecovery{"preservation_mismatch", "gateway.local-identities"}
				if !errors.Is(err, ErrRecovery) || r.Recovery == nil || *r.Recovery != want || r.EntryClosure != "verified_closed" {
					t.Fatalf("lost passkeys %+v %v", r, err)
				}
			} else if err != nil || r.Outcome != "upgraded" {
				t.Fatalf("unchanged passkeys %+v %v", r, err)
			}
		})
	}
}
