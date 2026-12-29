package gateway

import (
	"encoding/json"
	"net"
	"net/http"
	"strings"

	"github.com/open-habitat/open-habitat/internal/subject"
)

// Root selects the site's primary sign-in source in gateway.sign_in. An
// OIDC installation also retains the committed local owner's passkey.
const (
	SignInGitHub = "github"
	SignInLocal  = "local"
	SignInOIDC   = "oidc"
)

// signInSource is the configured source; an absent one is GitHub's.
func (a *Auth) signInSource() string {
	if a.cfg.SignIn != "" {
		return a.cfg.SignIn
	}
	return SignInGitHub
}

// githubSignIn reports that people sign in through GitHub. What exists only
// for such a sign-in is registered as a route only then: the sign-in itself,
// reconnecting, finding a person by GitHub login, admitting them, and team
// admission. On a local installation those routes are absent, not refusing,
// and the gateway holds no provider to ask.
func (a *Auth) githubSignIn() bool { return a.signInSource() == SignInGitHub }

// OIDC retains migrated account subjects, not the source of their new credentials.
func (a *Auth) accessSubject(id string) bool {
	if a.oidc != nil {
		return subject.Valid(id)
	}
	if a.githubSignIn() {
		return subject.GitHub(id)
	}
	return subject.Local(id)
}

// addressHost reports whether a browser reads host as an IP address: a
// literal one, or a name whose last label is a number (WHATWG URL's rule,
// which makes 127.1 and 0x7f.1 addresses).
func addressHost(host string) bool {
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
// anything else, and host check refuses a site with another host first; this is
// the gateway's own check, written as host's is.
func passkeyHost(host string) bool {
	if addressHost(host) || len(host) > 253 {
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

const siteSignInPath = "/api/v1/site/sign-in"

// siteSignInHTTP tells the sign-in page, which knows no person yet, how
// people sign in here, so it offers that way and no other. It is public: the
// value says nothing about anyone.
func (a *Auth) siteSignInHTTP(w http.ResponseWriter, r *http.Request) {
	if !a.exact(r, siteSignInPath) {
		safe(w, 400, "invalid_request")
		return
	}
	if r.Method != http.MethodGet {
		safe(w, 405, "method_not_allowed")
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(struct {
		Version      int    `json:"schema_version"`
		Source       string `json:"source"`
		ServerCensus bool   `json:"server_census,omitempty"`
	}{1, a.signInSource(), a.census != nil && a.census.isEnabled()})
}
