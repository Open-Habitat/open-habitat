// Package host implements deliberate local maintenance. It has no listener and
// is not imported by any runtime authority (gateway, daemon or broker).
package host

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"maps"
	"net"
	"net/url"
	"path/filepath"
	"reflect"
	"regexp"
	"slices"
	"sort"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/open-habitat/open-habitat/internal/clientip"
	"github.com/open-habitat/open-habitat/internal/contracts"
	"github.com/open-habitat/open-habitat/internal/gateway"
	"github.com/open-habitat/open-habitat/internal/provision"
	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/internal/subject"
)

var ErrSite = errors.New("invalid_site")

// SiteError contains only schema-owned paths and fixed rules, never input values.
// Unknown keys are deliberately identified at their containing object: a key can
// itself contain a secret. Array indexes are safe, generated positions.
type SiteError struct{ Path, Rule string }

func (e *SiteError) Error() string      { return e.Path + ": " + e.Rule }
func (e *SiteError) Unwrap() error      { return ErrSite }
func siteError(path, rule string) error { return &SiteError{path, rule} }

const MaxSiteBytes = 256 * 1024

type Release struct {
	Version        string `json:"version"`
	ManifestSHA256 string `json:"manifest_sha256"`
}
type Gateway struct {
	UID    uint32 `json:"uid"`
	GID    uint32 `json:"gid"`
	Listen string `json:"listen"`
	Origin string `json:"origin"`
	// SignIn is the site's primary sign-in source. Omitted means github.
	SignIn                *string   `json:"sign_in,omitempty"`
	OIDC                  *OIDCSite `json:"oidc,omitempty"`
	PreferredEmailDomains []string  `json:"preferred_email_domains,omitempty"`
	// The GitHub OAuth app. A github site declares all three; a local site
	// has no OAuth app and declares none.
	OAuthCallback       *string          `json:"oauth_callback,omitempty"`
	OAuthClientID       *string          `json:"oauth_client_id,omitempty"`
	OAuthSecretFile     *string          `json:"oauth_secret_file,omitempty"`
	TLSCertFile         string           `json:"tls_cert_file"`
	TLSKeyFile          string           `json:"tls_key_file"`
	OriginCAFile        string           `json:"origin_ca_file,omitempty"`
	SignInClientIP      *clientip.Config `json:"sign_in_client_ip,omitempty"`
	SessionIdleDays     *int             `json:"session_idle_days,omitempty"`
	SessionAbsoluteDays *int             `json:"session_absolute_days,omitempty"`
}

type OIDCSite struct {
	Issuer                 string            `json:"issuer"`
	ClientID               string            `json:"client_id"`
	ClientSecretFile       string            `json:"client_secret_file"`
	MigrationEmails        map[string]string `json:"migration_emails,omitempty"`
	OrganisationRestricted bool              `json:"organisation_restricted,omitempty"`
}

// OAuthApp is a github site's OAuth app as declared; every part is empty
// for a local site, which declares none.
type OAuthApp struct{ Callback, ClientID, SecretFile string }

func (g Gateway) OAuthApp() OAuthApp {
	v := func(p *string) string {
		if p == nil {
			return ""
		}
		return *p
	}
	return OAuthApp{v(g.OAuthCallback), v(g.OAuthClientID), v(g.OAuthSecretFile)}
}

// The sign-in sources of gateway.sign_in.
const (
	SignInGitHub = "github"
	SignInLocal  = "local"
	SignInOIDC   = "oidc"
)

// LocalSignIn reports that people sign in to this installation with a
// passkey and no outside provider. Everything that exists only for a GitHub
// sign-in (the OAuth app, its secret file) is then absent.
func (s Site) LocalSignIn() bool {
	return s.Gateway.SignIn != nil && *s.Gateway.SignIn == SignInLocal
}

func (s Site) OIDCSignIn() bool    { return s.Gateway.SignIn != nil && *s.Gateway.SignIn == SignInOIDC }
func (s Site) PasskeySignIn() bool { return s.LocalSignIn() || s.OIDCSignIn() }

func (s Site) SignInSecretFile() string {
	if s.OIDCSignIn() && s.Gateway.OIDC != nil {
		return s.Gateway.OIDC.ClientSecretFile
	}
	return s.Gateway.OAuthApp().SecretFile
}

// ipHost reports whether a browser reads an origin's host as an IP address.
// Beyond a literal address that is any host whose last label is a number
// (WHATWG URL's rule, which turns 127.1 and 0x7f.1 into addresses). WebAuthn
// takes no IP address as a relying party, so no passkey could be made there.
func ipHost(host string) bool {
	if net.ParseIP(host) != nil {
		return true
	}
	// A browser maps a host written outside ASCII through IDNA before it
	// decides, and fullwidth digits or an ideographic full stop arrive at
	// an address. Such a host is not judged here: it counts as one, and an
	// internationalized name is declared in the ASCII form browsers send.
	for i := 0; i < len(host); i++ {
		if host[i] >= 0x80 {
			return true
		}
	}
	host = strings.TrimSuffix(host, ".")
	last := host[strings.LastIndexByte(host, '.')+1:]
	if last == "" {
		return false
	}
	if rest, hex := strings.CutPrefix(strings.ToLower(last), "0x"); hex {
		return strings.Trim(rest, "0123456789abcdef") == ""
	}
	return strings.Trim(last, "0123456789") == ""
}

// passkeyHost reports whether a passkey can be made for an origin's host:
// whether it can be a WebAuthn relying party. That is localhost or a DNS
// name of at least two labels in the form browsers send, and never what a
// browser reads as an IP address. The gateway's passkey library refuses
// anything else, so a site that passed here with another host would have a
// gateway that does not start.
func passkeyHost(host string) bool {
	if ipHost(host) || len(host) > 253 {
		return false
	}
	if host == "localhost" {
		return true
	}
	labels := strings.Split(host, ".")
	if len(labels) < 2 {
		return false
	}
	for _, label := range labels {
		if label == "" || len(label) > 63 || label[0] == '-' || label[len(label)-1] == '-' {
			return false
		}
		for i := 0; i < len(label); i++ {
			if c := label[i]; !(c >= 'a' && c <= 'z' || c >= '0' && c <= '9' || c == '-') {
				return false
			}
		}
	}
	return true
}

type Identities struct {
	UIDMin         uint32   `json:"uid_min"`
	UIDMax         uint32   `json:"uid_max"`
	Admission      []string `json:"admission"`
	Administrators []string `json:"administrators"`
	// RuntimeAdmission lets a browser administrator admit and withdraw
	// people beside admission (ADR 0030). Off by default; host apply
	// converges only the switch and admission, never the runtime entries.
	RuntimeAdmission bool                     `json:"runtime_admission,omitempty"`
	Teams            []provision.DeclaredTeam `json:"teams,omitempty"`
	// LoginShell gives the named people's accounts an interactive shell, so
	// SSH reaches the same Unix user as the browser. Omitted, every account
	// keeps nologin. Host apply publishes it to the broker.
	LoginShell *LoginShell `json:"login_shell,omitempty"`
	// AccountNames gives operator-admitted GitHub subjects the Unix account name
	// their first sign-in creates, instead of their GitHub login (ADR 0004's
	// operator alternate). It never renames or adopts an existing account.
	AccountNames map[string]string `json:"account_names,omitempty"`
}

// LoginShell names operator-admitted subjects whose accounts get Shell.
type LoginShell struct {
	Shell    string   `json:"shell"`
	Subjects []string `json:"subjects"`
}

// AccountNamesPolicy is the declaration as the broker takes it, empty when
// the site declares none.
func (s Site) AccountNamesPolicy() map[string]string {
	if s.Identities.AccountNames == nil {
		return map[string]string{}
	}
	return s.Identities.AccountNames
}

// LoginShellPolicy is the declaration as the broker takes it: no shell and
// no subjects when the site declares none.
func (s Site) LoginShellPolicy() (string, []string) {
	if s.Identities.LoginShell == nil {
		return "", []string{}
	}
	return s.Identities.LoginShell.Shell, s.Identities.LoginShell.Subjects
}

// Storage declares the ext4 filesystem holding /home. With EnforceUserQuota
// it must be a dedicated /home mount with enforced journaled user quotas and
// every account gets DefaultLimitBytes; without it /home may be on the root
// filesystem, no limits exist and DefaultLimitBytes must be absent.
type Storage struct {
	HomeUUID          string  `json:"home_uuid"`
	Filesystem        string  `json:"filesystem"`
	EnforceUserQuota  bool    `json:"enforce_user_quota"`
	DefaultLimitBytes *uint64 `json:"default_limit_bytes,omitempty"`
}

// DefaultLimit is the declared per-account limit, zero without user quotas.
func (s Storage) DefaultLimit() uint64 {
	if s.DefaultLimitBytes == nil {
		return 0
	}
	return *s.DefaultLimitBytes
}

// Editor is the workspace editor's origin and the administrator's control
// over its extensions: "gallery" (the default) leaves code-server's gallery
// and each person's own extensions as they are, "builtin" offers only the
// extensions that ship with the editor. Host apply publishes the choice in
// the editor's operator file.
type Editor struct {
	OriginTemplate string  `json:"origin_template"`
	Extensions     *string `json:"extensions,omitempty"`
}

// Views is the per-view origin of agent HTML views (ADR 0032); absent means
// the installation offers no views. LinkMaxDays enables shared view links
// (ADR 0033) and is their longest expiry; absent offers none. LinkOrigin is
// the one fixed host published views are served on; absent keeps each on a
// host of the view namespace.
type Views struct {
	OriginTemplate  string  `json:"origin_template"`
	LinkMaxDays     *int    `json:"link_max_days,omitempty"`
	LinkOrigin      *string `json:"link_origin,omitempty"`
	InternalSharing *string `json:"internal_sharing,omitempty"`
}

// IntegrationSettings is root's control over the browser's part in the
// integrations file.
type IntegrationSettings struct {
	// BrowserSetup lets a browser administrator set and remove the
	// providers' app credentials through the broker. On when omitted; false
	// makes the broker refuse those writes. Host apply publishes it.
	BrowserSetup *bool `json:"browser_setup,omitempty"`
}

// ScheduledRuns is the administrator's control over scheduled agent runs:
// on or off for the site and the most schedules one person may have active.
// Omitted means on with each daemon's default of 20. Host apply publishes it
// in the site facts, where every person's daemon reads it.
type ScheduledRuns struct {
	Enabled   bool `json:"enabled"`
	MaxActive *int `json:"max_active,omitempty"`
}

// UI is the installation's interface defaults; omitted means system.
type UI struct {
	DefaultLanguage *string `json:"default_language,omitempty"`
}

// DefaultLanguage is the site's ui.default_language, empty when omitted.
func (s Site) DefaultLanguage() string {
	if s.UI == nil || s.UI.DefaultLanguage == nil {
		return ""
	}
	return *s.UI.DefaultLanguage
}

// Multiplayer is an explicit site-level opt-in. The secret file is for the
// site holder, not an onboarding key or a per-person credential.
type Multiplayer struct {
	Provider     string   `json:"provider"`
	APIKeyFile   string   `json:"api_key_file"`
	Models       []string `json:"models"`
	DefaultModel string   `json:"default_model"`
}

var multiplayerModelRE = regexp.MustCompile(`^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,159}$`)

func (m Multiplayer) validate() error {
	if m.Provider != "openai" && m.Provider != "anthropic" {
		return siteError("$.multiplayer.provider", "require openai or anthropic")
	}
	if !absolute(m.APIKeyFile) {
		return siteError("$.multiplayer.api_key_file", "require a canonical absolute non-root path without NUL or newlines")
	}
	if len(m.Models) < 1 || len(m.Models) > 32 {
		return siteError("$.multiplayer.models", "require between 1 and 32 model IDs")
	}
	seen := map[string]bool{}
	for _, model := range m.Models {
		if !multiplayerModelRE.MatchString(model) || seen[model] {
			return siteError("$.multiplayer.models", "require unique valid model IDs")
		}
		seen[model] = true
	}
	if !seen[m.DefaultModel] {
		return siteError("$.multiplayer.default_model", "must be one of the allowed models")
	}
	return nil
}

type Site struct {
	SchemaVersion int                     `json:"schema_version"`
	SiteID        string                  `json:"site_id"`
	Release       Release                 `json:"release"`
	Gateway       Gateway                 `json:"gateway"`
	Identities    Identities              `json:"identities"`
	Storage       Storage                 `json:"storage"`
	Profiles      []string                `json:"profiles"`
	Editor        *Editor                 `json:"editor,omitempty"`
	Views         *Views                  `json:"views,omitempty"`
	Integrations  *IntegrationSettings    `json:"integrations,omitempty"`
	ScheduledRuns *ScheduledRuns          `json:"scheduled_runs,omitempty"`
	Rules         *siterules.Declarations `json:"rules,omitempty"`
	UI            *UI                     `json:"ui,omitempty"`
	Multiplayer   *Multiplayer            `json:"multiplayer,omitempty"`
	ServerCensus  bool                    `json:"server_census,omitempty"`
}

// BrowserSetup is the site's integrations.browser_setup, on by default.
func (s Site) BrowserSetup() bool {
	return s.Integrations == nil || s.Integrations.BrowserSetup == nil || *s.Integrations.BrowserSetup
}

var siteIDRE = regexp.MustCompile(`^[a-z][a-z0-9-]{0,62}$`)
var versionRE = regexp.MustCompile(`^[0-9]+\.[0-9]+\.[0-9]+(?:-[a-zA-Z0-9.-]+)?$`)
var digestRE = regexp.MustCompile(`^[0-9a-f]{64}$`)
var uuidRE = regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)

// subjectRule is the fixed rule for a list of people: each a GitHub id's
// canonical decimal or a local subject (internal/subject), none twice.
const subjectRule = "require unique subject: canonical nonzero uint64 GitHub id, local:<id>, or oidc:<hash>"

// ParseSite never returns raw decoder text or unknown input key names.
func ParseSite(b []byte) (Site, error) {
	var s Site
	if len(b) == 0 || len(b) > MaxSiteBytes {
		return s, siteError("$", "require 1..262144 bytes")
	}
	if !utf8.Valid(b) {
		return s, siteError("$", "require UTF-8 JSON")
	}
	if e := strictSiteJSON(b); e != nil {
		return s, e
	}
	if e := json.Unmarshal(b, &s); e != nil {
		return Site{}, siteError("$", "require representable site field values")
	}
	if e := s.Validate(); e != nil {
		return Site{}, e
	}
	sort.Strings(s.Identities.Admission)
	slices.SortFunc(s.Identities.Teams, func(a, b provision.DeclaredTeam) int {
		return strings.Compare(a.OrgID+"/"+a.Slug, b.OrgID+"/"+b.Slug)
	})
	sort.Strings(s.Identities.Administrators)
	if s.Identities.LoginShell != nil {
		sort.Strings(s.Identities.LoginShell.Subjects)
	}
	sort.Strings(s.Profiles)
	return s, nil
}

// Token validation enforces exact JSON field spelling, required fields, types,
// duplicate keys and nesting before decoding. encoding/json alone accepts null
// scalars and case-insensitive field aliases, unlike the published schema.
func strictSiteJSON(b []byte) error {
	d := json.NewDecoder(bytes.NewReader(b))
	d.UseNumber()
	var value func(reflect.Type, string, int) error
	value = func(typ reflect.Type, path string, depth int) error {
		if depth > 32 {
			return siteError(path, "maximum nesting depth is 32")
		}
		for typ.Kind() == reflect.Pointer {
			typ = typ.Elem()
		}
		if typ == reflect.TypeFor[siterules.Declarations]() {
			var rules siterules.Declarations
			if err := d.Decode(&rules); err != nil {
				if errors.Is(err, siterules.ErrUnsupported) || errors.Is(err, siterules.ErrVersion) || errors.Is(err, siterules.ErrInvalid) {
					return siteError(path, err.Error())
				}
				return siteError(path, "require valid rules v1 object")
			}
			return nil
		}
		t, e := d.Token()
		if e != nil {
			return siteError(path, "require valid JSON value")
		}
		switch typ.Kind() {
		case reflect.Struct:
			if t != json.Delim('{') {
				return siteError(path, "require object (not null)")
			}
			fields := map[string]reflect.StructField{}
			for i := 0; i < typ.NumField(); i++ {
				f := typ.Field(i)
				fields[strings.Split(f.Tag.Get("json"), ",")[0]] = f
			}
			seen := map[string]bool{}
			for d.More() {
				k, e := d.Token()
				if e != nil {
					return siteError(path, "require object field")
				}
				key, ok := k.(string)
				if !ok {
					return siteError(path, "require object field")
				}
				f, known := fields[key]
				if !known {
					return siteError(path, "unknown field; only schema-declared field names are allowed")
				}
				fp := path + "." + key
				if seen[key] {
					return siteError(fp, "duplicate field is not allowed")
				}
				seen[key] = true
				if e := value(f.Type, fp, depth+1); e != nil {
					return e
				}
			}
			if t, e := d.Token(); e != nil || t != json.Delim('}') {
				return siteError(path, "require closing object delimiter")
			}
			for i := 0; i < typ.NumField(); i++ {
				f := typ.Field(i)
				name := strings.Split(f.Tag.Get("json"), ",")[0]
				if !strings.Contains(f.Tag.Get("json"), ",omitempty") && !seen[name] {
					return siteError(path+"."+name, "required field is missing")
				}
			}
		case reflect.Map:
			if t != json.Delim('{') {
				return siteError(path, "require object (not null)")
			}
			seen := map[string]bool{}
			for d.More() {
				k, e := d.Token()
				key, ok := k.(string)
				if e != nil || !ok {
					return siteError(path, "require object field")
				}
				fp := path + "." + key
				if seen[key] {
					return siteError(fp, "duplicate field is not allowed")
				}
				seen[key] = true
				if e := value(typ.Elem(), fp, depth+1); e != nil {
					return e
				}
			}
			if t, e := d.Token(); e != nil || t != json.Delim('}') {
				return siteError(path, "require closing object delimiter")
			}
		case reflect.Slice:
			if t != json.Delim('[') {
				return siteError(path, "require array (not null)")
			}
			for i := 0; d.More(); i++ {
				if e := value(typ.Elem(), fmt.Sprintf("%s[%d]", path, i), depth+1); e != nil {
					return e
				}
			}
			if t, e := d.Token(); e != nil || t != json.Delim(']') {
				return siteError(path, "require closing array delimiter")
			}
		case reflect.String:
			if _, ok := t.(string); !ok {
				return siteError(path, "require string (not null)")
			}
		case reflect.Bool:
			if _, ok := t.(bool); !ok {
				return siteError(path, "require boolean (not null)")
			}
		case reflect.Int, reflect.Uint32, reflect.Uint64:
			n, ok := t.(json.Number)
			if !ok {
				return siteError(path, "require integer (not null)")
			}
			// Bound the JSON number before unmarshal so failures retain their field path.
			if typ.Kind() == reflect.Int {
				if _, e := strconv.ParseInt(string(n), 10, typ.Bits()); e != nil {
					return siteError(path, "require representable integer")
				}
			} else if _, e := strconv.ParseUint(string(n), 10, typ.Bits()); e != nil {
				return siteError(path, "require representable unsigned integer")
			}
		default:
			panic("unhandled site type")
		}
		return nil
	}
	if e := value(reflect.TypeOf(Site{}), "$", 0); e != nil {
		return e
	}
	if _, e := d.Token(); e != io.EOF {
		return siteError("$", "require exactly one JSON document")
	}
	return nil
}

func strictJSON(b []byte) error {
	return strictJSONWithNullableFields(b)
}

// A non-empty path names a nullable object member. The reserved step "[]"
// traverses an array, but cannot end a path: array elements stay non-null.
func strictJSONWithNullableFields(b []byte, nullablePaths ...[]string) error {
	for _, path := range nullablePaths {
		if len(path) == 0 || path[len(path)-1] == "[]" {
			return ErrSite
		}
	}
	advance := func(paths [][]string, step string) [][]string {
		var next [][]string
		for _, path := range paths {
			if len(path) != 0 && path[0] == step {
				next = append(next, path[1:])
			}
		}
		return next
	}
	d := json.NewDecoder(bytes.NewReader(b))
	d.UseNumber()
	var value func(int, [][]string) error
	value = func(depth int, paths [][]string) error {
		if depth > 32 {
			return ErrSite
		}
		t, e := d.Token()
		if e != nil {
			return ErrSite
		}
		if t == nil {
			for _, path := range paths {
				if len(path) == 0 {
					return nil
				}
			}
			return ErrSite
		}
		if x, ok := t.(json.Delim); ok {
			switch x {
			case '{':
				keys := map[string]bool{}
				for d.More() {
					k, e := d.Token()
					if e != nil {
						return ErrSite
					}
					key, ok := k.(string)
					if !ok || keys[key] {
						return ErrSite
					}
					keys[key] = true
					var childPaths [][]string
					if key != "[]" {
						childPaths = advance(paths, key)
					}
					if value(depth+1, childPaths) != nil {
						return ErrSite
					}
				}
				t, e = d.Token()
				if e != nil || t != json.Delim('}') {
					return ErrSite
				}
			case '[':
				childPaths := advance(paths, "[]")
				for d.More() {
					if value(depth+1, childPaths) != nil {
						return ErrSite
					}
				}
				t, e = d.Token()
				if e != nil || t != json.Delim(']') {
					return ErrSite
				}
			default:
				return ErrSite
			}
		}
		return nil
	}
	if value(0, nullablePaths) != nil {
		return ErrSite
	}
	if _, e := d.Token(); e != io.EOF {
		return ErrSite
	}
	return nil
}
func absolute(p string) bool {
	return filepath.IsAbs(p) && filepath.Clean(p) == p && p != "/" && !strings.ContainsAny(p, "\x00\n\r")
}
func httpsOrigin(s string) bool {
	u, e := url.Parse(s)
	return e == nil && u.Scheme == "https" && u.Hostname() != "" && u.User == nil && u.RawQuery == "" && u.Fragment == "" && u.Path == "" && u.RawPath == ""
}

func originHost(s string) string {
	u, e := url.Parse(s)
	if e != nil {
		return ""
	}
	return u.Hostname()
}

func (s Site) Validate() error {
	g, p, st := s.Gateway, s.Identities, s.Storage
	if _, err := clientip.New(g.SignInClientIP); err != nil {
		return siteError("$.gateway.sign_in_client_ip", err.Error())
	}
	local := s.PasskeySignIn()
	if err := gateway.ValidatePreferredEmailDomains(g.PreferredEmailDomains); err != nil {
		return siteError("$.gateway.preferred_email_domains", err.Error())
	}
	oidc := s.OIDCSignIn()
	passkeySource := SignInLocal
	if oidc {
		passkeySource = SignInOIDC
	}
	if len(s.Identities.Teams) != 0 && local {
		return siteError("$.identities.teams", "require a sign-in provider that supports team membership (github)")
	}
	if !provision.ValidDeclaredTeams(s.Identities.Teams) {
		return siteError("$.identities.teams", "require up to eight github teams with unique keys and team ids, canonical numeric ids, an organisation login and a lowercase team slug")
	}
	checks := []struct {
		path, rule string
		ok         bool
	}{
		{"schema_version", "must equal 1", s.SchemaVersion == 1},
		{"site_id", "require lowercase site identifier, 1..63 characters", siteIDRE.MatchString(s.SiteID)},
		{"release.version", "require major.minor.patch with optional prerelease", versionRE.MatchString(s.Release.Version)},
		{"release.manifest_sha256", "require 64 lowercase hexadecimal characters", digestRE.MatchString(s.Release.ManifestSHA256)},
		{"identities.uid_min", "require 1000..60000", p.UIDMin >= 1000 && p.UIDMin <= 60000},
		{"identities.uid_max", "require uid_min..60000 and at most 4096 pool entries", p.UIDMax >= p.UIDMin && p.UIDMax <= 60000 && p.UIDMax-p.UIDMin <= 4095},
		{"gateway.uid", "require 1000..60000", g.UID >= 1000 && g.UID <= 60000},
		{"gateway.gid", "require 1000..60000", g.GID >= 1000 && g.GID <= 60000},
		{"gateway.uid", "must lie outside identities uid_min..uid_max", !(g.UID >= p.UIDMin && g.UID <= p.UIDMax)},
		{"gateway.gid", "must lie outside identities uid_min..uid_max", !(g.GID >= p.UIDMin && g.GID <= p.UIDMax)},
		{"gateway.origin", "require HTTPS origin with host and no credentials, path, query or fragment", httpsOrigin(g.Origin)},
		{"gateway.session_idle_days", "require 1..365 days", gateway.ValidSessionDays(g.SessionIdleDays)},
		{"gateway.session_absolute_days", "require 1..365 days", gateway.ValidSessionDays(g.SessionAbsoluteDays)},
		{"gateway.sign_in", "must equal github, local, or oidc when set", g.SignIn == nil || *g.SignIn == SignInGitHub || *g.SignIn == SignInLocal || oidc},
		{"gateway.origin", "require localhost or a lowercase DNS name of at least two labels in its ASCII form, not an IP address, when gateway.sign_in is " + passkeySource + ": a passkey cannot be made for anything else", !local || passkeyHost(originHost(g.Origin))},
		{"gateway.oauth_callback", "must be absent when gateway.sign_in is " + passkeySource, !local || g.OAuthCallback == nil},
		{"gateway.oauth_client_id", "must be absent when gateway.sign_in is " + passkeySource, !local || g.OAuthClientID == nil},
		{"gateway.oauth_secret_file", "must be absent when gateway.sign_in is " + passkeySource, !local || g.OAuthSecretFile == nil},
		{"gateway.oauth_callback", "required field is missing", local || g.OAuthCallback != nil},
		{"gateway.oauth_client_id", "required field is missing", local || g.OAuthClientID != nil},
		{"gateway.oauth_secret_file", "required field is missing", local || g.OAuthSecretFile != nil},
		{"gateway.oauth_callback", "must equal gateway.origin + /auth/github/callback", local || g.OAuthApp().Callback == g.Origin+"/auth/github/callback"},
		{"gateway.oauth_client_id", "require 1..256 characters with no surrounding whitespace", local || g.OAuthApp().ClientID != "" && strings.TrimSpace(g.OAuthApp().ClientID) == g.OAuthApp().ClientID && utf8.RuneCountInString(g.OAuthApp().ClientID) <= 256},
		{"gateway.oauth_secret_file", "require canonical absolute non-root path without NUL or newlines", local || absolute(g.OAuthApp().SecretFile)},
		{"gateway.oidc", "required with oidc sign-in and otherwise absent", oidc == (g.OIDC != nil)},
		{"gateway.tls_cert_file", "require canonical absolute non-root path without NUL or newlines", absolute(g.TLSCertFile)},
		{"gateway.tls_key_file", "require canonical absolute non-root path without NUL or newlines", absolute(g.TLSKeyFile)},
		{"gateway.origin_ca_file", "require canonical absolute non-root path without NUL or newlines when set", g.OriginCAFile == "" || absolute(g.OriginCAFile)},
		{"storage.home_uuid", "require canonical lowercase UUID", uuidRE.MatchString(st.HomeUUID)},
		{"storage.filesystem", "must equal ext4", st.Filesystem == "ext4"},
		{"storage.default_limit_bytes", "require 1048576..1125899906842624 bytes, multiple of 1024, when enforce_user_quota is true", !st.EnforceUserQuota || st.DefaultLimit() >= 1<<20 && st.DefaultLimit() <= 1<<50 && st.DefaultLimit()%1024 == 0},
		{"storage.default_limit_bytes", "must be absent when enforce_user_quota is false", st.EnforceUserQuota || st.DefaultLimitBytes == nil},
	}
	for _, c := range checks {
		if !c.ok {
			return siteError("$."+c.path, c.rule)
		}
	}
	if oidc {
		if !absolute(g.OIDC.ClientSecretFile) {
			return siteError("$.gateway.oidc.client_secret_file", "require canonical absolute non-root path without NUL or newlines")
		}
		if err := gateway.ValidateOIDC(g.OIDC.Issuer, g.OIDC.ClientID, g.OIDC.OrganisationRestricted, g.OIDC.MigrationEmails); err != nil {
			return siteError("$.gateway.oidc", err.Error())
		}
	}
	for _, ids := range []struct {
		path   string
		values []string
	}{{"$.identities.admission", p.Admission}, {"$.identities.administrators", p.Administrators}} {
		if ids.values == nil || len(ids.values) > 128 {
			return siteError(ids.path, "require array of at most 128 subjects")
		}
		seen := map[string]bool{}
		for i, id := range ids.values {
			if !subject.Valid(id) || seen[id] {
				return siteError(fmt.Sprintf("%s[%d]", ids.path, i), subjectRule)
			}
			seen[id] = true
		}
	}
	if ls := p.LoginShell; ls != nil {
		if !provision.ValidLoginShell(ls.Shell) {
			return siteError("$.identities.login_shell.shell", "require canonical absolute path of at most 128 characters from [A-Za-z0-9._+-] components, not nologin or false")
		}
		if ls.Subjects == nil || len(ls.Subjects) == 0 || len(ls.Subjects) > 128 {
			return siteError("$.identities.login_shell.subjects", "require array of 1..128 subjects")
		}
		seen := map[string]bool{}
		for i, id := range ls.Subjects {
			if !subject.Valid(id) || seen[id] {
				return siteError(fmt.Sprintf("$.identities.login_shell.subjects[%d]", i), subjectRule)
			}
			// Withdrawing admission must also close SSH, so only an
			// operator-admitted person can have a login shell.
			if !slices.Contains(p.Admission, id) {
				return siteError(fmt.Sprintf("$.identities.login_shell.subjects[%d]", i), "must also be listed in identities.admission")
			}
			seen[id] = true
		}
	}
	if p.AccountNames != nil {
		if len(p.AccountNames) > 128 {
			return siteError("$.identities.account_names", "require object of at most 128 subjects")
		}
		taken := map[string]string{}
		for _, id := range slices.Sorted(maps.Keys(p.AccountNames)) {
			name, path := p.AccountNames[id], "$.identities.account_names."+id
			// The name is what a GitHub person's first sign-in creates. A
			// local person's account is named when root's link is redeemed
			// (ADR 0041), so no declaration here could apply to one.
			if !subject.GitHub(id) {
				return siteError("$.identities.account_names", "require canonical nonzero uint64 GitHub subjects as keys")
			}
			// The broker's alternate belongs to an operator admission entry,
			// so only an operator-admitted person can carry one.
			if !slices.Contains(p.Admission, id) {
				return siteError(path, "must also be listed in identities.admission")
			}
			if !provision.ValidAccountName(name) {
				return siteError(path, "require Unix account name [a-z][a-z0-9_-]{0,31} not ending in -secrets")
			}
			if other, dup := taken[name]; dup {
				return siteError(path, "account name already declared for subject "+other)
			}
			taken[name] = id
		}
	}
	_, port, e := net.SplitHostPort(g.Listen)
	if e != nil {
		return siteError("$.gateway.listen", "require host:port endpoint (bracket IPv6)")
	}
	if n, e := strconv.ParseUint(port, 10, 16); e != nil || n == 0 || strconv.FormatUint(n, 10) != port {
		return siteError("$.gateway.listen", "require canonical decimal port 1..65535")
	}
	if s.Profiles == nil || len(s.Profiles) > 16 {
		return siteError("$.profiles", "require 1..16 unique profiles including core and integrations")
	}
	seen := map[string]bool{}
	for i, p := range s.Profiles {
		if !siteIDRE.MatchString(p) || seen[p] {
			return siteError(fmt.Sprintf("$.profiles[%d]", i), "require unique lowercase profile identifier, 1..63 characters")
		}
		seen[p] = true
	}
	// Every installation ships the integration tools, so a person's mail,
	// calendars and contacts never depend on an operator remembering a profile.
	if !seen["core"] || !seen["integrations"] {
		return siteError("$.profiles", "must include core and integrations")
	}
	if seen["editor"] != (s.Editor != nil) {
		return siteError("$.editor", "must be present exactly when profiles includes editor")
	}
	if s.Editor != nil && !validSiteEditorOrigin(g.Origin, s.Editor.OriginTemplate) {
		return siteError("$.editor.origin_template", "require separate HTTPS DNS origin with one * in the first label, no port, and room for a 52-character identity")
	}
	if s.Editor != nil && s.Editor.Extensions != nil && *s.Editor.Extensions != "gallery" && *s.Editor.Extensions != "builtin" {
		return siteError("$.editor.extensions", "require gallery or builtin")
	}
	if s.Views != nil && (!validSiteEditorOrigin(g.Origin, s.Views.OriginTemplate) || s.Editor != nil && siteOriginsOverlap(s.Editor.OriginTemplate, s.Views.OriginTemplate)) {
		return siteError("$.views.origin_template", "require separate HTTPS DNS origin with one * in the first label, no port, room for a 52-character view label, and no overlap with the editor origin")
	}
	if s.Views != nil && s.Views.InternalSharing != nil && (*s.Views.InternalSharing == "" || !gateway.ValidViewInternalSharing(*s.Views.InternalSharing)) {
		return siteError("$.views.internal_sharing", "require off, named or server")
	}
	if s.Views != nil && s.Views.LinkMaxDays != nil && (*s.Views.LinkMaxDays < 1 || *s.Views.LinkMaxDays > 365) {
		return siteError("$.views.link_max_days", "require 1 to 365 days")
	}
	if s.Views != nil && s.Views.LinkOrigin != nil && !validSiteLinkOrigin(g.Origin, s.Views.OriginTemplate, *s.Views.LinkOrigin, s.Editor) {
		return siteError("$.views.link_origin", "require one exact HTTPS DNS name without port, path or *, other than the application host and outside the view and editor namespaces")
	}
	if s.ScheduledRuns != nil && s.ScheduledRuns.MaxActive != nil && (*s.ScheduledRuns.MaxActive < 1 || *s.ScheduledRuns.MaxActive > 100) {
		return siteError("$.scheduled_runs.max_active", "require 1 to 100 active schedules per person")
	}
	if s.Multiplayer != nil {
		if err := s.Multiplayer.validate(); err != nil {
			return err
		}
	}
	if s.UI != nil && s.UI.DefaultLanguage != nil && !slices.Contains(contracts.V1LanguageChoices, *s.UI.DefaultLanguage) {
		return siteError("$.ui.default_language", "require one of "+strings.Join(contracts.V1LanguageChoices, ", "))
	}
	_, err := s.ruleDeclarations()
	return err
}

// Match the gateway's wildcard namespace and expanded DNS limits. Site files use
// the same '*' syntax as the gateway, not a second placeholder language.
func validSiteEditorOrigin(app, editor string) bool {
	u, e := url.Parse(editor)
	if e != nil || u.Scheme != "https" || u.User != nil || editor != "https://"+u.Host || u.Port() != "" || strings.Contains(u.Host, ":") {
		return false
	}
	host := u.Host
	if strings.Count(host, "*") != 1 || strings.Index(host, ".") < 0 || strings.Index(host, "*") > strings.Index(host, ".") {
		return false
	}
	expanded := strings.Replace(host, "*", strings.Repeat("a", 52), 1)
	if len(expanded) > 253 {
		return false
	}
	for _, label := range strings.Split(expanded, ".") {
		if len(label) == 0 || len(label) > 63 || label[0] == '-' || label[len(label)-1] == '-' {
			return false
		}
		for _, c := range label {
			if !(c >= 'a' && c <= 'z' || c >= '0' && c <= '9' || c == '-') {
				return false
			}
		}
	}
	appURL, e := url.Parse(app)
	if e != nil {
		return false
	}
	prefix, suffix, _ := strings.Cut(host, "*")
	return !(strings.HasPrefix(appURL.Hostname(), prefix) && strings.HasSuffix(appURL.Hostname(), suffix))
}

// siteOriginsOverlap reports whether two '*' templates could name one host
// with 52-character labels, as the gateway refuses at startup.
func siteOriginsOverlap(a, b string) bool {
	ap, as, _ := strings.Cut(strings.TrimPrefix(a, "https://"), "*")
	bp, bs, _ := strings.Cut(strings.TrimPrefix(b, "https://"), "*")
	return len(ap)+len(as) == len(bp)+len(bs) && (strings.HasPrefix(ap, bp) || strings.HasPrefix(bp, ap)) && (strings.HasSuffix(as, bs) || strings.HasSuffix(bs, as))
}

// validSiteLinkOrigin matches the gateway's check of the public link host:
// an exact name that is not the app host and that neither the view nor the
// editor template can produce.
func validSiteLinkOrigin(app, view, link string, editor *Editor) bool {
	u, e := url.Parse(link)
	appURL, appErr := url.Parse(app)
	if e != nil || appErr != nil || u.Scheme != "https" || u.User != nil || link != "https://"+u.Host || u.Port() != "" || strings.ContainsAny(u.Host, ":*") || len(u.Host) > 253 || u.Host == appURL.Hostname() {
		return false
	}
	host := u.Host
	if net.ParseIP(host) != nil {
		return false
	}
	labels := strings.Split(host, ".")
	if len(labels) < 2 {
		return false
	}
	for _, label := range labels {
		if len(label) == 0 || len(label) > 63 || label[0] == '-' || label[len(label)-1] == '-' {
			return false
		}
		for _, c := range label {
			if !(c >= 'a' && c <= 'z' || c >= '0' && c <= '9' || c == '-') {
				return false
			}
		}
	}
	covers := func(template string) bool {
		prefix, suffix, _ := strings.Cut(strings.TrimPrefix(template, "https://"), "*")
		return len(host) > len(prefix)+len(suffix) && strings.HasPrefix(host, prefix) && strings.HasSuffix(host, suffix)
	}
	return !covers(view) && (editor == nil || !covers(editor.OriginTemplate))
}

// Immutable is the only persisted site policy needed to reject a migration.
// It contains no identity bindings, settings snapshot or protected file hashes.
type Immutable struct {
	SiteID     string `json:"site_id"`
	GatewayUID uint32 `json:"gateway_uid"`
	GatewayGID uint32 `json:"gateway_gid"`
	UIDMin     uint32 `json:"uid_min"`
	UIDMax     uint32 `json:"uid_max"`
	HomeUUID   string `json:"home_uuid"`
	// NoUserQuota pins the storage mode: accounts created without limits are
	// never silently moved under a quota policy, nor limits dropped later.
	// Omitted for the quota mode so earlier installed files stay identical.
	NoUserQuota bool `json:"no_user_quota,omitempty"`
}

func (s Site) Immutable() Immutable {
	return Immutable{s.SiteID, s.Gateway.UID, s.Gateway.GID, s.Identities.UIDMin, s.Identities.UIDMax, s.Storage.HomeUUID, !s.Storage.EnforceUserQuota}
}
