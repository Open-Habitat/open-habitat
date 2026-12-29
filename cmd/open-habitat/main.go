package main

import (
	"context"
	"fmt"
	"os"
	"time"

	"github.com/open-habitat/open-habitat/internal/bootguard"
	"github.com/open-habitat/open-habitat/internal/cli"
	"github.com/open-habitat/open-habitat/internal/daemon"
	"github.com/open-habitat/open-habitat/internal/gateway"
	"github.com/open-habitat/open-habitat/internal/host"
	"github.com/open-habitat/open-habitat/internal/procreader"
	"github.com/open-habitat/open-habitat/internal/provision"
	"github.com/open-habitat/open-habitat/internal/storagequota"
)

func main() {
	if len(os.Args) == 3 && os.Args[1] == "proc-reader" {
		if err := procreader.Run(os.Args[2]); err != nil {
			// The reader returns only fixed diagnostics, never proc data.
			fmt.Fprintf(os.Stderr, `{"component":"proc_reader","event":"stopped","reason":%q}`+"\n", err.Error())
			os.Exit(1)
		}
		return
	}
	if len(os.Args) == 8 && os.Args[1] == "upgrade-taskfleet-home" {
		if !host.TaskfleetHomeStep(os.Args[2], os.Args[3], os.Args[4], os.Args[5], os.Args[6], os.Args[7]) {
			os.Exit(1)
		}
		return
	}
	if len(os.Args) == 4 && os.Args[1] == "upgrade-listener-probe" {
		if !host.ProbeUpgradeListener(os.Args[2], os.Args[3]) {
			os.Exit(1)
		}
		return
	}
	// The upgrade runs this as the gateway's account while the gateway is
	// stopped: the one-time reset of ADR 0033's shared links (ADR 0035).
	if len(os.Args) == 2 && os.Args[1] == "upgrade-view-addresses" {
		outcome, err := gateway.ResetLegacyViewLinks(gateway.StateDir)
		if err != nil {
			outcome = "failed"
		}
		fmt.Printf(`{"component":"gateway","event":"view_address_upgrade","outcome":%q}`+"\n", outcome)
		if err != nil {
			os.Exit(1)
		}
		return
	}
	if len(os.Args) == 3 && os.Args[1] == "binding-activation-check" {
		ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
		defer cancel()
		reason := "verified"
		if bootguard.Upgrade() != "verified" || provision.CheckActivation(ctx, os.Args[2]) != nil {
			reason = "binding_activation_refused"
		}
		fmt.Fprintf(os.Stderr, `{"component":"broker","event":"activation_check","reason":%q}`+"\n", reason)
		if reason != "verified" {
			os.Exit(1)
		}
		return
	}

	// The secrets companion socket's root precondition (ADR 0040).
	if len(os.Args) == 3 && os.Args[1] == "secrets-activation-check" {
		ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
		defer cancel()
		reason := "verified"
		if bootguard.Upgrade() != "verified" || provision.CheckCompanionActivation(ctx, os.Args[2]) != nil {
			reason = "companion_activation_refused"
		}
		fmt.Fprintf(os.Stderr, `{"component":"broker","event":"companion_activation_check","reason":%q}`+"\n", reason)
		if reason != "verified" {
			os.Exit(1)
		}
		return
	}

	if len(os.Args) == 2 && os.Args[1] == "boot-storage-check" {
		reason := bootguard.Upgrade()
		if reason == "verified" {
			reason = bootguard.Storage()
		}
		fmt.Fprintf(os.Stderr, `{"component":"boot","event":"storage_check","reason":%q}`+"\n", reason)
		if reason != "verified" {
			os.Exit(1)
		}
		os.Exit(0)
	}
	if len(os.Args) == 2 && os.Args[1] == "quota-probe-write" {
		os.Exit(storagequota.ProbeWrite())
	}
	// Private stdout protocol for the shipped Pi extension, not an operator
	// command. No workspace arguments, raised privileges, or daemon call.
	if len(os.Args) == 2 && os.Args[1] == "pi-site-prompt" {
		if _, err := fmt.Fprint(os.Stdout, daemon.NativeSitePrompt()); err != nil {
			os.Exit(2)
		}
		return
	}
	// Private stdout protocol for the shipped page-reader adapter. The
	// decision is read from the person's current daemon, not cached in Pi.
	if len(os.Args) == 2 && os.Args[1] == "pi-page-reader-policy" {
		os.Exit(cli.PiPageReaderPolicy(os.Stdout))
	}
	// The managed Pi's own check of the site's AI rules before a run it starts
	// itself. Read-only, as the person; it grants nothing.
	if len(os.Args) == 5 && os.Args[1] == "pi-turn-rule" {
		os.Exit(cli.PiTurnRule(os.Args[2], os.Args[3], os.Args[4], os.Stdout))
	}
	os.Exit(cli.Run(os.Args[1:], os.Stdout, os.Stderr))
}
