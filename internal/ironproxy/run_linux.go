//go:build linux

package ironproxy

import (
	"context"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
)

// Run is `open-habitat iron exec`: prepare the state directory, publish the
// tunnel address and CA certificate for people's processes, and replace this
// process with the pinned iron-proxy. Paths default to what systemd gives the
// service (STATE_DIRECTORY, RUNTIME_DIRECTORY) and the iron-proxy beside this
// executable, which the release authenticates with it.
func Run(stateDir, runDir, iron string) error {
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
	token, err := Prepare(context.Background(), dir, func(ctx context.Context, outdir string) error {
		// iron makes its own CA, valid for ten years: a CA that lapsed would
		// stop searching without a word.
		return exec.CommandContext(ctx, iron, "generate-ca", "--outdir", outdir, "--name", "Open Habitat iron CA", "--expiry-hours", "87600", "--alg", "ed25519").Run()
	})
	if err != nil {
		return err
	}
	if err = Publish(dir, runDir); err != nil {
		return err
	}
	env := append(os.Environ(), "IRON_MANAGEMENT_API_KEY="+token)
	return syscall.Exec(iron, []string{iron, "--config", dir.config()}, env)
}
