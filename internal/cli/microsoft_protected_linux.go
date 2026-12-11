//go:build linux

package cli

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"os/signal"
	"regexp"
	"strings"
	"sync/atomic"
	"syscall"
	"time"
)

// agent microsoft-protected: the trusted CLI for Microsoft connections held
// in the person's secrets companion (ADR 0042,
// contracts/v1/microsoft-cli.schema.json). The command never holds a session
// or management authority of its own. It asks the site's gateway for one
// operation, shows the person a code, and the person confirms that code and
// that operation in Settings; the gateway then runs it once. The transaction
// stays in this process's memory and is never written anywhere.

const siteOriginFile = "/opt/open-habitat/site-origin.json"

var (
	msConnectionPattern = regexp.MustCompile(`^[a-z0-9._%+-]{1,64}@[a-z0-9-]{1,63}(\.[a-z0-9-]{1,63})+~[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)
	msUserCodePattern   = regexp.MustCompile(`^[A-Z0-9-]{4,32}$`)
	msCodePattern       = regexp.MustCompile(`^[BCDFGHJKLMNPQRSTVWXZ2-9]{4}-[BCDFGHJKLMNPQRSTVWXZ2-9]{4}$`)
	msTransaction       = regexp.MustCompile(`^[A-Za-z0-9_-]{43}$`)
	msVerificationURIs  = map[string]bool{"https://microsoft.com/devicelogin": true, "https://login.microsoftonline.com/common/oauth2/deviceauth": true, "https://login.microsoft.com/device": true}
	msReasons           = map[string]string{
		"mismatch":              "what was confirmed in Settings differs from this request; nothing ran",
		"expired":               "the Microsoft code expired before sign-in",
		"busy":                  "another sign-in is in progress; try again shortly",
		"refused":               "the protected storage refused the change; nothing changed",
		"companion_unavailable": "the protected storage did not answer; the outcome is unknown, read status before retrying",
		"session_ended":         "the confirming Settings session or the person's access ended; nothing further ran",
		"cancelled":             "cancelled",
		"activate":              "the protected storage could not be started; the existing connection still works; finish the move in Settings later",
		"not_held":              "the protected storage did not answer for the connection; the existing connection still works",
		"uncertain":             "the outcome is unknown; read status in Settings before retrying",
		"declined":              "the Microsoft sign-in was declined",
		"consent_required":      "the organisation's administrator must approve the application first",
		"account_mismatch":      "signed in with another account; sign in with the connection's own account",
		"nothing_granted":       "the sign-in granted no permission",
		"application_missing":   "the server has no Microsoft application for this organisation and level",
		"failed":                "the operation failed",
		"native_unavailable":    "protected storage changed, but the home search key file could not be updated; read status in Settings before retrying",
	}
)

type msProtectedOptions struct {
	op, connection, level, origin string
	stream, dry                   bool
	// key is web-search-key's new key, read from stdin; place names the
	// Settings section where the person confirms.
	key, place string
}

func parseMicrosoftProtected(args []string, jsonMode bool) (msProtectedOptions, error) {
	o := msProtectedOptions{}
	invalid := func(why string) (msProtectedOptions, error) {
		return o, usage("agent microsoft-protected: " + why + "; inspect agent microsoft-protected --help")
	}
	if len(args) == 0 || (args[0] != "status" && args[0] != "move" && args[0] != "disconnect") {
		return invalid("expected status, move or disconnect")
	}
	o.op = args[0]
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
		case "--connection", "--level", "--origin":
			i++
			if i == len(args) || args[i] == "" {
				return invalid(k + " requires a value")
			}
			switch k {
			case "--connection":
				o.connection = args[i]
			case "--level":
				o.level = args[i]
			default:
				o.origin = args[i]
			}
		default:
			return invalid("unknown flag")
		}
	}
	if o.connection != "" && !msConnectionPattern.MatchString(o.connection) {
		return invalid("--connection must be <address>~<organisation GUID> as integration list or status names it")
	}
	switch o.op {
	case "status":
		if o.connection != "" || o.level != "" {
			return invalid("status takes no --connection or --level")
		}
	case "disconnect":
		if o.connection == "" || o.level != "" {
			return invalid("disconnect requires --connection and takes no --level")
		}
	case "move":
		if o.connection == "" || (o.level != "full" && o.level != "nosend" && o.level != "drafts" && o.level != "read") {
			return invalid("move requires --connection and --level full, nosend, drafts or read")
		}
	}
	if o.origin != "" && !validOrigin(o.origin) {
		return invalid("--origin must be https://host[:port] with no path")
	}
	// The command waits for the person, so it streams or prints text; a
	// single JSON document is only the dry run's.
	if o.stream && jsonMode || jsonMode && !o.dry {
		return invalid("uses --output=jsonl, not --json; --json is supported only with --dry-run")
	}
	return o, nil
}

func validOrigin(s string) bool {
	u, err := url.Parse(s)
	return err == nil && u.Scheme == "https" && u.Host != "" && u.User == nil && u.Path == "" && u.RawQuery == "" && u.Fragment == "" && !u.ForceQuery && u.Opaque == "" && strings.ToLower(u.Host) == u.Host
}

// siteOrigin reads the site's public origin, which the operator's host apply
// publishes for every user.
func siteOrigin() (string, error) {
	b, err := os.ReadFile(siteOriginFile)
	var facts struct {
		Origin string `json:"origin"`
	}
	if err != nil || len(b) > 64<<10 || json.Unmarshal(b, &facts) != nil || !validOrigin(facts.Origin) {
		return "", system("origin_unavailable", "the site's origin is unavailable on this machine; pass --origin https://<site>")
	}
	return facts.Origin, nil
}

type msEmitter struct {
	// component names the command in events; "" is agent microsoft-protected.
	component      string
	stream         bool
	seq            uint64
	stdout, stderr io.Writer
}

func (e *msEmitter) event(kind, phase string, data any) {
	e.seq++
	if e.stream {
		component := e.component
		if component == "" {
			component = "agent microsoft-protected"
		}
		v := map[string]any{"schema_version": schemaVersion, "event": kind, "seq": e.seq, "component": component}
		if phase != "" {
			v["phase"] = phase
		}
		if data != nil {
			v["data"] = data
		}
		_ = json.NewEncoder(e.stdout).Encode(v)
	}
}

// msPoll is the interval between reads of the transaction.
var msPoll = 2 * time.Second

// msHTTPClient is replaced by tests to reach a local gateway.
var msHTTPClient = func() *http.Client {
	return &http.Client{Timeout: 130 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
}

func microsoftProtectedCommand(args []string, opts options, stdout, stderr io.Writer) int {
	o, err := parseMicrosoftProtected(args, opts.json)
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
		plan := map[string]any{"operation": o.op, "origin": origin, "confirmation": "a code to confirm in Settings → Agent data → Microsoft in protected storage"}
		if o.connection != "" {
			plan["connection"] = o.connection
		}
		if o.level != "" {
			plan["level"] = o.level
		}
		return emitOutput(envelope(map[string]any{"dry_run": true, "plan": plan}), opts, false, stdout, stderr)
	}
	signals := make(chan os.Signal, 2)
	signal.Notify(signals, syscall.SIGINT, syscall.SIGTERM)
	defer signal.Stop(signals)
	ctx, cancel := context.WithTimeout(context.Background(), 25*time.Minute)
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
	e := &msEmitter{stream: o.stream, stdout: stdout, stderr: stderr}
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
	if o.stream {
		e.event("result", "", result)
		return 0
	}
	fmt.Fprintln(stdout, msResultText(o.op, result))
	return 0
}

func msResultText(op string, r map[string]any) string {
	switch op {
	case "status":
		conns, _ := r["connections"].([]any)
		if len(conns) == 0 {
			return "no connections in protected storage"
		}
		lines := []string{}
		for _, raw := range conns {
			c, _ := raw.(map[string]any)
			lines = append(lines, fmt.Sprintf("%v\t%v\t%v", c["name"], c["level"], c["state"]))
		}
		return strings.Join(lines, "\n")
	case "move":
		out := fmt.Sprintf("%v is now in protected storage; open conversations use it once they are started again", r["connection"])
		if kept, _ := r["kept_directories"].([]any); len(kept) > 0 {
			out += "\nthese synced folders stay in the home, are not isolated and no longer update:"
			for _, d := range kept {
				out += fmt.Sprintf("\n  %v", d)
			}
		}
		return out + "\nthe earlier Microsoft grant may stay valid until revoked in the Microsoft account"
	}
	return fmt.Sprintf("%v disconnected from protected storage; the Microsoft grant is not revoked by this", r["connection"])
}

// msPost sends one request to the gateway and decodes its bounded reply.
func msPost(ctx context.Context, client *http.Client, origin, path string, body any) (int, map[string]any, error) {
	b, _ := json.Marshal(body)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, origin+path, bytes.NewReader(b))
	if err != nil {
		return 0, nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	res, err := client.Do(req)
	if err != nil {
		return 0, nil, err
	}
	defer res.Body.Close()
	raw, err := io.ReadAll(io.LimitReader(res.Body, 256<<10+1))
	if err != nil || len(raw) > 256<<10 {
		return res.StatusCode, nil, errors.New("reply unreadable")
	}
	var out map[string]any
	if json.Unmarshal(raw, &out) != nil {
		return res.StatusCode, nil, errors.New("reply unreadable")
	}
	return res.StatusCode, out, nil
}

func runMicrosoftProtected(ctx context.Context, client *http.Client, origin string, o msProtectedOptions, e *msEmitter) (map[string]any, error) {
	unavailable := func() error {
		return system("gateway_unavailable", "the site did not answer as expected; nothing was confirmed")
	}
	begin := map[string]any{"operation": o.op}
	if o.connection != "" {
		begin["connection"] = o.connection
	}
	if o.level != "" {
		begin["level"] = o.level
	}
	if o.key != "" {
		begin["key"] = o.key
	}
	place := o.place
	if place == "" {
		place = "Microsoft in protected storage"
	}
	status, reply, err := msPost(ctx, client, origin, "/api/v1/cli/microsoft/begin", begin)
	if err != nil || status != 200 {
		if ctx.Err() != nil {
			return nil, ctx.Err()
		}
		if status == 503 {
			return nil, system("temporarily_unavailable", "the site is busy with other confirmations; try again shortly")
		}
		return nil, unavailable()
	}
	tx, _ := reply["transaction"].(string)
	code, _ := reply["code"].(string)
	if !msTransaction.MatchString(tx) || !msCodePattern.MatchString(code) || reply["schema_version"] != float64(1) {
		return nil, unavailable()
	}
	settings := origin + "/settings/agent-data"
	e.event("progress", "confirm", map[string]any{"code": code, "expires_in": reply["expires_in"], "settings_url": settings})
	if !e.stream {
		fmt.Fprintf(e.stderr, "confirm this %s in Settings (%s → %s → Confirm a CLI request) with code %s; it expires in 5 minutes\n", o.op, settings, place, code)
	}
	cancelTx := func() {
		cctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		_, _, _ = msPost(cctx, client, origin, "/api/v1/cli/microsoft/run", map[string]any{"transaction": tx, "action": "cancel"})
	}
	shown := ""
	confirmed := false
	for {
		select {
		case <-ctx.Done():
			cancelTx()
			return nil, ctx.Err()
		case <-time.After(msPoll):
		}
		status, view, err := msPost(ctx, client, origin, "/api/v1/cli/microsoft/run", map[string]any{"transaction": tx, "action": "poll"})
		if ctx.Err() != nil {
			cancelTx()
			return nil, ctx.Err()
		}
		if status == 404 {
			if confirmed {
				return nil, system("transaction_expired", "the confirmed operation's time ran out; read status before retrying")
			}
			// An operation confirmed and finished while no read got
			// through, or a site restart, looks the same as an expired
			// code, so this is not proof that nothing ran.
			return nil, &cliError{code: "transaction_unknown", message: "the request is gone: its code expired unconfirmed, or it ran while this command could not read it; read status before retrying", exit: 1}
		}
		if err != nil || status != 200 || view["schema_version"] != float64(1) || view["operation"] != o.op {
			// A lost read changes nothing; the next read asks again.
			continue
		}
		switch view["state"] {
		case "unconfirmed":
		case "running":
			if !confirmed {
				confirmed = true
				e.event("progress", "confirmed", nil)
				if !e.stream {
					fmt.Fprintln(e.stderr, "confirmed in Settings")
				}
			}
			si, _ := view["sign_in"].(map[string]any)
			uc, _ := si["user_code"].(string)
			uri, _ := si["verification_uri"].(string)
			if uc != "" && uc != shown && msUserCodePattern.MatchString(uc) && msVerificationURIs[uri] {
				shown = uc
				e.event("progress", "microsoft_sign_in", map[string]any{"user_code": uc, "verification_uri": uri, "expires_in": si["expires_in"]})
				if !e.stream {
					fmt.Fprintf(e.stderr, "sign in to Microsoft with the connection's own account: open %s and enter %s\n", uri, uc)
				}
			}
		case "done":
			return view, nil
		case "denied":
			return nil, &cliError{code: "denied", message: "the request was denied in Settings; nothing ran", exit: 1}
		case "failed":
			reason, _ := view["reason"].(string)
			text, ok := msReasons[reason]
			if !ok {
				reason, text = "failed", msReasons["failed"]
			}
			return nil, &cliError{code: reason, message: text, exit: 1}
		}
	}
}
