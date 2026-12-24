//go:build linux

package cli

import (
	"github.com/open-habitat/open-habitat/internal/ironproxy"
)

// ironCommand runs the installation's iron-proxy (ADR 0044) as the service
// account that systemd gives it. The paths default to the unit's state and
// runtime directories and the iron-proxy beside this executable; the flags
// exist for tests and lab runs.
func ironCommand(args []string) (any, error) {
	if len(args) == 0 || args[0] != "exec" {
		return nil, usage("expected iron exec (run by open-habitat-iron.service)")
	}
	var state, run, iron string
	for i := 1; i < len(args); i += 2 {
		if i+1 >= len(args) {
			return nil, usage("expected iron exec [--state-dir DIR] [--run-dir DIR] [--iron PATH]")
		}
		switch args[i] {
		case "--state-dir":
			state = args[i+1]
		case "--run-dir":
			run = args[i+1]
		case "--iron":
			iron = args[i+1]
		default:
			return nil, usage("expected iron exec [--state-dir DIR] [--run-dir DIR] [--iron PATH]")
		}
	}
	if err := ironproxy.Run(state, run, iron, experimentLeftOut("site-api-keys")); err != nil {
		return nil, system("iron_unavailable", "iron-proxy did not start: "+err.Error())
	}
	return nil, nil
}
