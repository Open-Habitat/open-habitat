//go:build linux

package cli

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"testing"

	"github.com/open-habitat/open-habitat/internal/host"
	"github.com/open-habitat/open-habitat/internal/provision"
)

func TestHostOwnerRevoke(t *testing.T) {
	const id = "local:aaaaaaaaaaaaaaaaaaaaaaaaaa"
	for _, tc := range []struct {
		name            string
		args            []string
		uid             int
		local           bool
		failure         error
		want            int
		inspect, mutate int
	}{
		{"apply", []string{id}, 0, true, nil, 0, 0, 1},
		{"preview", []string{id, "--dry-run"}, 0, true, nil, 0, 1, 0},
		{"not root", []string{id}, 1000, true, nil, 2, 0, 0},
		{"github site", []string{id}, 0, false, nil, 1, 0, 0},
		{"bad subject", []string{"42"}, 0, true, nil, 1, 0, 0},
		{"extra flag", []string{id, "--force"}, 0, true, nil, 1, 0, 0},
		{"not owner", []string{id}, 0, true, provision.ErrLinkOwner, 1, 0, 1},
		{"other source", []string{id}, 0, true, provision.ErrOwnerOtherAdmission, 1, 0, 1},
		{"partial failure", []string{id}, 0, true, errors.New("private cause"), 2, 0, 1},
	} {
		t.Run(tc.name, func(t *testing.T) {
			h := setupLinkHost()
			h.euid = tc.uid
			if !tc.local {
				h.source = host.SignInGitHub
			}
			h.install(t)
			priorInspect, priorRevoke := inspectLinkOwner, revokeLocalOwner
			t.Cleanup(func() { inspectLinkOwner, revokeLocalOwner = priorInspect, priorRevoke })
			inspected, mutated := 0, 0
			call := func(target string) (provision.LinkOwner, error) {
				if target != id {
					t.Fatal(target)
				}
				return provision.LinkOwner{Subject: id, Account: "owner"}, tc.failure
			}
			inspectLinkOwner = func(_ context.Context, s string) (provision.LinkOwner, error) { inspected++; return call(s) }
			revokeLocalOwner = func(_ context.Context, s string) (provision.LinkOwner, error) { mutated++; return call(s) }
			var out, errOut bytes.Buffer
			args := append([]string{"host", "owner", "revoke"}, tc.args...)
			args = append(args, "--json")
			code := Run(args, &out, &errOut)
			if code != tc.want || inspected != tc.inspect || mutated != tc.mutate {
				t.Fatalf("code=%d inspect=%d mutate=%d out=%s err=%s", code, inspected, mutated, out.String(), errOut.String())
			}
			if tc.want == 0 {
				if !json.Valid(out.Bytes()) || errOut.Len() != 0 {
					t.Fatal(out.String(), errOut.String())
				}
			} else if out.Len() != 0 || !json.Valid(errOut.Bytes()) {
				t.Fatal(out.String(), errOut.String())
			}
		})
	}
}
