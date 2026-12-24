//go:build linux

// Package chromeruntime lets unprivileged callers check the optional browser
// through the installed product's read-only command, without importing its
// host maintenance code or running anything as root.
package chromeruntime

import (
	"context"
	"os/exec"
	"path/filepath"
	"time"
)

const (
	Product  = "/opt/open-habitat/current/open-habitat"
	Launcher = "/opt/google/chrome/google-chrome"
	Binary   = "/opt/google/chrome/chrome"
	Code     = "browser_unavailable"
	Hint     = "This server has no usable browser. Use an ordinary fetch for a public page, or tell the person that the administrator can install or repair the browser."
)

// Verified checks the package before launching a new Chrome process. The
// executable is the product path already used to launch the daemon, not a
// path resolved from the user's PATH. No native diagnostics leave this check.
func Verified(ctx context.Context, product string) bool {
	if !filepath.IsAbs(product) || filepath.Clean(product) != product {
		return false
	}
	ctx, cancel := context.WithTimeout(ctx, 38*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, product, "host", "browser", "check", "--json")
	cmd.Dir = "/"
	cmd.Env = []string{"PATH=/usr/bin:/bin", "HOME=/nonexistent", "LANG=C", "LC_ALL=C"}
	cmd.WaitDelay = time.Second
	return cmd.Run() == nil
}
