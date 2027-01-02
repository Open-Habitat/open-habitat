//go:build linux

package host

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"slices"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/gateway"
)

type configurationBroker struct{}

func (configurationBroker) Exchange(context.Context, gateway.BrokerRequest) (gateway.BrokerReply, error) {
	return gateway.BrokerReply{}, errors.New("not reached")
}

type configurationSink struct{}

func (configurationSink) Deliver(context.Context, gateway.Identity, string, string) (gateway.Handoff, error) {
	return "", errors.New("not reached")
}

// What host apply writes for the gateway is what the gateway starts on, for
// either sign-in source (ADR 0041). A github site's gateway.json is byte for
// byte what it was before the source could be named, so an upgrade neither
// rewrites it nor restarts the gateway for it; a local site's names its
// source and carries no part of an OAuth app.
func TestGatewayConfigurationFollowsSignInSource(t *testing.T) {
	github, e := ParseSite(example(t))
	if e != nil {
		t.Fatal(e)
	}
	local, e := ParseSite([]byte(localExample(t)))
	if e != nil {
		t.Fatal(e)
	}
	const before = `{"component":"gateway","entry_gate":"/etc/open-habitat/maintenance","gateway_uid":31000,"listen":"127.0.0.1:8443","oauth":{"callback_url":"https://habitat.example.org/auth/github/callback","client_id":"example-client","client_secret":"synthetic-secret","identities":[],"origin":"https://habitat.example.org"},"static_dir":"/opt/open-habitat/generations/0000000000000000000000000000000000000000000000000000000000000000/web","tls_cert":"/etc/open-habitat/gateway/tls.crt","tls_key":"/etc/open-habitat/gateway/tls.key"}`
	if got := string(gatewayConfiguration(github, "synthetic-secret")); got != before {
		t.Fatalf("a github site's gateway.json changed:\n%s", got)
	}
	named := github
	source := SignInGitHub
	named.Gateway.SignIn = &source
	if got := string(gatewayConfiguration(named, "synthetic-secret")); got != before {
		t.Fatalf("naming github changed gateway.json:\n%s", got)
	}

	start := func(b []byte, provider gateway.Provider) (gateway.OAuthConfig, error) {
		t.Helper()
		var cfg struct {
			OAuth map[string]json.RawMessage `json:"oauth"`
		}
		if e := json.Unmarshal(b, &cfg); e != nil {
			t.Fatal(e)
		}
		raw, _ := json.Marshal(cfg.OAuth)
		var oauth gateway.OAuthConfig
		d := json.NewDecoder(bytes.NewReader(raw))
		d.DisallowUnknownFields()
		if e := d.Decode(&oauth); e != nil {
			t.Fatal(e)
		}
		_, e := gateway.NewAuth(oauth, gateway.AuthOptions{Provider: provider, Sink: configurationSink{}, Broker: configurationBroker{}})
		return oauth, e
	}
	if oauth, e := start(gatewayConfiguration(github, "synthetic-secret"), gateway.GitHubProvider{}); e != nil || oauth.SignIn != "" || oauth.ClientSecret != "synthetic-secret" {
		t.Fatalf("github gateway: %v %+v", e, oauth.SignIn)
	}

	b := gatewayConfiguration(local, "")
	var written struct {
		OAuth map[string]json.RawMessage `json:"oauth"`
	}
	if e := json.Unmarshal(b, &written); e != nil {
		t.Fatal(e)
	}
	var keys []string
	for k := range written.OAuth {
		keys = append(keys, k)
	}
	slices.Sort(keys)
	if !slices.Equal(keys, []string{"identities", "origin", "sign_in"}) {
		t.Fatalf("a local site's gateway authentication configuration: %v", keys)
	}
	if oauth, e := start(b, nil); e != nil || oauth.SignIn != "local" || oauth.ClientID != "" || oauth.ClientSecret != "" || oauth.CallbackURL != "" {
		t.Fatalf("local gateway: %v", e)
	}
	// The operator can leave the same ordered list in place across a switch.
	wantDomains := []string{"Team.example.invalid", "xn--bcher-kva.example.invalid"}
	oidc := local
	orgSource := SignInOIDC
	oidc.Gateway.SignIn = &orgSource
	oidc.Gateway.OIDC = &OIDCSite{Issuer: "https://issuer.example.invalid", ClientID: "fixture", OrganisationRestricted: true}
	for _, mode := range []struct {
		site     Site
		provider gateway.Provider
	}{{github, gateway.GitHubProvider{}}, {oidc, nil}} {
		mode.site.Gateway.PreferredEmailDomains = wantDomains
		oauth, err := start(gatewayConfiguration(mode.site, "synthetic-secret"), mode.provider)
		if err != nil || !slices.Equal(oauth.PreferredEmailDomains, wantDomains) {
			t.Fatalf("generated gateway configuration lost the ordered domains: %v, %v", oauth.PreferredEmailDomains, err)
		}
	}
	// The gateway that reads a local configuration takes no provider.
	if _, e := start(b, gateway.GitHubProvider{}); e == nil {
		t.Fatal("a local gateway started with a GitHub provider")
	}

	for _, mode := range []struct {
		name, site string
		provider   gateway.Provider
	}{
		{"github", string(example(t)), gateway.GitHubProvider{}},
		{"local", localExample(t), nil},
	} {
		t.Run(mode.name+" lifetimes", func(t *testing.T) {
			input := strings.Replace(mode.site, `"listen":`, `"session_idle_days": 7, "session_absolute_days": 60, "listen":`, 1)
			site, err := ParseSite([]byte(input))
			if err != nil {
				t.Fatal(err)
			}
			oauth, err := start(gatewayConfiguration(site, "synthetic-secret"), mode.provider)
			if err != nil || oauth.SessionIdleDays == nil || *oauth.SessionIdleDays != 7 || oauth.SessionAbsoluteDays == nil || *oauth.SessionAbsoluteDays != 60 {
				t.Fatalf("generated gateway configuration lost session lifetimes: %v", err)
			}
		})
		t.Run(mode.name+" client IP", func(t *testing.T) {
			withConfig := func(settings string) []byte {
				return []byte(strings.Replace(mode.site, `"listen":`, `"sign_in_client_ip": `+settings+`, "listen":`, 1))
			}
			const settings = `{"header":"Forwarded","trusted_proxies":["192.0.2.1","2001:db8:1::/64"]}`
			site, err := ParseSite(withConfig(settings))
			if err != nil {
				t.Fatal(err)
			}
			secret := "synthetic-secret"
			if site.LocalSignIn() {
				secret = ""
			}
			oauth, err := start(gatewayConfiguration(site, secret), mode.provider)
			if err != nil {
				t.Fatal(err)
			}
			if cfg := oauth.SignInClientIP; cfg == nil || cfg.Header != "Forwarded" || !slices.Equal(cfg.TrustedProxies, []string{"192.0.2.1", "2001:db8:1::/64"}) {
				t.Fatalf("generated gateway configuration lost the setting: %+v", cfg)
			}
			for _, invalid := range []string{`null`, `{}`, `{"header":"X-Forwarded-For","trusted_proxies":["proxy.example.test"]}`, `{"header":"X-Real-IP","trusted_proxies":["192.0.2.1"]}`} {
				if _, err := ParseSite(withConfig(invalid)); !errors.Is(err, ErrSite) {
					t.Errorf("invalid sign_in_client_ip %s: got %v, want invalid_site", invalid, err)
				}
			}
		})
	}
}

// A local site has no OAuth secret file, so host check and apply neither
// observe nor require one; a github site's references are unchanged.
func TestProtectedReferencesFollowSignInSource(t *testing.T) {
	codes := func(s Site) []string {
		var out []string
		for _, r := range protectedReferences(s) {
			if r.path == "" {
				t.Errorf("%s has no path", r.code)
			}
			out = append(out, r.code)
		}
		return out
	}
	github, e := ParseSite(example(t))
	if e != nil {
		t.Fatal(e)
	}
	local, e := ParseSite([]byte(localExample(t)))
	if e != nil {
		t.Fatal(e)
	}
	if got := codes(github); !slices.Equal(got, []string{"reference.oauth", "reference.tls_cert", "reference.tls_key"}) {
		t.Errorf("github references: %v", got)
	}
	if got := codes(local); !slices.Equal(got, []string{"reference.tls_cert", "reference.tls_key"}) {
		t.Errorf("local references: %v", got)
	}
}
