//go:build linux

package provision

import (
	"context"
	"os"
	"path/filepath"

	"golang.org/x/sys/unix"
)

// UnverifiedBinding is a committed account that broker startup would leave
// out, with the fixed stage that refused it.
type UnverifiedBinding struct {
	Username string
	Stage    string
}

// UnverifiedBindings reports, for the root operator, the committed accounts
// whose own state does not verify the way broker startup checks it. Those
// people cannot sign in until their state is repaired; everyone else can.
// It only reads: a missing runtime directory, which startup rebuilds, is not
// a problem, and nothing is created, repaired or started. Shared host state
// that does not verify is an error, as it refuses startup altogether.
func UnverifiedBindings(ctx context.Context) ([]UnverifiedBinding, error) {
	if os.Geteuid() != 0 || ctx == nil {
		return nil, ErrInvalid
	}
	// A host not yet initialized has no bindings to report.
	if absent, err := missing(filepath.Join(brokerState, "broker.json")); err != nil || absent {
		return nil, err
	}
	cfg, ids, admitted, err := startupReportState(ctx)
	if err != nil || len(ids) == 0 {
		return []UnverifiedBinding{}, err
	}
	e := NewLinuxHostExecutor(cfg.GatewayUID, cfg.GatewayGID)
	if e.startupShared(ctx) != nil {
		return nil, ErrInvalid
	}
	// Only a running broker's startup has had its chance to rebuild an
	// admitted person's runtime directory; once it has, an absent one keeps
	// that person out until the broker starts again.
	b, err := e.command(ctx, systemctl, "is-active", "open-habitat-broker.service")
	serving := err == nil && string(b) == "active\n"
	out := []UnverifiedBinding{}
	for n, i := range ids {
		if ctx.Err() != nil {
			return nil, ctx.Err()
		}
		if stage := e.bindingStage(ctx, i, admitted[n], serving); stage != "" {
			out = append(out, UnverifiedBinding{Username: i.username, Stage: stage})
		}
	}
	return out, nil
}

// The ledger lock is held only while the committed bindings are read, so the
// per-account probes below do not hold up broker exchanges.
func startupReportState(ctx context.Context) (brokerConfig, []ExecutorIdentity, []bool, error) {
	fd, err := lockedDir(ctx, brokerState, 0)
	if err != nil {
		return brokerConfig{}, nil, nil, err
	}
	defer unix.Close(fd)
	defer unix.Flock(fd, unix.LOCK_UN)
	cb, err := readAt(fd, "broker.json", 0)
	if err != nil {
		return brokerConfig{}, nil, nil, err
	}
	cfg, err := parseBrokerConfig(cb)
	if err != nil {
		return cfg, nil, nil, err
	}
	a, l, _, _, err := stateAt(ctx, fd, 0)
	if err != nil {
		return cfg, nil, nil, err
	}
	ids := []ExecutorIdentity{}
	admitted := []bool{}
	for _, b := range l.Bindings {
		if b.UID < cfg.UIDMin || b.UID > cfg.UIDMax {
			return cfg, nil, nil, ErrInvalid
		}
		if a.removal(b.ID) != nil {
			continue
		}
		ids = append(ids, b.identity())
		admitted = append(admitted, cfg.Admission == "any" || a.admits(b.ID))
	}
	return cfg, ids, admitted, nil
}

// bindingStage is startupIdentity without its reconstruction of an absent
// runtime directory: the stage that would refuse this binding, or "". With
// the broker serving, an admitted binding's absent directory is reported as
// runtime_absent, since only startup rebuilds it.
func (e *LinuxHostExecutor) bindingStage(ctx context.Context, i ExecutorIdentity, admitted, serving bool) string {
	if err := e.persistentIdentity(ctx, i); err != nil {
		if stage, ok := err.(availabilityGuard); ok {
			return string(stage)
		}
		return "persistent_identity"
	}
	if admitted {
		absent, err := missing(filepath.Join(socketBase, i.username))
		if err != nil || !absent && e.socket(ctx, i) != nil {
			return "acl_policy"
		}
		if absent && serving {
			return "runtime_absent"
		}
	}
	if e.unit(ctx, i, true) != nil {
		return "unit_probe"
	}
	return ""
}
