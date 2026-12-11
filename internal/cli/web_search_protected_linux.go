//go:build linux

package cli

import (
	"context"
	"errors"
	"fmt"
	"io"
	"os"
	"os/signal"
	"regexp"
	"strings"
	"sync/atomic"
	"syscall"
	"time"

	"github.com/open-habitat/open-habitat/internal/egress"
)

// agent web-search-protected: the trusted CLI for the person's Brave Search
// key in protected storage (ADR 0042, contracts/v1/microsoft-cli.schema.json,
// experimental). It rides the same confirmed transactions as
// agent microsoft-protected: the command holds no session, asks the site's
// gateway for one operation, and the person confirms the printed code in
// Settings. A new key is read from stdin only, sent once in the begin
// request and never printed, logged or written anywhere.

var wsKeyPattern = regexp.MustCompile(`^[A-Za-z0-9_-]{16,256}$`)

func parseWebSearchProtected(args []string, jsonMode bool) (msProtectedOptions, string, error) {
	o := msProtectedOptions{place: "Web search key in protected storage"}
	secret := ""
	invalid := func(why string) (msProtectedOptions, string, error) {
		return o, "", usage("agent web-search-protected: " + why + "; inspect agent web-search-protected --help")
	}
	if len(args) == 0 || (args[0] != "status" && args[0] != "key" && args[0] != "disconnect") {
		return invalid("expected status, key or disconnect")
	}
	o.op = "web-search-" + args[0]
	seen := map[string]bool{}
	for i := 1; i < len(args); i++ {
		k := args[i]
		if seen[k] {
			return invalid("duplicate flag " + k)
		}
		seen[k] = true
		switch k {
		case "--dry-run":
			o.dry = true
		case "--output=jsonl":
			o.stream = true
		case "--origin", "--secret-file":
			i++
			if i == len(args) || args[i] == "" {
				return invalid(k + " requires a value")
			}
			if k == "--origin" {
				o.origin = args[i]
			} else {
				secret = args[i]
			}
		default:
			return invalid("unknown flag")
		}
	}
	if (o.op == "web-search-key") != (secret != "") {
		return invalid("key requires --secret-file -, and status and disconnect take none")
	}
	if secret != "" && secret != "-" {
		return invalid("--secret-file accepts only - (the key on stdin)")
	}
	if o.origin != "" && !validOrigin(o.origin) {
		return invalid("--origin must be https://host[:port] with no path")
	}
	if o.stream && jsonMode || jsonMode && !o.dry {
		return invalid("uses --output=jsonl, not --json; --json is supported only with --dry-run")
	}
	return o, secret, nil
}

// readSearchKey reads one key from r. A single trailing newline, as echo
// and editors leave it, is not part of it.
func readSearchKey(r io.Reader) (string, error) {
	b, err := io.ReadAll(io.LimitReader(r, 260))
	if err != nil {
		return "", usage("the key could not be read from stdin")
	}
	s := strings.TrimSuffix(strings.TrimSuffix(string(b), "\n"), "\r")
	if !wsKeyPattern.MatchString(s) || s == egress.BraveSearchSentinel {
		return "", usage("expected one Brave Search key of 16–256 letters, digits, - or _ on stdin")
	}
	return s, nil
}

func webSearchProtectedCommand(args []string, opts options, stdin io.Reader, stdout, stderr io.Writer) int {
	o, secret, err := parseWebSearchProtected(args, opts.json)
	if err != nil {
		return emitError(err, opts, stderr)
	}
	origin := o.origin
	if origin == "" {
		if origin, err = siteOrigin(); err != nil {
			return emitError(err, opts, stderr)
		}
	}
	if o.dry {
		plan := map[string]any{"operation": o.op, "origin": origin, "confirmation": "a code to confirm in Settings → Agent data → " + o.place}
		return emitOutput(envelope(map[string]any{"dry_run": true, "plan": plan}), opts, false, stdout, stderr)
	}
	if secret != "" {
		if o.key, err = readSearchKey(stdin); err != nil {
			return emitError(err, opts, stderr)
		}
	}
	signals := make(chan os.Signal, 2)
	signal.Notify(signals, syscall.SIGINT, syscall.SIGTERM)
	defer signal.Stop(signals)
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Minute)
	defer cancel()
	var caught atomic.Value
	go func() {
		select {
		case sig := <-signals:
			caught.Store(sig)
			cancel()
		case <-ctx.Done():
		}
	}()
	e := &msEmitter{component: "agent web-search-protected", stream: o.stream, stdout: stdout, stderr: stderr}
	result, err := runMicrosoftProtected(ctx, msHTTPClient(), origin, o, e)
	if got, _ := caught.Load().(os.Signal); got != nil {
		e.event("cancelled", "", nil)
		if !o.stream {
			fmt.Fprintln(stderr, "cancelled")
		}
		if got == syscall.SIGTERM {
			return 143
		}
		return 130
	}
	if err != nil {
		ce := &cliError{code: "internal_error", message: err.Error(), exit: 2}
		errors.As(err, &ce)
		if o.stream {
			e.event("error", "", map[string]any{"code": ce.code, "message": ce.message})
			return ce.exit
		}
		return emitError(err, opts, stderr)
	}
	// Only the closed state crosses; the run view never carries the key.
	out := map[string]any{"operation": o.op, "protected_state": result["protected_state"]}
	if o.stream {
		e.event("result", "", out)
		return 0
	}
	fmt.Fprintln(stdout, wsResultText(o.op, fmt.Sprint(result["protected_state"])))
	return 0
}

func wsResultText(op, state string) string {
	switch {
	case op == "web-search-disconnect":
		return "the web search key is no longer in protected storage, and agents' web search has no key until one is saved again; the key is not revoked at Brave"
	case state == "absent":
		return "no web search key in protected storage"
	case state == "ready" && op == "web-search-key":
		return "the web search key is now in protected storage; the home key file holds only a placeholder"
	case state == "ready":
		return "a web search key is in protected storage and its proxy is running"
	}
	return "a web search key is in protected storage, but its proxy is not running on this server"
}
