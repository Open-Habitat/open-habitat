//go:build linux

package host

import (
	"errors"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/provision"
)

func TestBindingWarningsNameEachUnverifiedAccount(t *testing.T) {
	got := bindingWarnings([]provision.UnverifiedBinding{{Username: "dana", Stage: "home_policy"}, {Username: "erin", Stage: "acl_policy"}}, nil)
	if len(got) != 2 || got[0].Code != "binding_unverified" || got[1].Code != "binding_unverified" {
		t.Fatalf("%+v", got)
	}
	if !strings.Contains(got[0].Message, "dana") || !strings.Contains(got[0].FixSuggestion, "chmod 0700 /home/dana") {
		t.Fatalf("%+v", got[0])
	}
	if !strings.Contains(got[1].Message, "erin") || !strings.Contains(got[1].Message, "acl_policy") {
		t.Fatalf("%+v", got[1])
	}
	if got := bindingWarnings([]provision.UnverifiedBinding{{Username: "fay", Stage: "runtime_absent"}}, nil); len(got) != 1 || !strings.Contains(got[0].Message, "fay") || !strings.Contains(got[0].FixSuggestion, "restart open-habitat-broker.service") {
		t.Fatalf("%+v", got)
	}
	if got := bindingWarnings([]provision.UnverifiedBinding{}, nil); len(got) != 0 {
		t.Fatalf("%+v", got)
	}
	if got := bindingWarnings(nil, errors.New("synthetic")); len(got) != 1 || got[0].Code != "binding_verification_unavailable" {
		t.Fatalf("%+v", got)
	}
}
