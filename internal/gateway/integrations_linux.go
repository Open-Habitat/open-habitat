//go:build linux

package gateway

import (
	"net/http"

	"github.com/open-habitat/open-habitat/internal/subject"
)

const (
	integrationsPath          = "/api/v1/integrations"
	integrationAccountsPath   = "/api/v1/integrations/accounts"
	integrationLoginPath      = "/api/v1/integrations/login"
	integrationGitHubPath     = "/api/v1/integrations/github"
	integrationGiteaPath      = "/api/v1/integrations/gitea"
	integrationGiteaRepos     = "/api/v1/integrations/gitea/repos"
	integrationGitLabPath     = "/api/v1/integrations/gitlab"
	integrationGitLabRepos    = "/api/v1/integrations/gitlab/repos"
	integrationGitLabTokens   = "/api/v1/integrations/gitlab/tokens"
	integrationFiles          = "/api/v1/integrations/files"
	integrationTeamsSignature = "/api/v1/integrations/teams-signature"
	integrationMicrosoftPin   = "/api/v1/integrations/microsoft-pin"
	// A Gitea or GitLab write carries at most an address and a token; its
	// reply and the repository list are bounded far below the general proxy
	// cap. GitLab's bounds are Gitea's.
	giteaRequestLimit = 4096
	giteaChangeLimit  = 64 << 10
	giteaReposLimit   = 4 << 20
)

// integrations routes the person's integration requests to their daemon. The
// gateway parses no body here: passwords, pasted redirect addresses and
// folder choices go through unread, and the daemon runs every tool as the
// person (ADR 0026). A login attempt is owned by a hash of the session, as
// the Pi and Claude logins are.
func (a *Auth) integrations(w http.ResponseWriter, r *http.Request) {
	allowed := map[string]map[string]bool{
		integrationsPath:          {http.MethodGet: true},
		integrationAccountsPath:   {http.MethodPost: true, http.MethodDelete: true},
		integrationLoginPath:      {http.MethodGet: true, http.MethodPost: true, http.MethodPut: true, http.MethodDelete: true},
		integrationGitHubPath:     {http.MethodGet: true},
		integrationGiteaPath:      {http.MethodPost: true, http.MethodDelete: true},
		integrationGiteaRepos:     {http.MethodGet: true},
		integrationGitLabPath:     {http.MethodPost: true, http.MethodDelete: true},
		integrationGitLabRepos:    {http.MethodGet: true},
		integrationGitLabTokens:   {http.MethodGet: true},
		integrationFiles:          {http.MethodGet: true},
		integrationMicrosoftPin:   {http.MethodGet: true, http.MethodPost: true},
		integrationTeamsSignature: {http.MethodGet: true, http.MethodPost: true},
	}
	// The folder read takes a query: no parameters for the roots, a
	// directory, or a directory and a folder in it. The daemon decides
	// whether they name one of the person's own synced folders. A login
	// read may name the provider whose sign-in it asks for.
	query := a.exact(r, r.URL.Path)
	if r.URL.Path == integrationFiles {
		query = query || a.exact(r, r.URL.Path, "directory") || a.exact(r, r.URL.Path, "directory", "folder")
	}
	if r.URL.Path == integrationLoginPath && r.Method == http.MethodGet {
		query = query || a.exact(r, r.URL.Path, "provider")
	}
	if r.URL.Path == integrationMicrosoftPin && r.Method == http.MethodGet {
		query = a.exact(r, r.URL.Path, "account")
	}
	if !allowed[r.URL.Path][r.Method] || !query {
		safe(w, 400, "invalid_request")
		return
	}
	// A Gitea or GitLab token passes through unread: the gateway checks only
	// the framing, never parses, logs or keeps the body, and never calls the
	// code host.
	switch r.URL.Path {
	case integrationMicrosoftPin, integrationTeamsSignature:
		if r.Method == http.MethodGet {
			if r.ContentLength > 0 || len(r.TransferEncoding) != 0 {
				safe(w, 400, "invalid_request")
				return
			}
			break
		}
		fallthrough
	case integrationGiteaPath, integrationGitLabPath:
		if r.ContentLength < 1 || r.ContentLength > giteaRequestLimit || len(r.TransferEncoding) != 0 || r.Header.Get("Content-Type") != "application/json" || len(r.Header.Values("Content-Type")) != 1 {
			safe(w, 400, "invalid_request")
			return
		}
	case integrationGitHubPath, integrationGiteaRepos, integrationGitLabRepos, integrationGitLabTokens, integrationFiles:
		if r.ContentLength > 0 || len(r.TransferEncoding) != 0 {
			safe(w, 400, "invalid_request")
			return
		}
	}
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if r.URL.Path == integrationGitHubPath && !localPasskeySession(s) && !a.oidcCodeHost(s) {
		code := "passkey_sign_in_required"
		if s.oidcSource != "" {
			code = "oidc_sign_in_required"
		}
		safe(w, 403, code)
		return
	}
	if r.Method != http.MethodGet {
		if denied := a.authorizeWrite(r, s); denied != "" {
			safe(w, 403, denied)
			return
		}
	}
	a.proxy(w, r, s, false)
}

// OIDCCodeHostHeader distinguishes an OIDC session from the broker binding,
// which can retain its GitHub or local subject after migration.
const OIDCCodeHostHeader = "X-Agent-Host-OIDC-Code-Host"

func (a *Auth) oidcCodeHost(s session) bool {
	return a.cfg.SignIn == SignInOIDC && s.method == "oidc" && s.oidcSource != ""
}

func localPasskeySession(s session) bool {
	return s.identity.Provider == subject.ProviderLocal && s.method == "passkey"
}
