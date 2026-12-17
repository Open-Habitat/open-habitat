// Package testoidc is a TLS OpenID Provider for synthetic gateway and browser
// tests. No production component imports it.
package testoidc

import (
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"math/big"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strconv"
	"sync"
	"time"

	"golang.org/x/oauth2"
)

const ClientID = "synthetic-client"
const ClientSecret = "synthetic-secret"

type Provider struct {
	Server *httptest.Server
	Issuer string
	Now    func() time.Time
	mu     sync.Mutex
	key    *rsa.PrivateKey
	kid    int
	serial int
	issued map[string]url.Values
	claims map[string]any
}

func New(issuer string, now func() time.Time) *Provider {
	p := &Provider{Issuer: issuer, Now: now, issued: map[string]url.Values{}}
	p.Rotate()
	p.Server = httptest.NewTLSServer(http.HandlerFunc(p.serve))
	if p.Issuer == "" {
		p.Issuer = p.Server.URL
	}
	return p
}

func (p *Provider) Rotate() {
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		panic(err)
	}
	p.mu.Lock()
	defer p.mu.Unlock()
	p.key = key
	p.kid++
}

func (p *Provider) SetClaims(claims map[string]any) {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.claims = claims
}

type route struct {
	f func(*http.Request) (*http.Response, error)
}

func (r route) RoundTrip(req *http.Request) (*http.Response, error) { return r.f(req) }

func (p *Provider) Client() *http.Client {
	c := p.Server.Client()
	if p.Issuer == p.Server.URL {
		return c
	}
	u, _ := url.Parse(p.Server.URL)
	return &http.Client{Transport: route{func(r *http.Request) (*http.Response, error) {
		if r.URL.Host == u.Host {
			return c.Transport.RoundTrip(r)
		}
		if r.URL.Scheme+"://"+r.URL.Host != "https://login.microsoftonline.com" {
			return nil, &url.Error{Op: "fixture", Err: http.ErrNotSupported}
		}
		clone := r.Clone(r.Context())
		clone.URL.Scheme, clone.URL.Host, clone.Host = u.Scheme, u.Host, u.Host
		return c.Transport.RoundTrip(clone)
	}}}
}

func reply(w http.ResponseWriter, data any) {
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(data)
}
func b64(b []byte) string { return base64.RawURLEncoding.EncodeToString(b) }
func json64(v any) string { b, _ := json.Marshal(v); return b64(b) }

func (p *Provider) serve(w http.ResponseWriter, r *http.Request) {
	p.mu.Lock()
	defer p.mu.Unlock()
	switch {
	case r.Method == "GET" && len(r.URL.Path) > len("/.well-known/openid-configuration")-1 && r.URL.Path[len(r.URL.Path)-len("/.well-known/openid-configuration"):] == "/.well-known/openid-configuration":
		base := "https://" + r.Host
		reply(w, map[string]any{"issuer": p.Issuer, "authorization_endpoint": base + "/authorize", "token_endpoint": base + "/token", "jwks_uri": base + "/keys", "id_token_signing_alg_values_supported": []string{"RS256"}, "token_endpoint_auth_methods_supported": []string{"client_secret_basic", "client_secret_post"}})
	case r.Method == "GET" && r.URL.Path == "/keys":
		reply(w, map[string]any{"keys": []map[string]string{{"kty": "RSA", "use": "sig", "alg": "RS256", "kid": strconv.Itoa(p.kid), "n": b64(p.key.N.Bytes()), "e": b64(big.NewInt(int64(p.key.E)).Bytes())}}})
	case r.Method == "GET" && r.URL.Path == "/authorize":
		q := r.URL.Query()
		if q.Get("client_id") != ClientID || q.Get("scope") != "openid profile email" || q.Get("response_type") != "code" || q.Get("response_mode") != "query" || q.Get("nonce") == "" || q.Get("state") == "" || q.Get("code_challenge") == "" || q.Get("code_challenge_method") != "S256" {
			http.Error(w, "fixture authorization parameters", 400)
			return
		}
		callback, err := url.Parse(q.Get("redirect_uri"))
		if err != nil || callback.Scheme != "https" || callback.Path != "/auth/oidc/callback" {
			http.Error(w, "fixture redirect", 400)
			return
		}
		p.serial++
		code := strconv.Itoa(p.serial)
		p.issued[code] = q
		callback.RawQuery = url.Values{"code": {code}, "state": {q.Get("state")}, "iss": {p.Issuer}, "session_state": {"synthetic"}}.Encode()
		http.Redirect(w, r, callback.String(), http.StatusFound)
	case r.Method == "POST" && r.URL.Path == "/token":
		if r.ParseForm() != nil {
			http.Error(w, "fixture token request", 400)
			return
		}
		code := r.PostForm.Get("code")
		q := p.issued[code]
		delete(p.issued, code)
		id, secret, ok := r.BasicAuth()
		if !ok {
			id, secret = r.PostForm.Get("client_id"), r.PostForm.Get("client_secret")
		}
		if q == nil || id != ClientID || secret != ClientSecret || r.PostForm.Get("grant_type") != "authorization_code" || r.PostForm.Get("redirect_uri") != q.Get("redirect_uri") || oauth2.S256ChallengeFromVerifier(r.PostForm.Get("code_verifier")) != q.Get("code_challenge") {
			http.Error(w, "fixture token request", 400)
			return
		}
		now := p.Now()
		c := map[string]any{"iss": p.Issuer, "sub": "synthetic-subject", "aud": ClientID, "nonce": q.Get("nonce"), "iat": now.Unix(), "auth_time": now.Unix(), "nbf": now.Unix(), "exp": now.Add(time.Hour).Unix(), "email": "alice@example.invalid", "email_verified": true, "name": "Example Member"}
		for k, v := range p.claims {
			if v == nil {
				delete(c, k)
			} else {
				c[k] = v
			}
		}
		unsigned := json64(map[string]string{"alg": "RS256", "kid": strconv.Itoa(p.kid)}) + "." + json64(c)
		h := sha256.Sum256([]byte(unsigned))
		sig, err := rsa.SignPKCS1v15(rand.Reader, p.key, crypto.SHA256, h[:])
		if err != nil {
			http.Error(w, "fixture signing error", 500)
			return
		}
		reply(w, map[string]string{"token_type": "Bearer", "access_token": "not-for-handoff", "id_token": unsigned + "." + b64(sig)})
	default:
		http.NotFound(w, r)
	}
}
