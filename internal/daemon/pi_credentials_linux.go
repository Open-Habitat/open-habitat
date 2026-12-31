//go:build linux

package daemon

import (
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"time"

	"github.com/open-habitat/open-habitat/internal/ironproxy"
	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/internal/transport"
	"github.com/open-habitat/open-habitat/runtime/core/providerregistry"
)

//go:embed pi_credentials_helper.mjs
var piCredentialsHelper string

// ValidPiCredentialKey accepts literals, never Pi's command or environment references.
func ValidPiCredentialKey(provider, key string) bool {
	return providerregistry.ValidKey(provider, key)
}

var keySuffix = regexp.MustCompile(`^[A-Za-z0-9_-]{4}$`)

// A proxy token (ADR 0044) is what Pi holds as its key while the real key sits
// behind the installation's iron-proxy. The gateway makes it.
var proxyToken = regexp.MustCompile(`^ohp_[A-Za-z0-9_-]{16,64}$`)

// ValidProxyToken checks a proxy token's shape.
func ValidProxyToken(token string) bool { return proxyToken.MatchString(token) }

// Pi's own provider ids whose API keys a person manages here.
var piKeyProviders = providerregistry.KeyIDs()

func piKeyProvider(provider string) bool {
	_, _, ok := providerregistry.KeyBinding(provider)
	return ok
}

// Providers a conversation or the default model may name.
func piConversationProvider(provider string) bool {
	_, ok := providerregistry.Get(provider)
	return ok
}

type piKeyState struct {
	Present bool    `json:"present"`
	Suffix  *string `json:"suffix"`
}

type piCredentials struct {
	SchemaVersion int                   `json:"schema_version"`
	Keys          map[string]piKeyState `json:"keys,omitempty"`
	OpenAI        piKeyState            `json:"openai"`
	Anthropic     piKeyState            `json:"anthropic"`
	DeepSeek      piKeyState            `json:"deepseek"`
	Google        piKeyState            `json:"google"`
	Subscription  struct {
		Present bool `json:"present"`
	} `json:"subscription"`
}

func (p *PiDevice) credentials(parent context.Context, action, provider, key string) (piCredentials, error) {
	out, err := p.credentialsHelper(parent, action, provider, key)
	return out.piCredentials, err
}

// helperResult is the credentials reply with the seed's or the site
// action's one word.
type helperResult struct {
	piCredentials
	seed, site, swap, exported string
	exportedKeys               map[string]string
}

// SaveProxyToken makes the person's key of provider their proxy token, with
// the real key's last four characters. With expect, only where Pi still holds
// exactly that key: it answers saved, or changed when the entry was no longer
// that key and was left alone. The real key is filed with iron before this.
func (p *PiDevice) SaveProxyToken(ctx context.Context, provider, token, suffix, expect string) (string, error) {
	if !piKeyProvider(provider) || !proxyToken.MatchString(token) || !keySuffix.MatchString(suffix) || expect != "" && !ValidPiCredentialKey(provider, expect) {
		return "", errors.New("invalid proxy token")
	}
	in := map[string]string{"token": token, "suffix": suffix}
	if expect != "" {
		in["expect"] = expect
	}
	b, _ := json.Marshal(in)
	out, err := p.credentialsHelper(ctx, "save_token", provider, string(b))
	if errors.Is(err, errModelProviderConflict) {
		return "conflict", nil
	}
	if err != nil || out.swap != "saved" && out.swap != "changed" {
		return "", errors.New("native Pi credentials unavailable")
	}
	return out.swap, nil
}

// ExportKey is the person's literal key of provider, or "" when Pi holds none
// (a proxy token, a command, a subscription). It is for the gateway, which
// files it with iron and then has it replaced by SaveProxyToken.
func (p *PiDevice) ExportKey(ctx context.Context, provider string) (string, error) {
	out, err := p.credentialsHelper(ctx, "export", provider, "")
	if err != nil {
		return "", err
	}
	return out.exported, nil
}

// ExportKeys reads only literal keys for the gateway's migration in one native
// helper run. It excludes OAuth, commands, environment references and tokens.
func (p *PiDevice) ExportKeys(ctx context.Context) (map[string]string, error) {
	out, err := p.credentialsHelper(ctx, "export_all", "", "")
	return out.exportedKeys, err
}

// SeedSiteKey writes the site AI key (ADR 0030) into the person's Pi only
// where it has no credential of any kind for the provider, deciding under
// Pi's own file lock, so a key the person saved meanwhile, or a Claude
// sign-in kept under the same id, always stays. It answers seeded,
// already_present or failed. The helper writes the key before its settings
// step, so failed may still have left a usable key.
func (p *PiDevice) SeedSiteKey(ctx context.Context, provider, key string) string {
	if p.aiLimits().Off(provider, false) != "" {
		return "failed"
	}
	out, err := p.credentialsHelper(ctx, "seed", provider, key)
	if err != nil || out.seed != "seeded" && out.seed != "already_present" {
		return "failed"
	}
	return out.seed
}

// SiteKeyInput carries the gateway's salted fingerprints of the site keys
// (ADR 0030) into the person's own UID, where they are compared; nothing
// about a credential the person added leaves the daemon.
type SiteKeyInput struct {
	Salt    string   `json:"salt"`
	Current string   `json:"current,omitempty"`
	Key     string   `json:"key,omitempty"`
	Earlier []string `json:"earlier"`
}

var siteFingerprint = regexp.MustCompile(`^[0-9a-f]{64}$`)

func (in SiteKeyInput) valid(provider string, seed bool) bool {
	if !providerregistry.SiteKeyRoute(provider) {
		return false
	}
	if !siteFingerprint.MatchString(in.Salt) || in.Earlier == nil || len(in.Earlier) > 32 || seed == (in.Key == "") || seed == (in.Current != "") {
		return false
	}
	if seed && !providerregistry.ValidSiteKey(provider, in.Key) && !proxyToken.MatchString(in.Key) || !seed && !siteFingerprint.MatchString(in.Current) {
		return false
	}
	for _, f := range in.Earlier {
		if !siteFingerprint.MatchString(f) || f == in.Current {
			return false
		}
	}
	return true
}

// CheckSiteKey says in one word what the person's Pi holds for provider:
// absent, current or earlier (exactly a site key) or own (anything else,
// a subscription included). It writes nothing.
func (p *PiDevice) CheckSiteKey(ctx context.Context, provider string, in SiteKeyInput) (string, error) {
	return p.siteKeyState(ctx, "site_check", provider, in)
}

// MarkSiteKey answers as CheckSiteKey and marks a current or earlier site copy
// as the site's in Pi's own entry, which tells it from a personal key.
func (p *PiDevice) MarkSiteKey(ctx context.Context, provider string, in SiteKeyInput) (string, error) {
	return p.siteKeyState(ctx, "site_mark", provider, in)
}

func (p *PiDevice) siteKeyState(ctx context.Context, action, provider string, in SiteKeyInput) (string, error) {
	if !in.valid(provider, false) {
		return "", errors.New("invalid site key check")
	}
	b, _ := json.Marshal(in)
	out, err := p.credentialsHelper(ctx, action, provider, string(b))
	if err != nil || !slices.Contains([]string{"absent", "current", "earlier", "own"}, out.site) {
		return "", errors.New("native Pi credentials unavailable")
	}
	return out.site, nil
}

// piHelperContext bounds a short native helper by its own time only. The
// helper takes Pi's locks (auth.json, models-store.json) even to read, and an
// ended one can leave them behind: Pi then waits until they are stale (30 s)
// before the next answer. A page that closes must not end it halfway.
func piHelperContext(parent context.Context, limit time.Duration) (context.Context, context.CancelFunc) {
	return context.WithTimeout(context.WithoutCancel(parent), limit)
}

// GiveSiteKey writes the site key where the check, repeated under Pi's own
// file lock, says absent or earlier: seeded, replaced, already_current or
// kept (the person's own credential, never touched). An error leaves the
// outcome unknown: the helper writes the key before its settings step.
func (p *PiDevice) GiveSiteKey(ctx context.Context, provider string, in SiteKeyInput) (string, error) {
	if !in.valid(provider, true) {
		return "", errors.New("invalid site key seed")
	}
	b, _ := json.Marshal(in)
	out, err := p.credentialsHelper(ctx, "site_seed", provider, string(b))
	if err != nil || !slices.Contains([]string{"seeded", "replaced", "already_current", "kept"}, out.site) {
		return "", errors.New("native Pi credentials unavailable")
	}
	return out.site, nil
}

// credentialsHelper runs one helper action. stdin is the key for save and
// seed, and the SiteKeyInput document for the site actions.
func (p *PiDevice) credentialsHelper(parent context.Context, action, provider, stdin string) (helperResult, error) {
	var result piCredentials
	fail := errors.New("native Pi credentials unavailable")
	if !slices.Contains([]string{"read", "save", "save_local", "save_token", "export", "export_all", "remove", "remove_local", "seed", "site_check", "site_mark", "site_seed"}, action) {
		return helperResult{}, fail
	}
	allProviders := action == "read" || action == "export_all"
	if allProviders && provider != "" || !allProviders && !piKeyProvider(provider) {
		return helperResult{}, fail
	}
	if (action == "seed" || action == "site_seed" || action == "site_check" || action == "site_mark") && !providerregistry.SiteKeyRoute(provider) {
		return helperResult{}, fail
	}
	if action == "seed" && !providerregistry.ValidSiteKey(provider, stdin) && !proxyToken.MatchString(stdin) {
		return helperResult{}, fail
	}
	if (action == "save" || action == "save_local") && !ValidPiCredentialKey(provider, stdin) {
		return helperResult{}, fail
	}
	if p.validateConfiguration() != nil || p.validateCredentials() != nil || p.validateSettings() != nil {
		return helperResult{}, fail
	}
	ctx, cancel := piHelperContext(parent, 12*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, p.Node, "--input-type=module", "--eval", piCredentialsHelper, p.Entry, p.Manifest, action, provider, providerregistry.KeyRulesJSON())
	var env []string
	for _, item := range os.Environ() {
		if !strings.HasPrefix(item, "HOME=") && !strings.HasPrefix(item, "NODE_OPTIONS=") && !strings.HasPrefix(item, "PI_CODING_AGENT_DIR=") {
			env = append(env, item)
		}
	}
	cmd.Env = append(env, "HOME="+p.Home, "PI_OFFLINE=1")
	cmd.Dir = p.Home
	cmd.Stdin = strings.NewReader(stdin)
	cmd.Stderr = &storageDiagnostics{operation: "pi_credentials"}
	cmd.WaitDelay = time.Second
	out, err := cmd.Output()
	if action == "export" {
		var exported struct {
			SchemaVersion int     `json:"schema_version"`
			Key           *string `json:"key"`
		}
		if err != nil || len(out) > 1024 || json.Unmarshal(out, &exported) != nil || exported.SchemaVersion != 1 || exported.Key != nil && !ValidPiCredentialKey(provider, *exported.Key) {
			return helperResult{}, fail
		}
		if exported.Key != nil {
			return helperResult{exported: *exported.Key}, nil
		}
		return helperResult{}, nil
	}
	if action == "export_all" {
		var reply struct {
			SchemaVersion int               `json:"schema_version"`
			Keys          map[string]string `json:"keys"`
		}
		if err != nil || len(out) > 8192 || json.Unmarshal(out, &reply) != nil || reply.SchemaVersion != 1 || reply.Keys == nil {
			return helperResult{}, fail
		}
		for id, key := range reply.Keys {
			if !ValidPiCredentialKey(id, key) {
				return helperResult{}, fail
			}
		}
		return helperResult{exportedKeys: reply.Keys}, nil
	}
	if err != nil {
		switch string(out) {
		case `{"error":"key_kept_by_proxy"}` + "\n":
			return helperResult{}, errModelKeyKept
		case `{"error":"provider_conflict"}` + "\n":
			return helperResult{}, errModelProviderConflict
		}
	}
	var words struct {
		Seed string `json:"seed"`
		Site string `json:"site"`
		Swap string `json:"swap"`
	}
	if err != nil || len(out) > 4096 || json.Unmarshal(out, &result) != nil || json.Unmarshal(out, &words) != nil || result.SchemaVersion != 1 || len(result.Keys) != len(piKeyProviders) {
		return helperResult{}, fail
	}
	for _, id := range piKeyProviders {
		state, ok := result.Keys[id]
		if !ok || state.Suffix != nil && (!state.Present || !keySuffix.MatchString(*state.Suffix)) {
			return helperResult{}, fail
		}
	}
	// Keep the original v1 fields until the Settings consumers use keys.
	result.OpenAI, result.Anthropic, result.DeepSeek, result.Google = result.Keys["openai"], result.Keys["anthropic"], result.Keys["deepseek"], result.Keys["google"]
	return helperResult{piCredentials: result, seed: words.Seed, site: words.Site, swap: words.Swap}, nil
}

func PiCredentialsHandler(cfg transport.Config, trusted func(*http.Request) bool, pi *PiDevice) http.Handler {
	return piCredentialsHandlerAt(cfg, trusted, pi, PiCredentialsPath)
}

// PiCredentialsPath lists and saves keys; PiCredentialsPath+"/"+provider removes one.
const PiCredentialsPath = "/api/v1/pi/credentials"

// PiCredentialPaths are the exact routes a credentials handler at listPath serves.
func PiCredentialPaths(listPath string) []string {
	paths := []string{listPath}
	for _, provider := range piKeyProviders {
		paths = append(paths, listPath+"/"+provider)
	}
	return paths
}

func piCredentialsHandlerAt(cfg transport.Config, trusted func(*http.Request) bool, pi *PiDevice, listPath string) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !historyAuthorized(cfg, trusted, r) {
			snapshotError(w, 403, "cross_user_denied")
			return
		}
		if r.URL.RawQuery != "" {
			snapshotError(w, 400, "invalid_request")
			return
		}
		action, provider, key := "", "", ""
		removed, single := strings.CutPrefix(r.URL.Path, listPath+"/")
		switch {
		case r.Method == http.MethodGet && r.URL.Path == listPath:
			action = "read"
		case r.Method == http.MethodDelete && single && piKeyProvider(removed):
			action, provider = "remove", removed
		case r.Method == http.MethodPost && r.URL.Path == listPath:
			if r.Header.Get("Content-Type") != "application/json" || r.ContentLength <= 0 || r.ContentLength > 512 || len(r.TransferEncoding) != 0 {
				snapshotError(w, 400, "invalid_request")
				return
			}
			var input struct {
				Provider string `json:"provider"`
				Key      string `json:"key"`
			}
			decoder := json.NewDecoder(io.LimitReader(r.Body, 513))
			decoder.DisallowUnknownFields()
			if decoder.Decode(&input) != nil || decoder.Decode(new(any)) != io.EOF || !ValidPiCredentialKey(input.Provider, input.Key) {
				snapshotError(w, 400, "invalid_request")
				return
			}
			action, provider, key = "save", input.Provider, input.Key
		default:
			snapshotError(w, 405, "method_not_allowed")
			return
		}
		if action != "save" && (r.ContentLength > 0 || len(r.TransferEncoding) != 0) {
			snapshotError(w, 400, "invalid_request")
			return
		}
		if action == "save" && pi.refuseNewConnection(w, provider) {
			return
		}
		if (action == "save" || action == "remove") && listPath == AgentCredentialsPath && modelKeyBehindIron(provider) {
			// The CLI cannot change iron's records. Settings changes both sides.
			snapshotError(w, 409, KeyKeptByProxyCode)
			return
		}
		_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(14 * time.Second))
		if listPath == AgentCredentialsPath && action != "read" {
			action += "_local"
		}
		result, err := pi.credentials(r.Context(), action, provider, key)
		switch {
		case errors.Is(err, errModelKeyKept):
			snapshotError(w, 409, KeyKeptByProxyCode)
			return
		case errors.Is(err, errModelProviderConflict):
			snapshotError(w, 409, ProviderConflictCode)
			return
		}
		if err != nil {
			snapshotError(w, 503, "native_unavailable")
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		historyJSON(w, result)
	})
}

// KeyKeptByProxyCode is the agent route's refusal to change an iron-held key.
const KeyKeptByProxyCode = "key_kept_by_proxy"

// ProviderConflictCode means a competing plan or credential is already present.
const ProviderConflictCode = "provider_conflict"

var errModelKeyKept = errors.New(KeyKeptByProxyCode)
var errModelProviderConflict = errors.New(ProviderConflictCode)

// ironRunDir is what iron publishes while it runs (ironproxy.RunDirectory);
// tests point it elsewhere.
var ironRunDir = ironproxy.RunDirectory

// modelKeyBehindIron reports whether an iron is serving provider's keys: it
// is running (it publishes its address and CA to people's processes, as the
// route extension reads them) and routes that provider. The state directory
// is the service account's, so a stopped iron cannot be told from none; then
// a new key goes into Pi directly and the next Settings save moves it. A
// token already in Pi remains proxy-owned even when these files go away.
func modelKeyBehindIron(provider string) bool {
	if _, ok := ironproxy.ModelService(provider); !ok {
		return false
	}
	for _, name := range []string{"proxy", "ca.crt"} {
		if info, err := os.Stat(filepath.Join(ironRunDir, name)); err != nil || !info.Mode().IsRegular() {
			return false
		}
	}
	return true
}

// SiteOrigin is the address people use for this installation, "" when the
// site facts are unavailable.
func SiteOrigin() string {
	site, err := loadSite(siteOriginPath)
	if err != nil {
		return ""
	}
	return site.Origin
}

// SiteKeyPath is the gateway's own request to give the site AI key to a
// person who joined earlier (ADR 0030). The gateway builds it itself after
// its administrator check and never proxies it from a browser; the daemon
// answers only for its own UID, from its own Pi files.
const SiteKeyPath = "/internal/v1/pi/site-key"

func SiteKeyHandler(cfg transport.Config, trusted func(*http.Request) bool, pi *PiDevice) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !historyAuthorized(cfg, trusted, r) {
			snapshotError(w, 403, "cross_user_denied")
			return
		}
		if r.Method != http.MethodPost {
			snapshotError(w, 405, "method_not_allowed")
			return
		}
		if r.URL.RawQuery != "" || r.Header.Get("Content-Type") != "application/json" || r.ContentLength <= 0 || r.ContentLength > 4096 || len(r.TransferEncoding) != 0 {
			snapshotError(w, 400, "invalid_request")
			return
		}
		var body struct {
			SchemaVersion int    `json:"schema_version"`
			Action        string `json:"action"`
			Provider      string `json:"provider"`
			SiteKeyInput
		}
		decoder := json.NewDecoder(io.LimitReader(r.Body, 4097))
		decoder.DisallowUnknownFields()
		if decoder.Decode(&body) != nil || decoder.Decode(new(any)) != io.EOF || body.SchemaVersion != 1 || !piKeyProvider(body.Provider) || (body.Action != "check" && body.Action != "mark" && body.Action != "seed") || !body.SiteKeyInput.valid(body.Provider, body.Action == "seed") {
			snapshotError(w, 400, "invalid_request")
			return
		}
		_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(14 * time.Second))
		if body.Action != "seed" {
			ask := pi.CheckSiteKey
			if body.Action == "mark" {
				ask = pi.MarkSiteKey
			}
			state, err := ask(r.Context(), body.Provider, body.SiteKeyInput)
			if err != nil {
				snapshotError(w, 503, "native_unavailable")
				return
			}
			historyJSON(w, map[string]any{"schema_version": 1, "state": state})
			return
		}
		if pi.aiLimits().Off(body.Provider, false) != "" {
			snapshotError(w, 409, siterules.CapabilityOff)
			return
		}
		outcome, err := pi.GiveSiteKey(r.Context(), body.Provider, body.SiteKeyInput)
		if err != nil {
			snapshotError(w, 503, "native_unavailable")
			return
		}
		historyJSON(w, map[string]any{"schema_version": 1, "outcome": outcome})
	})
}

// KeyPath is the gateway's own request about a person's provider key while
// the installation keeps keys behind its iron-proxy (ADR 0044): "export" asks
// for the literal key Pi holds, so the gateway can file it with iron, and
// "save" replaces Pi's key by the person's proxy token. Like SiteKeyPath it is
// the gateway's own call and never proxied from a browser; the daemon answers
// only for its own UID, from its own Pi files.
const KeyPath = "/internal/v1/pi/key"

func KeyHandler(cfg transport.Config, trusted func(*http.Request) bool, pi *PiDevice) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !historyAuthorized(cfg, trusted, r) {
			snapshotError(w, 403, "cross_user_denied")
			return
		}
		if r.Method != http.MethodPost {
			snapshotError(w, 405, "method_not_allowed")
			return
		}
		if r.URL.RawQuery != "" || r.Header.Get("Content-Type") != "application/json" || r.ContentLength <= 0 || r.ContentLength > 1024 || len(r.TransferEncoding) != 0 {
			snapshotError(w, 400, "invalid_request")
			return
		}
		var body struct {
			SchemaVersion int    `json:"schema_version"`
			Action        string `json:"action"`
			Provider      string `json:"provider"`
			Token         string `json:"token"`
			Suffix        string `json:"suffix"`
			Expect        string `json:"expect"`
		}
		decoder := json.NewDecoder(io.LimitReader(r.Body, 1025))
		decoder.DisallowUnknownFields()
		if decoder.Decode(&body) != nil || decoder.Decode(new(any)) != io.EOF || body.SchemaVersion != 1 || (body.Action == "export_all" && body.Provider != "" || body.Action != "export_all" && !piKeyProvider(body.Provider)) {
			snapshotError(w, 400, "invalid_request")
			return
		}
		_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(14 * time.Second))
		w.Header().Set("Cache-Control", "no-store")
		switch {
		case body.Action == "export_all" && body.Token == "" && body.Suffix == "" && body.Expect == "":
			keys, err := pi.ExportKeys(r.Context())
			if err != nil {
				snapshotError(w, 503, "native_unavailable")
				return
			}
			historyJSON(w, map[string]any{"schema_version": 1, "keys": keys})
		case body.Action == "export" && body.Token == "" && body.Suffix == "" && body.Expect == "":
			key, err := pi.ExportKey(r.Context(), body.Provider)
			if err != nil {
				snapshotError(w, 503, "native_unavailable")
				return
			}
			historyJSON(w, map[string]any{"schema_version": 1, "key": key})
		case body.Action == "save":
			// Moving a key Pi already holds behind iron (expect) adds nothing.
			if body.Expect == "" && pi.refuseNewConnection(w, body.Provider) {
				return
			}
			outcome, err := pi.SaveProxyToken(r.Context(), body.Provider, body.Token, body.Suffix, body.Expect)
			if err != nil {
				snapshotError(w, 503, "native_unavailable")
				return
			}
			historyJSON(w, map[string]any{"schema_version": 1, "outcome": outcome})
		default:
			snapshotError(w, 400, "invalid_request")
		}
	})
}
