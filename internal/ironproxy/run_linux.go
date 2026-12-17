//go:build linux

package ironproxy

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"runtime"
	"strings"
	"sync/atomic"
	"syscall"
	"time"
)

// Run is `open-habitat iron exec`: prepare the state directory, run the pinned
// iron-proxy as a child, and publish its addresses and the CA certificate for
// people's processes only once its listeners are verified to be iron's own. Paths default to what systemd gives the
// service (STATE_DIRECTORY, RUNTIME_DIRECTORY) and the iron-proxy beside this
// executable, which the release authenticates with it.
func Run(stateDir, runDir, iron string) error {
	// Pdeathsig below fires when the thread that started iron exits.
	runtime.LockOSThread()
	if os.Geteuid() == 0 {
		return errors.New("iron must not run as root")
	}
	first := func(list string) string { v, _, _ := strings.Cut(list, ":"); return v }
	if stateDir == "" {
		stateDir = filepath.Join(first(os.Getenv("STATE_DIRECTORY")), "iron")
	}
	if runDir == "" {
		runDir = first(os.Getenv("RUNTIME_DIRECTORY"))
	}
	if iron == "" {
		self, err := os.Executable()
		if err != nil {
			return err
		}
		iron = filepath.Join(filepath.Dir(self), "iron-proxy")
	}
	if !filepath.IsAbs(stateDir) || !filepath.IsAbs(runDir) || !filepath.IsAbs(iron) || filepath.Base(stateDir) != "iron" {
		return errors.New("iron paths must be absolute")
	}
	dir := Dir(stateDir)
	token, addrs, err := Prepare(context.Background(), dir, func(ctx context.Context, outdir string) error {
		// iron makes its own CA, valid for ten years: a CA that lapsed would
		// stop searching without a word.
		return exec.CommandContext(ctx, iron, "generate-ca", "--outdir", outdir, "--name", "Open Habitat iron CA", "--expiry-hours", "87600", "--alg", "ed25519").Run()
	})
	if err != nil {
		return err
	}
	// A previous run's published address must not outlive it.
	_ = os.Remove(filepath.Join(runDir, "proxy"))
	cmd := exec.Command(iron, "--config", dir.config())
	cmd.Env = append(os.Environ(), "IRON_MANAGEMENT_API_KEY="+token)
	cmd.Stdin, cmd.Stdout, cmd.Stderr = os.Stdin, os.Stdout, os.Stderr
	cmd.SysProcAttr = &syscall.SysProcAttr{Pdeathsig: syscall.SIGKILL}
	if err = cmd.Start(); err != nil {
		return err
	}
	exited := make(chan struct{})
	var waitErr error
	go func() { waitErr = cmd.Wait(); close(exited) }()
	var stopping atomic.Bool
	sigs := make(chan os.Signal, 4)
	signal.Notify(sigs, syscall.SIGTERM, syscall.SIGINT, syscall.SIGHUP)
	go func() {
		for {
			select {
			case sig := <-sigs:
				stopping.Store(true)
				_ = cmd.Process.Signal(sig)
			case <-exited:
				return
			}
		}
	}()
	fail := func(err error) error {
		_ = cmd.Process.Kill()
		<-exited
		if stopping.Load() {
			return nil // asked to stop while starting: not a failure
		}
		return err
	}
	// The addresses become known to anyone only when they are iron's.
	if err = awaitListeners(context.Background(), cmd.Process.Pid, exited, 30*time.Second, addrs.Tunnel, addrs.Management); err != nil {
		return fail(fmt.Errorf("iron listeners not verified: %w", err))
	}
	l, _ := json.Marshal(addrs)
	if err = writeFile(dir.listen(), l); err != nil {
		return fail(err)
	}
	if err = Publish(dir, runDir); err != nil {
		return fail(err)
	}
	<-exited
	return waitErr
}
