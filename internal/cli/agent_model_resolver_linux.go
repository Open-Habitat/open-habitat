//go:build linux

package cli

import (
	"context"
	"io"
	"os"
	"os/user"
	"path/filepath"
	"strconv"
	"time"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/daemon"
	"github.com/open-habitat/open-habitat/internal/transport"
)

func agentModelResolver(in io.Reader, out, stderr io.Writer) int {
	// Use the kernel identity's home, not HOME or a selector in the request.
	uid := os.Geteuid()
	u, err := user.LookupId(strconv.Itoa(uid))
	if uid == 0 || os.Getuid() != uid || err != nil || !filepath.IsAbs(u.HomeDir) || u.HomeDir == "/" {
		return emitError(system("model_resolver_identity_unavailable", "model resolution requires the person's Unix account"), options{json: true}, stderr)
	}
	path := filepath.Join("/etc/open-habitat-daemon/daemon/user-mappings", "daemon-"+u.Username+".json")
	cfg, err := core.LoadConfig(path, core.Daemon)
	if err != nil || cfg.Handoff == nil || transport.ValidateConfig(*cfg.Handoff) != nil {
		return emitError(system("model_resolver_identity_unavailable", "model resolution requires the person's Habitat account binding"), options{json: true}, stderr)
	}
	if err := daemon.ResolveWorkerModel(context.Background(), *cfg.Handoff, in, out); err != nil {
		return emitError(system("model_resolver_io_failed", "could not complete the Taskfleet model check; retry after verifying the native runtime and settings are readable"), options{json: true}, stderr)
	}
	return 0
}

// PiTurnRule is the managed Pi extension's private stdout protocol.
func PiTurnRule(key, provider, model string, out io.Writer) int {
	uid := os.Geteuid()
	u, err := user.LookupId(strconv.Itoa(uid))
	if uid == 0 || os.Getuid() != uid || err != nil || !filepath.IsAbs(u.HomeDir) || u.HomeDir == "/" || os.Setenv("HOME", u.HomeDir) != nil {
		return 1
	}
	ctx, cancel := context.WithTimeout(context.Background(), 18*time.Second)
	defer cancel()
	if daemon.PiTurnRule(ctx, u.HomeDir, key, provider, model, out) != nil {
		return 1
	}
	return 0
}
