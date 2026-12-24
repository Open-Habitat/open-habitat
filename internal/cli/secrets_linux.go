//go:build linux

package cli

import (
	"context"
	"os"
	"os/signal"
	"syscall"

	"github.com/open-habitat/open-habitat/internal/secrets"
	"github.com/open-habitat/open-habitat/internal/siterules"
)

// secretsCommand runs a person's secrets companion (ADR 0040). The person
// names which companion this is; the process must already run as that
// companion's own account, which secrets.Resolve checks against the kernel
// and NSS, so the argument grants nothing.
func secretsCommand(args []string) (any, error) {
	if len(args) > 0 && args[0] == "status" {
		return secretsStatus(args[1:], os.Stdin, statusTransport())
	}
	if len(args) == 1 && args[0] == "signal-adapter" {
		// The companion's own Signal child (ADR 0043): pipe protocol on
		// stdio, in the private directory the companion chose.
		os.Exit(secrets.RunSignalAdapter())
	}
	if len(args) != 3 || args[0] != "exec" || args[1] != "--person" || secrets.Account(args[2]) == "" {
		return nil, usage("expected secrets exec --person <name> (run by open-habitat-secrets@.service as <name>-secrets)")
	}
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()
	ceiling := func() siterules.MicrosoftLevel {
		return siterules.MicrosoftCeiling(gatewayBroker{}.ReadSiteRulesSnapshot())
	}
	if secrets.Run(ctx, args[2], experimentLeftOut("microsoft-protected"), ceiling) != nil {
		return nil, system("companion_unavailable", "secrets companion refused: wrong account, socket, state directory or activation")
	}
	return nil, nil
}
