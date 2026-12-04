//go:build linux

package cli

import (
	"errors"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/gateway"
	"github.com/open-habitat/open-habitat/internal/provision"
)

// The gateway learns what became of a sign-in grant only in fixed words.
// The broker's three refusals of a grant and its refusal of a request are
// definite; a reply that did not arrive or says nothing usable leaves a
// redemption's outcome unknown, and no wire text crosses.
func TestGrantReplyMapping(t *testing.T) {
	const owner = "local:aaaaaaaaaaaaaaaaaaaaaaaaaa"
	grant := &provision.GrantReply{Kind: provision.GrantRecovery, Expires: "2026-12-04T09:30:00Z", ID: owner, Username: "owner", Redeemed: true}
	g, name, err := mapGrantReply(provision.Reply{Version: 1, Grant: grant}, nil)
	if err != nil || name != nil || g.Kind != gateway.GrantRecovery || g.Subject != owner || g.Account != "owner" || !g.Redeemed || g.Expires.IsZero() {
		t.Fatalf("recovery grant: %+v %v %v", g, name, err)
	}
	check := &provision.NameCheck{State: provision.NameTaken, Alternatives: []string{"ops-habitat"}}
	g, name, err = mapGrantReply(provision.Reply{Version: 1, Grant: &provision.GrantReply{Kind: provision.GrantSetup, Expires: "2026-12-04T09:30:00Z", Suggested: "ops", Name: check}}, nil)
	if err != nil || name != check || g.Kind != gateway.GrantSetup || g.Suggested != "ops" || g.Subject != "" || g.Redeemed {
		t.Fatalf("setup grant: %+v %v %v", g, name, err)
	}
	for _, tt := range []struct {
		name    string
		reply   provision.Reply
		err     error
		want    error
		definit bool
	}{
		{"no grant's secret", provision.Reply{Version: 1, Failure: provision.GrantInvalid}, nil, gateway.GrantInvalid, true},
		{"expired", provision.Reply{Version: 1, Failure: provision.GrantExpired}, nil, gateway.GrantExpired, true},
		{"used", provision.Reply{Version: 1, Failure: provision.GrantUsed}, nil, gateway.GrantUsed, true},
		{"a refused request", provision.Reply{Version: 1, Failure: provision.Invalid}, nil, gateway.GrantRequest, true},
		{"a taken name", provision.Reply{Version: 1, Failure: provision.NameCollision}, nil, gateway.BrokerNameCollision, false},
		{"a full pool", provision.Reply{Version: 1, Failure: provision.UIDsExhausted}, nil, gateway.BrokerUIDsExhausted, false},
		{"denied", provision.Reply{Version: 1, Failure: provision.Denied}, nil, gateway.BrokerDenied, false},
		{"state unavailable", provision.Reply{Version: 1, Failure: provision.StateUnavailable}, nil, gateway.BrokerStateUnavailable, false},
		{"drift", provision.Reply{Version: 1, Failure: provision.Drift}, nil, gateway.BrokerDrift, false},
		{"an unknown failure", provision.Reply{Version: 1, Failure: "secret wire text"}, nil, gateway.BrokerInvalidReply, false},
		{"no reply", provision.Reply{}, errors.New("secret wire text"), gateway.BrokerTransport, false},
		{"a reply without a grant", provision.Reply{Version: 1}, nil, gateway.BrokerInvalidReply, false},
		{"a grant without a time", provision.Reply{Version: 1, Grant: &provision.GrantReply{Kind: provision.GrantSetup, Expires: "soon"}}, nil, gateway.BrokerInvalidReply, false},
	} {
		_, _, err := mapGrantReply(tt.reply, tt.err)
		var refused gateway.GrantFailure
		if !errors.Is(err, tt.want) || errors.As(err, &refused) != tt.definit || err.Error() == "secret wire text" {
			t.Errorf("%s: %v (%T)", tt.name, err, err)
		}
	}
}

// The gateway keeps an owner setup that has no account for as long as the
// redemption it sent could still commit. What bounds that is the broker's
// grant lifetime and one redemption's budget, which the gateway cannot
// read; this is where the two packages meet.
func TestSetupGraceCoversAGrantsLife(t *testing.T) {
	if gateway.SetupGrace < provision.GrantLifetime+2*time.Minute {
		t.Fatalf("the gateway drops a pending setup after %v; a grant lives %v and a redemption sent in its last moment may take two minutes more", gateway.SetupGrace, provision.GrantLifetime)
	}
}
