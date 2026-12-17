//go:build linux

package host

import (
	"context"
	"errors"
	"fmt"
	"os"
	"strings"
	"testing"
	"unsafe"

	"github.com/open-habitat/open-habitat/internal/provision"
	"golang.org/x/sys/unix"
)

func TestMetadataChecksSeparatePolicyAndKernelEvidence(t *testing.T) {
	const (
		person  = "user-32000.slice"
		daemon  = "open-habitat-daemon@person.service"
		manager = "user@32000.service"
		session = "session-7.scope"
		policy  = "DropInPaths=/etc/systemd/system/user-32000.slice.d/budget.conf /etc/systemd/system/user-32000.slice.d/open-habitat-metadata.conf\n" +
			"IPAddressDeny=169.254.169.254/32 fd00:ec2::254/128 fd20:ce::254/128\n"
	)
	for _, tc := range []struct {
		name, modified, allow, last, status string
		queryErr                            error
		missing, notLoaded, noAttach        bool
	}{
		{name: "not installed", missing: true, last: "metadata_policy_not_installed", status: "fail"},
		{name: "installed not loaded", notLoaded: true, last: "metadata_policy_installed_not_loaded", status: "fail"},
		{name: "loaded but no attachment", noAttach: true, last: "metadata_bpf_attachment_missing", status: "fail"},
		{name: "attached is not packet proof", last: "metadata_bpf_attached_traffic_unverified", status: "pass"},
		{name: "unsupported", queryErr: unix.EOPNOTSUPP, last: "metadata_cgroup_bpf_unsupported", status: "fail"},
		{name: "cannot observe", queryErr: unix.EPERM, last: "metadata_bpf_attachment_unverified", status: "unavailable"},
		{name: "root allow", modified: "-.slice", allow: "0.0.0.0/0 ::/0", last: "metadata_policy_loaded_allow_overrides_deny", status: "fail"},
		{name: "parent allow", modified: "user.slice", allow: "169.254.0.0/16", last: "metadata_policy_loaded_allow_overrides_deny", status: "fail"},
		{name: "slice allow", modified: person, allow: "fd00::/8", last: "metadata_policy_loaded_allow_overrides_deny", status: "fail"},
		{name: "daemon allow", modified: daemon, allow: "fd00:ec2::254", last: "metadata_policy_loaded_allow_overrides_deny", status: "fail"},
		{name: "manager allow", modified: manager, allow: "fd20:ce::/64", last: "metadata_policy_loaded_allow_overrides_deny", status: "fail"},
		{name: "session allow", modified: session, allow: "any", last: "metadata_policy_loaded_allow_overrides_deny", status: "fail"},
		{name: "unrelated allow", modified: manager, allow: "169.254.169.253/32 127.0.0.0/8 ::1/128", last: "metadata_bpf_attached_traffic_unverified", status: "pass"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var queried []string
			ctl := func(args ...string) ([]byte, error) {
				if args[0] == "list-units" {
					return []byte(session + " loaded active running session\nsession-8.scope loaded active running session\n"), nil
				}
				if args[0] != "show" {
					return nil, errors.New("unexpected manager query")
				}
				var b strings.Builder
				for _, unit := range args[5:] {
					fmt.Fprintf(&b, "Id=%s\n", unit)
					switch unit {
					case person:
						if !tc.notLoaded {
							b.WriteString(policy)
						}
					case daemon, manager, session:
						fmt.Fprintf(&b, "Slice=%s\nControlGroup=/user.slice/%s/%s\n", person, person, unit)
					case "session-8.scope":
						b.WriteString("Slice=user-3000.slice\nIPAddressAllow=any\n")
					}
					if unit == tc.modified {
						fmt.Fprintf(&b, "IPAddressAllow=%s\n", tc.allow)
					}
					b.WriteByte('\n')
				}
				return []byte(b.String()), nil
			}
			state := provision.InstallationState{BoundUIDs: map[string]uint32{"123": 32000}, BoundAccounts: map[string]string{"123": "person"}}
			got := metadataChecks(state, ctl, func(uint32) bool { return !tc.missing }, func(group string) (bool, error) {
				queried = append(queried, group)
				return !tc.noAttach, tc.queryErr
			})
			last := got[len(got)-1]
			if last.Reason != tc.last || last.Status != tc.status {
				t.Fatalf("got %v, want %s %s", got, tc.status, tc.last)
			}
			if tc.status == "pass" && len(queried) != 4 {
				t.Errorf("wanted kernel queries for support and all three leaf paths, got %v", queried)
			}
		})
	}
}

func TestMetadataDNSCheck(t *testing.T) {
	for _, tc := range []struct{ resolv, upstream, want string }{
		{"nameserver 169.254.169.254\n", "", "metadata_dns_direct_upstream"},
		{"nameserver fd20:00ce:0:0::254\n", "", "metadata_dns_direct_upstream"},
		{"nameserver 127.0.0.53\n", "nameserver 169.254.169.254\n", "metadata_dns_stub_configured"},
		{"nameserver 192.0.2.1\n", "nameserver 169.254.169.254\n", "metadata_dns_stub_required"},
		{"nameserver 169.254.169.253\n", "", "metadata_dns_upstream_not_observed"},
	} {
		if got := metadataDNSCheck(tc.resolv, tc.upstream); got.Reason != tc.want {
			t.Errorf("%q, %q: got %v, want %s", tc.resolv, tc.upstream, got, tc.want)
		}
	}
}

func TestBPFQueryAttributeHasRoomForKernelOutput(t *testing.T) {
	var attr bpfQueryAttr
	if unsafe.Offsetof(attr.count) != 24 || unsafe.Offsetof(attr.revision) != 56 || unsafe.Sizeof(attr) < 64 {
		t.Fatal("BPF query attribute cannot hold the kernel's count and revision")
	}
}

func TestMetadataBPFLive(t *testing.T) {
	want := os.Getenv("OH_METADATA_VM_REPORT")
	if want == "" {
		t.Skip("disposable systemd VM only")
	}
	state := provision.InstallationState{BoundUIDs: map[string]uint32{"123": 32000}, BoundAccounts: map[string]string{"123": "metadata-test"}}
	ctx := context.Background()
	got := metadataChecks(state, func(args ...string) ([]byte, error) {
		return nativeCommand(ctx, "/usr/bin/systemctl", args...)
	}, provision.MetadataSliceInstalled, queryMetadataBPF)
	if last := got[len(got)-1]; last.Reason != want {
		t.Fatalf("got %v, want %s", got, want)
	}
}
