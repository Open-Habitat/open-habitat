package gateway

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"slices"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

// The site onboarding configuration (ADR 0030) is gateway administration
// state beside the name and default quota: one writer lock, one record and the
// same validation from the browser (session + administrator + CSRF) and from
// root's control socket. host apply never writes it. It is presentation and
// a plan the gateway itself puts into requests it builds; a daemon never reads
// it and the person-side read never carries the default repositories.

const maxOnboardingDefaults = 20

// maxOnboardingRequest bounds a browser write: twenty defaults and the
// site's instruction at its longest, JSON-escaped.
const maxOnboardingRequest = 32768

var onboardingModes = []string{"preselected", "auto", "skip"}

// onboardingProviders is the integrations catalog's provider order
// (internal/daemon/integrations providerOrder, with the Apple tile after
// Microsoft as the page shows it). Integration steps follow it,
// so a stored list is kept in this order whatever order it was given in.
var onboardingProviders = []string{"google", "microsoft", "apple", "imap", "caldav", "carddav", "dropbox"}

type onboardingRepositories struct {
	Mode     string   `json:"mode"`
	Defaults []string `json:"defaults"`
}
type onboardingIntegration struct {
	Provider string `json:"provider"`
	Required bool   `json:"required"`
}
type onboardingAIAccount struct {
	Offer string `json:"offer"`
}

// onboardingInstructions is the site's part of the onboarding note
// conversation (ADR 0030, amended for the note): the administrator's own
// instruction to a new person's agent and which of Habitat's own questions it
// leaves out. It is presentation only. The browser shows it to the person and
// puts it in their new conversation's field, unsent; no daemon reads it, and
// the person's agent writes the note with its own tools only after they send.
type onboardingInstructions struct {
	Text   string   `json:"text"`
	Hidden []string `json:"hidden"`
}

// maxInstructionRunes bounds the site's instruction: a briefing of a few
// paragraphs, and with JSON's HTML escaping (six bytes a character at worst)
// still inside one root control request.
const maxInstructionRunes = 4000

// noteQuestions are Habitat's own note questions in the order the agent asks
// them; an administrator may hide any of them, and a stored list keeps this
// order.
var noteQuestions = []string{"language", "style", "ask", "own"}

// validInstructionText accepts plain text: UTF-8, lines separated by \n, tabs,
// and no other control or invisible format characters (bidirectional
// overrides, zero-width spaces, tag characters), so what the person sees is
// what the agent is given. The zero-width joiners stay, since emoji and some
// scripts need them.
func validInstructionText(s string) bool {
	if !utf8.ValidString(s) || utf8.RuneCountInString(s) > maxInstructionRunes {
		return false
	}
	for _, r := range s {
		if r == '\n' || r == '\t' || r == 0x200c || r == 0x200d {
			continue
		}
		if unicode.IsControl(r) || unicode.Is(unicode.Cf, r) || r == 0x2028 || r == 0x2029 {
			return false
		}
	}
	return true
}

// onboardingDocument is what an administrator writes; onboardingConfig adds
// the revision that guards a whole-document replacement.
type onboardingDocument struct {
	Repositories onboardingRepositories  `json:"repositories"`
	Integrations []onboardingIntegration `json:"integrations"`
	AIAccount    onboardingAIAccount     `json:"ai_account"`
	Instructions onboardingInstructions  `json:"instructions"`
}
type onboardingConfig struct {
	Version int `json:"version"`
	onboardingDocument
}

// defaultOnboarding is what a site that never saved one offers: the person
// chooses repositories, no integration step is on the route until an
// administrator adds one (Jari 24.10.2026), and every AI option is shown. Its
// version is 0, so the first write names --expected-version 0.
func defaultOnboarding() onboardingConfig {
	return onboardingConfig{Version: 0, onboardingDocument: onboardingDocument{
		Repositories: onboardingRepositories{Mode: "preselected", Defaults: []string{}},
		Integrations: []onboardingIntegration{},
		AIAccount:    onboardingAIAccount{Offer: "all"},
		Instructions: onboardingInstructions{Text: "", Hidden: []string{}},
	}}
}

// OnboardingError is a fixed reason shared by the HTTP and control paths, so
// both reject the same document with the same word.
type OnboardingError struct{ Reason string }

func (e *OnboardingError) Error() string { return "onboarding: " + e.Reason }

var errOnboardingConflict = &OnboardingError{"version_conflict"}

func onboardingInvalid(reason string) error { return &OnboardingError{reason} }

// validRepositoryName is GitHub's owner/repo grammar, the same pattern the
// repository contracts use.
func validRepositoryName(name string) bool {
	owner, repo, ok := strings.Cut(name, "/")
	if !ok || len(owner) < 1 || len(owner) > 39 || len(repo) < 1 || len(repo) > 100 || repo == "." || repo == ".." {
		return false
	}
	for i, c := range owner {
		if !(c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z' || c >= '0' && c <= '9' || c == '-' && i > 0) {
			return false
		}
	}
	for _, c := range repo {
		if !(c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z' || c >= '0' && c <= '9' || c == '-' || c == '_' || c == '.') {
			return false
		}
	}
	return true
}

// normalizeOnboarding validates a document and returns its canonical form:
// integrations in catalog order. GitHub names compare case-insensitively, so
// two spellings of one repository are a duplicate.
func normalizeOnboarding(d onboardingDocument) (onboardingDocument, error) {
	if !slices.Contains(onboardingModes, d.Repositories.Mode) {
		return d, onboardingInvalid("invalid_mode")
	}
	if d.Repositories.Defaults == nil || d.Integrations == nil {
		return d, onboardingInvalid("invalid_document")
	}
	if len(d.Repositories.Defaults) > maxOnboardingDefaults {
		return d, onboardingInvalid("too_many_defaults")
	}
	seen := map[string]bool{}
	destinations := map[string]bool{}
	for _, name := range d.Repositories.Defaults {
		if !validRepositoryName(name) {
			return d, onboardingInvalid("invalid_repository_name")
		}
		if seen[strings.ToLower(name)] {
			return d, onboardingInvalid("duplicate_default")
		}
		seen[strings.ToLower(name)] = true
		// A clone lands in ~/src/<repo>, so two owners' repositories of one
		// name can never both be fetched for a person.
		_, repo, _ := strings.Cut(strings.ToLower(name), "/")
		if destinations[repo] {
			return d, onboardingInvalid("duplicate_destination")
		}
		destinations[repo] = true
	}
	given := map[string]bool{}
	for _, i := range d.Integrations {
		if !slices.Contains(onboardingProviders, i.Provider) {
			return d, onboardingInvalid("unknown_provider")
		}
		if given[i.Provider] {
			return d, onboardingInvalid("duplicate_provider")
		}
		given[i.Provider] = true
	}
	if !(serverAISettings{World: "both"}).allowsOffer(d.AIAccount.Offer) {
		return d, onboardingInvalid("invalid_offer")
	}
	if !validInstructionText(d.Instructions.Text) {
		return d, onboardingInvalid("invalid_instructions")
	}
	hidden := map[string]bool{}
	for _, q := range d.Instructions.Hidden {
		if !slices.Contains(noteQuestions, q) || hidden[q] {
			return d, onboardingInvalid("invalid_instructions")
		}
		hidden[q] = true
	}
	out := onboardingDocument{
		Repositories: onboardingRepositories{Mode: d.Repositories.Mode, Defaults: append([]string{}, d.Repositories.Defaults...)},
		Integrations: make([]onboardingIntegration, 0, len(d.Integrations)),
		AIAccount:    d.AIAccount,
		Instructions: onboardingInstructions{Text: d.Instructions.Text, Hidden: []string{}},
	}
	for _, q := range noteQuestions {
		if hidden[q] {
			out.Instructions.Hidden = append(out.Instructions.Hidden, q)
		}
	}
	for _, p := range onboardingProviders {
		for _, i := range d.Integrations {
			if i.Provider == p {
				out.Integrations = append(out.Integrations, i)
			}
		}
	}
	return out, nil
}

// validStoredOnboarding accepts only a canonical record a write could have made.
func validStoredOnboarding(c *onboardingConfig) bool {
	if c == nil {
		return true
	}
	// A record written before the site's note instruction existed has none.
	if c.Instructions.Hidden == nil && c.Instructions.Text == "" {
		c.Instructions.Hidden = []string{}
	}
	n, e := normalizeOnboarding(c.onboardingDocument)
	if e != nil || c.Version < 1 || c.Version > 1<<30 {
		return false
	}
	b1, _ := json.Marshal(n)
	b2, _ := json.Marshal(c.onboardingDocument)
	return string(b1) == string(b2)
}

func (a *Auth) onboardingLocked() onboardingConfig {
	if a.settings.Onboarding == nil {
		return defaultOnboarding()
	}
	return *a.settings.Onboarding
}

// onboardingCopyLocked is the current configuration with its own slices.
func (a *Auth) onboardingCopyLocked() onboardingConfig {
	c := a.onboardingLocked()
	c.Repositories.Defaults = append([]string{}, c.Repositories.Defaults...)
	c.Integrations = append([]onboardingIntegration{}, c.Integrations...)
	c.Instructions.Hidden = append([]string{}, c.Instructions.Hidden...)
	return c
}

// onboardingView reads the current configuration; ok is false when the
// administration state is unavailable, which is never answered with defaults.
func (a *Auth) onboardingView() (onboardingConfig, bool) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if !a.administrationHealthy() {
		return onboardingConfig{}, false
	}
	return a.onboardingCopyLocked(), true
}

// onboardingWithKey is onboardingView with the site key's description from
// the same observation, so a reply never pairs one state's offer with
// another's key.
func (a *Auth) onboardingWithKey() (onboardingConfig, *siteKeyView, bool) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if !a.administrationHealthy() {
		return onboardingConfig{}, nil, false
	}
	return a.onboardingCopyLocked(), a.keys.ModelViewLocked(), true
}

// checkOnboarding validates a replacement against the current version without
// writing: the shared dry-run and the first half of every write.
func (a *Auth) checkOnboardingLocked(caller string, expected int, d onboardingDocument, limits siterules.AI) (onboardingConfig, error) {
	if !a.administrationHealthy() {
		return onboardingConfig{}, ErrAdministrationState
	}
	if caller != "" && !a.isAdministratorLocked(caller) {
		return onboardingConfig{}, errAdminDenied
	}
	d.AIAccount.Offer = canonicalOffer(d.AIAccount.Offer)
	n, e := normalizeOnboarding(d)
	if e != nil {
		return onboardingConfig{}, e
	}
	current := a.onboardingLocked()
	if expected != current.Version {
		return onboardingConfig{}, errOnboardingConflict
	}
	if !a.settings.aiSettings().allowsOffer(n.AIAccount.Offer) {
		return onboardingConfig{}, onboardingInvalid("onboarding_world_conflict")
	}
	// An unchanged suggestion that site.json excludes does not block the rest
	// of the document; it is suspended, and only a new one is refused.
	if offer := n.AIAccount.Offer; offer != "all" && offer != "site_key" && offer != current.AIAccount.Offer {
		if err := checkAIChoice(limits, offer, true); err != nil {
			return onboardingConfig{}, err
		}
	}
	// offer is site_key exactly while a site key is stored (site_key.go): a
	// replacement keeps it, and only ai-key set and delete change it.
	if n.AIAccount.Offer == "site_key" && a.keys.ModelViewLocked() == nil {
		return onboardingConfig{}, errModelKeyUnavailable
	}
	if n.AIAccount.Offer != "site_key" && a.keys.ModelViewLocked() != nil {
		return onboardingConfig{}, onboardingInvalid("site_key_stored")
	}
	return onboardingConfig{Version: current.Version + 1, onboardingDocument: n}, nil
}

// updateOnboardingFor replaces the whole document when expected names the
// current version. caller is the browser administrator, or "" for root.
func (a *Auth) updateOnboardingFor(caller string, expected int, d onboardingDocument) (onboardingConfig, error) {
	next, _, e := a.updateOnboardingWithKey(caller, expected, d)
	return next, e
}

func (a *Auth) updateOnboardingWithKey(caller string, expected int, d onboardingDocument) (onboardingConfig, *siteKeyView, error) {
	a.aiRulesMu.Lock()
	defer a.aiRulesMu.Unlock()
	limits := a.aiLimits()
	a.mu.Lock()
	defer a.mu.Unlock()
	next, e := a.checkOnboardingLocked(caller, expected, d, limits)
	if e != nil {
		return onboardingConfig{}, nil, e
	}
	settings := a.settings
	settings.Onboarding = &next
	if e = a.commitAdministration(settings); e != nil {
		return onboardingConfig{}, nil, e
	}
	return next, a.keys.ModelViewLocked(), nil
}

func (a *Auth) checkOnboarding(expected int, d onboardingDocument) (onboardingConfig, error) {
	limits := a.aiLimits()
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.checkOnboardingLocked("", expected, d, limits)
}

// decodeOnboardingDocument reads one strict JSON object. version is the
// optional revision a show reply carried; the caller compares it.
func decodeOnboardingDocument(r io.Reader, limit int64) (d onboardingDocument, expected *int, version *int, err error) {
	// required is a boolean whose zero value is legal, so its absence is
	// checked rather than read as false.
	type integration struct {
		Provider string `json:"provider"`
		Required *bool  `json:"required"`
	}
	var raw struct {
		ExpectedVersion *int                    `json:"expected_version"`
		Version         *int                    `json:"version"`
		Repositories    *onboardingRepositories `json:"repositories"`
		Integrations    *[]integration          `json:"integrations"`
		AIAccount       *onboardingAIAccount    `json:"ai_account"`
		Instructions    *struct {
			Text   *string   `json:"text"`
			Hidden *[]string `json:"hidden"`
		} `json:"instructions"`
	}
	dec := json.NewDecoder(io.LimitReader(r, limit+1))
	dec.DisallowUnknownFields()
	// The whole document is replaced, so a missing part is refused rather
	// than read as empty: an older document would otherwise erase the
	// site's instruction without saying so.
	if dec.Decode(&raw) != nil || dec.Decode(new(any)) != io.EOF || raw.Repositories == nil || raw.Integrations == nil || raw.AIAccount == nil ||
		raw.Instructions == nil || raw.Instructions.Text == nil || raw.Instructions.Hidden == nil {
		return d, nil, nil, onboardingInvalid("invalid_document")
	}
	integrations := make([]onboardingIntegration, 0, len(*raw.Integrations))
	for _, i := range *raw.Integrations {
		if i.Required == nil {
			return d, nil, nil, onboardingInvalid("invalid_document")
		}
		integrations = append(integrations, onboardingIntegration{Provider: i.Provider, Required: *i.Required})
	}
	instructions := onboardingInstructions{Text: *raw.Instructions.Text, Hidden: *raw.Instructions.Hidden}
	return onboardingDocument{Repositories: *raw.Repositories, Integrations: integrations, AIAccount: *raw.AIAccount, Instructions: instructions}, raw.ExpectedVersion, raw.Version, nil
}

type onboardingReply struct {
	SchemaVersion int `json:"schema_version"`
	onboardingConfig
	// SiteKey is the stored site AI key as it is ever read back.
	SiteKey    *siteKeyView   `json:"site_key,omitempty"`
	AISettings *serverAIReply `json:"ai_settings,omitempty"`
	// RuleConflict is what a site rule has suspended here (aiConflictLocked).
	RuleConflict string `json:"rule_conflict,omitempty"`
}

func (a *Auth) replyOnboarding(w http.ResponseWriter, c onboardingConfig, k *siteKeyView, ai *serverAIReply) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(onboardingReply{1, c, k, ai, a.aiConflict()})
}

// siteOnboarding is the person-side read: the steps and the offer, never the
// site's default repositories or how many there are.
type siteOnboarding struct {
	SchemaVersion int `json:"schema_version"`
	Repositories  struct {
		Mode    string   `json:"mode"`
		Imports []string `json:"imports,omitempty"`
	} `json:"repositories"`
	Integrations []onboardingIntegration `json:"integrations"`
	AIAccount    onboardingAIAccount     `json:"ai_account"`
	// Instructions is the site's part of the note conversation, which the
	// person sees before anything reaches their agent.
	Instructions onboardingInstructions `json:"instructions"`
	AISettings   *serverAIReply         `json:"ai_settings,omitempty"`
	AIKeySeeded  bool                   `json:"ai_key_seeded,omitempty"`
	// SiteKeyCopy is the site key copy the site gave this person, from the
	// site's own record: it says what was given, not what their Pi holds.
	SiteKeyCopy *copyView      `json:"site_key_copy,omitempty"`
	SiteText    *siteTextReply `json:"site_text,omitempty"`
}

// personOnboarding is what one person's route shows: the site's current
// steps, and the names the site fetches for this person, only their own
// readable ones from the sign-in that created their account
// (onboarding_plan.go).
func personOnboarding(c onboardingConfig, r *onboardingReceipt, limits siterules.AI) siteOnboarding {
	v := siteOnboarding{SchemaVersion: 1, Integrations: c.Integrations, AIAccount: c.AIAccount, Instructions: c.Instructions}
	// The site key is seeded at the sign-in that created the account, and
	// native Pi status decides whether the step shows at all. When it does
	// the seed did not give a usable key, so every option is offered.
	if v.AIAccount.Offer == "site_key" || !offerWithin(limits, v.AIAccount.Offer) {
		v.AIAccount.Offer = "all"
	}
	// Usable Pi credentials then come from that seed, not from the person
	// finishing the route, so the browser walks the route until the
	// person's own daemon holds their first-route mark. Only the receipt
	// says this, never the current offer: a key set after the account was
	// created seeded nothing.
	v.AIKeySeeded = r != nil && r.AIKey == "seeded"
	v.Repositories.Mode = c.Repositories.Mode
	if r != nil && r.Mode != "preselected" {
		v.Repositories.Imports = r.readable()
	}
	return v
}

func onboardingStatus(e error) (int, string) {
	var oe *OnboardingError
	switch {
	case errors.Is(e, errAdminDenied):
		return 403, "admin_required"
	case errors.As(e, &oe) && oe == errOnboardingConflict:
		return 409, oe.Reason
	case errors.Is(e, errSiteRulesUnavailable):
		return 503, errSiteRulesUnavailable.Reason
	case errors.As(e, &oe):
		return 400, oe.Reason
	}
	return 503, "administration_unavailable"
}

// siteOnboardingHTTP is GET /api/v1/onboarding/site for any signed-in person.
func (a *Auth) siteOnboardingHTTP(w http.ResponseWriter, r *http.Request) {
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if !a.exact(r, "/api/v1/onboarding/site") {
		safe(w, 400, "invalid_request")
		return
	}
	if r.Method != http.MethodGet {
		safe(w, 405, "method_not_allowed")
		return
	}
	a.mu.Lock()
	ok = a.administrationHealthy()
	c, ai := a.onboardingCopyLocked(), a.settings.aiSettings()
	a.mu.Unlock()
	if !ok {
		safe(w, 503, "administration_unavailable")
		return
	}
	var receipt *onboardingReceipt
	if got, found := a.receiptFor(s.identity.Subject); found {
		receipt = &got
	}
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Type", "application/json")
	limits := a.aiLimits()
	v := personOnboarding(c, receipt, limits)
	if receipt != nil && receipt.SiteTextOnRoute {
		v.SiteText = a.pendingSiteText(s)
	}
	v.AISettings = &serverAIReply{1, ai, limits.Routes()}
	v.SiteKeyCopy = a.keys.CopyView(s.identity.Subject)
	json.NewEncoder(w).Encode(v)
}

// serverOnboardingHTTP is GET and PUT /api/v1/server/onboarding for a current
// administrator; a write also needs the session's CSRF proof.
func (a *Auth) serverOnboardingHTTP(w http.ResponseWriter, r *http.Request) {
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if !a.exact(r, "/api/v1/server/onboarding") {
		safe(w, 400, "invalid_request")
		return
	}
	if r.Method != http.MethodGet && r.Method != http.MethodPut {
		safe(w, 405, "method_not_allowed")
		return
	}
	if !a.administrationAvailable() {
		safe(w, 503, "administration_unavailable")
		return
	}
	if !a.isAdministrator(s.identity.Subject) {
		safe(w, 403, "admin_required")
		return
	}
	if r.Method == http.MethodGet {
		a.mu.Lock()
		ok := a.administrationHealthy()
		c, k, ai := a.onboardingCopyLocked(), a.keys.ModelViewLocked(), a.settings.aiSettings()
		a.mu.Unlock()
		if !ok {
			safe(w, 503, "administration_unavailable")
			return
		}
		a.replyOnboarding(w, c, k, &serverAIReply{1, ai, a.aiLimits().Routes()})
		return
	}
	if reason := a.authorizeWrite(r, s); reason != "" {
		safe(w, 403, reason)
		return
	}
	if r.Header.Get("Content-Type") != "application/json" {
		safe(w, 400, "invalid_request")
		return
	}
	d, expected, version, e := decodeOnboardingDocument(r.Body, maxOnboardingRequest)
	if e == nil && (expected == nil || version != nil) {
		e = onboardingInvalid("invalid_document")
	}
	if e != nil {
		status, code := onboardingStatus(e)
		safe(w, status, code)
		return
	}
	next, k, e := a.updateOnboardingWithKey(s.identity.Subject, *expected, d)
	if e != nil {
		status, code := onboardingStatus(e)
		safe(w, status, code)
		return
	}
	a.replyOnboarding(w, next, k, nil)
}

// onboardingControl serves root's admin onboarding commands. onboarding_check
// is the dry run: the same validation and version check, nothing written.
func (a *Auth) onboardingControl(payload []byte) ([]byte, error) {
	var r struct {
		Operation       string          `json:"operation"`
		ExpectedVersion *int            `json:"expected_version"`
		Document        json.RawMessage `json:"document"`
	}
	dec := json.NewDecoder(strings.NewReader(string(payload)))
	dec.DisallowUnknownFields()
	if dec.Decode(&r) != nil || dec.Decode(new(any)) != io.EOF {
		return nil, errors.New("invalid control request")
	}
	switch r.Operation {
	case "onboarding_show":
		if r.ExpectedVersion != nil || r.Document != nil {
			break
		}
		c, ok := a.onboardingView()
		if !ok {
			return nil, ErrAdministrationState
		}
		return json.Marshal(c)
	case "onboarding_check", "onboarding_update":
		if r.ExpectedVersion == nil || r.Document == nil {
			break
		}
		d, expected, version, e := decodeOnboardingDocument(strings.NewReader(string(r.Document)), maxControlPayload)
		if e == nil && (expected != nil || version != nil) {
			e = onboardingInvalid("invalid_document")
		}
		if e != nil {
			return nil, e
		}
		var next onboardingConfig
		if r.Operation == "onboarding_check" {
			next, e = a.checkOnboarding(*r.ExpectedVersion, d)
		} else {
			next, e = a.updateOnboardingFor("", *r.ExpectedVersion, d)
		}
		if e != nil {
			return nil, e
		}
		return json.Marshal(next)
	}
	return nil, errors.New("invalid control request")
}
