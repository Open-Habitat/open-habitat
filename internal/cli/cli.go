// Package cli implements the non-interactive operator surface.
package cli

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/daemon"
	"github.com/open-habitat/open-habitat/internal/gateway"
	"github.com/open-habitat/open-habitat/internal/integrationapps"
	"github.com/open-habitat/open-habitat/internal/provision"
	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/internal/siterules/installed"
	"github.com/open-habitat/open-habitat/internal/transport"
	"io"
	"net"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"runtime/debug"
	"slices"
	"strconv"
	"strings"
	"syscall"
	"time"

	"github.com/open-habitat/open-habitat/internal/anthropickey"
	"github.com/open-habitat/open-habitat/internal/diagnostic"
)

const schemaVersion = 1

var version = "0.0.0-dev"
var buildCommit = ""

type options struct{ json, verbose bool }

// stdoutExport owns stdout completely, including when --json is present.
type stdoutExport func(io.Writer) error
type cliError struct {
	code, message string
	// detail is a fixed, enumerated word logged beside code on a service's
	// stderr, where message is never written.
	detail   string
	exit     int
	invalid  any
	expected any
	result   json.RawMessage
	details  json.RawMessage
}

func (e *cliError) Error() string { return e.message }
func usage(message string) *cliError {
	return &cliError{code: "invalid_arguments", message: message, exit: 1}
}
func system(code, message string) *cliError { return &cliError{code: code, message: message, exit: 2} }
func Run(args []string, stdout, stderr io.Writer) int {
	opts, rest, globalErr := globals(args)
	if globalErr != nil {
		if protectedAgentArgs(args) {
			globalErr = usage("invalid global flag on protected credential surface; use --json or --verbose without a value")
		}
		return emitError(globalErr, options{}, stderr)
	}
	var err error
	if len(rest) == 0 {
		return emitError(usage("a subcommand is required; expected version, config, doctor, gateway, daemon, broker, secrets, iron, admin, maintenance, or skill"), opts, stderr)
	}
	if rest[0] == "--version" {
		rest[0] = "version"
	}
	if !opts.json && len(rest) == 3 && rest[0] == "skill" && rest[1] == "print" && isSkillPrintName(rest[2]) {
		fmt.Fprint(stdout, skillContent(rest[2]))
		return 0
	}
	var out any
	if helpRequested(rest) {
		if protectedAgentArgs(rest) && len(rest) >= 3 {
			out, err = commandHelp(rest[:3])
			if err != nil {
				err = usage("unknown protected command; inspect agent --help")
			}
		} else {
			out, err = commandHelp(rest)
		}
	} else {
		switch rest[0] {
		case "host":
			if len(rest) >= 3 && rest[1] == "browser" && rest[2] == "install" && !slices.Equal(rest[3:], []string{"--dry-run"}) {
				return hostBrowserInstallCommand(rest[3:], opts, stdout, stderr)
			}
			if len(rest) >= 2 && rest[1] == "upgrade" {
				return hostUpgradeCommand(rest[2:], opts, stdout, stderr)
			}
			if len(rest) >= 2 && rest[1] == "prepare" {
				return hostMaintenanceCommand(rest[2:], opts, stdout, stderr, true)
			}
			if len(rest) >= 2 && rest[1] == "apply" {
				return hostApplyCommand(rest[2:], opts, stdout, stderr)
			}
			out, err = hostCommand(rest[1:])
		case "agent":
			if slices.Equal(rest, []string{"agent", "model", "resolve"}) {
				return agentModelResolver(os.Stdin, stdout, stderr)
			}
			out, err = agentCommand(rest[1:])
		case "gitea":
			return giteaCommand(rest[1:], os.Stdin, stdout, stderr)
		case "gitlab":
			return gitlabCommand(rest[1:], os.Stdin, stdout, stderr)
		case "mcp-relay":
			return mcpRelayCommand(rest[1:], os.Stdin, stdout, stderr)
		case "version":
			out, err = versionOutput(rest[1:])
		case "config":
			out, err = configCommand(rest[1:])
		case "doctor":
			if doctorRepair != nil && slices.Contains(rest[1:], "--repair") {
				if len(rest) < 3 || rest[1] != "--host" || rest[2] != "--repair" {
					return emitError(usage("expected doctor --host --repair before maintenance flags"), opts, stderr)
				}
				return hostMaintenanceMode(rest[3:], opts, stdout, stderr, false, doctorRepair)
			}
			out, err = doctorCommand(rest[1:])
		case "gateway", "daemon":
			if rest[0] == "daemon" && len(rest) >= 2 && rest[1] == "tailnet-host" {
				if len(rest) != 2 {
					err = usage("tailnet-host takes no arguments")
					break
				}
				ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
				if runErr := daemon.RunManagedTailnet(ctx, stderr); runErr != nil {
					err = system("tailnet_failed", "the managed Tailscale node could not run")
				}
				stop()
				break
			}
			if rest[0] == "daemon" && len(rest) >= 2 && rest[1] == "browser-host" {
				out, err = browserHostCommand(rest[2:], stderr)
				break
			}
			out, err = execCommand(rest[0], rest[1:], opts, stderr)
		case "broker":
			out, err = brokerCommand(rest[1:])
		case "secrets":
			out, err = secretsCommand(rest[1:])
		case "iron":
			out, err = ironCommand(rest[1:])
		case "admin":
			out, err = adminCommand(rest[1:])
		case "maintenance":
			out, err = maintenanceCommand(rest[1:])
		case "revoke":
			out, err = revokeCommand(rest[1:])
		case "skill":
			out, err = skillCommand(rest[1:])
		case "help", "--help", "-h":
			out = helpOutput()
		default:
			err = usage(fmt.Sprintf("unknown subcommand %q", rest[0]))
		}
	}
	if err != nil {
		// Service stderr is an operator diagnostic stream, not a place for
		// arbitrary config paths, native errors or credential-bearing URLs.
		if len(rest) >= 2 && rest[1] == "exec" && (rest[0] == "gateway" || rest[0] == "daemon" || rest[0] == "broker" || rest[0] == "secrets" || rest[0] == "iron") {
			return logServiceFailure(stderr, rest[0], err)
		}
		return emitError(err, opts, stderr)
	}
	return emitOutput(out, opts, helpRequested(rest), stdout, stderr)
}

func emitOutput(out any, opts options, help bool, stdout, stderr io.Writer) int {
	if stream, ok := out.(stdoutExport); ok {
		if err := stream(stdout); err != nil {
			return emitError(err, opts, stderr)
		}
		return 0
	}
	if out != nil {
		if opts.json {
			_ = json.NewEncoder(stdout).Encode(out)
		} else {
			printWarnings(out, stderr)
			if help {
				fmt.Fprintln(stdout, helpText(out))
			} else {
				fmt.Fprintln(stdout, text(out))
			}
		}
	}
	return 0
}
func globals(args []string) (options, []string, *cliError) {
	var o options
	rest := make([]string, 0, len(args))
	for _, a := range args {
		switch a {
		case "--json":
			o.json = true
		case "--verbose":
			o.verbose = true
		default:
			if strings.HasPrefix(a, "--json=") || strings.HasPrefix(a, "--verbose=") {
				return o, nil, usage(fmt.Sprintf("invalid boolean flag %q; pass the flag without a value", a))
			}
			rest = append(rest, a)
		}
	}
	return o, rest, nil
}
func emitError(err error, o options, w io.Writer) int {
	ce := &cliError{code: "internal_error", message: err.Error(), exit: 2}
	errors.As(err, &ce)
	if o.json {
		payload := map[string]any{"schema_version": schemaVersion, "error": map[string]any{"code": ce.code, "message": ce.message}}
		if ce.result != nil {
			payload["error"].(map[string]any)["result"] = ce.result
		}
		if ce.details != nil {
			payload["error"].(map[string]any)["details"] = ce.details
		}
		_ = json.NewEncoder(w).Encode(payload)
	} else {
		fmt.Fprintf(w, "error: %s\n", ce.message)
		if ce.result != nil {
			printWarnings(ce.result, w)
		}
	}
	return ce.exit
}
func printWarnings(v any, w io.Writer) {
	b, err := json.Marshal(v)
	if err != nil {
		return
	}
	var result struct {
		Warnings []struct {
			Message string `json:"message"`
			Fix     string `json:"fix_suggestion"`
		} `json:"warnings"`
	}
	if json.Unmarshal(b, &result) != nil {
		return
	}
	for _, warning := range result.Warnings {
		fmt.Fprintf(w, "warning: %s %s\n", warning.Message, warning.Fix)
	}
}

func text(v any) string { b, _ := json.MarshalIndent(v, "", "  "); return string(b) }
func envelope(data any) map[string]any {
	return map[string]any{"schema_version": schemaVersion, "data": data, "warnings": []any{}}
}
func noArgs(args []string) *cliError {
	if len(args) > 0 {
		return usage(fmt.Sprintf("unexpected argument %q", args[0]))
	}
	return nil
}
func versionOutput(args []string) (any, error) {
	if e := noArgs(args); e != nil {
		return nil, e
	}
	commit, prov := buildProvenance()
	return envelope(map[string]any{"version": version, "commit": commit, "schema_version": schemaVersion, "supported_schemas": []int{1}, "build_provenance": prov, "skills": []any{map[string]any{"name": "operator", "cli_version": version, "schema_version": 1}, map[string]any{"name": "agent", "cli_version": version, "schema_version": 1}, map[string]any{"name": "browser", "cli_version": version, "schema_version": 1}}}), nil
}
func buildProvenance() (any, map[string]any) {
	if len(buildCommit) == 40 {
		return buildCommit, map[string]any{"kind": "ci-injected", "note": "release build revision"}
	}
	if bi, ok := debug.ReadBuildInfo(); ok {
		for _, s := range bi.Settings {
			if s.Key == "vcs.revision" && len(s.Value) == 40 {
				return s.Value, map[string]any{"kind": "git", "note": "Go VCS build metadata"}
			}
		}
	}
	return nil, map[string]any{"kind": "vendored", "note": "no VCS revision in this development build"}
}

// runningCommit is the source commit for the browser's version display, or
// empty when this development build has none.
func runningCommit() string {
	commit, _ := buildProvenance()
	s, _ := commit.(string)
	return s
}
func componentFlag(args []string) (core.Component, []string, *cliError) {
	var c core.Component
	rest := []string{}
	for i := 0; i < len(args); i++ {
		if args[i] == "--component" {
			if i+1 >= len(args) {
				return "", nil, usage("--component requires gateway or daemon")
			}
			i++
			c = core.Component(args[i])
		} else {
			rest = append(rest, args[i])
		}
	}
	if c != core.Gateway && c != core.Daemon {
		return "", nil, usage(fmt.Sprintf("invalid --component %q; expected gateway or daemon", c))
	}
	return c, rest, nil
}
func configPath(c core.Component) string {
	if p := os.Getenv("OPEN_HABITAT_CONFIG"); p != "" {
		return p
	}
	return "/etc/open-habitat/" + string(c) + ".json"
}
func configCommand(args []string) (any, error) {
	if len(args) == 0 {
		return nil, usage("config requires path or show")
	}
	verb := args[0]
	if !hasComponent(args[1:]) {
		return personalConfig(args)
	}
	c, rest, e := componentFlag(args[1:])
	if e != nil {
		return nil, e
	}
	if x := noArgs(rest); x != nil {
		return nil, x
	}
	p := configPath(c)
	source := "default"
	if os.Getenv("OPEN_HABITAT_CONFIG") != "" {
		source = "env"
	}
	switch verb {
	case "path":
		return envelope(map[string]any{"component": c, "path": p, "source": source}), nil
	case "show":
		_, statErr := os.Stat(p)
		return envelope(map[string]any{"component": c, "config_path": map[string]any{"value": p, "source": source}, "exists": statErr == nil, "data_root": map[string]any{"value": stateDir(), "source": stateSource()}}), nil
	default:
		return nil, usage(fmt.Sprintf("unknown config verb %q; expected path or show", verb))
	}
}
func doctorCommand(args []string) (any, error) {
	if slices.Contains(args, "--host") {
		return hostDoctorCommand(args)
	}
	if !hasComponent(args) {
		return personalDoctor(args)
	}
	c, rest, e := componentFlag(args)
	if e != nil {
		return nil, e
	}
	if x := noArgs(rest); x != nil {
		return nil, x
	}
	checks := []any{map[string]any{"id": "binary.provenance", "status": "ok", "message": "version metadata is inspectable"}, map[string]any{"id": "config.path", "status": "ok", "message": fmt.Sprintf("%s config path resolves to %s", c, configPath(c))}, map[string]any{"id": "authority.boundary", "status": "ok", "message": fmt.Sprintf("%s role selected explicitly", c)}}
	return doctorWithServerBrowser(c, checks)
}
func parseConfig(args []string) (string, *cliError) {
	if len(args) != 3 || args[0] != "exec" || args[1] != "--config" || strings.TrimSpace(args[2]) == "" {
		return "", usage("expected exec --config <non-empty-path>")
	}
	return args[2], nil
}
func execCommand(role string, args []string, o options, stderr io.Writer) (any, error) {
	path, e := parseConfig(args)
	if e != nil {
		return nil, e
	}
	c := core.Component(role)
	cfg, err := core.LoadConfig(path, c)
	if err != nil {
		return nil, system("config_io", err.Error())
	}
	var h http.Handler
	if c == core.Gateway {
		if cfg.OAuth != nil {
			// A local installation has no OAuth app and so no provider
			// (ADR 0041); NewAuth refuses a configuration that has both.
			var provider gateway.Provider
			if cfg.OAuth.SignIn == "" || cfg.OAuth.SignIn == gateway.SignInGitHub {
				provider = gateway.GitHubProvider{ClientID: cfg.OAuth.ClientID, ClientSecret: cfg.OAuth.ClientSecret, CallbackURL: cfg.OAuth.CallbackURL}
			}
			a, e := gateway.NewAuth(*cfg.OAuth, gateway.AuthOptions{Multiplayer: cfg.Multiplayer != nil, ServerCensus: cfg.ServerCensus, AuditDir: gateway.StateDir, GitHubExpiryFile: gateway.GitHubExpiryFile, Version: version, Commit: runningCommit(), Provider: provider, Sink: transport.NewSink(), Broker: gatewayBroker{}, SessionFile: "/var/lib/open-habitat-gateway/sessions.json", LocalFile: "/var/lib/open-habitat-gateway/local-identities.json", IdentityFile: "/var/lib/open-habitat-gateway/sign-in-identities.json", AdminFile: "/var/lib/open-habitat-gateway/administration.json", SiteKeyFile: "/var/lib/open-habitat-gateway/site-ai-key.json", SiteKeyScopeProbe: anthropickey.Probe, MicrosoftAppsFile: gateway.MicrosoftAppsFile, Log: gateway.CallbackLogger(stderr)})
			if e != nil {
				if errors.Is(e, gateway.ErrAdministrationState) {
					return nil, system("invalid_administration_state", "private gateway administration state requires operator repair")
				}
				if errors.Is(e, gateway.ErrLocalIdentityState) {
					return nil, system("invalid_local_identity_state", "private gateway passkey record requires operator repair")
				}
				return nil, system("invalid_auth_config", "invalid gateway authentication configuration")
			}
			control, controlErr := revokeListener()
			if controlErr != nil {
				return nil, system("activation_failed", "private revocation socket activation required")
			}
			defer control.Close()
			controlCtx, controlStop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
			defer controlStop()
			go serveRevocations(controlCtx, control, a)
			go a.CheckStoredSiteKey(controlCtx)
			go a.WatchAIRules(controlCtx)
			go a.RunCensusReports(controlCtx)
			go a.RunAdmissionRechecks(controlCtx, func() bool { return entryGateOpen(cfg.EntryGate, 0) })
			go a.RunFollowingShares(controlCtx, func() bool { return entryGateOpen(cfg.EntryGate, 0) })
			if ln, err := listenSiteAPIs(); err == nil {
				defer ln.Close()
				go func() {
					if siteAPIServer(controlCtx, a, cfg.EntryGate).Serve(ln) != nil && controlCtx.Err() == nil {
						diagnostic.New(stderr, role).Info("site_api_discovery", "outcome", "unavailable")
					}
				}()
			} else {
				diagnostic.New(stderr, role).Info("site_api_discovery", "outcome", "unavailable")
			}
			if ln, err := listenMicrosoftApps(); err == nil {
				defer ln.Close()
				go func() {
					if microsoftAppsServer(controlCtx, a, cfg.EntryGate).Serve(companionsOnly{ln}) != nil && controlCtx.Err() == nil {
						diagnostic.New(stderr, role).Info("microsoft_apps", "outcome", "unavailable")
					}
				}()
			} else {
				diagnostic.New(stderr, role).Info("microsoft_apps", "outcome", "unavailable")
			}
			if cfg.Multiplayer != nil {
				ln, err := listenMultiplayer()
				if err != nil {
					return nil, system("listen_failed", "multiplayer inference socket unavailable")
				}
				defer ln.Close()
				go func() {
					if cfg.Multiplayer.ServeMultiplayerInference(controlCtx, ln, multiplayerPeer, gateway.CallbackLogger(stderr)) != nil {
						diagnostic.New(stderr, role).Info("multiplayer_inference", "outcome", "unavailable")
					}
				}()
			}
			h = gateway.NewWithAuth(cfg.StaticDir, a)
		} else {
			h = gateway.New(cfg.StaticDir)
		}
	} else {
		if cfg.Handoff != nil {
			// No TCP fallback: activation and adapter preparation complete before Serve.
			listeners, activationErr := activatedSockets(*cfg.Handoff)
			if activationErr != nil {
				return nil, system("activation_failed", "invalid daemon socket activation")
			}
			defer listeners.close()
			ln := listeners.daemon
			_, adapter, adapterErr := daemon.NewNativeHandoff(*cfg.Handoff)
			if adapterErr != nil {
				return nil, system("native_adapter_unavailable", "native credential adapter unavailable")
			}
			ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
			defer stop()
			// The JIT binding is byte-verified by the root broker. Pi's separate
			// installation selector is never taken from that per-user binding.
			runtime, runtimeErr := core.LoadSharedPiRuntime()
			if runtimeErr != nil {
				return nil, system("native_runtime_unavailable", "invalid Pi runtime selector")
			}
			diagnostic.New(stderr, role).Info("service_ready", "outcome", "ready")
			if err := daemon.ServeHTTP(ctx, ln, *cfg.Handoff, adapter, daemonHealthMux(), runtime, daemon.AgentListener{Listener: listeners.agent, Guest: listeners.guest, Version: version, Commit: runningCommit()}); err != nil {
				// The journal gets the refusing check's code, never the
				// message: an operator repairs that check from it.
				return nil, daemonServeFailure(err)
			}
			return nil, nil
		}
		h = daemon.New()
	}
	ln, err := net.Listen("tcp", cfg.Listen)
	if err != nil {
		return nil, system("listen_failed", fmt.Sprintf("listen %q: %v", cfg.Listen, err))
	}
	diagnostic.New(stderr, role).Info("service_ready", "outcome", "ready")
	if cfg.EntryGate != "" {
		h = entryGate(cfg.EntryGate, h)
	}
	srv := newPublicServer(h, publicHeaderTimeout, publicIdleTimeout)
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()
	go func() { <-ctx.Done(); srv.Shutdown(context.Background()) }()
	var serveErr error
	if cfg.OAuth != nil {
		serveErr = srv.ServeTLS(ln, cfg.TLSCert, cfg.TLSKey)
	} else {
		serveErr = srv.Serve(ln)
	}
	if err := serveErr; err != nil && err != http.ErrServerClosed {
		return nil, system("server_failed", err.Error())
	}
	return nil, nil
}

// The public listener bounds only the phases a client cannot legitimately
// stretch: sending the request headers and sitting idle between requests.
// There is deliberately no ReadTimeout or WriteTimeout: event streams,
// WebSockets, uploads and long downloads run for as long as they are used.
const (
	publicHeaderTimeout = 10 * time.Second
	publicIdleTimeout   = 2 * time.Minute
	publicMaxHeader     = 64 << 10
)

func newPublicServer(h http.Handler, header, idle time.Duration) *http.Server {
	return &http.Server{Handler: h, ReadHeaderTimeout: header, IdleTimeout: idle, MaxHeaderBytes: publicMaxHeader}
}

// logServiceFailure writes a service's last diagnostic: the error's code and,
// when it has one, its enumerated detail. The message is never written.
func logServiceFailure(stderr io.Writer, component string, err error) int {
	var ce *cliError
	reason, detail := "internal_error", ""
	exit := 2
	if errors.As(err, &ce) {
		reason, detail, exit = ce.code, ce.detail, ce.exit
	}
	fields := []any{"outcome", "failed", "reason", reason}
	if detail != "" {
		fields = append(fields, "detail", detail)
	}
	diagnostic.New(stderr, component).Error("service_failed", fields...)
	return exit
}
func daemonServeFailure(err error) *cliError {
	e := system("server_failed", "daemon socket service failed: "+err.Error())
	e.detail = daemon.StartupRefusalCode(err)
	return e
}
func daemonHealthMux() *http.ServeMux {
	mux := http.NewServeMux()
	mux.Handle("GET /healthz", daemon.New())
	return mux
}
func adminCommand(args []string) (any, error) {
	if len(args) == 2 && args[0] == "readiness" && args[1] == "show" {
		return envelope(map[string]any{"status": "foundation-only", "ready": false, "reason": "authentication and per-user routing are not implemented"}), nil
	}
	return adminServerCommand(args)
}
func stateDir() string {
	if p := os.Getenv("OPEN_HABITAT_STATE_DIR"); p != "" {
		return p
	}
	return "/run/open-habitat"
}
func stateSource() string {
	if os.Getenv("OPEN_HABITAT_STATE_DIR") != "" {
		return "env"
	}
	return "default"
}
func maintenanceCommand(args []string) (any, error) {
	if len(args) < 1 || (args[0] != "enter" && args[0] != "leave") {
		return nil, usage("maintenance requires enter or leave")
	}
	verb := args[0]
	key := ""
	dry := false
	for i := 1; i < len(args); i++ {
		switch args[i] {
		case "--dry-run":
			dry = true
		case "--idempotency-key":
			if i+1 >= len(args) {
				return nil, usage("--idempotency-key requires a non-empty value")
			}
			i++
			key = args[i]
		default:
			return nil, usage(fmt.Sprintf("unknown maintenance option %q", args[i]))
		}
	}
	if strings.TrimSpace(key) == "" {
		return nil, usage("--idempotency-key is required and must not be blank")
	}
	action := "create"
	if verb == "leave" {
		action = "delete"
	}
	if dry {
		return envelope(map[string]any{"dry_run": true, "would": []any{map[string]any{"action": action, "resource": "maintenance-marker", "input": map[string]any{"idempotency_key": key}}}}), nil
	}
	if err := os.MkdirAll(stateDir(), 0700); err != nil {
		return nil, system("io_create_state", err.Error())
	}
	p := filepath.Join(stateDir(), "maintenance")
	if verb == "enter" {
		if err := os.WriteFile(p, []byte(key+"\n"), 0600); err != nil {
			return nil, system("io_write_state", err.Error())
		}
	} else if err := os.Remove(p); err != nil && !os.IsNotExist(err) {
		return nil, system("io_remove_state", err.Error())
	}
	return envelope(map[string]any{"state": map[string]string{"enter": "entered", "leave": "left"}[verb], "idempotency_key": key}), nil
}

func operatorSkillContent() string {
	return strings.Replace(operatorSkill, "0.0.0-dev", version, 1)
}

var skillPrintNames = []string{"operator", "agent", "browser", "workers", "connections", "machines", "mac-notes-reminders"}
var skillInstallNames = []string{"operator", "agent", "browser"}

func containsSkillName(names []string, name string) bool {
	return slices.Contains(names, name)
}

func isSkillPrintName(name string) bool { return containsSkillName(skillPrintNames, name) }

func isSkillInstallName(name string) bool { return containsSkillName(skillInstallNames, name) }

func skillCommand(args []string) (any, error) {
	if len(args) == 0 {
		return nil, usage("skill requires list, print, or install")
	}
	switch args[0] {
	case "list":
		if len(args) != 1 {
			return nil, usage("skill list takes no arguments")
		}
		return envelope(map[string]any{
			"supported_agents": []string{"claude", "pi", "codex"},
			"install": map[string]any{
				"selection_flag": "--agent", "default": "all", "accepted_values": []string{"claude", "pi", "codex", "all"},
				"target_flag": "--target", "dry_run_flag": "--dry-run", "force_flag": "--force", "interactive": false,
				"no_clobber_default": true, "overwrite_requires_force": true,
				"layouts": []any{
					map[string]string{"agent": "claude", "path": ".claude/skills/<name>/...", "form": "agent-skill-tree"},
					map[string]string{"agent": "pi", "path": ".pi/agent/skills/<name>/...", "form": "agent-skill-tree"},
					map[string]string{"agent": "codex", "path": ".codex/skills/<name>/...", "form": "agent-skill-tree"},
				},
			},
			"skills": []any{
				map[string]any{"name": "operator", "description": "Operate and diagnose Open Habitat"},
				map[string]any{"name": "agent", "description": "Read your own native agent environment and launch context"},
				map[string]any{"name": "browser", "description": "Use the person's signed-in server browser"},
				map[string]any{"name": "workers", "description": "Taskfleet workers and helpers in Open Habitat"},
				map[string]any{"name": "connections", "description": "Outside APIs and connections in Open Habitat"},
				map[string]any{"name": "machines", "description": "The account's keys and the person's own machines"},
				map[string]any{"name": "mac-notes-reminders", "description": "Apple Notes and Reminders on the person's Mac"},
			},
		}), nil
	case "print":
		if len(args) != 2 || !isSkillPrintName(args[1]) {
			return nil, usage("expected skill print " + strings.Join(skillPrintNames, "|"))
		}
		path := "internal/cli/" + args[1] + "/SKILL.md"
		if args[1] == "browser" {
			path = "internal/daemon/browser-skill/SKILL.md"
		} else if slices.Contains([]string{"workers", "connections", "machines", "mac-notes-reminders"}, args[1]) {
			path = "internal/cli/agent/" + args[1] + ".md"
		}
		return envelope(map[string]any{"name": args[1], "cli_version": version, "schema_version_skill": 1, "content": skillContent(args[1]), "path_in_repo": path}), nil
	case "install":
		return skillInstall(args[1:])
	default:
		return nil, usage(fmt.Sprintf("unknown skill verb %q", args[0]))
	}
}
func skillInstall(args []string) (any, error) {
	if len(args) < 1 || !isSkillInstallName(args[0]) {
		return nil, usage("expected skill install " + strings.Join(skillInstallNames, "|") + " --agent claude|pi|codex|all [--target PATH] [--dry-run] [--force]")
	}
	agent := "all"
	target := "."
	dry := false
	force := false
	for i := 1; i < len(args); i++ {
		switch args[i] {
		case "--agent":
			if i+1 >= len(args) {
				return nil, usage("--agent requires a value")
			}
			i++
			agent = args[i]
		case "--target":
			if i+1 >= len(args) {
				return nil, usage("--target requires a value")
			}
			i++
			target = args[i]
		case "--dry-run":
			dry = true
		case "--force":
			force = true
		default:
			return nil, usage(fmt.Sprintf("unknown skill install option %q", args[i]))
		}
	}
	layoutDirs := map[string]string{"claude": ".claude/skills/" + args[0], "pi": ".pi/agent/skills/" + args[0], "codex": ".codex/skills/" + args[0]}
	selected := []string{}
	if agent == "all" {
		selected = []string{"claude", "pi", "codex"}
	} else if _, ok := layoutDirs[agent]; ok {
		selected = []string{agent}
	} else {
		return nil, usage(fmt.Sprintf("invalid --agent %q; expected claude, pi, codex, or all", agent))
	}
	type installFile struct {
		name, content, resource string
	}
	files := []installFile{{"SKILL.md", skillContent(args[0]), "skill"}}
	if args[0] == "agent" {
		for _, name := range []string{"workers", "connections", "machines", "mac-notes-reminders"} {
			files = append(files, installFile{name + ".md", skillContent(name), "companion"})
		}
	}
	would := []any{}
	type write struct{ path, content string }
	writes := []write{}
	for _, a := range selected {
		for _, file := range files {
			p := filepath.Join(target, layoutDirs[a], file.name)
			action := "create"
			if _, err := os.Stat(p); err == nil {
				action = "update"
				if !force {
					return nil, usage(fmt.Sprintf("refusing to overwrite existing %s %q without --force", file.resource, p))
				}
			}
			would = append(would, map[string]any{"action": action, "resource": file.resource, "path": p})
			writes = append(writes, write{p, file.content})
		}
	}
	if !dry {
		for _, w := range writes {
			if err := os.MkdirAll(filepath.Dir(w.path), 0755); err != nil {
				return nil, system("io_create_skill", err.Error())
			}
			if err := os.WriteFile(w.path, []byte(w.content), 0644); err != nil {
				return nil, system("io_write_skill", err.Error())
			}
		}
	}
	return envelope(map[string]any{"dry_run": dry, "would": would}), nil
}
func helpOutput() any {
	return envelope(map[string]any{"name": "open-habitat", "subcommands": []string{"version", "config path|show", "doctor", "gateway exec", "daemon exec", "broker exec", "admin readiness show", "admin settings show|update", "admin onboarding show|update", "admin ai-key show|copies|set|delete|seed", "admin access list|lookup|add|remove", "admin integrations list|set|clear|tenants list|add|remove|consent-link", "admin rules list", "admin users list", "admin role update", "admin storage list|update", "maintenance enter|leave", "revoke subject", "skill list|print|install"}, "global_flags": []string{"--json", "--verbose", "--version"}})
}

type gatewayBroker struct{}

func (gatewayBroker) CensusBindings(ctx context.Context, headOnly bool) ([]gateway.CensusBinding, gateway.CensusBindingVersion, error) {
	client := provision.Client{SocketPath: provision.BrokerSocket, SocketOwnerUID: 0}
	var rows []gateway.CensusBinding
	var version gateway.CensusBindingVersion
	for offset := ""; ; {
		reply, err := client.Exchange(ctx, provision.Request{Version: 1, Operation: "list_census", Provider: "github", ID: "0", Candidate: offset})
		got := gateway.CensusBindingVersion{Generation: reply.Generation, Epoch: reply.Epoch}
		if err != nil || reply.Failure != "" || reply.Users == nil || reply.Generation == 0 || reply.Epoch == 0 || offset != "" && version != got {
			return nil, gateway.CensusBindingVersion{}, gateway.ErrBrokerUnavailable
		}
		version = got
		if headOnly {
			return nil, version, nil
		}
		for _, u := range *reply.Users {
			if u.UID == 0 || len(rows) == 1024 {
				return nil, gateway.CensusBindingVersion{}, gateway.ErrBrokerUnavailable
			}
			rows = append(rows, gateway.CensusBinding{UID: u.UID, Subject: u.ID})
		}
		if reply.Next == "" {
			return rows, version, nil
		}
		if reply.Next != strconv.Itoa(len(rows)) || reply.Next == offset {
			return nil, gateway.CensusBindingVersion{}, gateway.ErrBrokerUnavailable
		}
		offset = reply.Next
	}
}

func (gatewayBroker) ListBound(ctx context.Context) ([]gateway.BoundUser, error) {
	users := make([]gateway.BoundUser, 0)
	next := ""
	var generation uint64
	for {
		reply, err := (provision.Client{SocketPath: provision.BrokerSocket, SocketOwnerUID: 0}).Exchange(ctx, provision.Request{Version: 1, Operation: "list", Provider: "github", ID: "0", Candidate: next})
		if err != nil || reply.Failure != "" || reply.Users == nil || len(users) > 1024 || generation != 0 && reply.Generation != generation {
			return nil, gateway.ErrBrokerUnavailable
		}
		generation = reply.Generation
		for _, u := range *reply.Users {
			users = append(users, gateway.BoundUser{ID: u.ID, Username: u.Username})
		}
		if reply.Next == "" {
			return users, nil
		}
		if reply.Next == next || len(*reply.Users) == 0 {
			return nil, gateway.ErrBrokerUnavailable
		}
		next = reply.Next
	}
}
func (gatewayBroker) LookupBound(ctx context.Context, id string) (bool, error) {
	reply, err := (provision.Client{SocketPath: provision.BrokerSocket, SocketOwnerUID: 0}).Exchange(ctx, provision.Request{Version: 1, Operation: "lookup", Provider: provision.ProviderOf(id), ID: id})
	if err != nil {
		return false, gateway.ErrBrokerUnavailable
	}
	if reply.Failure == provision.Denied {
		return false, nil
	}
	if reply.Failure != "" || reply.Users == nil || len(*reply.Users) != 1 || (*reply.Users)[0].ID != id {
		return false, gateway.ErrBrokerUnavailable
	}
	return true, nil
}

// mapBrokerReply translates only validated protocol enums, never wire text.
func mapBrokerReply(reply provision.Reply, err error) (gateway.BrokerReply, error) {
	if err != nil {
		return gateway.BrokerReply{}, gateway.BrokerTransport
	}
	switch reply.Failure {
	case provision.StateUnavailable:
		return gateway.BrokerReply{}, gateway.BrokerStateUnavailable
	case provision.Denied:
		return gateway.BrokerReply{}, gateway.BrokerDenied
	case provision.AdmissionUnconfirmed:
		return gateway.BrokerReply{}, gateway.BrokerUnconfirmed
	case provision.NameCollision:
		if reply.Name != "" {
			return gateway.BrokerReply{}, gateway.BrokerCollision{Name: reply.Name}
		}
		return gateway.BrokerReply{}, gateway.BrokerNameCollision
	case provision.UIDsExhausted:
		return gateway.BrokerReply{}, gateway.BrokerUIDsExhausted
	case provision.Drift:
		return gateway.BrokerReply{}, gateway.BrokerDrift
	case provision.Invalid:
		// The requested diagnostic vocabulary has no invalid_request class.
		// Treat a rejected request as invalid_reply, never as transport.
		return gateway.BrokerReply{}, gateway.BrokerInvalidReply
	case "":
		if reply.Route == nil {
			return gateway.BrokerReply{}, gateway.BrokerInvalidReply
		}
		return gateway.BrokerReply{Route: &gateway.BrokerRoute{UID: reply.Route.UID, Username: reply.Route.Username, Socket: reply.Route.Socket}, Generation: reply.Generation, Epoch: reply.Epoch, Created: reply.Created, LinkOwner: reply.LinkOwner}, nil
	default:
		return gateway.BrokerReply{}, gateway.BrokerInvalidReply
	}
}
func (gatewayBroker) Exchange(ctx context.Context, r gateway.BrokerRequest) (gateway.BrokerReply, error) {
	// A local person's ensure creates nothing, so it carries no default limit.
	request := provision.Request{Version: 1, Operation: r.Operation, Provider: provision.ProviderOf(r.ID), ID: r.ID, Candidate: r.Candidate}
	if r.Operation == "ensure" && r.DefaultLimitBytes != 0 && request.Candidate != "" {
		request.DefaultLimitBytes = &r.DefaultLimitBytes
	}
	reply, err := (provision.Client{SocketPath: provision.BrokerSocket, SocketOwnerUID: 0}).Exchange(ctx, request)
	return mapBrokerReply(reply, err)
}

// The sign-in grant operations (ADR 0041). The gateway relays the secret a
// browser read from root's link; describing and checking a name name no
// person, and a redemption names the local subject it is for. Only the
// broker's fixed refusals are definite: any other failure of a redemption
// leaves its outcome unknown to the caller.
func (gatewayBroker) grant(ctx context.Context, r provision.Request) (gateway.SignInGrant, *provision.NameCheck, error) {
	return mapGrantReply((provision.Client{SocketPath: provision.BrokerSocket, SocketOwnerUID: 0}).Exchange(ctx, r))
}

// mapGrantReply translates only validated protocol values, never wire text.
func mapGrantReply(reply provision.Reply, err error) (gateway.SignInGrant, *provision.NameCheck, error) {
	if err != nil {
		return gateway.SignInGrant{}, nil, gateway.BrokerTransport
	}
	switch reply.Failure {
	case "":
	case provision.GrantInvalid:
		return gateway.SignInGrant{}, nil, gateway.GrantInvalid
	case provision.GrantExpired:
		return gateway.SignInGrant{}, nil, gateway.GrantExpired
	case provision.GrantUsed:
		return gateway.SignInGrant{}, nil, gateway.GrantUsed
	case provision.GrantRevoked:
		return gateway.SignInGrant{}, nil, gateway.GrantRevoked
	case provision.RuntimeDisabled:
		return gateway.SignInGrant{}, nil, gateway.GrantDisabled
	case provision.RuntimeFull:
		return gateway.SignInGrant{}, nil, gateway.GrantCapacity
	case provision.Invalid:
		return gateway.SignInGrant{}, nil, gateway.GrantRequest
	default:
		_, err := mapBrokerReply(reply, nil)
		return gateway.SignInGrant{}, nil, err
	}
	g := reply.Grant
	if g == nil {
		return gateway.SignInGrant{}, nil, gateway.BrokerInvalidReply
	}
	expires, err := time.Parse(time.RFC3339, g.Expires)
	if err != nil {
		return gateway.SignInGrant{}, nil, gateway.BrokerInvalidReply
	}
	return gateway.SignInGrant{Kind: g.Kind, Expires: expires, Subject: g.ID, Account: g.Username, Suggested: g.Suggested, Redeemed: g.Redeemed, Actor: g.Actor, Administrator: g.Administrator}, g.Name, nil
}
func (b gatewayBroker) GrantDescribe(ctx context.Context, secret string) (gateway.SignInGrant, error) {
	g, _, err := b.grant(ctx, provision.Request{Version: 1, Operation: provision.OpGrantDescribe, Provider: "github", ID: "0", Secret: secret})
	return g, err
}
func (b gatewayBroker) GrantNameCheck(ctx context.Context, secret, candidate string) (gateway.AccountNameCheck, error) {
	_, name, err := b.grant(ctx, provision.Request{Version: 1, Operation: provision.OpGrantNameCheck, Provider: "github", ID: "0", Secret: secret, Candidate: candidate})
	if err != nil {
		return gateway.AccountNameCheck{}, err
	}
	if name == nil {
		return gateway.AccountNameCheck{}, gateway.BrokerInvalidReply
	}
	return gateway.AccountNameCheck{State: name.State, Alternatives: name.Alternatives}, nil
}
func (b gatewayBroker) GrantRedeem(ctx context.Context, secret, subject, account string, defaultLimitBytes uint64) (gateway.SignInGrant, error) {
	request := provision.Request{Version: 1, Operation: provision.OpGrantRedeem, Provider: provision.ProviderOf(subject), ID: subject, Secret: secret, Candidate: account}
	// Only a setup creates an account, so only it carries the site's
	// default limit; the broker decides whether limits are in use.
	if account != "" && defaultLimitBytes != 0 {
		request.DefaultLimitBytes = &defaultLimitBytes
	}
	g, _, err := b.grant(ctx, request)
	if err == nil && !g.Redeemed {
		return gateway.SignInGrant{}, gateway.BrokerInvalidReply
	}
	return g, err
}

func (gatewayBroker) Invites(ctx context.Context, actor, operation string, request *provision.InviteRequest) (provision.InviteReply, error) {
	r, err := (provision.Client{SocketPath: provision.BrokerSocket, SocketOwnerUID: 0}).Exchange(ctx, provision.Request{
		Version: 1, Operation: operation, Provider: provision.ProviderOf(actor), ID: actor, Invite: request,
	})
	if err != nil {
		return provision.InviteReply{}, gateway.ErrAccessUncertain
	}
	switch r.Failure {
	case "":
		if r.Invites != nil && (r.Invites.Secret != "") == (operation == provision.OpInviteMint) && (operation != provision.OpInviteRevoke || len(r.Invites.Rows) == 1 && r.Invites.Rows[0].ID == request.ID && r.Invites.Rows[0].State == "revoked") {
			return *r.Invites, nil
		}
	case provision.RuntimeDisabled:
		return provision.InviteReply{}, gateway.ErrAccessDisabled
	case provision.InviteFull:
		return provision.InviteReply{}, gateway.ErrInviteFull
	case provision.GrantUsed, provision.GrantExpired, provision.GrantInvalid:
		return provision.InviteReply{}, gateway.GrantFailure(r.Failure)
	case provision.Denied:
		return provision.InviteReply{}, gateway.ErrAccessRefused
	}
	return provision.InviteReply{}, gateway.ErrAccessUncertain
}

// The gateway supplies only an authenticated provider subject. The broker
// resolves its committed binding and never accepts a client-selected UID.
func (gatewayBroker) ReadQuota(ctx context.Context, subject string) (gateway.Quota, gateway.QuotaFilesystem, error) {
	r, err := (provision.Client{SocketPath: provision.BrokerSocket, SocketOwnerUID: 0}).Exchange(ctx, provision.Request{Version: 1, Operation: "quota_read", Provider: provision.ProviderOf(subject), ID: subject})
	if err == nil && r.Failure == provision.Denied {
		return gateway.Quota{}, gateway.QuotaFilesystem{}, gateway.ErrBoundUserNotFound
	}
	if err != nil || r.Failure != "" || r.Quota == nil {
		return gateway.Quota{}, gateway.QuotaFilesystem{}, gateway.ErrBrokerUnavailable
	}
	if r.Quota.NotInUse {
		return gateway.Quota{}, gateway.QuotaFilesystem{CapacityBytes: r.Quota.CapacityBytes, FreeBytes: r.Quota.FreeBytes}, gateway.ErrQuotaNotInUse
	}
	return gateway.Quota{UsageBytes: r.Quota.UsageBytes, LimitBytes: r.Quota.LimitBytes}, gateway.QuotaFilesystem{CapacityBytes: r.Quota.CapacityBytes, FreeBytes: r.Quota.FreeBytes}, nil
}
func (gatewayBroker) ReadFilesystem(ctx context.Context) (gateway.QuotaFilesystem, error) {
	r, err := (provision.Client{SocketPath: provision.BrokerSocket, SocketOwnerUID: 0}).Exchange(ctx, provision.Request{Version: 1, Operation: provision.OpQuotaFilesystem, Provider: "github", ID: "0"})
	if err != nil || r.Failure != "" || r.Filesystem == nil || r.Filesystem.CapacityBytes == 0 || r.Filesystem.FreeBytes > r.Filesystem.CapacityBytes {
		return gateway.QuotaFilesystem{}, gateway.ErrBrokerUnavailable
	}
	return gateway.QuotaFilesystem{CapacityBytes: r.Filesystem.CapacityBytes, FreeBytes: r.Filesystem.FreeBytes}, nil
}

func (gatewayBroker) ListQuotas(ctx context.Context) ([]gateway.QuotaRow, gateway.QuotaFilesystem, error) {
	return collectQuotaPages(ctx, func(ctx context.Context, r provision.Request) (provision.Reply, error) {
		return (provision.Client{SocketPath: provision.BrokerSocket, SocketOwnerUID: 0}).Exchange(ctx, r)
	})
}

func collectQuotaPages(ctx context.Context, exchange func(context.Context, provision.Request) (provision.Reply, error)) ([]gateway.QuotaRow, gateway.QuotaFilesystem, error) {
	rows := make([]gateway.QuotaRow, 0)
	next := ""
	var generation, epoch uint64
	var fs gateway.QuotaFilesystem
	seen := map[string]bool{}
	for {
		r, err := exchange(ctx, provision.Request{Version: 1, Operation: "quota_list", Provider: "github", ID: "0", Candidate: next})
		if err != nil || r.Failure != "" || r.Quotas == nil || generation != 0 && (r.Generation != generation || r.Epoch != epoch) {
			return nil, fs, gateway.ErrBrokerUnavailable
		}
		if generation == 0 {
			fs = gateway.QuotaFilesystem{CapacityBytes: r.Quotas.CapacityBytes, FreeBytes: r.Quotas.FreeBytes}
			if r.Quotas.NotInUse {
				return rows, fs, gateway.ErrQuotaNotInUse
			}
		}
		if r.Quotas.NotInUse {
			return nil, fs, gateway.ErrBrokerUnavailable
		}
		generation, epoch = r.Generation, r.Epoch
		if r.Quotas.CapacityBytes != fs.CapacityBytes {
			return nil, fs, gateway.ErrBrokerUnavailable
		}
		for _, q := range r.Quotas.Rows {
			if seen[q.ID] || len(rows) >= 4096 {
				return nil, fs, gateway.ErrBrokerUnavailable
			}
			seen[q.ID] = true
			rows = append(rows, gateway.QuotaRow{BoundUser: gateway.BoundUser{ID: q.ID, Username: q.Username}, Quota: gateway.Quota{UsageBytes: q.UsageBytes, LimitBytes: q.LimitBytes}, Unavailable: q.Unavailable, RemovalDue: q.RemovalDue})
		}
		if r.Next == "" {
			return rows, fs, nil
		}
		offset, err := strconv.Atoi(r.Next)
		if err != nil || offset != len(rows) || len(r.Quotas.Rows) == 0 {
			return nil, fs, gateway.ErrBrokerUnavailable
		}
		next = r.Next
	}
}

func (gatewayBroker) SetQuota(ctx context.Context, subject string, limit uint64) error {
	r, err := (provision.Client{SocketPath: provision.BrokerSocket, SocketOwnerUID: 0}).Exchange(ctx, provision.Request{Version: 1, Operation: "quota_set", Provider: provision.ProviderOf(subject), ID: subject, LimitBytes: &limit})
	if err == nil && r.Failure == provision.Denied {
		return gateway.ErrBoundUserNotFound
	}
	if err == nil && r.Failure == provision.QuotaNotInUse {
		return gateway.ErrQuotaNotInUse
	}
	if err != nil || r.Failure != "" || r.Quota == nil || r.Quota.LimitBytes != limit {
		return gateway.ErrBrokerUnavailable
	}
	return nil
}

// Admission operations (ADR 0030). A reply that does not arrive, or a
// state_unavailable after which the broker may already have committed, is
// uncertain; only the broker's fixed refusals are definite.
func (gatewayBroker) brokerAccess(ctx context.Context, r provision.Request) (provision.Reply, error) {
	return (provision.Client{SocketPath: provision.BrokerSocket, SocketOwnerUID: 0}).Exchange(ctx, r)
}
func (b gatewayBroker) AccessList(ctx context.Context) (gateway.AccessPage, error) {
	return collectAccessPages(ctx, b.brokerAccess)
}
func (b gatewayBroker) AccessRead(ctx context.Context, id string) (gateway.AccessPage, error) {
	r, err := b.brokerAccess(ctx, provision.Request{Version: 1, Operation: "access_read", Provider: provision.ProviderOf(id), ID: id})
	if err != nil || r.Failure != "" || r.Access == nil || len(r.Access.Rows) > 1 || len(r.Access.Rows) == 1 && r.Access.Rows[0].ID != id {
		return gateway.AccessPage{}, gateway.ErrBrokerUnavailable
	}
	return accessPage(*r.Access), nil
}
func (b gatewayBroker) Admit(ctx context.Context, id, loginHint, actor string) (gateway.AccessRow, error) {
	return accessWrite(b.brokerAccess(ctx, provision.Request{Version: 1, Operation: "admit", Provider: provision.ProviderOf(id), ID: id, LoginHint: loginHint, Actor: actor}))
}
func (b gatewayBroker) Withdraw(ctx context.Context, id, actor string, keepAccount bool) (gateway.AccessRow, error) {
	return accessWrite(b.brokerAccess(ctx, provision.Request{Version: 1, Operation: "withdraw", Provider: provision.ProviderOf(id), ID: id, Actor: actor, KeepAccount: keepAccount}))
}

// Removal operations (ADR 0037). As with admission, only the broker's fixed
// refusals are definite.
func (b gatewayBroker) ScheduleRemoval(ctx context.Context, id, loginHint, actor, when string) (gateway.AccessRow, error) {
	return accessWrite(b.brokerAccess(ctx, provision.Request{Version: 1, Operation: provision.OpRemovalSchedule, Provider: provision.ProviderOf(id), ID: id, LoginHint: loginHint, Actor: actor, When: when}))
}
func (b gatewayBroker) CancelRemoval(ctx context.Context, id, actor string) (gateway.AccessRow, error) {
	return accessWrite(b.brokerAccess(ctx, provision.Request{Version: 1, Operation: provision.OpRemovalCancel, Provider: provision.ProviderOf(id), ID: id, Actor: actor}))
}

// StopRevoked asks the broker to stop every revoked person's listeners.
// Any failure, including a missing reply, means some may still run.
func (b gatewayBroker) StopRevoked(ctx context.Context) error {
	r, err := b.brokerAccess(ctx, provision.Request{Version: 1, Operation: provision.OpStopRevoked, Provider: "github", ID: "0"})
	if err != nil || r.Failure != "" || r.Access == nil || len(r.Access.Rows) != 0 {
		return gateway.ErrAccessUncertain
	}
	return nil
}

// Team source operations. As with admission, only the broker's fixed
// refusals are definite; a missing reply or state_unavailable is uncertain.
func (b gatewayBroker) Teams(ctx context.Context) ([]gateway.TeamSource, error) {
	r, err := b.brokerAccess(ctx, provision.Request{Version: 1, Operation: provision.OpTeamList, Provider: "github", ID: "0"})
	if err != nil || r.Failure != "" || r.Access == nil {
		return nil, gateway.ErrBrokerUnavailable
	}
	return teamSources(*r.Access), nil
}
func (b gatewayBroker) AddTeam(ctx context.Context, orgID, org, slug, actor string) ([]gateway.TeamSource, error) {
	return teamWrite(b.brokerAccess(ctx, provision.Request{Version: 1, Operation: provision.OpTeamAdd, Provider: "github", ID: orgID, LoginHint: org, Slug: slug, Actor: actor}))
}
func (b gatewayBroker) RemoveTeam(ctx context.Context, orgID, slug, actor string) ([]gateway.TeamSource, error) {
	return teamWrite(b.brokerAccess(ctx, provision.Request{Version: 1, Operation: provision.OpTeamRemove, Provider: "github", ID: orgID, Slug: slug, Actor: actor}))
}
func (b gatewayBroker) TeamSignIn(ctx context.Context, id, login string, observed []gateway.TeamObservation) error {
	obs := make([]provision.TeamObservation, 0, len(observed))
	for _, o := range observed {
		obs = append(obs, provision.TeamObservation{OrgID: o.OrgID, Slug: o.Slug, TeamID: o.TeamID, State: o.State})
	}
	r, err := b.brokerAccess(ctx, provision.Request{Version: 1, Operation: provision.OpTeamSignIn, Provider: "github", ID: id, LoginHint: login, Teams: obs})
	if err == nil && r.Failure == "" && r.Access != nil && len(r.Access.Rows) <= 1 {
		return nil
	}
	_, err = accessWrite(r, err)
	if err == nil {
		err = gateway.ErrAccessUncertain
	}
	return err
}
func (b gatewayBroker) Forget(ctx context.Context, id, actor string) (gateway.AccessRow, error) {
	return accessWrite(b.brokerAccess(ctx, provision.Request{Version: 1, Operation: provision.OpForget, Provider: "github", ID: id, Actor: actor}))
}

func teamWrite(r provision.Reply, err error) ([]gateway.TeamSource, error) {
	if err == nil && r.Failure == "" {
		if r.Access == nil {
			return nil, gateway.ErrAccessUncertain
		}
		return teamSources(*r.Access), nil
	}
	_, err = accessWrite(r, err)
	return nil, err
}

func teamSources(p provision.AccessPage) []gateway.TeamSource {
	out := make([]gateway.TeamSource, 0, len(p.Teams))
	for _, t := range p.Teams {
		out = append(out, gateway.TeamSource{OrgID: t.OrgID, Org: t.Org, Slug: t.Slug, TeamID: t.TeamID, OperatorOwned: t.OperatorOwned, Actor: t.Actor, At: t.At, UnavailableAt: t.UnavailableAt})
	}
	return out
}

func accessWrite(r provision.Reply, err error) (gateway.AccessRow, error) {
	if err != nil {
		return gateway.AccessRow{}, gateway.ErrAccessUncertain
	}
	switch r.Failure {
	case "":
	case provision.RuntimeDisabled:
		return gateway.AccessRow{}, gateway.ErrAccessDisabled
	case provision.RuntimeFull:
		return gateway.AccessRow{}, gateway.ErrAccessFull
	case provision.AdmissionOpen:
		return gateway.AccessRow{}, gateway.ErrAccessOpen
	case provision.OperatorOwned:
		return gateway.AccessRow{}, gateway.ErrOperatorOwned
	case provision.Drift:
		return gateway.AccessRow{}, gateway.ErrAccessDrift
	case provision.StateUnavailable:
		return gateway.AccessRow{}, gateway.ErrAccessUncertain
	case provision.RemovalPending:
		return gateway.AccessRow{}, gateway.ErrRemovalPending
	case provision.RemovalStarted:
		return gateway.AccessRow{}, gateway.ErrRemovalStarted
	default:
		return gateway.AccessRow{}, gateway.ErrAccessRefused
	}
	if r.Access == nil || len(r.Access.Rows) != 1 {
		return gateway.AccessRow{}, gateway.ErrAccessUncertain
	}
	return accessPage(*r.Access).Rows[0], nil
}

// Live-limit operations. Only the broker's fixed refusals are definite; a
// missing reply or state_unavailable after a write is uncertain.
func (b gatewayBroker) LiveLimits(ctx context.Context) (gateway.LiveLimits, error) {
	r, err := b.brokerAccess(ctx, provision.Request{Version: 1, Operation: provision.OpLiveLimitList, Provider: "github", ID: "0"})
	if err != nil || r.Failure != "" || r.LiveLimits == nil {
		return gateway.LiveLimits{}, gateway.ErrBrokerUnavailable
	}
	return liveLimits(*r.LiveLimits), nil
}
func (b gatewayBroker) SetLiveLimit(ctx context.Context, subject string, limit int) (gateway.LiveLimits, error) {
	request := provision.Request{Version: 1, Operation: provision.OpLiveLimitClear, Provider: provision.ProviderOf(subject), ID: subject}
	if subject == "" {
		request.ID = "0"
	}
	if limit != 0 {
		request.Operation, request.LiveLimit = provision.OpLiveLimitSet, &limit
	}
	r, err := b.brokerAccess(ctx, request)
	switch {
	case err != nil || r.Failure == provision.StateUnavailable:
		return gateway.LiveLimits{}, gateway.ErrLiveLimitUncertain
	case r.Failure == provision.Denied:
		return gateway.LiveLimits{}, gateway.ErrBoundUserNotFound
	case r.Failure != "":
		return gateway.LiveLimits{}, gateway.ErrBrokerUnavailable
	case r.LiveLimits == nil:
		return gateway.LiveLimits{}, gateway.ErrLiveLimitUncertain
	}
	return liveLimits(*r.LiveLimits), nil
}
func liveLimits(p provision.LiveLimitPage) gateway.LiveLimits {
	out := gateway.LiveLimits{Default: p.Default, People: make([]gateway.LiveLimitPerson, 0, len(p.People))}
	for _, x := range p.People {
		out.People = append(out.People, gateway.LiveLimitPerson{ID: x.ID, Limit: x.Limit})
	}
	return out
}

func (b gatewayBroker) ReadSiteRules(ctx context.Context) (siterules.AdminState, error) {
	return b.siteRulesExchange(ctx, provision.Request{Version: 1, Operation: provision.OpSiteRulesList, Provider: "github", ID: "0"})
}

func (b gatewayBroker) EditSiteRule(ctx context.Context, edit siterules.Edit, actor string) (siterules.AdminState, error) {
	return b.siteRulesExchange(ctx, provision.Request{Version: 1, Operation: provision.OpSiteRuleEdit, Provider: "github", ID: "0", Actor: actor, SiteRule: &edit})
}

func (b gatewayBroker) siteRulesExchange(ctx context.Context, request provision.Request) (siterules.AdminState, error) {
	r, err := b.brokerAccess(ctx, request)
	if err != nil {
		return siterules.AdminState{}, siterules.ErrUnavailable
	}
	switch r.Failure {
	case provision.SiteRuleDeclared:
		return siterules.AdminState{}, siterules.ErrDeclared
	case provision.SiteRulesApply:
		return siterules.AdminState{}, siterules.ErrApplyRequired
	case provision.SiteRuleConflict:
		return siterules.AdminState{}, siterules.ErrConflict
	case "":
		if r.SiteRules != nil {
			return *r.SiteRules, nil
		}
	}
	return siterules.AdminState{}, siterules.ErrUnavailable
}

func (b gatewayBroker) ReadSiteRulesSnapshot() (siterules.Snapshot, error) {
	snapshot, err := installed.Read()
	if errors.Is(err, core.ErrOperatorFileMissing) {
		// Older installations can upgrade without publishing site rules.
		return siterules.Snapshot{}, nil
	}
	return snapshot, err
}

func (b gatewayBroker) ReadSiteText() (siterules.Snapshot, error) { return b.ReadSiteRulesSnapshot() }

func (b gatewayBroker) SetSiteText(ctx context.Context, revision uint64, text, actor string) (uint64, error) {
	r, err := b.brokerAccess(ctx, provision.Request{
		Version: 1, Operation: provision.OpSiteTextSet, Provider: "github", ID: "0", Actor: actor,
		SiteText: &provision.SiteTextEdit{Revision: revision, Text: text},
	})
	if err != nil {
		return 0, gateway.ErrBrokerUnavailable
	}
	if r.Failure == provision.SiteTextConflict {
		return 0, gateway.ErrSiteTextConflict
	}
	if r.Failure != "" || r.SiteTextRevision == 0 {
		return 0, gateway.ErrBrokerUnavailable
	}
	return r.SiteTextRevision, nil
}

// Integration app operations. As with admission, only the broker's fixed
// refusals are definite; a missing reply or state_unavailable is uncertain.
func (b gatewayBroker) IntegrationList(ctx context.Context) (gateway.IntegrationApps, error) {
	r, err := b.brokerAccess(ctx, provision.Request{Version: 1, Operation: provision.OpIntegrationList, Provider: "all", ID: "0"})
	if err != nil || r.Failure != "" || r.Integrations == nil {
		return gateway.IntegrationApps{}, gateway.ErrBrokerUnavailable
	}
	return integrationApps(*r.Integrations), nil
}
func (b gatewayBroker) SetIntegrationApp(ctx context.Context, provider string, fields map[string]string, actor string) (gateway.IntegrationApps, error) {
	return integrationWrite(b.brokerAccess(ctx, provision.Request{Version: 1, Operation: provision.OpIntegrationSet, Provider: provider, ID: "0", Actor: actor, Fields: fields}))
}
func (b gatewayBroker) ClearIntegrationApp(ctx context.Context, provider, actor string) (gateway.IntegrationApps, error) {
	return integrationWrite(b.brokerAccess(ctx, provision.Request{Version: 1, Operation: provision.OpIntegrationClear, Provider: provider, ID: "0", Actor: actor}))
}

func (b gatewayBroker) SetIntegrationTenant(ctx context.Context, tenant, label, actor string) (gateway.IntegrationApps, error) {
	return integrationWrite(b.brokerAccess(ctx, provision.Request{Version: 1, Operation: provision.OpIntegrationTenantSet, Provider: integrationapps.TenantsKey, ID: "0", Actor: actor, Fields: map[string]string{"tenant_id": tenant, "label": label}}))
}
func (b gatewayBroker) RemoveIntegrationTenant(ctx context.Context, tenant, actor string) (gateway.IntegrationApps, error) {
	return integrationWrite(b.brokerAccess(ctx, provision.Request{Version: 1, Operation: provision.OpIntegrationTenantRemove, Provider: integrationapps.TenantsKey, ID: "0", Actor: actor, Fields: map[string]string{"tenant_id": tenant}}))
}

func integrationWrite(r provision.Reply, err error) (gateway.IntegrationApps, error) {
	if err != nil {
		return gateway.IntegrationApps{}, gateway.ErrIntegrationUncertain
	}
	switch r.Failure {
	case "":
	case provision.BrowserSetupOff:
		return gateway.IntegrationApps{}, gateway.ErrBrowserSetupOff
	case provision.HostBusy:
		return gateway.IntegrationApps{}, gateway.ErrHostBusy
	case provision.IntegrationsFile:
		return gateway.IntegrationApps{}, gateway.ErrIntegrationsFile
	case provision.TenantsFull:
		return gateway.IntegrationApps{}, gateway.ErrTenantsFull
	case provision.StateUnavailable:
		return gateway.IntegrationApps{}, gateway.ErrIntegrationUncertain
	default:
		return gateway.IntegrationApps{}, gateway.ErrIntegrationRefused
	}
	if r.Integrations == nil {
		return gateway.IntegrationApps{}, gateway.ErrIntegrationUncertain
	}
	return integrationApps(*r.Integrations), nil
}

func integrationApps(p provision.IntegrationPage) gateway.IntegrationApps {
	out := gateway.IntegrationApps{BrowserSetup: p.BrowserSetup, Apps: make([]gateway.IntegrationApp, 0, len(p.Apps)), Tenants: make([]gateway.IntegrationTenant, 0, len(p.Tenants)), TenantsInvalid: p.TenantsInvalid}
	for _, x := range p.Apps {
		out.Apps = append(out.Apps, gateway.IntegrationApp{Provider: x.Provider, ClientID: x.ClientID, TenantID: x.TenantID, Usable: x.Usable, Source: x.Source, Actor: x.Actor, At: x.At})
	}
	for _, x := range p.Tenants {
		out.Tenants = append(out.Tenants, gateway.IntegrationTenant{TenantID: x.TenantID, Label: x.Label, Source: x.Source, Actor: x.Actor, At: x.At})
	}
	return out
}

func accessPage(p provision.AccessPage) gateway.AccessPage {
	out := gateway.AccessPage{Mode: p.Mode, RuntimeAdmission: p.RuntimeAdmission, Rows: make([]gateway.AccessRow, 0, len(p.Rows))}
	for _, x := range p.Rows {
		row := gateway.AccessRow{ID: x.ID, Source: x.Source, State: x.State, Username: x.Username, LoginHint: x.LoginHint, Actor: x.Actor, At: x.At, TeamState: x.TeamState, Teams: x.Teams}
		if x.Removal != nil {
			row.Removal = &gateway.RemovalState{Stage: x.Removal.Stage, Due: x.Removal.Due, Actor: x.Removal.Actor, At: x.Removal.At, Reason: x.Removal.Reason}
		}
		out.Rows = append(out.Rows, row)
	}
	return out
}

// collectAccessPages reads the whole admission list at one epoch.
func collectAccessPages(ctx context.Context, exchange func(context.Context, provision.Request) (provision.Reply, error)) (gateway.AccessPage, error) {
	var out gateway.AccessPage
	next := ""
	var epoch, generation uint64
	seen := map[string]bool{}
	for {
		r, err := exchange(ctx, provision.Request{Version: 1, Operation: "access_list", Provider: "github", ID: "0", Candidate: next})
		if err != nil || r.Failure != "" || r.Access == nil || epoch != 0 && (r.Epoch != epoch || r.Generation != generation || r.Access.Mode != out.Mode || r.Access.RuntimeAdmission != out.RuntimeAdmission) {
			return gateway.AccessPage{}, gateway.ErrBrokerUnavailable
		}
		page := accessPage(*r.Access)
		if epoch == 0 {
			out = gateway.AccessPage{Mode: page.Mode, RuntimeAdmission: page.RuntimeAdmission, Rows: []gateway.AccessRow{}}
		}
		epoch, generation = r.Epoch, r.Generation
		for _, row := range page.Rows {
			if seen[row.ID] || len(out.Rows) >= 1024 {
				return gateway.AccessPage{}, gateway.ErrBrokerUnavailable
			}
			seen[row.ID] = true
			out.Rows = append(out.Rows, row)
		}
		if r.Next == "" {
			return out, nil
		}
		offset, err := strconv.Atoi(r.Next)
		if err != nil || offset != len(out.Rows) || len(page.Rows) == 0 {
			return gateway.AccessPage{}, gateway.ErrBrokerUnavailable
		}
		next = r.Next
	}
}
