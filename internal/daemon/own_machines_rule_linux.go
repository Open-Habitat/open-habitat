//go:build linux

package daemon

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"time"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/siterules"
)

func (read siteRulesReader) ownMachines() bool {
	return read.ownMachinesRule() == ""
}

// The readback distinguishes a deliberate pause from a failed rules read;
// both still stop managed operations.
func (read siteRulesReader) ownMachinesRule() string {
	if read == nil {
		read = installedSiteRules
	}
	facts, err := read()
	if err != nil && !errors.Is(err, core.ErrOperatorFileMissing) {
		return "site_rules_unavailable"
	}
	for _, fact := range facts.Entries {
		if fact.ID == siterules.OwnMachines {
			if string(fact.Value) != "true" {
				return siterules.CapabilityOff
			}
			break
		}
	}
	return "" // Own machines was not a rule in predecessor catalogs.
}

// The previous daemon could leave a node outside our control until
// migration succeeds. An interrupted reload/restart keeps its marker, so
// retry in this same daemon rather than waiting for its next restart.
func (e ownMachineEnv) migrateTailnet(ctx context.Context, log *slog.Logger) {
	for delay := time.Second; ctx.Err() == nil; delay = min(delay*2, time.Minute) {
		if err := e.reconcileTailnetUnit(ctx); err == nil || ctx.Err() != nil {
			return
		}
		log.Warn("tailnet_unit_reconcile", "outcome", "retrying")
		select {
		case <-ctx.Done():
			return
		case <-time.After(delay):
		}
	}
}

type tailnetEnablement uint8

const (
	tailnetEnablementUnknown tailnetEnablement = iota
	tailnetEnabled
	tailnetDisabled
)

func nativeTailnetEnablement(out []byte, err error) tailnetEnablement {
	switch strings.TrimSpace(string(out)) {
	case "enabled", "enabled-runtime":
		if err == nil {
			return tailnetEnabled
		}
	case "disabled", "masked", "masked-runtime":
		return tailnetDisabled
	}
	return tailnetEnablementUnknown
}

// RunManagedTailnet is the Habitat user unit's supervisor, not a node
// manager for the person's other services. Keeping the policy reader with
// the service lets an enabled node stay paused after browser sign-out and
// at boot, and recover even if the person's daemon is not running. The
// person's systemd enablement remains the only persistent autostart choice.
func RunManagedTailnet(ctx context.Context, log io.Writer) error {
	home, err := os.UserHomeDir()
	if err != nil || !filepath.IsAbs(home) || os.Geteuid() == 0 {
		return errors.New("managed Tailscale requires a person's user service")
	}
	runtime := filepath.Join("/run/user", strconv.Itoa(os.Geteuid()))
	env := ownMachineEnv{home: home, runtimeDir: runtime, tailscaled: profileTailscaled}
	return superviseTailnet(ctx, time.Second, env.rules.ownMachines, func(ctx context.Context) tailnetEnablement {
		check, cancel := context.WithTimeout(ctx, 3*time.Second)
		defer cancel()
		cmd := exec.CommandContext(check, "/usr/bin/systemctl", "--user", "is-enabled", tailnetUnit)
		cmd.Env = []string{"HOME=" + home, "PATH=/usr/bin:/bin", "LANG=C.UTF-8", "XDG_RUNTIME_DIR=" + runtime, "DBUS_SESSION_BUS_ADDRESS=unix:path=" + runtime + "/bus"}
		out, err := cmd.Output()
		return nativeTailnetEnablement(out, err)
	}, func(ctx context.Context) (func() error, error) {
		args := tailscaledArgs(env.socket(), filepath.Join(home, tailnetStateRel), filepath.Join(home, tailnetConfigRel, tailnetConfigName))
		cmd := exec.CommandContext(ctx, env.tailscaled, args...)
		cmd.Stdout, cmd.Stderr = log, log
		cmd.Cancel = func() error { return cmd.Process.Signal(syscall.SIGTERM) }
		cmd.WaitDelay = 4 * time.Second
		if err := cmd.Start(); err != nil {
			return nil, err
		}
		return cmd.Wait, nil
	})
}

func superviseTailnet(ctx context.Context, interval time.Duration, allowed func() bool, enabled func(context.Context) tailnetEnablement, start func(context.Context) (func() error, error)) error {
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	paused := false
	for ctx.Err() == nil {
		if !allowed() {
			if !paused && enabled(ctx) == tailnetDisabled {
				return nil
			}
			paused = true
			select {
			case <-ctx.Done():
				return nil
			case <-ticker.C:
				continue
			}
		}
		if paused {
			switch enabled(ctx) {
			case tailnetDisabled:
				return nil
			case tailnetEnablementUnknown:
				select {
				case <-ctx.Done():
					return nil
				case <-ticker.C:
					continue
				}
			}
			// The manager check can take longer than a policy change.
			if !allowed() {
				continue
			}
		}
		paused = false
		child, cancel := context.WithCancel(ctx)
		wait, err := start(child)
		if err != nil {
			cancel()
			return err
		}
		done := make(chan error, 1)
		go func() { done <- wait() }()
	running:
		for {
			select {
			case <-ctx.Done():
				cancel()
				<-done
				return nil
			case err := <-done:
				cancel()
				return err // systemd owns restart on unexpected failure
			case <-ticker.C:
				if !allowed() {
					cancel()
					<-done        // Don't start another node until the old one is reaped.
					paused = true // Require native enablement before restoring.
					break running
				}
			}
		}
	}
	return nil
}
