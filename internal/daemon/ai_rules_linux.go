//go:build linux

package daemon

import (
	"bytes"
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"time"

	"golang.org/x/sys/unix"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/diagnostic"
	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/internal/siterules/installed"
	"github.com/open-habitat/open-habitat/runtime/core/providerregistry"
)

// The site's limits on AI routes and personal API keys (ADR 0050). Every place
// that starts model work or adds a credential reads the applied rules at that
// moment. A paused route keeps its credential, its settings and its history;
// only new work on it is refused, and the refusal names what may be used.

// installedSiteRules is what a nil reader reads. Tests replace it, so that they
// say the same on a machine with an installation and on one without.
var installedSiteRules siteRulesReader = installed.Read

type siteRulesReader func() (siterules.Snapshot, error)

// limits reads the applied rules now. Only an installation where no rules were
// ever published is unlimited without them.
func (read siteRulesReader) limits() siterules.AI {
	if read == nil {
		read = installedSiteRules
	}
	facts, err := read()
	if errors.Is(err, core.ErrOperatorFileMissing) {
		return siterules.Unlimited()
	}
	return siterules.AILimits(facts, err)
}

// mailAccounts is the site's mail_accounts rule now, for the integrations
// catalog (integrations/mail_rule_linux.go).
func (read siteRulesReader) mailAccounts() bool {
	if read == nil {
		read = installedSiteRules
	}
	facts, err := read()
	if errors.Is(err, core.ErrOperatorFileMissing) {
		return true
	}
	return siterules.MailAccountsAllowed(facts, err)
}

func (read siteRulesReader) microsoftCeiling() siterules.MicrosoftLevel {
	if read == nil {
		read = installedSiteRules
	}
	facts, err := read()
	if errors.Is(err, core.ErrOperatorFileMissing) {
		return siterules.MicrosoftFull
	}
	return siterules.MicrosoftCeiling(facts, err)
}

func (read siteRulesReader) cloudCeilings() siterules.CloudCeilings {
	if read == nil {
		read = installedSiteRules
	}
	facts, err := read()
	if errors.Is(err, core.ErrOperatorFileMissing) {
		return siterules.CloudLimits(siterules.Snapshot{}, nil)
	}
	return siterules.CloudLimits(facts, err)
}

func (p *PiDevice) aiLimits() siterules.AI {
	if p.SiteRules == nil && p.FixtureHome {
		return siterules.Unlimited()
	}
	return p.SiteRules.limits()
}

func (c *ConversationController) aiLimits() siterules.AI {
	if c.siteRules == nil && c.fixture {
		return siterules.Unlimited()
	}
	return c.siteRules.limits()
}

// FixtureSetSiteRules supplies the applied rules to a synthetic daemon.
func (c *ConversationController) FixtureSetSiteRules(read func() (siterules.Snapshot, error)) {
	if c.fixture {
		c.siteRules = read
	}
}

// piDevice is the person's native Pi, reading the same rules as c.
func (c *ConversationController) piDevice() *PiDevice {
	return &PiDevice{Home: c.home, Node: c.runtime.Node, Entry: c.runtime.Entry, Manifest: c.runtime.Manifest, TrustedRuntime: true, SiteRules: c.siteRules}
}

// aiRouteOff says why the rules pause a route for this person, "" when they do
// not. A key's provenance matters only when personal keys are off.
func aiRouteOff(limits siterules.AI, home, provider string) string {
	if limits.Off(provider, true) != siterules.OwnKeyOff {
		return limits.Off(provider, true)
	}
	return limits.Off(provider, !siteKeyCopy(home, provider))
}

// siteKeyCopy reports whether Pi's entry for provider is a copy the site gave,
// as pi_credentials_helper.mjs marks it. An entry without the mark, or one that
// cannot be read, counts as the person's own.
func siteKeyCopy(home, provider string) bool {
	dir, err := unix.Open(home, unix.O_PATH|unix.O_DIRECTORY|unix.O_CLOEXEC|unix.O_NOFOLLOW, 0)
	if err != nil {
		return false
	}
	defer unix.Close(dir)
	fd, err := unix.Openat2(dir, ".pi/agent/auth.json", &unix.OpenHow{
		Flags:   unix.O_RDONLY | unix.O_CLOEXEC | unix.O_NONBLOCK,
		Resolve: unix.RESOLVE_BENEATH | unix.RESOLVE_NO_SYMLINKS,
	})
	if err != nil {
		return false
	}
	file := os.NewFile(uintptr(fd), "Pi auth storage")
	defer file.Close()
	var stat unix.Stat_t
	if unix.Fstat(fd, &stat) != nil || stat.Mode&unix.S_IFMT != unix.S_IFREG || stat.Uid != uint32(os.Geteuid()) {
		return false
	}
	const limit = 1 << 20
	data, err := io.ReadAll(io.LimitReader(file, limit+1))
	var auth map[string]json.RawMessage
	if err != nil || len(data) > limit || json.Unmarshal(data, &auth) != nil {
		return false
	}
	var entry struct {
		Type   string `json:"type"`
		Source string `json:"source"`
	}
	return json.Unmarshal(auth[provider], &entry) == nil && entry.Type == "api_key" && entry.Source == "site"
}

// aiRuleRefusal is one refused choice. Alternative is a provider/model pair the
// person can use now, "" when there is none.
type aiRuleRefusal struct {
	Provider    string `json:"provider"`
	Model       string `json:"model,omitempty"`
	Reason      string `json:"reason"`
	Alternative string `json:"alternative,omitempty"`
	// Shared: the model is the one the site pays for in shared conversations.
	Shared  bool   `json:"shared,omitempty"`
	Message string `json:"-"`
}

func aiRuleMessage(r aiRuleRefusal, finnish bool) string {
	name := r.Provider
	if r.Model != "" {
		name += "/" + r.Model
	}
	pick := func(en, fi string) string {
		if finnish {
			return fi
		}
		return en
	}
	if r.Reason == siterules.RulesUnknown {
		return pick("Habitat can't read this site's rules, so AI models are paused. Ask your administrator.",
			"Habitat ei voi lukea sivuston sääntöjä, joten tekoälymallit ovat tauolla. Pyydä apua ylläpitäjältä.")
	}
	why := pick("A site rule has paused "+name+".", "Sivuston sääntö on asettanut mallin "+name+" tauolle.")
	if r.Reason == siterules.OwnKeyOff {
		why = pick("A site rule has paused personal API keys, so "+name+" can't be used.",
			"Sivuston sääntö on asettanut omat API-avaimet tauolle, joten mallia "+name+" ei voi käyttää.")
	}
	if r.Alternative != "" {
		return why + pick(" You can use "+r.Alternative+" instead.", " Voit käyttää sen sijaan mallia "+r.Alternative+".")
	}
	return why + pick(" You have no other model available. Connect an allowed service in Settings > AI or ask your administrator.",
		" Muuta mallia ei ole käytettävissä. Kytke sallittu palvelu kohdassa Asetukset > Tekoäly tai kysy ylläpitäjältä.")
}

func sharedRuleMessage(reason string, finnish bool) string {
	switch {
	case reason == siterules.RulesUnknown:
		return aiRuleMessage(aiRuleRefusal{Reason: reason}, finnish)
	case finnish:
		return "Sivuston sääntö on asettanut yhteisten keskustelujen mallin tauolle. Jatka tavallisessa keskustelussa tai kysy ylläpitäjältä."
	}
	return "A site rule has paused the model of shared conversations. Continue in an ordinary conversation or ask your administrator."
}

// aiRuleRefusalFor completes a refusal with an alternative and the person's
// language. unattended leaves out plans restricted to direct chat.
func aiRuleRefusalFor(ctx context.Context, home string, device *PiDevice, provider, model, reason string, unattended bool) *aiRuleRefusal {
	r := &aiRuleRefusal{Provider: provider, Model: model, Reason: reason}
	if device != nil && reason != siterules.RulesUnknown {
		if catalog, err := device.modelSettingsAt(ctx, home, "list", ""); err == nil {
			if choice := catalog.standIn(unattended, func() bool { return (&claudeLogin{device: device}).status(ctx) == "completed" }); choice != nil {
				r.Alternative = choice.Provider + "/" + choice.Model
			}
		}
	}
	p, err := readPreferences(home)
	r.Message = aiRuleMessage(*r, err == nil && p.Language == "fi")
	return r
}

// aiRefusal checks one explicit choice, nil when it may be used now.
func (c *ConversationController) aiRefusal(ctx context.Context, provider, model string, unattended bool) *aiRuleRefusal {
	limits := c.aiLimits()
	if !limits.Limited() {
		return nil
	}
	reason := aiRouteOff(limits, c.home, provider)
	if reason == "" {
		return nil
	}
	var device *PiDevice
	if c.runtime != nil && !c.fixture {
		device = c.piDevice()
	}
	r := aiRuleRefusalFor(ctx, c.home, device, provider, model, reason, unattended)
	if c.fixture && c.fixtureAIAlternative != nil {
		r.Alternative = c.fixtureAIAlternative(limits)
		p, err := readPreferences(c.home)
		r.Message = aiRuleMessage(*r, err == nil && p.Language == "fi")
	}
	return r
}

// FixtureSetAIAlternative names a synthetic daemon's allowed model, which a
// real one finds in Pi's own catalog.
func (c *ConversationController) FixtureSetAIAlternative(find func(siterules.AI) string) {
	if c.fixture {
		c.fixtureAIAlternative = find
	}
}

func writeAIRuleRefusal(w http.ResponseWriter, r *aiRuleRefusal) {
	writeSnapshotProblem(w, http.StatusConflict, siterules.CapabilityOff, r.Message, r)
}

// refuseNewConnection answers a sign-in or a personal key that the rules do not
// allow now. Cancelling, signing out and removing never come here.
func (p *PiDevice) refuseNewConnection(w http.ResponseWriter, provider string) bool {
	reason := p.aiLimits().Off(provider, true)
	if reason == "" {
		return false
	}
	r := &aiRuleRefusal{Provider: provider, Reason: reason}
	prefs, err := readPreferences(p.Home)
	finnish := err == nil && prefs.Language == "fi"
	switch {
	case reason == siterules.RulesUnknown:
		r.Message = aiRuleMessage(*r, finnish)
	case finnish:
		r.Message = "Sivuston sääntö ei salli tämän palvelun kytkemistä."
	default:
		r.Message = "A site rule doesn't allow connecting this service."
	}
	writeAIRuleRefusal(w, r)
	return true
}

const pendingSignInCheck = 2 * time.Second

func (p *PiDevice) endWhenExcluded(ctx context.Context, cancel context.CancelFunc, provider string) {
	tick := time.NewTicker(pendingSignInCheck)
	defer tick.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-tick.C:
			if p.aiLimits().Off(provider, false) != "" {
				cancel()
				return
			}
		}
	}
}

// applyAIRules leaves out the models of paused routes and marks the routes. The
// person's saved default is never rewritten: while a rule pauses it, the reply
// carries the stand-in that removing the model's key would have chosen, and
// names the paused one.
func (result *piModelSettingsResult) applyAIRules(p *PiDevice, action string) {
	limits := p.aiLimits()
	result.Routes = limits.Routes()
	if !limits.Limited() {
		return
	}
	off := map[string]string{}
	paused := func(provider string) bool {
		if provider == "" {
			provider = "openai-codex"
		}
		reason, seen := off[provider]
		if !seen {
			reason = aiRouteOff(limits, p.Home, provider)
			off[provider] = reason
		}
		return reason != ""
	}
	for i := range result.Routes {
		if result.Routes[i].RuleOff == siterules.OwnKeyOff && !paused(result.Routes[i].Provider) {
			result.Routes[i].RuleOff = "" // Pi holds the site's key here.
		}
	}
	result.Models = slices.DeleteFunc(result.Models, func(m piModel) bool { return paused(m.Provider) })
	for provider := range result.BackgroundModels {
		if paused(provider) {
			delete(result.BackgroundModels, provider)
		}
	}
	switch action {
	case "list", "catalog-default", "select", "follow-default", "accept-default", "undo-default", "dismiss-default":
	default:
		return
	}
	if result.DefaultProvider == nil || !paused(*result.DefaultProvider) {
		return
	}
	result.DefaultUpdate = nil
	result.DefaultManaged = false
	if result.DefaultModel != nil {
		result.PausedDefault = *result.DefaultProvider + "/" + *result.DefaultModel
	}
	result.DefaultProvider, result.DefaultModel = nil, nil
	if choice := result.standIn(false, func() bool { return p.defaultCredential() != "" }); choice != nil {
		result.DefaultProvider, result.DefaultModel, result.DefaultThinking = &choice.Provider, &choice.Model, choice.Thinking
	}
}

// standIn is an available model in the order in which removing the default's
// key picks one: a subscription, then a key. Claude's models are in the catalog
// before its sign-in, so it comes last and only with one.
func (result piModelSettingsResult) standIn(unattended bool, claudeReady func() bool) *piStartupChoice {
	pick := func(provider string) *piStartupChoice {
		models := slices.DeleteFunc(slices.Clone(result.Models), func(m piModel) bool { return m.Provider != provider })
		if len(models) == 0 {
			return nil
		}
		at := max(0, slices.IndexFunc(models, func(m piModel) bool { return m.ID == result.ProviderDefaults[provider] }))
		choice := &piStartupChoice{Provider: provider, Model: models[at].ID}
		for _, level := range []string{result.DefaultThinking, "medium"} {
			if level != "" && slices.Contains(models[at].ThinkingLevels, level) {
				choice.Thinking = level
				break
			}
		}
		return choice
	}
	if result.DefaultProvider != nil && result.DefaultModel != nil && !(unattended && providerregistry.IsInteractiveOnly(*result.DefaultProvider)) &&
		slices.ContainsFunc(result.Models, func(m piModel) bool {
			return m.Provider == *result.DefaultProvider && m.ID == *result.DefaultModel
		}) && (*result.DefaultProvider != "claude-bridge" || claudeReady()) {
		return &piStartupChoice{Provider: *result.DefaultProvider, Model: *result.DefaultModel, Thinking: result.DefaultThinking}
	}
	order := append([]string{"openai-codex", "google-ai-ultra"}, providerregistry.KeyIDs()...)
	for _, provider := range order {
		if providerregistry.IsInteractiveOnly(provider) {
			continue
		}
		if choice := pick(provider); choice != nil {
			return choice
		}
	}
	if choice := pick("claude-bridge"); choice != nil && claudeReady() {
		return choice
	}
	return nil
}

// defaultStandIn is what a new conversation starts with when nobody chose a
// model and a rule pauses the person's default: the stand-in the catalog shows,
// named explicitly so Pi does not start on the paused one. Without a paused
// default Pi reads its own settings as always.
func (c *ConversationController) defaultStandIn(ctx context.Context) (*piStartupChoice, *aiRuleRefusal, error) {
	limits := c.aiLimits()
	if !limits.Limited() || c.fixture {
		return nil, nil, nil
	}
	device := c.piDevice()
	catalog, err := device.catalog(ctx, "")
	if err != nil {
		return nil, nil, err
	}
	if catalog.DefaultProvider != nil && catalog.DefaultModel != nil {
		if catalog.PausedDefault == "" {
			return nil, nil, nil
		}
		return &piStartupChoice{Provider: *catalog.DefaultProvider, Model: *catalog.DefaultModel, Thinking: catalog.DefaultThinking}, nil, nil
	}
	provider, model, saved := strings.Cut(catalog.PausedDefault, "/")
	if !saved {
		return nil, nil, nil // No default was ever saved: Pi picks, and its own check follows.
	}
	return nil, aiRuleRefusalFor(ctx, c.home, nil, provider, model, aiRouteOff(limits, c.home, provider), false), nil
}

// conversationRoute is the model a conversation's next turn would use, as its
// native history or its start says; nil when neither does. The rule check
// inside the managed Pi (ai-rule-extension.mjs) covers that case.
func (c *ConversationController) conversationRoute(id string) *piStartupChoice {
	c.mu.Lock()
	var started *piStartupChoice
	if s := c.sessions[id]; s != nil {
		started = s.startupChoice
		if started == nil {
			started = s.launchChoice
		}
	}
	c.mu.Unlock()
	sessions, err := nativeSessions(c.nativeCfg())
	if err == nil {
		for _, native := range sessions {
			if native.id == id && native.state == "readable" {
				if choice := latestNativeModel(native.path, c.cfg.UID, id, native.cwd); choice != nil {
					return choice
				}
			}
		}
	}
	return started
}

// turnRefusal checks the route of a conversation's next turn. A turn already
// under way is not asked about: it finishes.
func (c *ConversationController) turnRefusal(ctx context.Context, id string, first *piStartupChoice) *aiRuleRefusal {
	if !c.aiLimits().Limited() {
		return nil
	}
	if model, err := readMultiplayerModel(c.home, id); err != nil || model != "" {
		// Its own policy checks the route against the operator's key.
		launch, problem := c.multiplayerContinuation(ctx, id)
		if problem == "" {
			return nil
		}
		return launch.refusal(c.home) // nil: not a rule, and the turn reports its own problem.
	}
	route := first
	if route == nil {
		if route = c.conversationRoute(id); route == nil {
			return nil
		}
	}
	return c.aiRefusal(ctx, route.Provider, route.Model, false)
}

// offProviders lists the routes a background task must leave alone.
func (c *ConversationController) offProviders() []string {
	limits := c.aiLimits()
	out := []string{}
	if !limits.Limited() {
		return out
	}
	for _, provider := range providerregistry.IDs() {
		if aiRouteOff(limits, c.home, provider) != "" {
			out = append(out, provider)
		}
	}
	return out
}

// antigravityOff: Antigravity is not a registry route, so no list can name it
// and only an unlimited site allows it.
func (c *ConversationController) antigravityOff(w http.ResponseWriter) bool {
	limits := c.aiLimits()
	if limits.AllRoutes() {
		return false
	}
	reason := siterules.RouteOff
	if limits.Unknown() {
		reason = siterules.RulesUnknown
	}
	r := &aiRuleRefusal{Provider: "antigravity", Reason: reason}
	p, err := readPreferences(c.home)
	r.Message = aiRuleMessage(*r, err == nil && p.Language == "fi")
	writeAIRuleRefusal(w, r)
	return true
}

// PiTurnRule answers the managed Pi's own check before a run it starts itself
// (a finished process, a wake): nothing when the route may be used, otherwise
// the text for the conversation. It runs as the person and grants nothing.
// key is "operator" where the installation's key pays, not the person.
func PiTurnRule(ctx context.Context, home, key, provider, model string, out io.Writer) error {
	return piTurnRule(ctx, nil, home, key, provider, model, out)
}

func piTurnRule(ctx context.Context, rules siteRulesReader, home, key, provider, model string, out io.Writer) error {
	limits := rules.limits()
	if key == "operator" {
		reason := limits.Off(provider, false)
		if reason == "" {
			return json.NewEncoder(out).Encode(struct{}{})
		}
		r := multiplayerLaunch{model: model, provider: provider, rule: reason}.refusal(home)
		return json.NewEncoder(out).Encode(map[string]any{"message": r.Message, "refusal": r})
	}
	reason := ""
	if limits.Limited() {
		reason = aiRouteOff(limits, home, provider)
	}
	if reason == "" {
		return json.NewEncoder(out).Encode(struct{}{})
	}
	var device *PiDevice
	if runtime, err := core.LoadSharedPiRuntime(); err == nil {
		device = &PiDevice{Home: home, Node: runtime.Node, Entry: runtime.Entry, Manifest: runtime.Manifest, TrustedRuntime: true}
	} else {
		diagnostic.New(os.Stderr, "daemon").Warn("ai_rule_alternative", "outcome", "unavailable", "reason", "native_runtime_unavailable")
	}
	r := aiRuleRefusalFor(ctx, home, device, provider, model, reason, false)
	return json.NewEncoder(out).Encode(map[string]any{"message": r.Message, "refusal": r})
}

//go:embed ai-rule-extension.mjs
var aiRuleExtension []byte

// operatorRuleExtension is the same check for a multiplayer conversation.
const operatorRuleExtension = "ai-rule-operator-extension.mjs"

func aiRuleExtensionFor(host, key string, finnish bool) []byte {
	language := "en"
	if finnish {
		language = "fi"
	}
	out := bytes.Replace(aiRuleExtension, []byte("/* host binary */"), []byte(host), 1)
	out = bytes.Replace(out, []byte("/* key owner */"), []byte(key), 1)
	return bytes.Replace(out, []byte("/* language */"), []byte(language), 1)
}

const installedHost = "/opt/open-habitat/current/open-habitat"

// installAIRuleExtension adds the check to the managed Pi of an installed
// daemon. A development daemon has no root-owned host binary to ask.
func installAIRuleExtension(dir, home string) ([]string, error) {
	executable, err := os.Executable()
	if err != nil || !strings.HasPrefix(executable, "/opt/open-habitat/") {
		return nil, nil
	}
	finnish := false
	if p, err := readPreferences(home); err == nil {
		finnish = p.Language == "fi"
	}
	path := filepath.Join(dir, "ai-rule-extension.mjs")
	if err := os.WriteFile(filepath.Join(dir, operatorRuleExtension), aiRuleExtensionFor(installedHost, "operator", finnish), 0600); err != nil {
		return nil, err
	}
	return []string{"--extension", path}, os.WriteFile(path, aiRuleExtensionFor(installedHost, "person", finnish), 0600)
}
