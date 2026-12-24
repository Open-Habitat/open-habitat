//go:build linux

package cli

import "github.com/open-habitat/open-habitat/internal/siterules"

// experimentLeftOut tells a service of its own (the key proxy's decisions, a
// person's secrets companion) whether the site's rules leave an experiment out
// now. It reads the public snapshot at each use, as the gateway and daemons do.
func experimentLeftOut(id string) func() bool {
	return func() bool {
		return !siterules.ExperimentsAllowed(gatewayBroker{}.ReadSiteRulesSnapshot()).Allows(id)
	}
}
