//go:build linux

package cli

import (
	"context"
	"encoding/json"
	"io"
	"os"
	"os/signal"
	"slices"
	"syscall"

	"github.com/open-habitat/open-habitat/internal/host"
)

func hostBrowserInstallCommand(args []string, opts options, stdout, stderr io.Writer) int {
	if opts.json || !slices.Equal(args, []string{"--output=jsonl"}) {
		return emitError(usage("host browser install uses --output=jsonl for an install; use --dry-run --json for a read-only preview"), opts, stderr)
	}
	if os.Geteuid() != 0 {
		return emitError(&cliError{code: "root_required", message: "host browser install must be run as root on the Habitat host", exit: 1}, opts, stderr)
	}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	signals := make(chan os.Signal, 1)
	signal.Notify(signals, syscall.SIGINT, syscall.SIGTERM)
	defer signal.Stop(signals)
	caught := make(chan os.Signal, 1)
	go func() {
		select {
		case s := <-signals:
			caught <- s
			cancel()
		case <-ctx.Done():
		}
	}()
	return runBrowserInstall(ctx, caught, host.InstallServerBrowser, stdout, stderr)
}

func runBrowserInstall(ctx context.Context, caught <-chan os.Signal, install func(context.Context) *host.ServerBrowserOutcome, stdout, stderr io.Writer) int {
	stream := json.NewEncoder(stdout)
	event := hostMaintenanceEvent{SchemaVersion: 1, Event: "progress", Seq: 1, Component: "host", Phase: "server_browser"}
	if stream.Encode(event) != nil {
		return emitError(system("host_output_unavailable", "cannot write browser repair progress; no changes made"), options{}, stderr)
	}
	result := install(ctx)
	event.Event, event.Seq, event.Data = "result", 2, result
	exit := 0
	if ctx.Err() != nil {
		event.Event, event.Code, exit = "cancelled", "cancelled", 130
		event.Message = "Browser repair cancelled. Run host browser check before retrying."
		select {
		case s := <-caught:
			if s == syscall.SIGTERM {
				exit = 143
			}
		default:
		}
	} else if result.Condition != "" {
		event.Event, event.Code, exit = "error", "server_browser_install_incomplete", 1
		event.Message = result.Warning().Message + " Inspect data.reason before retrying."
	} else {
		event.Phase = "completed"
	}
	if stream.Encode(event) != nil {
		return emitError(system("host_output_unavailable", "cannot write browser repair result; run host browser check before retrying"), options{}, stderr)
	}
	return exit
}
