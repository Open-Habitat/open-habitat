//go:build linux

package host

import (
	"context"
	"errors"
	"os"
	"path"
	"strconv"
	"strings"
	"time"
)

const (
	chromeUpdatesCode = "server_browser.chrome_unattended_upgrades"
	// The signed Chrome stable Release identifies the origin, label, suite,
	// codename and component. APT takes the site from the repository URL.
	chromeAPTOrigin = "Google LLC"
	chromeAPTSite   = "dl.google.com"
	chromeAPTSuite  = "stable"
)

var chromeUpdatesPolicy = policyFile{
	Path: "/etc/apt/apt.conf.d/52open-habitat-google-chrome",
	Content: "// Managed by Open Habitat. Enables this origin only, not the APT scheduler.\n" +
		`Unattended-Upgrade::Origins-Pattern:: "origin=` + chromeAPTOrigin + `,site=` + chromeAPTSite + `,suite=` + chromeAPTSuite + `";` + "\n",
}

func chromeUpdatesAction() Action {
	return Action{chromeUpdatesCode, "planned", "allow_google_chrome_origin_in_apt_drop_in"}
}

func chromeUpdatesPolicyMatches(root string, owner uint32) bool {
	stage := policyFile{Path: chromeUpdatesPolicy.Path + ".next"}
	if !policiesMatch(root, []policyFile{chromeUpdatesPolicy}, owner) {
		return false
	}
	_, err := policyBytes(root, stage, owner)
	return errors.Is(err, os.ErrNotExist)
}

func ensureChromeUpdatesPolicy(root string, owner uint32) error {
	if chromeUpdatesPolicyMatches(root, owner) {
		return nil
	}
	return installPolicy(root, chromeUpdatesPolicy, owner)
}

func checkChromeUpdates(ctx context.Context, query packageQuery, run ubuntuCommand) Check {
	check := Check{chromeUpdatesCode, "unavailable", "unattended_upgrades_observation_unavailable"}
	out, err := query(ctx)
	if err != nil {
		return check
	}
	packages, err := parseRuntimePackages(out)
	if err != nil {
		return check
	}
	if packages["unattended-upgrades:all"] == "" {
		return Check{chromeUpdatesCode, "fail", "unattended_upgrades_not_installed"}
	}
	out, err = run(ctx, 5*time.Second, "/usr/bin/apt-config", "dump", "--format", "%f=%v%n", aptPeriodic, aptOrigins, aptLegacyOrigins)
	if err != nil {
		return check
	}
	enabled, allowed := chromeUpdatesConfig(string(out))
	if !enabled {
		return Check{chromeUpdatesCode, "fail", "unattended_upgrades_not_enabled"}
	}
	for _, job := range []string{"apt-daily", "apt-daily-upgrade"} {
		out, err := run(ctx, 5*time.Second, "/usr/bin/systemctl", "show", "--property=ActiveState", "--value", job+".timer")
		if err != nil {
			return check
		}
		switch strings.TrimSpace(string(out)) {
		case "active":
		case "inactive", "failed":
			return Check{chromeUpdatesCode, "fail", "unattended_upgrades_not_enabled"}
		default:
			return check
		}
		// These are oneshot services, normally inactive even when scheduled.
		// An active timer can still point at an explicitly masked service.
		out, err = run(ctx, 5*time.Second, "/usr/bin/systemctl", "show", "--property=LoadState", "--value", job+".service")
		if err != nil {
			return check
		}
		switch strings.TrimSpace(string(out)) {
		case "loaded":
		case "masked", "not-found", "error", "bad-setting":
			return Check{chromeUpdatesCode, "fail", "unattended_upgrades_not_enabled"}
		default:
			return check
		}
	}
	if !allowed {
		return Check{chromeUpdatesCode, "fail", "chrome_origin_not_allowed"}
	}
	return Check{chromeUpdatesCode, "pass", "chrome_origin_covered"}
}

const (
	aptPeriodic      = "APT::Periodic"
	aptOrigins       = "Unattended-Upgrade::Origins-Pattern"
	aptLegacyOrigins = "Unattended-Upgrade::Allowed-Origins"
)

func chromeUpdatesConfig(dump string) (enabled, allowed bool) {
	settings := map[string]string{}
	for _, line := range strings.Split(dump, "\n") {
		key, value, ok := strings.Cut(line, "=")
		if !ok {
			continue
		}
		key = strings.ToLower(key)
		switch parent, child, _ := strings.Cut(key, "::"); parent {
		case "unattended-upgrade":
			list, _, entry := strings.Cut(child, "::")
			if !entry || value == "" {
				continue // The list root isn't an entry.
			}
			switch list {
			case "allowed-origins":
				origin, suite, colon := strings.Cut(value, ":")
				if !colon {
					fields := strings.Fields(value)
					if len(fields) != 2 {
						continue
					}
					origin, suite = fields[0], fields[1]
				}
				allowed = allowed || (aptOriginGlob(origin, chromeAPTOrigin) && aptOriginGlob(suite, chromeAPTSuite))
			case "origins-pattern":
				allowed = allowed || matchesChromeOrigin(value)
			}
		case "apt":
			settings[key] = value
		}
	}
	interval := func(name string) bool {
		value := settings["apt::periodic::"+name]
		if value == "always" {
			return true
		}
		// apt.systemd.daily accepts a day count or an s/m/h/d suffix.
		if len(value) > 0 && strings.ContainsRune("smhd", rune(value[len(value)-1])) {
			value = value[:len(value)-1]
		}
		count, err := strconv.Atoi(value)
		return err == nil && count > 0
	}
	return settings["apt::periodic::enable"] != "0" && interval("update-package-lists") && interval("unattended-upgrade"), allowed
}

func matchesChromeOrigin(pattern string) bool {
	// A pattern is a conjunction; different entries are alternatives. Both
	// the long keys and apt-cache policy's short names are accepted by Ubuntu.
	for _, field := range strings.Split(strings.ReplaceAll(pattern, `\,`, "%2C"), ",") {
		key, value, ok := strings.Cut(field, "=")
		if !ok {
			return false
		}
		var actual string
		switch strings.TrimSpace(key) {
		case "o", "origin":
			actual = chromeAPTOrigin
		case "site":
			actual = chromeAPTSite
		case "a", "archive", "suite", "n", "codename":
			actual = chromeAPTSuite
		case "l", "label":
			actual = "Google"
		case "c", "component":
			actual = "main"
		default:
			return false
		}
		if !aptOriginGlob(strings.ReplaceAll(strings.TrimSpace(value), "%2C", ","), actual) {
			return false
		}
	}
	return true
}

func aptOriginGlob(pattern, actual string) bool {
	// Ubuntu unattended-upgrades uses fnmatch and expands these macros on
	// the supported Ubuntu 24.04 host. Unlike Go globs, backslashes are
	// literal in fnmatch and [!...] is a negated class.
	pattern = strings.NewReplacer("${distro_id}", "Ubuntu", "${distro_codename}", "noble", `\`, `\\`, "[!", "[^").Replace(pattern)
	ok, _ := path.Match(pattern, actual)
	return ok
}
