//go:build linux

package provision

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
)

func TestMetadataSliceLifecycle(t *testing.T) {
	base, owner := sliceFixture(t)
	const uid = 32000
	dir := filepath.Join(base, metadataSliceDir(uid))
	if err := os.Mkdir(dir, 0755); err != nil {
		t.Fatal(err)
	}
	operator := filepath.Join(dir, "budget.conf")
	const budget = "[Slice]\nMemoryMax=1G\n"
	if err := os.WriteFile(operator, []byte(budget), 0644); err != nil {
		t.Fatal(err)
	}
	file := filepath.Join(dir, metadataSliceFile)
	if err := os.WriteFile(filepath.Join(dir, "."+metadataSliceFile+".next"), []byte("[Sl"), 0600); err != nil {
		t.Fatal(err)
	}
	if changed, err := ensureMetadataSliceAt(base, owner, uid); !changed || err != nil {
		t.Fatal(changed, err)
	}
	const want = "[Slice]\nIPAddressDeny=169.254.169.254/32 fd00:ec2::254/128 fd20:ce::254/128\n"
	if b, err := os.ReadFile(file); string(b) != want || err != nil {
		t.Fatalf("policy: %q, %v", b, err)
	}
	if st, err := os.Stat(file); err != nil || st.Mode().Perm() != 0644 {
		t.Fatal(st, err)
	}
	if changed, err := ensureMetadataSliceAt(base, owner, uid); changed || err != nil {
		t.Fatal(changed, err)
	}
	var reloads int
	e := &LinuxHostExecutor{GatewayUID: 31000, GatewayGID: 31000, run: func(_ context.Context, path string, args ...string) ([]byte, error) {
		if path != systemctl || !slices.Equal(args, []string{"daemon-reload"}) {
			t.Fatal(path, args)
		}
		if _, err := os.Lstat(file); !os.IsNotExist(err) {
			t.Fatalf("reload before unlink: %v", err)
		}
		reloads++
		if reloads == 1 {
			return nil, errors.New("interrupted reload")
		}
		return nil, nil
	}}
	ctx := context.Background()
	if err := e.removeMetadataPolicyAt(ctx, base, owner, uid); err == nil {
		t.Fatal("allowed removal to finish before reload")
	}
	if err := e.removeMetadataPolicyAt(ctx, base, owner, uid); err != nil || reloads != 2 {
		t.Fatal("did not reconcile missing file on retry", reloads, err)
	}
	if b, err := os.ReadFile(operator); string(b) != budget || err != nil {
		t.Fatal("changed an operator's file", err)
	}
	if err := os.Symlink(operator, file); err != nil {
		t.Fatal(err)
	}
	if _, err := ensureMetadataSliceAt(base, owner, uid); err == nil {
		t.Fatal("accepted linked policy")
	}
	if err := removeMetadataSliceAt(base, owner, uid); err == nil {
		t.Fatal("removed linked policy")
	}
}

func TestBothSlicePoliciesReconciledAfterInterruptedReload(t *testing.T) {
	base, owner := sliceFixture(t)
	i := ExecutorIdentity{username: "person", uid: 32000}
	if _, err := ensureDaemonSliceAt(base, owner, i.username, i.uid); err != nil {
		t.Fatal(err)
	}
	if _, err := ensureMetadataSliceAt(base, owner, i.uid); err != nil {
		t.Fatal(err)
	}
	const daemon = "Slice=user-32000.slice\nDropInPaths=/etc/systemd/system/open-habitat-daemon@person.service.d/open-habitat-slice.conf\n"
	const policy = "DropInPaths=/etc/systemd/system/user-32000.slice.d/another.conf /etc/systemd/system/user-32000.slice.d/open-habitat-metadata.conf\n" +
		"IPAddressDeny=fd20:ce::254/128 169.254.169.254/32 fd00:ec2::254/128\n"
	for _, tc := range []struct {
		daemon, metadata   string
		wantReload, masked bool
	}{
		{daemon, policy, false, false},
		{daemon, strings.Replace(policy, "169.254.169.254/32", "169.254.0.0/16", 1), false, false},
		{"", policy, true, false},
		{daemon, "", true, false},
		{daemon, "DropInPaths=/etc/systemd/system/user-32000.slice.d/open-habitat-metadata.conf\nIPAddressDeny=169.254.169.254/32\n", true, false},
		{daemon, "", true, true},
	} {
		var reloaded bool
		e := &LinuxHostExecutor{GatewayUID: 31000, GatewayGID: 31000, run: func(_ context.Context, path string, args ...string) ([]byte, error) {
			if path != systemctl {
				t.Fatal(path)
			}
			switch args[0] {
			case "daemon-reload":
				reloaded = true
			case "show":
				switch args[1] {
				case "open-habitat-daemon@person.service":
					return []byte(tc.daemon), nil
				case "user-32000.slice":
					if reloaded && !tc.masked {
						return []byte(policy), nil
					}
					return []byte(tc.metadata), nil
				}
				fallthrough
			default:
				t.Fatal(args)
			}
			return nil, nil
		}}
		if err := e.ensurePersonSlicesAt(context.Background(), base, owner, i, true); (err != nil) != tc.masked || reloaded != tc.wantReload {
			t.Fatalf("reloaded=%v, want %v; masked=%v: %v", reloaded, tc.wantReload, tc.masked, err)
		}
	}
}

// This invokes the real broker writer/reloader, but the traffic fixture is
// deliberately only run in a disposable VM (test/vm/test-metadata-systemd.sh).
func TestMetadataSliceVM(t *testing.T) {
	action := os.Getenv("OH_METADATA_VM_ACTION")
	if action == "" {
		t.Skip("disposable systemd VM only")
	}
	if os.Geteuid() != 0 {
		t.Fatal("VM test must run as root")
	}
	i := ExecutorIdentity{username: "metadata-test", uid: 32000}
	e := &LinuxHostExecutor{GatewayUID: 31000, GatewayGID: 31000, run: linuxCommand}
	ctx := context.Background()
	if present, err := e.accountPresent(ctx, i); !present || err != nil {
		t.Fatalf("disposable fixture account is absent or mismatched: %v", err)
	}
	switch action {
	case "install":
		if err := e.ensureDaemonSlice(ctx, i); err != nil {
			t.Fatal(err)
		}
		b, err := e.command(ctx, systemctl, "show", daemonSlice(i.uid), "--property=IPAddressDeny,DropInPaths", "--no-pager")
		if err != nil || !MetadataSliceShown(b, i.uid) {
			t.Fatalf("metadata policy not loaded: %q, %v", b, err)
		}
	case "remove":
		if err := e.removeMetadataPolicyAt(ctx, unitBase, 0, i.uid); err != nil {
			t.Fatal(err)
		}
	default:
		t.Fatal("unknown VM action")
	}
}
