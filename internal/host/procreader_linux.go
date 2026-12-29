package host

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"slices"
	"strconv"
	"strings"

	policy "github.com/open-habitat/open-habitat"
	"github.com/open-habitat/open-habitat/internal/procreader"
	"github.com/open-habitat/open-habitat/internal/udssecure"
	"golang.org/x/sys/unix"
)

const (
	censusService     = "open-habitat-procreader.service"
	censusSocket      = "open-habitat-procreader.socket"
	censusAccountPath = "/etc/sysusers.d/open-habitat-procreader.conf"
)

func censusPolicies(gid string) []policyFile {
	return []policyFile{
		{censusAccountPath, policy.ProcReaderAccount},
		{unitDir + "/" + censusService, strings.ReplaceAll(policy.ProcReaderService, "@PROC_GID@", gid)},
		{unitDir + "/" + censusSocket, policy.ProcReaderSocket},
	}
}

// Do not adopt a same-named foreign service or remove one on opt-out. The
// optional units are separate from base preparation: opting in/out does not
// need to remount proc or restart logind and polkit.
func censusPolicyPath(path string) bool {
	return path == censusAccountPath || path == unitDir+"/"+censusService || path == unitDir+"/"+censusSocket
}

// Archive even dormant templates. One generation can be applied again with
// a new optional setting without changing its release digest.
func generationUnitPolicies(ctx context.Context, s Site) ([]policyFile, error) {
	ps, err := nativePreparePolicies(ctx, s)
	if err != nil {
		return nil, err
	}
	gid, err := procGroup(ctx)
	if err != nil || gid == "absent" {
		return nil, ErrUnitPolicy
	}
	return append(append(ps, applyUnitPolicies(s)...), censusPolicies(gid)...), nil
}

func existingCensusPolicies(ctx context.Context, predecessor ...policyFile) ([]policyFile, []policyFile, error) {
	gid, err := procGroup(ctx)
	if err != nil {
		return nil, nil, err
	}
	want := censusPolicies(gid)
	var present []policyFile
	for _, p := range want {
		got, err := policyBytes("/", p, 0)
		if errors.Is(err, os.ErrNotExist) {
			continue
		}
		if err != nil || got.Mode != 0644 || gid == "absent" || !recognizedCensusBytes(p, got.Content, predecessor) {
			return nil, nil, ErrUnitPolicy
		}
		present = append(present, policyFile{Path: p.Path, Content: got.Content})
	}
	return want, present, nil
}

func recognizedCensusBytes(want policyFile, got string, predecessor []policyFile) bool {
	return got == want.Content || slices.ContainsFunc(predecessor, func(p policyFile) bool { return p.Path == want.Path && p.Content == got })
}

func censusBeforeReload(ctx context.Context, s Site, predecessor []policyFile) error {
	want, present, err := existingCensusPolicies(ctx, predecessor...)
	if err != nil {
		return err
	}
	if err := stopCensusUnits(ctx, present); err != nil {
		return err
	}
	if s.ServerCensus {
		gid, err := procGroup(ctx)
		if err != nil || gid == "absent" {
			return ErrUnitPolicy
		}
		if err := installPolicy("/", want[0], 0); err != nil {
			return err
		}
		if _, err := nativeCommand(ctx, "/usr/bin/systemd-sysusers", censusAccountPath); err != nil {
			return err
		}
		if err := censusAccountSafe(ctx, s); err != nil {
			return err
		}
		for _, p := range want[1:] {
			if err := installPolicy("/", p, 0); err != nil {
				return err
			}
		}
		return nil
	}
	if slices.ContainsFunc(present, func(p policyFile) bool { return filepath.Base(p.Path) == censusSocket }) {
		if _, err := nativeCommand(ctx, "/usr/bin/systemctl", "disable", censusSocket); err != nil {
			return err
		}
	}
	for _, p := range present {
		dir, err := openDir(filepath.Dir(p.Path), 0, false)
		if err != nil {
			return err
		}
		err = unix.Unlinkat(dir, filepath.Base(p.Path), 0)
		if err == nil {
			err = unix.Fsync(dir)
		}
		unix.Close(dir)
		if err != nil {
			return err
		}
	}
	// Keep the unused, non-login system UID reserved; removal must not make it
	// available to a subsequently created account.
	return nil
}

func stopCensusUnits(ctx context.Context, installed []policyFile) error {
	args := []string{"stop"}
	for _, unit := range []string{censusSocket, censusService} {
		if slices.ContainsFunc(installed, func(p policyFile) bool { return filepath.Base(p.Path) == unit }) {
			args = append(args, unit)
		}
	}
	if len(args) == 1 {
		return nil
	}
	_, err := nativeCommand(ctx, "/usr/bin/systemctl", args...)
	return err
}

func censusAccountSafe(ctx context.Context, s Site) error {
	passwd, absent, err := readProcNSS(ctx, 4096, "passwd", procreader.Account)
	if err != nil || absent {
		return ErrUnitPolicy
	}
	group, absent, err := readProcNSS(ctx, 4096, "group", procreader.Account)
	if err != nil || absent {
		return ErrUnitPolicy
	}
	p := strings.Split(strings.TrimSuffix(string(passwd), "\n"), ":")
	g := strings.Split(strings.TrimSuffix(string(group), "\n"), ":")
	if len(p) != 7 || len(g) != 4 || p[0] != procreader.Account || g[0] != procreader.Account || p[3] != g[2] || g[3] != "" || p[5] != "/nonexistent" || p[6] != "/usr/sbin/nologin" {
		return ErrUnitPolicy
	}
	uid, eu := strconv.ParseUint(p[2], 10, 32)
	gid, eg := strconv.ParseUint(p[3], 10, 32)
	if eu != nil || eg != nil || uid == 0 || gid == 0 || uid >= 1000 || gid >= 1000 || uid == uint64(s.Gateway.UID) || gid == uint64(s.Gateway.GID) || uid >= uint64(s.Identities.UIDMin) && uid <= uint64(s.Identities.UIDMax) {
		return ErrUnitPolicy
	}
	for _, check := range []struct {
		db, number string
		record     []byte
	}{{"passwd", p[2], passwd}, {"group", p[3], group}} {
		b, absent, err := readProcNSS(ctx, 1<<20, check.db)
		if err != nil || absent || !uniqueReaderAccountID(b, check.record, check.number) {
			return ErrUnitPolicy
		}
	}
	return nil
}

// A lookup by number can stop at the right name even if a second account
// shares the ID. The reader needs a dedicated identity, not just the first
// result in NSS order.
func uniqueReaderAccountID(all, record []byte, number string) bool {
	id, err := strconv.ParseUint(number, 10, 32)
	if err != nil {
		return false
	}
	match := false
	for _, line := range strings.Split(strings.TrimSuffix(string(all), "\n"), "\n") {
		fields := strings.SplitN(line, ":", 4)
		if len(fields) != 4 {
			return false
		}
		n, err := strconv.ParseUint(fields[2], 10, 32)
		if err != nil {
			return false
		}
		if n != id {
			continue
		}
		if match || line != strings.TrimSuffix(string(record), "\n") {
			return false
		}
		match = true
	}
	return match
}

func verifyCensusPolicies(ctx context.Context, s Site) ([]policyFile, error) {
	want, present, err := existingCensusPolicies(ctx)
	if err != nil {
		return nil, err
	}
	if s.ServerCensus {
		if len(present) != len(want) {
			return nil, ErrUnitPolicy
		}
		if err := censusAccountSafe(ctx, s); err != nil {
			return nil, err
		}
		return want, nil
	}
	if len(present) != 0 {
		return nil, ErrUnitPolicy
	}
	for _, unit := range []string{censusSocket, censusService} {
		out, err := nativeCommand(ctx, "/usr/bin/systemctl", "show", "--value", "--property=LoadState", unit)
		if err != nil || strings.TrimSpace(string(out)) != "not-found" {
			return nil, ErrUnitPolicy
		}
	}
	if _, err := os.Lstat(procreader.Socket); !errors.Is(err, os.ErrNotExist) {
		return nil, ErrUnitPolicy
	}
	return nil, nil
}

func doctorCensus(ctx context.Context, s Site) Finding {
	policies, err := verifyCensusPolicies(ctx, s)
	if err != nil {
		return Finding{Outcome: "advisory", Condition: "census_policy_not_converged", Scope: "optional process reader", Effect: "The process reader configuration does not match the operator's declaration. Do not rely on the all-programs table.", FixSuggestion: "/usr/bin/systemctl status " + censusSocket + " " + censusService}
	}
	if !s.ServerCensus {
		return Finding{}
	}
	for _, p := range policies[1:] {
		out, err := nativeCommand(ctx, "/usr/bin/systemctl", "show", "--property=FragmentPath,DropInPaths", filepath.Base(p.Path))
		if err != nil || !unitFragmentMatches(out, p.Path) {
			return Finding{Outcome: "advisory", Condition: "census_effective_unit_unverified", Scope: "optional process reader", Effect: "The effective process reader units do not match the installed policy.", FixSuggestion: "/usr/bin/systemctl cat " + censusSocket + " " + censusService}
		}
	}
	_, failed := nativeCommand(ctx, "/usr/bin/systemctl", "is-failed", "--quiet", censusService)
	if failed == nil || !censusListenerReady(ctx, s) {
		return Finding{Outcome: "advisory", Condition: "census_listener_unavailable", Scope: "optional process reader", Effect: "The all-programs table is unavailable. The rest of the site does not use this reader.", FixSuggestion: "/usr/bin/systemctl status " + censusSocket + " " + censusService}
	}
	return Finding{}
}

func censusListenerReady(ctx context.Context, s Site) bool {
	if !s.ServerCensus {
		return true
	}
	if udssecure.ProcReader(int(s.Gateway.GID)) != nil {
		return false
	}
	_, err := nativeCommand(ctx, "/usr/bin/systemctl", "is-active", "--quiet", censusSocket)
	return err == nil
}
