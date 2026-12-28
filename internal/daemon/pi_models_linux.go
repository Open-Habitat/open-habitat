//go:build linux

package daemon

import (
	"bytes"
	"context"
	_ "embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"syscall"
	"time"
	"unicode/utf8"

	"github.com/open-habitat/open-habitat/internal/jsoncheck"
	"github.com/open-habitat/open-habitat/internal/transport"
	"github.com/open-habitat/open-habitat/runtime/core/providerregistry"
)

//go:embed pi_models_helper.mjs
var piModelsHelper string

var errModelUnavailable = errors.New("model_unavailable")
var errThinkingUnsupported = errors.New("thinking_unsupported")
var errModelListStale = errors.New("model_list_stale")
var errDefaultUpdateStale = errors.New("default_update_stale")

// Keep the row limit in sync with the helper and v1 model contract.
const maxPiModels = 200

type piModel struct {
	Provider       string   `json:"provider,omitempty"`
	ID             string   `json:"id"`
	Name           string   `json:"name"`
	Older          bool     `json:"older,omitempty"`
	Outcome        string   `json:"outcome,omitempty"`
	ObservedAt     string   `json:"observed_at,omitempty"`
	ThinkingLevels []string `json:"thinking_levels,omitempty"`
	ContextWindow  int64    `json:"context_window,omitempty"`
	// A pointer: zero is a valid reserve (compact only when the window is full).
	CompactionReserve *int64 `json:"compaction_reserve_tokens,omitempty"`
}

// A conditional action on one account-default transition, not another model preference.
type piDefaultUpdate struct {
	ID      string `json:"id"`
	Kind    string `json:"kind"`
	From    string `json:"from"`
	To      string `json:"to"`
	CanUndo bool   `json:"can_undo,omitempty"`
}

type piModelsResponse struct {
	SchemaVersion   int                      `json:"schema_version"`
	DefaultProvider *string                  `json:"default_provider"`
	DefaultModel    *string                  `json:"default_model"`
	DefaultThinking string                   `json:"default_thinking,omitempty"`
	DefaultManaged  bool                     `json:"default_managed,omitempty"`
	CatalogStatus   string                   `json:"catalog_status,omitempty"`
	AutoCompaction  *bool                    `json:"auto_compaction,omitempty"`
	Models          []piModel                `json:"models"`
	Routes          []providerregistry.Route `json:"routes,omitempty"`
	// The recap's automatic model per provider (background-model.mjs).
	BackgroundModels map[string]string `json:"background_models,omitempty"`
	// PausedDefault is the person's saved default while a site rule pauses its
	// route; the default fields then name a stand-in, or nothing.
	PausedDefault       string           `json:"paused_default,omitempty"`
	DefaultUpdate       *piDefaultUpdate `json:"default_update,omitempty"`
	DefaultCheckPending bool             `json:"default_check_pending,omitempty"`
}

// The native helper also reports scheduling provenance. It is not part of
// the browser catalog, whose schema rejects fields it does not recognize.
type piModelSettingsResult struct {
	piModelsResponse
	DefaultSource string `json:"default_source"`
	// Pi's own default model of each provider with models.
	ProviderDefaults map[string]string `json:"provider_defaults"`
	// The list and levels Pi's own SettingsManager reads and writes.
	EnabledModels            *[]string         `json:"enabled_models"`
	ModelThinkingLevels      map[string]string `json:"model_thinking_levels"`
	ModelListRevision        string            `json:"model_list_revision"`
	DefaultThinkingLevel     *string           `json:"default_thinking_level"`
	EffectiveDefaultThinking string            `json:"effective_default_thinking"`
	DefaultCheckCandidate    bool              `json:"default_check_candidate"`
	DefaultCheckSupported    *[]string         `json:"default_check_supported"`
	DefaultCheckMatched      bool              `json:"default_check_matched"`
	observations             map[string]modelObservation
}

// A goal is a suggestion, unlike an explicit picker choice. Skip an
// unavailable workspace default only when already falling back from a goal.
func resolveConversationModel(ctx context.Context, requested *piStartupChoice, workspace func() (*piStartupChoice, error), available func(context.Context, string, string, string) (bool, error)) (*piStartupChoice, bool, string) {
	missedGoal := false
	if requested != nil {
		ok, err := available(ctx, requested.Provider, requested.Model, requested.Thinking)
		if err != nil {
			return nil, false, "native_source_unavailable"
		}
		if ok {
			return requested, false, ""
		}
		if requested.Source != "goal" {
			return nil, false, "invalid_request"
		}
		missedGoal = true
	}
	choice, err := workspace()
	if err != nil {
		return nil, missedGoal, "native_source_unavailable"
	}
	if choice == nil {
		return nil, missedGoal, ""
	}
	ok, err := available(ctx, choice.Provider, choice.Model, choice.Thinking)
	if err != nil {
		return nil, missedGoal, "native_source_unavailable"
	}
	if !ok {
		if missedGoal {
			return nil, true, ""
		}
		return nil, false, "workspace_model_unavailable"
	}
	selected := *choice
	selected.Source = "workspace"
	return &selected, missedGoal, ""
}

// conversationModelAvailable checks the same native catalog for one-off and
// scheduled conversations, without changing the account's default.
func (c *ConversationController) conversationModelAvailable(ctx context.Context, provider, id, thinking string) (bool, error) {
	_, available, err := c.conversationCatalogModel(ctx, provider, id, thinking)
	return available, err
}

func (c *ConversationController) conversationCatalogModel(ctx context.Context, provider, id, thinking string) (string, bool, error) {
	if !piConversationProvider(provider) {
		return "", false, nil
	}
	if c.fixture {
		if c.fixtureCatalogModel != nil {
			return c.fixtureCatalogModel(provider, id, thinking)
		}
		return id, true, nil
	}
	if c.runtime == nil {
		return "", false, errors.New("native Pi runtime unavailable")
	}
	device := c.piDevice()
	catalog, err := device.catalog(ctx, "")
	if err != nil {
		return "", false, err
	}
	if catalog.CatalogStatus == "unavailable" {
		return "", false, errors.New("native Pi catalog unavailable")
	}
	for _, model := range catalog.Models {
		if model.Provider == provider && model.ID == id && (thinking == "" || slices.Contains(model.ThinkingLevels, thinking)) {
			// The bridge registers its models even before the separate Claude
			// subscription is connected. Catalog presence alone is not enough.
			if provider == "claude-bridge" && (&claudeLogin{device: device}).status(ctx) != "completed" {
				return "", false, nil
			}
			if strings.TrimSpace(model.Name) == "" {
				return model.ID, true, nil
			}
			return model.Name, true, nil
		}
	}
	return "", false, nil
}

// Models are Pi's catalog and default, never a host-owned preference.
func (p *PiDevice) catalog(ctx context.Context, selected string, thinking ...string) (piModelsResponse, error) {
	action := "list"
	if selected != "" {
		action = "select"
	}
	return p.modelSettings(ctx, action, selected, thinking...)
}

func (p *PiDevice) modelSettings(ctx context.Context, action, selected string, thinking ...string) (piModelsResponse, error) {
	result, err := p.modelSettingsAt(ctx, p.Home, action, selected, thinking...)
	return result.piModelsResponse, err
}

func (p *PiDevice) modelSettingsAt(ctx context.Context, dir, action, selected string, thinking ...string) (piModelSettingsResult, error) {
	return p.runModelSettings(ctx, dir, action, selected, nil, "", nil, thinking...)
}

func (p *PiDevice) modelListSettingsAt(ctx context.Context, dir, action string, input []byte) (piModelSettingsResult, error) {
	return p.runModelSettings(ctx, dir, action, "", input, "", nil)
}

func (p *PiDevice) runModelSettings(ctx context.Context, dir, action, selected string, input []byte, credential string, check *defaultCheckInput, thinking ...string) (piModelSettingsResult, error) {
	var result piModelSettingsResult
	if err := p.validateConfiguration(); err != nil {
		return result, err
	}
	if err := p.validateCredentials(); err != nil {
		return result, err
	}
	if err := p.validateSettings(); err != nil {
		return result, err
	}
	ctx, cancel := context.WithTimeout(ctx, 12*time.Second)
	defer cancel()
	var claudeSDK, claudeBinary string
	var refused []string
	switch action {
	case "accept-default", "dismiss-default", "undo-default":
		credential = p.defaultCredential()
	}
	if action == "probe-default" || action == "accept-default" {
		// Keep the credential identity from before auth status through the
		// helper's verification under the native settings lock.
		login := &claudeLogin{device: p}
		if credential != "" && credential == p.defaultCredential() && login.status(ctx) == "completed" {
			claudeSDK = filepath.Join(filepath.Dir(filepath.Dir(p.Node)), "node_modules/@anthropic-ai/claude-agent-sdk/sdk.mjs")
			claudeBinary = login.binary()
		} else if action == "probe-default" {
			return result, nil // login could not be verified
		} else {
			credential = ""
		}
	}
	if action == "catalog-default" || credential != "" && action != "dismiss-default" && action != "probe-default" {
		// Picker decoration uses this same native observation read. A refusal
		// (unlike a quota error) still rules out a move or an undo.
		result.observations = modelObservations(ctx, p.Home)
		now := time.Now()
		for pair, outcome := range result.observations {
			if id, found := strings.CutPrefix(pair, "claude-bridge/"); found && len(id) <= 160 && modelRefusedRecently(piModel{Outcome: outcome.Outcome, ObservedAt: outcome.At}, now) {
				refused = append(refused, id)
			}
			if len(refused) > maxPiModels {
				// Neither pass an unbounded environment nor mistake an incomplete
				// list of refusals for known availability.
				credential, refused = "", nil
				break
			}
		}
	}
	cmd := exec.CommandContext(ctx, p.Node, "--input-type=module", "--eval", piModelsHelper, p.Entry, p.Manifest, action, selected, providerregistry.KeyRulesJSON())
	if input != nil {
		cmd.Stdin = bytes.NewReader(input)
	}
	env := []string{}
	for _, item := range os.Environ() {
		key, _, _ := strings.Cut(item, "=")
		switch key {
		case "HOME", "NODE_OPTIONS", "PI_CODING_AGENT_DIR", "OH_PI_THINKING", "OH_PI_PROVIDER", "OH_BACKGROUND_POLICY",
			"OH_CLAUDE_DEFAULT_CREDENTIAL", "OH_CLAUDE_DEFAULT_REFUSED", "OH_CLAUDE_DEFAULT_SDK", "OH_CLAUDE_DEFAULT_BIN", "OH_CLAUDE_DEFAULT_CHECK":
		default:
			env = append(env, item)
		}
	}
	level := ""
	if len(thinking) > 0 {
		level = thinking[0]
	}
	provider := "openai-codex"
	if len(thinking) > 1 {
		provider = thinking[1]
	}
	blocked, _ := json.Marshal(refused)
	checkJSON, _ := json.Marshal(check)
	cmd.Env = append(env, "HOME="+p.Home, "PI_OFFLINE=1", "OH_PI_THINKING="+level, "OH_PI_PROVIDER="+provider,
		"OH_BACKGROUND_POLICY="+backgroundModelURL, "OH_CLAUDE_DEFAULT_CREDENTIAL="+credential,
		"OH_CLAUDE_DEFAULT_REFUSED="+string(blocked), "OH_CLAUDE_DEFAULT_SDK="+claudeSDK, "OH_CLAUDE_DEFAULT_BIN="+claudeBinary,
		"OH_CLAUDE_DEFAULT_CHECK="+string(checkJSON))
	cmd.Dir = dir
	cmd.Stderr = &storageDiagnostics{operation: "pi_models"}
	// The SDK capability read must not leave a Claude child behind after a
	// disconnected request, including if Node is stuck importing the SDK.
	cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
	cmd.Cancel = func() error { return syscall.Kill(-cmd.Process.Pid, syscall.SIGKILL) }
	cmd.WaitDelay = time.Second
	out, err := cmd.Output()
	if err != nil && len(out) <= 65536 {
		var failure struct {
			Error string `json:"error"`
		}
		if json.Unmarshal(out, &failure) == nil {
			switch failure.Error {
			case "model_unavailable":
				return result, errModelUnavailable
			case "thinking_unsupported":
				return result, errThinkingUnsupported
			case "model_list_stale":
				return result, errModelListStale
			case "default_update_stale":
				return result, errDefaultUpdateStale
			}
		}
	}
	if err != nil || len(out) > 65536 || json.Unmarshal(out, &result) != nil || result.SchemaVersion != 1 || len(result.Models) > maxPiModels {
		return piModelSettingsResult{}, errors.New("native Pi models unavailable")
	}
	for provider, id := range result.BackgroundModels {
		if !piConversationProvider(provider) || id == "" || len(id) > 160 {
			return piModelSettingsResult{}, errors.New("invalid native background model")
		}
	}
	for _, m := range result.Models {
		if m.Provider != "" && !piConversationProvider(m.Provider) || m.ID == "" || len(m.ID) > 160 || len(m.Name) > 200 || m.ContextWindow < 0 || m.ContextWindow > 100_000_000 || m.CompactionReserve != nil && (*m.CompactionReserve < 0 || *m.CompactionReserve > 100_000_000) {
			return piModelSettingsResult{}, errors.New("invalid native Pi model")
		}
	}
	if update := result.DefaultUpdate; update != nil && (!validDefaultNotice(update.ID) || (update.Kind != "offer" && update.Kind != "moved") || update.From == "" || len(update.From) > 160 || update.To == "" || len(update.To) > 160) {
		return piModelSettingsResult{}, errors.New("invalid native default update")
	}
	if action != "probe-default" {
		result.applyAIRules(p, action)
	}
	return result, nil
}

func (p *PiDevice) validateSettings() error {
	// Pi's SettingsManager follows these paths. Do not write through a foreign symlink.
	for i, path := range []string{filepath.Join(p.Home, ".pi", "agent", "settings.json"), filepath.Join(p.Home, ".pi", "agent", "settings.json.lock")} {
		st, err := os.Lstat(path)
		if errors.Is(err, os.ErrNotExist) {
			continue
		}
		if err != nil || st.Mode()&os.ModeSymlink != 0 || st.Sys().(*syscall.Stat_t).Uid != uint32(os.Geteuid()) || (i == 0 && (!st.Mode().IsRegular() || st.Mode().Perm()&0022 != 0)) {
			return errors.New("unsafe Pi settings path")
		}
	}
	return nil
}

func (p *PiDevice) models(ctx context.Context, selected string, thinking ...string) (piModelsResponse, error) {
	action := "list"
	if selected != "" {
		action = "select"
	}
	return p.modelsForAction(ctx, action, selected, thinking...)
}

// Decorate the picker catalog on demand. A default update may have already
// read native observations to rule out unavailable models on this request.
func (p *PiDevice) modelsForAction(ctx context.Context, action, selected string, thinking ...string) (piModelsResponse, error) {
	var credential string
	var seen *defaultCheckInput
	if action == "catalog-default" {
		credential = p.defaultCredential()
		if p.defaultChecks != nil {
			seen = p.defaultChecks.cached(credential)
		}
	}
	native, err := p.runModelSettings(ctx, p.Home, action, selected, nil, credential, seen, thinking...)
	result := native.piModelsResponse
	if err != nil {
		return result, err
	}
	if action == "catalog-default" && p.defaultChecks != nil {
		var model string
		if result.DefaultProvider != nil && *result.DefaultProvider == "claude-bridge" && result.DefaultModel != nil {
			model = *result.DefaultModel
		}
		p.defaultChecks.forgetChangedDefault(credential, model, seen)
		if native.DefaultCheckCandidate && credential != "" && model != "" {
			result.DefaultCheckPending = p.defaultChecks.kick(p, defaultCheckKey{credential, model}, seen)
		}
	}
	observations := native.observations
	if observations == nil {
		observations = modelObservations(ctx, p.Home)
	}
	if result.CatalogStatus == "unavailable" {
		limits := p.aiLimits()
		for pair, o := range observations {
			if len(result.Models) >= maxPiModels {
				break
			}
			provider, id, _ := strings.Cut(pair, "/")
			// Only these routes can show familiar models without the catalog.
			if provider != "openai-codex" && provider != "claude-bridge" || limits.Limited() && aiRouteOff(limits, p.Home, provider) != "" {
				continue
			}
			result.Models = append(result.Models, piModel{Provider: provider, ID: id, Name: id, Outcome: o.Outcome, ObservedAt: o.At})
		}
	}
	for i := range result.Models {
		key := result.Models[i].Provider + "/" + result.Models[i].ID
		if o, ok := observations[key]; ok {
			result.Models[i].Outcome = o.Outcome
			result.Models[i].ObservedAt = o.At
		}
	}
	groupModels(result.Models)
	return result, nil
}

// PiModelsHandler owns the browser catalog's background work. The caller
// joins it with the other daemon work when serving ends.
func PiModelsHandler(ctx context.Context, cfg transport.Config, trusted func(*http.Request) bool, pi *PiDevice) (http.Handler, func()) {
	checks := newDefaultChecks(ctx)
	pi.defaultChecks = checks
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/api/v1/pi/models" || r.URL.RawQuery != "" || !historyAuthorized(cfg, trusted, r) {
			snapshotError(w, 403, "cross_user_denied")
			return
		}
		servePiModels(w, r, pi)
	}), checks.close
}

// Both listeners share native model validation and writes, not peer authority.
func servePiModels(w http.ResponseWriter, r *http.Request, pi *PiDevice) {
	action := "list"
	browser := r.URL.Path == "/api/v1/pi/models"
	var selected, thinking, provider string
	switch r.Method {
	case http.MethodGet:
		if r.ContentLength > 0 || len(r.TransferEncoding) != 0 {
			snapshotError(w, 400, "invalid_request")
			return
		}
		if browser {
			action = "catalog-default"
		}
	case http.MethodPost:
		if r.Header.Get("Content-Type") != "application/json" || r.ContentLength <= 0 || r.ContentLength > 512 || len(r.TransferEncoding) != 0 {
			snapshotError(w, 400, "invalid_request")
			return
		}
		body, err := io.ReadAll(io.LimitReader(r.Body, 513))
		if err != nil || int64(len(body)) != r.ContentLength || !jsoncheck.NoDuplicates(body) || !utf8.Valid(body) {
			snapshotError(w, 400, "invalid_request")
			return
		}
		var input map[string]*string
		if json.Unmarshal(body, &input) != nil || input == nil {
			snapshotError(w, 400, "invalid_request")
			return
		}
		if command, ok := input["default_update"]; ok {
			notice := input["notice"]
			if !browser || len(input) != 2 || command == nil || notice == nil || !validDefaultNotice(*notice) {
				snapshotError(w, 400, "invalid_request")
				return
			}
			switch *command {
			case "accept", "dismiss", "undo":
				action, selected = *command+"-default", *notice
			default:
				snapshotError(w, 400, "invalid_request")
				return
			}
			break
		}
		action, provider = "select", "openai-codex"
		for key, value := range input {
			if value == nil {
				snapshotError(w, 400, "invalid_request")
				return
			}
			switch key {
			case "model":
				selected = *value
			case "provider":
				provider = *value
			case "thinking":
				thinking = *value
			default:
				snapshotError(w, 400, "invalid_request")
				return
			}
		}
		if len(selected) == 0 || len(selected) > 160 || strings.TrimSpace(selected) != selected || strings.ContainsAny(selected, "\x00\r\n") || !piConversationProvider(provider) || input["thinking"] != nil && !validThinking(thinking) {
			snapshotError(w, 400, "invalid_request")
			return
		}
	default:
		snapshotError(w, 405, "method_not_allowed")
		return
	}
	_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(14 * time.Second))
	if action == "select" {
		if reason := aiRouteOff(pi.aiLimits(), pi.Home, provider); reason != "" {
			writeAIRuleRefusal(w, aiRuleRefusalFor(r.Context(), pi.Home, pi, provider, selected, reason, false))
			return
		}
	}
	var response piModelsResponse
	var err error
	if action == "list" || action == "select" {
		response, err = pi.models(r.Context(), selected, thinking, provider)
	} else {
		response, err = pi.modelsForAction(r.Context(), action, selected, thinking, provider)
	}
	if errors.Is(err, errDefaultUpdateStale) {
		snapshotError(w, 409, "default_update_stale")
		return
	}
	if errors.Is(err, errModelUnavailable) {
		snapshotError(w, 409, "model_unavailable")
		return
	}
	if errors.Is(err, errThinkingUnsupported) {
		snapshotError(w, 400, "thinking_unsupported")
		return
	}
	if err != nil {
		snapshotError(w, 503, "native_unavailable")
		return
	}
	b, _ := json.Marshal(response)
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Content-Length", strconv.Itoa(len(b)))
	w.WriteHeader(200)
	_, _ = w.Write(b)
}

func validDefaultNotice(id string) bool {
	if len(id) != 64 || strings.ToLower(id) != id {
		return false
	}
	_, err := hex.DecodeString(id)
	return err == nil
}

func validThinking(level string) bool {
	switch level {
	case "off", "minimal", "low", "medium", "high", "xhigh", "max":
		return true
	}
	return false
}
