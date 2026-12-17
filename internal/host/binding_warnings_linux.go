//go:build linux

package host

import (
	"context"
	"time"

	"github.com/open-habitat/open-habitat/internal/provision"
)

// Like the GitHub expiry warning, this is outside readiness and plan
// fingerprints: one person's account that does not verify keeps only that
// person from signing in, and must not block the operator's upgrade.
func bindingWarnings(problems []provision.UnverifiedBinding, err error) []Warning {
	if err != nil {
		return []Warning{{"binding_verification_unavailable", "The committed accounts could not be checked the way broker startup checks them.", "Inspect the broker journal (journalctl -u open-habitat-broker.service) for broker_guard events and run host check again."}}
	}
	out := []Warning{}
	for _, p := range problems {
		switch p.Stage {
		case "home_policy":
			out = append(out, Warning{"binding_unverified", "Account " + p.Username + " cannot sign in: its home is not owned by the account with mode 0700.", "Restore it with chown " + p.Username + ":" + p.Username + " /home/" + p.Username + " && chmod 0700 /home/" + p.Username + ", then restart open-habitat-broker.service so the account's sockets are restored."})
		case "runtime_absent":
			out = append(out, Warning{"binding_unverified", "Account " + p.Username + " cannot sign in: the running broker left it out at startup and its runtime directory was not rebuilt.", "Check the broker journal's broker_guard events for this user and repair what they name, then restart open-habitat-broker.service."})
		default:
			out = append(out, Warning{"binding_unverified", "Account " + p.Username + " cannot sign in: its account, runtime sockets or units do not verify (" + p.Stage + ").", "Find the drift with the broker journal's broker_guard events for this user; repair it, then restart open-habitat-broker.service so the account's sockets are restored."})
		}
	}
	return out
}

// BindingWarnings is host check's report of the accounts broker startup
// leaves out. It runs on its own budget, separately from Inspect, so plan
// and apply revalidation never wait on per-account probes.
func BindingWarnings(ctx context.Context) []Warning {
	ctx, cancel := context.WithTimeout(ctx, 2*time.Minute)
	defer cancel()
	return bindingWarnings(provision.UnverifiedBindings(ctx))
}
