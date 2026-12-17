package gateway

import (
	"context"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"sync"
	"time"

	"github.com/coreos/go-oidc/v3/oidc"
	"golang.org/x/oauth2"

	"github.com/open-habitat/open-habitat/internal/jsoncheck"
	"github.com/open-habitat/open-habitat/internal/subject"
)

const OIDCCallbackPath = "/auth/oidc/callback"
const entraHost = "login.microsoftonline.com"
const oidcSkew = time.Minute

// OIDCConfig belongs to the gateway. The broker sees only Habitat subjects,
// never claims, credentials or identity-provider endpoints.
type OIDCConfig struct {
	Issuer                 string            `json:"issuer"`
	ClientID               string            `json:"client_id"`
	ClientSecret           string            `json:"client_secret"`
	OrganisationRestricted bool              `json:"organisation_restricted,omitempty"` // generic IdP/app enforces organisation membership
	MigrationEmails        map[string]string `json:"migration_emails,omitempty"`        // existing subject -> verified organisational address
}

var tenantUUID = regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)

func oidcHTTPS(s string) (*url.URL, bool) {
	u, err := url.Parse(s)
	return u, err == nil && len(s) <= 2048 && u.Scheme == "https" && u.Hostname() != "" && u.User == nil && u.Fragment == "" && !strings.ContainsAny(s, "#\\\r\n\t ")
}

// ValidateOIDC is also used by host check; no network access is needed to
// check root's declaration. Derive the Entra tenant from the exact issuer.
func ValidateOIDC(issuer, clientID string, organisationRestricted bool, emails map[string]string) error {
	u, ok := oidcHTTPS(issuer)
	if !ok || strings.Contains(issuer, "?") {
		return errors.New("OIDC issuer must be an HTTPS URL without credentials, query or fragment")
	}
	switch strings.TrimSuffix(strings.ToLower(u.Hostname()), ".") {
	case entraHost:
		tenant := strings.TrimSuffix(strings.TrimPrefix(u.Path, "/"), "/v2.0")
		if !tenantUUID.MatchString(tenant) || tenant == "9188040d-6c67-4c5b-b112-36a304b66dad" || issuer != "https://"+entraHost+"/"+tenant+"/v2.0" {
			return errors.New("Entra requires the exact organisation tenant's v2.0 issuer URL")
		}
	case "sts.windows.net", "login.windows.net", "login.microsoft.com", "login.microsoftonline.us", "login.chinacloudapi.cn", "login.microsoftonline.de":
		return errors.New("Entra sign-in supports only the public-cloud tenant-specific login.microsoftonline.com v2.0 issuer")
	default:
		if !organisationRestricted {
			return errors.New("generic OIDC requires organisation_restricted: true; restrict the issuer or application at the identity provider first")
		}
	}
	if clientID == "" || len(clientID) > 256 || strings.ContainsFunc(clientID, func(r rune) bool { return r < '!' || r > '~' }) {
		return errors.New("OIDC client_id must be 1..256 visible ASCII characters")
	}
	if len(emails) > 4096 {
		return errors.New("too many OIDC migration emails")
	}
	seen := map[string]bool{}
	for id, email := range emails {
		address := oidcEmail(email)
		if !(subject.GitHub(id) || subject.Local(id)) || address == "" || seen[address] {
			return errors.New("OIDC migration requires valid subjects and unique email addresses")
		}
		seen[address] = true
	}
	return nil
}

func oidcEmail(s string) string {
	if s != strings.TrimSpace(s) || len(s) > 254 || strings.ContainsFunc(s, func(r rune) bool { return r < '!' || r > '~' }) || !validEmail(s) {
		return ""
	}
	return strings.ToLower(s)
}

type oidcProvider struct {
	cfg            OIDCConfig
	origin, tenant string
	client         *http.Client
	now            func() time.Time
	mu             sync.Mutex
	cached         *oidcEndpoints
	retryAt        time.Time
}

type oidcEndpoints struct {
	oauth    oauth2.Config
	verifier *oidc.IDTokenVerifier
}

func newOIDCProvider(cfg OIDCConfig, origin string, now func() time.Time, client *http.Client) *oidcProvider {
	// Discovery and token exchange never follow redirects, particularly one
	// that would forward the code, client secret or PKCE verifier.
	c := http.Client{Timeout: 8 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	transport := http.DefaultTransport
	if client != nil && client.Transport != nil {
		transport = client.Transport
	}
	c.Transport = oidcLimitedTransport{transport}
	p := &oidcProvider{cfg: cfg, origin: origin, client: &c, now: now}
	if path, ok := strings.CutPrefix(cfg.Issuer, "https://"+entraHost+"/"); ok {
		p.tenant = strings.TrimSuffix(path, "/v2.0")
	}
	return p
}

// The verifier refreshes keys from provider metadata rather than from JWT
// header URLs. Cap that provider response as well as discovery and tokens.
// This also bounds decompressed size when the standard transport uses gzip.
type oidcLimitedTransport struct{ http.RoundTripper }

func (t oidcLimitedTransport) RoundTrip(req *http.Request) (*http.Response, error) {
	res, err := t.RoundTripper.RoundTrip(req)
	if err == nil {
		res.Body = http.MaxBytesReader(nil, res.Body, 1<<20)
	}
	return res, err
}

var errOIDCProvider = errors.New("OIDC provider unavailable")
var errOIDCToken = errors.New("OIDC token rejected")

func (p *oidcProvider) discovery(ctx context.Context) (*oidcEndpoints, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	if p.cached != nil {
		return p.cached, nil
	}
	if p.now().Before(p.retryAt) {
		return nil, errOIDCProvider
	}
	p.retryAt = p.now().Add(10 * time.Second)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, strings.TrimSuffix(p.cfg.Issuer, "/")+"/.well-known/openid-configuration", nil)
	if err != nil {
		return nil, errOIDCProvider
	}
	res, err := p.client.Do(req)
	if err != nil {
		return nil, errOIDCProvider
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return nil, errOIDCProvider
	}
	body, err := io.ReadAll(io.LimitReader(res.Body, 128<<10))
	var d struct {
		Issuer        string   `json:"issuer"`
		Authorization string   `json:"authorization_endpoint"`
		Token         string   `json:"token_endpoint"`
		JWKS          string   `json:"jwks_uri"`
		Alg           []string `json:"id_token_signing_alg_values_supported"`
		Auth          []string `json:"token_endpoint_auth_methods_supported"`
	}
	if err != nil || len(body) == 128<<10 || !jsoncheck.NoDuplicates(body) || json.Unmarshal(body, &d) != nil || d.Issuer != p.cfg.Issuer {
		return nil, errOIDCProvider
	}
	for _, endpoint := range []string{d.Authorization, d.Token, d.JWKS} {
		if _, ok := oidcHTTPS(endpoint); !ok {
			return nil, errOIDCProvider
		}
	}
	var algorithms []string
	for _, alg := range d.Alg {
		switch alg {
		case "RS256", "RS384", "RS512", "PS256", "PS384", "PS512", "ES256", "ES384", "ES512", "EdDSA":
			algorithms = append(algorithms, alg)
		}
	}
	if len(algorithms) == 0 {
		return nil, errOIDCProvider
	}
	style := oauth2.AuthStyleInHeader // the discovery default
	if p.tenant != "" || !containsClaim(d.Auth, "client_secret_basic") && containsClaim(d.Auth, "client_secret_post") {
		style = oauth2.AuthStyleInParams
	}
	if len(d.Auth) != 0 && (style == oauth2.AuthStyleInHeader && !containsClaim(d.Auth, "client_secret_basic") || style == oauth2.AuthStyleInParams && !containsClaim(d.Auth, "client_secret_post")) {
		return nil, errOIDCProvider
	}
	keys := oidc.NewRemoteKeySet(oidc.ClientContext(context.Background(), p.client), d.JWKS)
	p.cached = &oidcEndpoints{
		oauth:    oauth2.Config{ClientID: p.cfg.ClientID, ClientSecret: p.cfg.ClientSecret, RedirectURL: p.origin + OIDCCallbackPath, Scopes: []string{"openid", "profile", "email"}, Endpoint: oauth2.Endpoint{AuthURL: d.Authorization, TokenURL: d.Token, AuthStyle: style}},
		verifier: oidc.NewVerifier(p.cfg.Issuer, keys, &oidc.Config{ClientID: p.cfg.ClientID, SupportedSigningAlgs: algorithms, Now: func() time.Time { return p.now().Add(-oidcSkew) }}),
	}
	return p.cached, nil
}

func containsClaim(values []string, want string) bool {
	for _, v := range values {
		if v == want {
			return true
		}
	}
	return false
}

func canonicalOIDCClaims(payload []byte) bool {
	if !jsoncheck.NoDuplicates(payload) {
		return false
	}
	var names map[string]json.RawMessage
	if json.Unmarshal(payload, &names) != nil || names == nil {
		return false
	}
	for name := range names {
		lower := strings.ToLower(name)
		if name == lower {
			continue
		}
		switch lower {
		case "iss", "sub", "aud", "exp", "iat", "nbf", "nonce", "at_hash", "azp", "name", "email", "email_verified", "tid", "acct", "idp", "verified_primary_email":
			// JWT names are case-sensitive; encoding/json struct fields are not.
			return false
		}
	}
	return true
}

type oidcGrant struct {
	id            string
	profile       AccountProfile
	emailObserved bool // a definitive verification result, not an omitted generic claim
}

func (p *oidcProvider) exchange(ctx context.Context, code, verifier, nonce string) (oidcGrant, error) {
	e, err := p.discovery(ctx)
	if err != nil {
		return oidcGrant{}, err
	}
	ctx = context.WithValue(ctx, oauth2.HTTPClient, p.client)
	t, err := e.oauth.Exchange(ctx, code, oauth2.VerifierOption(verifier))
	if err != nil {
		return oidcGrant{}, errOIDCToken
	}
	raw, ok := t.Extra("id_token").(string)
	if !ok || len(raw) > 32<<10 {
		return oidcGrant{}, errOIDCToken
	}
	id, err := e.verifier.Verify(ctx, raw)
	if err != nil || id.Issuer != p.cfg.Issuer || id.Subject == "" || len(id.Subject) > 255 || strings.ContainsFunc(id.Subject, func(r rune) bool { return r < '!' || r > '~' }) || len(id.Audience) != 1 || id.Audience[0] != p.cfg.ClientID || subtle.ConstantTimeCompare([]byte(nonce), []byte(id.Nonce)) != 1 {
		return oidcGrant{}, errOIDCToken
	}
	if id.AccessTokenHash != "" && id.VerifyAccessToken(t.AccessToken) != nil {
		return oidcGrant{}, errOIDCToken
	}
	var payload json.RawMessage
	var c struct {
		IssuedAt        int64           `json:"iat"`
		NotBefore       int64           `json:"nbf"`
		AuthorizedParty string          `json:"azp"`
		Name            string          `json:"name"`
		Email           string          `json:"email"`
		EmailVerified   *bool           `json:"email_verified"`
		Tenant          string          `json:"tid"`
		Account         json.RawMessage `json:"acct"`
		IDP             string          `json:"idp"`
		PrimaryEmail    json.RawMessage `json:"verified_primary_email"`
	}
	if id.Claims(&payload) != nil || !canonicalOIDCClaims(payload) || json.Unmarshal(payload, &c) != nil {
		return oidcGrant{}, errOIDCToken
	}
	latest := p.now().Add(oidcSkew).Unix()
	if c.IssuedAt <= 0 || c.IssuedAt > latest || c.NotBefore > latest || c.IssuedAt >= id.Expiry.Unix() || c.AuthorizedParty != "" && c.AuthorizedParty != p.cfg.ClientID {
		return oidcGrant{}, errOIDCToken
	}
	email := ""
	observed := c.EmailVerified != nil
	if p.tenant != "" {
		// acct is an Entra optional ID-token claim. Tenant equality alone is
		// insufficient: a guest can receive a token issued by the resource tenant.
		acct := string(c.Account)
		if c.Tenant != p.tenant || acct != "0" && acct != `"0"` || c.IDP != "" && c.IDP != id.Issuer && c.IDP != "https://sts.windows.net/"+p.tenant+"/" {
			return oidcGrant{}, errOIDCToken
		}
		// Do not infer mailbox ownership from a login name, plain email, or
		// verification of the enclosing domain. Use the directory's authoritative
		// primary email only. Accept a singleton list or scalar, never choose an alias.
		observed = len(c.PrimaryEmail) > 0
		var one string
		var many []string
		if json.Unmarshal(c.PrimaryEmail, &one) == nil {
			email = oidcEmail(one)
		} else if json.Unmarshal(c.PrimaryEmail, &many) == nil && len(many) == 1 {
			email = oidcEmail(many[0])
		}
	} else if c.EmailVerified != nil && *c.EmailVerified {
		email = oidcEmail(c.Email)
	}
	return oidcGrant{id: subject.NewOIDC(id.Issuer, id.Subject), profile: normalizeProfile(AccountProfile{Name: c.Name, Email: email}), emailObserved: observed}, nil
}
