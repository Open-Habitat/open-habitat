//go:build linux

package daemon

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"time"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/diagnostic"
	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/internal/transport"
	"github.com/open-habitat/open-habitat/runtime/core/providerregistry"
)

const (
	workerModelWireLimit      = 64 << 10
	taskfleetModelResolverEnv = "TASKFLEET_MODEL_RESOLVER=/opt/open-habitat/core/taskfleet/model-resolver"
)

func warnOldWorkerTaskfleet(ctx context.Context, home string) {
	var version struct {
		Schema int `json:"schema_version"`
		Data   struct {
			Version string `json:"version"`
		} `json:"data"`
	}
	if taskfleetRead(ctx, home, []string{"version", "--output", "json"}, &version) && version.Schema == 1 &&
		taskfleetVersionAtLeast(version.Data.Version, 0) && !taskfleetVersionAtLeast(version.Data.Version, 28) {
		diagnostic.New(os.Stderr, "daemon").Warn("taskfleet_model_resolver", "reason", "taskfleet_on_path_older_than_0_28_0")
	}
}

type workerModelRequest struct {
	SchemaVersion int      `json:"schema_version"`
	Harness       string   `json:"harness"`
	Profile       string   `json:"profile"`
	Executable    string   `json:"executable"`
	Args          []string `json:"args"`
	LaunchDir     string   `json:"launch_dir"`
	Interaction   string   `json:"interaction"`
	Resume        *struct {
		Harness string `json:"harness"`
		ID      string `json:"session_id"`
		Path    string `json:"path"`
	} `json:"resume_session"`
}

type workerModelReply struct {
	Model       string                    `json:"model,omitempty"`
	Args        []string                  `json:"args,omitzero"`
	Code        string                    `json:"code,omitempty"`
	Message     string                    `json:"message,omitempty"`
	Detail      *workerModelRefusalDetail `json:"detail,omitempty"`
	unavailable bool
}

var workerCheckUnavailable = workerModelReply{unavailable: true}

// ResolveWorkerModel is Taskfleet's same-UID stdin protocol, not an agent HTTP
// endpoint. The caller cannot select a different home, registry or native runtime.
func ResolveWorkerModel(ctx context.Context, cfg transport.Config, in io.Reader, out io.Writer) error {
	return resolveWorkerModelWire(ctx, cfg, in, out, core.LoadSharedPiRuntime, nil)
}

// decodeWorkerModelRequest names what it did not accept by field, never by
// value: arguments can carry a secret.
func decodeWorkerModelRequest(b []byte) (req workerModelRequest, problem string) {
	if len(b) > workerModelWireLimit {
		return req, "too large"
	}
	d := json.NewDecoder(bytes.NewReader(b))
	d.DisallowUnknownFields()
	if d.Decode(&req) != nil || d.Decode(new(any)) != io.EOF {
		return req, "not the expected JSON object"
	}
	switch {
	case req.SchemaVersion != 1:
		return req, "schema_version"
	case req.Harness == "":
		return req, "harness"
	case req.Profile == "":
		return req, "profile"
	case req.Executable == "":
		return req, "executable"
	case req.Args == nil:
		return req, "args"
	case !filepath.IsAbs(req.LaunchDir):
		return req, "launch_dir"
	}
	switch req.Interaction {
	// Taskfleet's word for a run created with --interactive is
	// explicit-interactive.
	case "autonomous", "explicit-interactive", "interactive":
		return req, ""
	}
	return req, "interaction"
}

func resolveWorkerModelWire(ctx context.Context, cfg transport.Config, in io.Reader, out io.Writer, runtime func() (*core.PiRuntimeConfig, error), rules siteRulesReader) error {
	b, err := io.ReadAll(io.LimitReader(in, workerModelWireLimit+1))
	if err != nil {
		return err
	}
	req, problem := decodeWorkerModelRequest(b)
	if problem != "" {
		return json.NewEncoder(out).Encode(workerModelReply{Code: "invalid_model_request", Message: "Invalid Taskfleet model resolver request (" + problem + "); use the supported Taskfleet protocol."})
	}
	// Leave Taskfleet time to receive our structured refusal before its 10s cap.
	ctx, cancel := context.WithTimeout(ctx, 8*time.Second)
	defer cancel()
	reply := checkWorkerModel(ctx, cfg, req, runtime, rules)
	if reply.unavailable || ctx.Err() != nil && reply.Detail == nil {
		// Taskfleet distinguishes a policy decision from a check that did not
		// complete; only the latter releases a create's idempotency key.
		return errors.New("worker model check unavailable")
	}
	return json.NewEncoder(out).Encode(reply)
}

func checkWorkerModel(ctx context.Context, cfg transport.Config, req workerModelRequest, loadRuntime func() (*core.PiRuntimeConfig, error), rules siteRulesReader) workerModelReply {
	home := cfg.Home
	limits := rules.limits()
	unresolved := workerModelReply{Code: "worker_model_required", Message: "Cannot verify the worker's model; choose an available, concrete provider/model in a Pi profile."}
	if p, err := readPreferences(home); err == nil && p.Language == "fi" {
		unresolved.Message = "Työagentin mallia ei voitu varmistaa; valitse Pi-profiilissa käytettävissä oleva tarjoaja ja malli."
	}
	cwd, err := os.Getwd()
	if err != nil {
		return workerCheckUnavailable
	}
	launchDir, err := filepath.EvalSymlinks(req.LaunchDir)
	if err != nil {
		return workerCheckUnavailable
	}
	if launchDir != cwd {
		return unresolved
	}
	if records, err := readWorkspaceSubscriptionRecords(home); err != nil {
		return workerModelReply{Code: "subscription_enforcement_unavailable", Message: "Habitat could not check workspace sign-ins."}
	} else if len(records.SignIns) != 0 {
		workspace, proof := workerWorkspace(ctx, cfg, cwd)
		choice, saved := records.Choices[workspace]
		if !proof || workspace != "" && !saved || choice.SubscriptionID != "" {
			return workerModelReply{Code: subscriptionUnsupported, Message: "Managed workers require a workspace on the personal sign-in."}
		}
	}
	if req.Harness == "claude" {
		return resolveClaudeWorkerModel(home, cwd, "/etc/claude-code", req, unresolved, warnUnknownClaudeWorkerGateway, limits)
	}
	if req.Harness != "pi" || filepath.Base(req.Executable) != "pi" || os.Getenv("PI_CODING_AGENT_DIR") != "" {
		return unresolved
	}
	dir, err := os.Open(".")
	if err != nil {
		return workerCheckUnavailable
	}
	defer dir.Close()
	options, ok := parseWorkerPiArgs(req.Args)
	if !ok {
		return unresolved
	}
	runtime, err := loadRuntime()
	if err != nil || runtime == nil {
		return workerCheckUnavailable
	}
	var choice scheduleModelChoice
	var source string
	switch {
	case req.Resume != nil:
		session := req.Resume
		if session.Harness != "pi" || !sessionIDPattern.MatchString(session.ID) || !filepath.IsAbs(session.Path) {
			return unresolved
		}
		observed := latestNativeModel(session.Path, os.Geteuid(), session.ID, cwd)
		if observed == nil {
			return unresolved
		}
		// Retry argv is the previously pinned pair; a resident may have since
		// switched models in that native session. Check what it will resume.
		choice = scheduleModelChoice{Provider: observed.Provider, Model: observed.Model}
		source = "explicit"
	case options.model != "":
		choice = workerExplicitChoice(options.provider, options.model)
		source = "profile"
		// Taskfleet v1 does not distinguish an appended --model-fallback
		// from the same --model in a profile. Do not invent its provenance.
		if options.provider == "" && options.model == choice.pair() {
			source = "profile_or_explicit"
		}
	default:
		workspace, ok := workerWorkspace(ctx, cfg, cwd)
		if !ok {
			return workerCheckUnavailable
		}
		p, err := readPreferences(home)
		if err != nil {
			return workerCheckUnavailable
		}
		if model, ok := p.WorkspaceModels[workspace]; ok {
			choice = scheduleModelChoice{Provider: model.Provider, Model: model.Model, thinking: model.Thinking}
			source = "workspace_default"
		} else {
			if options.scoped {
				return unresolved
			}
			trust := options.trust
			if trust == "" {
				trust = "either"
			}
			var code string
			choice, code = nativeBackgroundModel(ctx, home, runtime, dir, trust)
			switch code {
			case "native_source_unavailable":
				return workerCheckUnavailable
			case "schedule_model_required":
				return unresolved
			}
			source = choice.Source
		}
	}
	if options.thinking != "" {
		choice.thinking = options.thinking
	}
	device := &PiDevice{Home: home, Node: runtime.Node, Entry: runtime.Entry, Manifest: runtime.Manifest, TrustedRuntime: true, SiteRules: rules}
	// Report the policy restriction even if the pair subsequently lost its key.
	if scheduleModel.MatchString(choice.pair()) {
		r := workerRouteRefusal(home, choice.Provider, choice.Model, source)
		if r.Code == "" && limits.Limited() {
			r = workerRuleRefusal(home, choice.Provider, choice.Model, source, aiRouteOff(limits, home, choice.Provider))
		}
		if r.Code != "" {
			r.Detail.Alternatives = workerModelAlternatives(ctx, device, choice.thinking)
			return r
		}
	}
	if !piConversationProvider(choice.Provider) || !scheduleModel.MatchString(choice.pair()) {
		return unresolved
	}
	catalog, err := device.modelSettings(ctx, "worker-catalog", "")
	if err != nil || catalog.CatalogStatus != "native_cached" {
		return workerCheckUnavailable
	}
	for _, model := range catalog.Models {
		if model.Provider == choice.Provider && model.ID == choice.Model && (choice.thinking == "" || slices.Contains(model.ThinkingLevels, choice.thinking)) {
			if choice.Provider == "claude-bridge" {
				switch (&claudeLogin{device: device}).status(ctx) {
				case "completed":
				case "unknown", "unavailable":
					return workerCheckUnavailable
				default:
					return unresolved
				}
			}
			// Provider qualification alone is only a preference in Pi. The
			// explicit provider constrains the search; the qualified ID also
			// round-trips IDs which themselves start with the provider name.
			args := append(options.keep, "--provider", choice.Provider, "--model", choice.pair())
			if options.thinking == "" && choice.thinking != "" {
				args = append(args, "--thinking", choice.thinking)
			}
			return workerModelReply{Model: choice.pair(), Args: args}
		}
	}
	return unresolved
}

const maxWorkerAlternatives = 32 // Well below Taskfleet's 16 KiB detail limit.

func workerModelAlternatives(ctx context.Context, device *PiDevice, thinking string) []string {
	// Suggestions are best-effort; do not make a known refusal depend on
	// catalog or credential availability. The wire may still return the known
	// refusal if this optional lookup consumed the remaining time.
	budget, cancel := context.WithTimeout(ctx, 2*time.Second)
	defer cancel()
	alternatives := []string{}
	catalog, err := device.modelSettings(budget, "worker-catalog", "")
	if err != nil || catalog.CatalogStatus != "native_cached" {
		return alternatives
	}
	bridgeReady := false
	if slices.ContainsFunc(catalog.Models, func(m piModel) bool { return m.Provider == "claude-bridge" }) {
		bridgeReady = (&claudeLogin{device: device}).status(budget) == "completed"
	}
	for _, model := range catalog.Models {
		pair := model.Provider + "/" + model.ID
		if piConversationProvider(model.Provider) && scheduleModel.MatchString(pair) && !providerregistry.IsInteractiveOnly(model.Provider) &&
			(model.Provider != "claude-bridge" || bridgeReady) && (thinking == "" || slices.Contains(model.ThinkingLevels, thinking)) {
			alternatives = append(alternatives, pair)
		}
	}
	slices.Sort(alternatives)
	alternatives = slices.Compact(alternatives)
	return alternatives[:min(maxWorkerAlternatives, len(alternatives))]
}

func workerRouteRefusal(home, provider, model, source string) workerModelReply {
	if !providerregistry.IsInteractiveOnly(provider) {
		return workerModelReply{}
	}
	p, err := readPreferences(home)
	message := workerRefusalMessage(provider+"/"+model, err == nil && p.Language == "fi")
	return workerModelReply{Code: providerregistry.ModelInteractiveOnly, Message: message,
		Detail: &workerModelRefusalDetail{Provider: provider, Model: model, Reason: "chat_only", Source: source, Alternatives: []string{}}}
}

func workerRuleMessage(pair, reason string, finnish bool) string {
	return legacyWorkerRuleMessage(pair, reason, finnish) + workerFreshKeyAdvice(finnish)
}

func legacyWorkerRuleMessage(pair, reason string, finnish bool) string {
	if reason == siterules.OwnKeyOff {
		if finnish {
			return pair + ": sivuston sääntö on asettanut omat API-avaimet tauolle; valitse jokin sallituista malleista."
		}
		return pair + ": a site rule has paused personal API keys; choose one of the allowed models."
	}
	if finnish {
		return pair + ": sivuston sääntö on asettanut mallin tauolle; valitse jokin sallituista malleista."
	}
	return pair + ": a site rule has paused this model; choose one of the allowed models."
}

// workerRuleRefusal is a definite refusal while the rules pause the route. The
// worker is never started on another model instead.
func workerRuleRefusal(home, provider, model, source, reason string) workerModelReply {
	if reason == "" {
		return workerModelReply{}
	}
	p, err := readPreferences(home)
	return workerModelReply{Code: siterules.CapabilityOff, Message: workerRuleMessage(provider+"/"+model, reason, err == nil && p.Language == "fi"),
		Detail: &workerModelRefusalDetail{Provider: provider, Model: model, Reason: reason, Source: source, Alternatives: []string{}}}
}

func workerExplicitChoice(provider, model string) scheduleModelChoice {
	if prefix, id, ok := strings.Cut(model, "/"); ok && piConversationProvider(prefix) && (provider == "" || provider == prefix) {
		return scheduleModelChoice{Provider: prefix, Model: id}
	}
	return scheduleModelChoice{Provider: provider, Model: model}
}

// Only pass argv whose effect on Pi's startup is understood. In particular,
// an alternate agent directory, session flag or end-of-options marker can put
// the observed settings or the appended pin on the wrong side of Pi's parser.
type workerPiArgs struct {
	model, provider, thinking, trust string
	scoped                           bool
	keep                             []string
}

func parseWorkerPiArgs(args []string) (o workerPiArgs, ok bool) {
	for i := 0; i < len(args); i++ {
		arg := args[i]
		switch arg {
		case "--approve", "-a", "--no-approve", "-na":
			if o.trust != "" {
				return o, false
			}
			o.trust = "approve"
			if arg == "--no-approve" || arg == "-na" {
				o.trust = "deny"
			}
		case "--offline", "--verbose", "--no-tools", "-nt", "--no-builtin-tools", "-nbt", "--no-extensions", "-ne", "--no-mcp", "--no-skills", "-ns", "--no-prompt-templates", "-np", "--no-themes", "--no-context-files", "-nc":
		case "--model", "--provider", "--thinking", "--models", "--system-prompt", "--append-system-prompt", "--name", "-n", "--tools", "-t", "--exclude-tools", "-xt", "--extension", "-e", "--skill", "--prompt-template", "--theme", "--use-theme":
			if i+1 == len(args) || args[i+1] == "" || strings.HasPrefix(args[i+1], "-") {
				return o, false
			}
			i++
			value := args[i]
			switch arg {
			case "--model":
				if o.model != "" {
					return o, false
				}
				o.model = value
				continue
			case "--provider":
				if o.provider != "" {
					return o, false
				}
				o.provider = value
				continue
			case "--thinking":
				if o.thinking != "" || !validThinking(value) {
					return o, false
				}
				o.thinking = value
			case "--models":
				o.scoped = true
			}
			o.keep = append(o.keep, arg, value)
			continue
		default:
			return o, false
		}
		o.keep = append(o.keep, arg)
	}
	return o, o.provider == "" || o.model != ""
}

// A linked Taskfleet checkout has no separate Habitat workspace preference.
// Discover the workspace for its common Git directory, not the caller's chat.
func workerWorkspace(ctx context.Context, cfg transport.Config, cwd string) (string, bool) {
	home := cfg.Home
	src := filepath.Join(home, "src")
	inside := strings.HasPrefix(cwd, src+"/")
	name, _, _ := strings.Cut(strings.TrimPrefix(cwd, src+"/"), "/")
	// Workmux may place its worktrees outside ~/src. The actual checkout and
	// the Git common directory, not the container name, identify its target.
	cmd := exec.CommandContext(ctx, "/usr/bin/git", "rev-parse", "--path-format=absolute", "--git-common-dir")
	cmd.Dir = cwd
	cmd.Env = []string{"HOME=" + home, "PATH=/usr/bin:/bin", "GIT_OPTIONAL_LOCKS=0"}
	common, err := cmd.Output()
	if err == nil && len(common) <= 4096 && strings.HasSuffix(string(common), "\n") {
		path := strings.TrimSuffix(string(common), "\n")
		root := filepath.Dir(path)
		if filepath.Base(path) == ".git" && filepath.Dir(root) == src {
			name = filepath.Base(root)
			inside = true
		}
	} else if !inside || reservedWorkspaceName(name) {
		return "", false
	}
	if !inside || reservedWorkspaceName(name) {
		return "", true
	}
	discovery := Discover(cfg)
	for _, ws := range discovery.Entries {
		if ws.Name == name {
			return workspaceID(cfg, ws), ws.Metadata != "error"
		}
	}
	return "", false
}

// latestNativeEntry reads the active branch back from the tail and stops at
// the first match, so a long history is read only as far back as the answer.
func latestNativeEntry(path string, uid int, id, cwd string, matches func(historyEntry) bool) (historyEntry, bool) {
	for limit := 16; ; limit *= 8 {
		s := readNativeTail(path, uid, limit)
		if s.state != "readable" || s.id != id || s.cwd != cwd {
			return historyEntry{}, false
		}
		for i := len(s.entries) - 1; i >= 0; i-- {
			if matches(s.entries[i]) {
				return s.entries[i], true
			}
		}
		if s.olderComplete {
			return historyEntry{}, false
		}
	}
}

// The newest selection or physical reply identifies the route in native
// history. Pi can resume on a fallback without writing a model_change; a
// subsequent reply is evidence of the route the chat actually used.
func latestNativeModel(path string, uid int, id, cwd string) *piStartupChoice {
	var choice *piStartupChoice
	latestNativeEntry(path, uid, id, cwd, func(e historyEntry) bool {
		provider, model := e.ModelProvider, e.Model
		if e.Kind == "model_change" {
			provider, model, _ = strings.Cut(e.full, "/")
		}
		if provider == "" || model == "" {
			return false
		}
		choice = &piStartupChoice{Provider: provider, Model: model}
		return true
	})
	return choice
}
