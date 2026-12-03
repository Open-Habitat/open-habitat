package cli

import (
	"errors"
	"testing"

	"github.com/open-habitat/open-habitat/internal/gateway"
	"github.com/open-habitat/open-habitat/internal/provision"
)

func TestMapBrokerReply(t *testing.T) {
	for _, tc := range []struct {
		name        string
		reply       provision.Reply
		err         error
		want        gateway.BrokerFailure
		unavailable bool
	}{
		{"transport", provision.Reply{}, errors.New("private transport details"), gateway.BrokerTransport, true},
		{"state", provision.Reply{Failure: provision.StateUnavailable}, nil, gateway.BrokerStateUnavailable, true},
		{"denied", provision.Reply{Failure: provision.Denied}, nil, gateway.BrokerDenied, false},
		{"name", provision.Reply{Failure: provision.NameCollision}, nil, gateway.BrokerNameCollision, false},
		{"uids", provision.Reply{Failure: provision.UIDsExhausted}, nil, gateway.BrokerUIDsExhausted, false},
		{"drift", provision.Reply{Failure: provision.Drift}, nil, gateway.BrokerDrift, false},
		{"invalid", provision.Reply{Failure: provision.Invalid}, nil, gateway.BrokerInvalidReply, false},
		{"missing route", provision.Reply{}, nil, gateway.BrokerInvalidReply, false},
		{"unknown", provision.Reply{Failure: provision.Failure("private reply text")}, nil, gateway.BrokerInvalidReply, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			_, err := mapBrokerReply(tc.reply, tc.err)
			if err != tc.want || errors.Is(err, gateway.ErrBrokerUnavailable) != tc.unavailable || err.Error() == "private transport details" || err.Error() == "private reply text" {
				t.Fatalf("classification: %v", err)
			}
		})
	}
	// A named collision keeps its class for every caller and carries the
	// account name for the operator's journal.
	_, err := mapBrokerReply(provision.Reply{Failure: provision.NameCollision, Name: "carol"}, nil)
	var collision gateway.BrokerCollision
	if !errors.Is(err, gateway.BrokerNameCollision) || !errors.As(err, &collision) || collision.Name != "carol" || errors.Is(err, gateway.ErrBrokerUnavailable) {
		t.Fatalf("named collision: %v", err)
	}
	route, err := mapBrokerReply(provision.Reply{Route: &provision.Route{UID: 1001, Username: "synthetic", Socket: "/private"}, Generation: 2, Epoch: 1}, nil)
	if err != nil || route.Route.UID != 1001 || route.Generation != 2 || route.Epoch != 1 {
		t.Fatalf("valid reply: %+v %v", route, err)
	}
}
