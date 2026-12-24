//go:build linux

package cli

import (
	"context"
	"path/filepath"
	"time"

	"github.com/open-habitat/open-habitat/internal/host"
)

// Set only in a newest_release_trial build. The shipped CLI has no repair route.
var doctorRepair func(context.Context, host.UpgradeRequest) (host.UpgradeResult, error)

func doctorHelpFlags(flags []string) []string {
	if doctorRepair == nil {
		return flags
	}
	return append(append([]string{}, flags...), "--repair", "--dry-run", "--approved-plan", "--approve-maintenance", "--approve-interruption", "--lead-time", "--immediate", "--output=jsonl")
}

func parseHostDoctor(args []string) (string, error) {
	site := "/etc/open-habitat/site.json"
	seen := map[string]bool{}
	for i := 0; i < len(args); i++ {
		flag := args[i]
		if seen[flag] {
			return "", usage("duplicate doctor flag; see doctor --help")
		}
		seen[flag] = true
		switch flag {
		case "--host":
		case "--repair":
			return "", usage("doctor --host is read-only in this invocation; see doctor --help")
		case "--site":
			i++
			if i == len(args) || !filepath.IsAbs(args[i]) || filepath.Clean(args[i]) != args[i] || args[i] == "/" {
				return "", usage("doctor --host requires a canonical absolute file path for --site")
			}
			site = args[i]
		default:
			return "", usage("unknown doctor --host flag; see doctor --help")
		}
	}
	if !seen["--host"] {
		return "", usage("--site requires doctor --host")
	}
	return site, nil
}

func hostDoctorCommand(args []string) (any, error) {
	site, err := parseHostDoctor(args)
	if err != nil {
		return nil, err
	}
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Minute)
	defer cancel()
	r, err := host.Doctor(ctx, site)
	if err != nil {
		return nil, hostError(err)
	}
	if !r.Ready {
		return nil, hostBlocked("host_doctor_blocked", "host checks found a blocker; inspect error.result.data.findings", r)
	}
	return envelope(r), nil
}
