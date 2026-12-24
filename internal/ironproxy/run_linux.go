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
func Run(stateDir, runDir, iron string, siteAPIsPaused func() bool) error {
	// Pdeathsig below fires when the thread that started iron exits.
	runtime.LockOSThread()
	if os.Geteuid() == 0 {
		return errors.New("iron must not run as root")
	}
	first := func(list string) string { v, _, _ := strings.Cut(list, ":"); return v }
	if stateDir == "" {
		stateDir = first(os.Getenv("STATE_DIRECTORY"))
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
	if !filepath.IsAbs(stateDir) || !filepath.IsAbs(runDir) || !filepath.IsAbs(iron) {
		return errors.New("iron paths must be absolute")
	}
	dir := Dir(stateDir)
	// systemd made the directory; this only matters where nothing did.
	if err := os.MkdirAll(stateDir, 0770); err != nil {
		return err
	}
	// The decision service answers before iron exists and for as long as it
	// lives: it is bound here, before iron's ports are picked, so no port
	// meant for iron becomes this one.
	decisions, err := listenDecision(dir)
	if err != nil {
		return fmt.Errorf("site API decision service: %w", err)
	}
	decider := NewDecider(dir, time.Now)
	defer decider.Close()
	decider.paused = siteAPIsPaused
	if !decider.Counting() {
		fmt.Fprintln(os.Stderr, "open-habitat iron: site API key counts could not be opened; calls with a site API key are refused")
	}
	defer serveDecisions(decisions, decider.decide).Close()
	token, addrs, err := Prepare(context.Background(), dir, decisions.Addr().String(), func(ctx context.Context, outdir string) error {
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
	// Iron's own record of each request passes through here on its way to
	// the journal, unchanged; the decider reads one thing from it.
	logRead, logWrite, err := os.Pipe()
	if err != nil {
		return err
	}
	cmd.Stdin, cmd.Stdout, cmd.Stderr = os.Stdin, logWrite, logWrite
	cmd.SysProcAttr = &syscall.SysProcAttr{Pdeathsig: syscall.SIGKILL}
	err = cmd.Start()
	logWrite.Close()
	if err != nil {
		logRead.Close()
		return err
	}
	logged := make(chan struct{})
	go func() { decider.observeLog(logRead, os.Stderr); close(logged) }()
	exited := make(chan struct{})
	var waitErr error
	go func() { waitErr = cmd.Wait(); <-logged; close(exited) }()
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
	if err = dir.writeFile(dir.listen(), l); err != nil {
		return fail(err)
	}
	if err = Publish(dir, runDir); err != nil {
		return fail(err)
	}
	<-exited
	return waitErr
}
