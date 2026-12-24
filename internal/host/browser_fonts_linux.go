//go:build linux

package host

import (
	"context"
	"time"
)

// Keep these in the optional browser step, not in the signed runtime package
// requirements: an unavailable font must not stop a host transition or Chrome.
var browserFontPackages = [...]string{"fonts-noto-cjk", "fonts-noto-core", "fonts-noto-color-emoji"}

var browserAPTNetworkOptions = []string{"-o", "Acquire::Retries=0", "-o", "Acquire::https::Timeout=6", "-o", "Acquire::http::Timeout=6",
	"-o", "Acquire::AllowInsecureRepositories=false", "-o", "Acquire::AllowDowngradeToInsecureRepositories=false"}

func browserAPTDownloadArgs(installArgs []string) []string {
	return append(append([]string{"--download-only"}, browserAPTNetworkOptions...), installArgs...)
}

func missingBrowserFonts(ctx context.Context, query packageQuery) ([]string, error) {
	output, err := query(ctx)
	if err != nil {
		return nil, err
	}
	installed, err := parseRuntimePackages(output)
	if err != nil {
		return nil, err
	}
	var missing []string
	for _, name := range browserFontPackages {
		if !packageVersionRE.MatchString(installed[name+":all"]) {
			missing = append(missing, name)
		}
	}
	return missing, nil
}

func installBrowserFonts(ctx context.Context, run ubuntuCommand, query packageQuery) []Warning {
	missing, err := missingBrowserFonts(ctx, query)
	if err != nil {
		return []Warning{{"server_browser_fonts_unverified", "Could not check the installed browser font packages.", ServerBrowserInstallCommand}}
	}
	if len(missing) == 0 {
		return nil
	}
	// Use the host's normal Ubuntu indexes and APT policy. Separate attempts
	// let other scripts gain coverage when one archive is unavailable.
	for _, name := range missing {
		if ctx.Err() != nil {
			break
		}
		args := append(aptInstallArgs(nil), "-o", "DPkg::Lock::Timeout=3", name)
		if _, err := run(ctx, serverBrowserDownloadBudget, "/usr/bin/apt-get", browserAPTDownloadArgs(args)...); err != nil || ctx.Err() != nil {
			continue
		}
		// As with Chrome, do not use a network deadline while dpkg is writing.
		// Verify installed state below even if apt reports success (or errors
		// after unpacking a package).
		_, _ = run(ctx, 30*time.Minute, "/usr/bin/apt-get", append([]string{"--no-download"}, args...)...)
	}
	missing, err = missingBrowserFonts(ctx, query)
	if err != nil {
		return []Warning{{"server_browser_fonts_unverified", "Could not check the installed browser font packages.", ServerBrowserInstallCommand}}
	}
	var warnings []Warning
	for _, name := range missing {
		warnings = append(warnings, Warning{"server_browser_font_missing", "Browser font package " + name + " is not installed; some text may appear as boxes.", ServerBrowserInstallCommand})
	}
	return warnings
}
