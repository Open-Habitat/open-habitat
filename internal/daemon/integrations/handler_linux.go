//go:build linux

package integrations

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strconv"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/diagnostic"
	"github.com/open-habitat/open-habitat/internal/integrationapps"
	"github.com/open-habitat/open-habitat/internal/nativegh"
	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/internal/transport"
)

const (
	ListPath     = "/api/v1/integrations"
	AccountsPath = "/api/v1/integrations/accounts"
	LoginPath    = "/api/v1/integrations/login"
)

// sessionOwner is the gateway's hash of the browser session; it owns a login
// attempt the way it owns a Claude or Pi login lease.
var sessionOwner = regexp.MustCompile(`^[A-Za-z0-9_-]{43}$`)

// Handler serves the three integration routes. authorized must accept only
// the verified gateway peer on the daemon's own socket.
func (c *Catalog) Handler(authorized func(*http.Request) bool) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// The folder read takes a query.
		if r.URL.Path == FilesPath && r.URL.RawQuery != "" && r.RequestURI == r.URL.Path+"?"+r.URL.RawQuery && authorized(r) {
			c.files(w, r)
			return
		}
		// So does the login read, which may name one provider's attempt.
		if r.URL.Path == LoginPath && r.URL.RawQuery != "" && r.RequestURI == r.URL.Path+"?"+r.URL.RawQuery && authorized(r) {
			c.loginRequest(w, r)
			return
		}
		if r.URL.RawQuery != "" || r.RequestURI != r.URL.Path || !authorized(r) {
			fail(w, 403, "cross_user_denied")
			return
		}
		switch r.URL.Path {
		case FilesPath:
			c.files(w, r)
		case ListPath:
			if r.Method != http.MethodGet || r.ContentLength > 0 || len(r.TransferEncoding) > 0 {
				fail(w, 405, "method_not_allowed")
				return
			}
			c.list(w, r)
		case AccountsPath:
			c.accountsRequest(w, r)
		case LoginPath:
			c.loginRequest(w, r)
		case GitHubPath:
			c.githubRequest(w, r)
		case GiteaPath:
			c.giteaRequest(w, r)
		case GiteaReposPath:
			if c.gitea == nil {
				fail(w, 404, "not_found")
				return
			}
			c.giteaRepos(w, r)
		case GitLabPath:
			c.gitlabRequest(w, r)
		case GitLabReposPath, GitLabTokensPath:
			if c.gitlab == nil {
				fail(w, 404, "not_found")
				return
			}
			if r.URL.Path == GitLabReposPath {
				c.gitlabRepos(w, r)
			} else {
				c.gitlabTokens(w, r)
			}
		default:
			fail(w, 404, "not_found")
		}
	})
}

// AgentHandler shares native account operations, not browser login leases.
// Callers supply kernel own-UID authorization; no session header is accepted as authority.
// The code-host routes are the browser's own connection writes: tea's and
// glab's files stay the only stores, and the write lock is shared.
func (c *Catalog) AgentHandler(authorized func(*http.Request) bool, listPath, accountsPath, loginPath, giteaPath, gitlabPath string) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !authorized(r) {
			fail(w, 403, "cross_user_denied")
			return
		}
		if r.URL.RawPath != "" {
			fail(w, 400, "invalid_request")
			return
		}
		if r.URL.Path == loginPath+"/approval" {
			expected := r.URL.Path
			if r.URL.RawQuery != "" {
				expected += "?" + r.URL.RawQuery
			}
			if r.RequestURI != expected {
				fail(w, 400, "invalid_request")
				return
			}
			c.loginApproval(w, r)
			return
		}
		if r.URL.RawQuery != "" || r.RequestURI != r.URL.Path {
			fail(w, 400, "invalid_request")
			return
		}
		switch r.URL.Path {
		case listPath:
			if r.Method != http.MethodGet || r.ContentLength > 0 || len(r.TransferEncoding) != 0 {
				fail(w, 400, "invalid_request")
				return
			}
			c.list(w, r)
		case accountsPath:
			c.accountsRequest(w, r)
		case AgentMailDraftPath:
			c.mailDraft(w, r)
		case AgentMailInboxesPath, AgentMailFoldersPath:
			c.mailRead(w, r, r.URL.Path == AgentMailFoldersPath)
		case loginPath:
			c.loginRequestOwned(w, r, "agent-own-uid", "")
		case giteaPath:
			if c.gitea == nil {
				fail(w, 409, "provider_unavailable")
				return
			}
			c.giteaRequest(w, r)
		case gitlabPath:
			if c.gitlab == nil {
				fail(w, 409, "provider_unavailable")
				return
			}
			c.gitlabRequest(w, r)
		default:
			fail(w, 404, "not_found")
		}
	})
}

type providerView struct {
	ID                Provider `json:"id"`
	Available         bool     `json:"available"`
	UnavailableReason string   `json:"unavailable_reason,omitempty"`
	MissingTools      []string `json:"missing_tools,omitempty"`
	// AccountsUnreadable marks a provider whose own files could not be read:
	// its accounts are missing from the list, not absent.
	AccountsUnreadable bool      `json:"accounts_unreadable,omitempty"`
	Login              LoginKind `json:"login"`
	Services           []string  `json:"services"`
	// Levels are the account levels a sign-in chooses from, for a
	// LevelEntry only.
	Levels []LevelOption `json:"levels,omitempty"`
	// Organisations are those a new connection can be made in, for an
	// OrganisationEntry only.
	Organisations     []MicrosoftOrganisation  `json:"organisations,omitempty"`
	MicrosoftMaxLevel siterules.MicrosoftLevel `json:"microsoft_max_level,omitempty"`
	CloudMaxLevel     siterules.CloudLevel     `json:"cloud_max_level,omitempty"`
}

type listView struct {
	SchemaVersion int            `json:"schema_version"`
	Providers     []providerView `json:"providers"`
	Accounts      []Account      `json:"accounts"`
	Gitea         *giteaList     `json:"gitea,omitempty"`
	GitLab        *gitlabList    `json:"gitlab,omitempty"`
	Skill         SkillState     `json:"skill"`
}

// list reads the catalog and asks every tool for its accounts' state now. A
// read can finish a deferred native-config alignment or Dropbox identity
// migration before reporting the resulting state.
//
// Each tool's files are read on their own: one that cannot be read marks its
// provider unreadable and the rest of the page, including the forms that add
// a connection, still answers.
func (c *Catalog) list(w http.ResponseWriter, r *http.Request) {
	_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(30 * time.Second))
	c.retryDropboxMigration(r.Context())
	c.followMailRule()
	c.followMicrosoftRule()
	c.followCloudRules()
	view := listView{SchemaVersion: 1, Providers: []providerView{}, Accounts: []Account{}}
	accounts, unread := c.accounts()
	zoomEnabled := c.env.zoomClientID() != ""
	if !zoomEnabled {
		accounts = slices.DeleteFunc(accounts, func(a listed) bool { return a.entry.Provider() == Zoom })
		delete(unread, Zoom)
	}
	for _, p := range providerOrder {
		if e := c.entry(p); e != nil && (p != Zoom || zoomEnabled) {
			reason := UnavailableReason(e, c.env)
			var limit siterules.MicrosoftLevel
			if p == Microsoft {
				limit = c.env.microsoftCeiling()
				if limit == siterules.MicrosoftFull {
					limit = ""
				}
			}
			if c.env.paused(p) || p == Microsoft && (limit == siterules.MicrosoftOff ||
				limit != "" && reason == "app_credentials_required" && len(c.env.microsoftTable().cells) != 0) {
				reason = siteRule
			}
			var levels []LevelOption
			if le, ok := e.(LevelEntry); ok {
				levels = le.Levels(c.env)
			}
			var cloudLimit siterules.CloudLevel
			if cloudProvider(p) {
				cloudLimit = c.env.cloudCeiling(p)
				if cloudOffersPaused(cloudLimit, levels) {
					reason = siteRule
				}
				if cloudLimit == siterules.CloudFull {
					cloudLimit = ""
				}
			}
			var missing []string
			if reason == "tool_unavailable" {
				missing = MissingTools(e, c.env)
			}
			var orgs []MicrosoftOrganisation
			if oe, ok := e.(OrganisationEntry); ok && reason == "" {
				orgs = oe.Organisations(c.env)
			}
			view.Providers = append(view.Providers, providerView{ID: p, Available: reason == "", UnavailableReason: reason, MissingTools: missing, AccountsUnreadable: unread[p], Login: e.Login(), Services: e.Services(), Levels: levels, Organisations: orgs, MicrosoftMaxLevel: limit, CloudMaxLevel: cloudLimit})
		}
		// The Apple tile follows Microsoft's, before the generic forms.
		if p == Microsoft {
			if apple, ok := c.appleView(); ok {
				// Apple's services are the generic tools' accounts.
				if c.env.paused(Apple) {
					apple.Available, apple.UnavailableReason, apple.MissingTools = false, siteRule, nil
				}
				apple.AccountsUnreadable = unread[IMAP] || unread[CalDAV] || unread[CardDAV]
				view.Providers = append(view.Providers, apple)
			}
		}
	}
	if c.gitea != nil {
		p := providerView{ID: Gitea, Available: c.gitea.Available(), Login: PersonalToken, Services: []string{"git"}}
		if !p.Available {
			p.UnavailableReason, p.MissingTools = "tool_unavailable", []string{"tea"}
		}
		view.Providers = append(view.Providers, p)
		// tea's file alone, read independently of the other tools: its
		// failure is its own state, not the whole list's.
		gitea := c.gitea.list(r.Context())
		view.Gitea = &gitea
	}
	if c.gitlab != nil {
		p := providerView{ID: GitLab, Available: c.gitlab.Available(), Login: PersonalToken, Services: []string{"git"}}
		if !p.Available {
			p.UnavailableReason, p.MissingTools = "tool_unavailable", []string{"glab"}
		}
		view.Providers = append(view.Providers, p)
		gitlab := c.gitlab.list(r.Context())
		view.GitLab = &gitlab
	}
	if len(accounts) > 64 {
		accounts = accounts[:64]
	}
	view.Accounts = make([]Account, len(accounts))
	var wg sync.WaitGroup
	slots := make(chan struct{}, 4)
	for i, a := range accounts {
		wg.Add(1)
		go func() {
			defer wg.Done()
			slots <- struct{}{}
			defer func() { <-slots }()
			view.Accounts[i] = c.check(r.Context(), a.entry, a.address)
		}()
	}
	wg.Wait()
	// A partial inventory cannot tell a current skill from a stale one, and
	// reconcile does not rewrite it then either.
	view.Skill = SkillFailed
	if len(unread) == 0 {
		view.Skill = skillState(c.env.Home, c.skillAccounts(accounts))
	}
	reply(w, view)
}

type accountRequest struct {
	Action            string   `json:"action"`
	Provider          Provider `json:"provider"`
	Address           string   `json:"address"`
	Server            string   `json:"server"`
	Port              int      `json:"port"`
	Security          string   `json:"security"`
	Username          string   `json:"username"`
	Password          string   `json:"password"`
	SMTPServer        string   `json:"smtp_server"`
	SMTPPort          int      `json:"smtp_port"`
	SMTPSecurity      string   `json:"smtp_security"`
	SMTPUsername      string   `json:"smtp_username"`
	SMTPPassword      string   `json:"smtp_password"`
	MailboxRole       string   `json:"mailbox_role"`
	Mailbox           string   `json:"mailbox"`
	URL               string   `json:"url"`
	DeleteDirectories *bool    `json:"delete_directories"`
	// Services and MailAddress belong to the Apple connection only.
	Services    []string `json:"services"`
	MailAddress string   `json:"mail_address"`
	// TenantID names a Microsoft connection's organisation beside its
	// address; the same address may be connected in several.
	TenantID string `json:"tenant_id"`
}

type changeView struct {
	SchemaVersion int      `json:"schema_version"`
	Account       *Account `json:"account,omitempty"`
	// Accounts and Failed answer an Apple write: the services it
	// connected or renewed, and why the others were not.
	Accounts           []Account      `json:"accounts,omitempty"`
	Failed             []appleFailure `json:"failed,omitempty"`
	Removed            *removed       `json:"removed,omitempty"`
	KeptDirectories    []string       `json:"kept_directories,omitempty"`
	TrashedDirectories []string       `json:"trashed_directories,omitempty"`
	Skill              SkillState     `json:"skill"`
	RevokeFailed       bool           `json:"revoke_failed,omitempty"`
}

type removed struct {
	Provider Provider `json:"provider"`
	Address  string   `json:"address"`
	TenantID string   `json:"tenant_id,omitempty"`
}

func (c *Catalog) accountsRequest(w http.ResponseWriter, r *http.Request) {
	var in accountRequest
	if (r.Method != http.MethodPost && r.Method != http.MethodDelete) || decode(r, &in, 8192) != nil || !validRequestAddress(in.Provider, in.Address) {
		fail(w, 400, "invalid_request")
		return
	}
	if in.Action != "mailbox" && (in.MailboxRole != "" || in.Mailbox != "") {
		fail(w, 400, "invalid_request")
		return
	}
	if r.Method == http.MethodPost && c.env.paused(in.Provider) {
		failCapabilityOff(w)
		return
	}
	if in.Provider == Apple && in.TenantID == "" {
		c.appleRequest(w, r, in)
		return
	}
	e := c.entry(in.Provider)
	tenant, tenantOK := requestTenant(e, in.TenantID)
	if e == nil || in.Services != nil || in.MailAddress != "" || !tenantOK || tenant != "" && !(r.Method == http.MethodDelete && in.Action == "remove") {
		fail(w, 400, "invalid_request")
		return
	}
	_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(45 * time.Second))
	smtpFields := in.SMTPServer != "" || in.SMTPPort != 0 || in.SMTPSecurity != ""
	smtpLogin := in.SMTPUsername != "" || in.SMTPPassword != ""
	switch {
	case r.Method == http.MethodPost && in.Action == "check" && in.Provider == Zoom && in.Address == zoomServer && in.Server == "" && in.Port == 0 && in.Security == "" && in.Username == "" && in.Password == "" && !smtpFields && !smtpLogin && in.URL == "" && in.DeleteDirectories == nil:
		c.checkZoom(w, r, e)
	case r.Method == http.MethodPost && in.Action == "connect" && in.DeleteDirectories == nil:
		pe, ok := e.(PasswordEntry)
		account := PasswordAccount{Address: in.Address, Server: in.Server, Port: in.Port, Security: in.Security, Username: in.Username, Password: in.Password, SMTPServer: in.SMTPServer, SMTPPort: in.SMTPPort, SMTPSecurity: in.SMTPSecurity, SMTPUsername: in.SMTPUsername, SMTPPassword: in.SMTPPassword, URL: in.URL}
		if !ok || (in.SMTPUsername == "") != (in.SMTPPassword == "") || !pe.ValidAccount(account) {
			fail(w, 400, "invalid_request")
			return
		}
		if !e.Available(c.env) {
			fail(w, 409, "provider_unavailable")
			return
		}
		// A first cloud import can take hours. Never queue a browser write
		// behind it and execute that write after the caller has timed out.
		if !c.write.TryLock() {
			fail(w, 503, "native_unavailable")
			return
		}
		err := pe.Connect(r.Context(), c.env, account)
		c.finishPassword(w, r, e, in.Address, err)
	case r.Method == http.MethodPost && in.Action == "mailbox" && in.DeleteDirectories == nil && in.Server == "" && in.Port == 0 && in.Security == "" && in.Username == "" && in.Password == "" && !smtpFields && !smtpLogin && in.URL == "":
		h, ok := e.(*himalaya)
		if !ok || !validMailRole(in.MailboxRole) || in.MailboxRole == "inbox" || in.Mailbox == "" || !draftHeader(in.Mailbox, 512) {
			fail(w, 400, "invalid_request")
			return
		}
		if !e.Available(c.env) {
			fail(w, 409, "provider_unavailable")
			return
		}
		if !c.write.TryLock() {
			fail(w, 503, "native_unavailable")
			return
		}
		c.finishPassword(w, r, e, in.Address, h.setMailboxRole(r.Context(), c.env, in.Address, in.MailboxRole, in.Mailbox))
	case r.Method == http.MethodPost && in.Action == "smtp" && in.DeleteDirectories == nil && in.Server == "" && in.Port == 0 && in.Security == "" && in.Username == "" && in.Password == "" && in.URL == "":
		h, ok := e.(*himalaya)
		if !ok || !smtpFields && !smtpLogin || smtpFields && !validSMTPServer(in.SMTPServer, in.SMTPPort, in.SMTPSecurity) ||
			in.SMTPUsername != "" && (!printableCredential(in.SMTPUsername, 254) || in.SMTPPassword == "") ||
			in.SMTPPassword != "" && !printableCredential(in.SMTPPassword, 1024) {
			fail(w, 400, "invalid_request")
			return
		}
		if !e.Available(c.env) {
			fail(w, 409, "provider_unavailable")
			return
		}
		if !c.write.TryLock() {
			fail(w, 503, "native_unavailable")
			return
		}
		if apple, _ := c.appleMember(e, in.Address); apple != "" {
			c.finishPassword(w, r, e, in.Address, InvalidAccount)
			return
		}
		err := h.updateSMTP(r.Context(), c.env, PasswordAccount{Address: in.Address, SMTPServer: in.SMTPServer, SMTPPort: in.SMTPPort, SMTPSecurity: in.SMTPSecurity, SMTPUsername: in.SMTPUsername, SMTPPassword: in.SMTPPassword})
		c.finishPassword(w, r, e, in.Address, err)
	case r.Method == http.MethodPost && in.Action == "password" && in.DeleteDirectories == nil && in.Server == "" && in.Port == 0 && in.Security == "" && in.Username == "" && !smtpFields && !smtpLogin && in.URL == "":
		pe, ok := e.(PasswordEntry)
		if !ok || !printableCredential(in.Password, 1024) {
			fail(w, 400, "invalid_request")
			return
		}
		if !e.Available(c.env) {
			fail(w, 409, "provider_unavailable")
			return
		}
		// A first cloud import can take hours. Never queue a browser write
		// behind it and execute that write after the caller has timed out.
		if !c.write.TryLock() {
			fail(w, 503, "native_unavailable")
			return
		}
		err := pe.ChangePassword(r.Context(), c.env, in.Address, in.Password)
		c.finishPassword(w, r, e, in.Address, err)
	case r.Method == http.MethodDelete && in.Action == "remove" && in.DeleteDirectories != nil && in.Server == "" && in.Port == 0 && in.Security == "" && in.Username == "" && !smtpFields && !smtpLogin && in.URL == "" && in.Password == "":
		key, err := c.accountKey(e, in.Address, tenant)
		if errors.Is(err, errOrganisationRequired) {
			fail(w, 409, "organisation_required")
			return
		}
		if err != nil {
			fail(w, 503, "native_unavailable")
			return
		}
		c.remove(w, r, e, key, *in.DeleteDirectories)
	default:
		fail(w, 400, "invalid_request")
	}
}

// finishPassword answers a connect or password change; the caller holds
// c.write. A refused sign-in wrote nothing, which the fixed code says.
func (c *Catalog) finishPassword(w http.ResponseWriter, r *http.Request, e Entry, address string, err error) {
	if err != nil {
		c.write.Unlock()
		c.refuse(w, e.Provider(), err)
		return
	}
	skill := c.reconcile()
	c.write.Unlock()
	c.log.Info("integration_connect", "provider", string(e.Provider()), "outcome", "connected")
	account := c.check(r.Context(), e, address)
	reply(w, changeView{SchemaVersion: 1, Account: &account, Skill: skill})
}

// refuse answers a connect or password change that wrote nothing.
func (c *Catalog) refuse(w http.ResponseWriter, p Provider, err error) {
	var f Failure
	switch {
	case errors.Is(err, InvalidAccount):
		fail(w, 400, "invalid_request")
	case errors.As(err, &f) && (f == CredentialsRejected || f == ServerUnreachable || f == EndpointRejected || f == SMTPCredentialsRejected || f == SMTPUnreachable):
		fail(w, 422, string(f))
	case errors.As(err, &f) && f == CapabilityOff:
		failCapabilityOff(w)
	case errors.As(err, &f) && (f == AccountExists || f == AccountMissing):
		fail(w, 409, string(f))
	default:
		c.log.Warn("integration_connect", "provider", string(p), "outcome", "failed", "reason", "native_failure")
		fail(w, 503, "native_unavailable")
	}
}

// remove deletes the tool's login and configuration, stops sync and moves
// the synced directories to the Trash only when the person asked. The grant
// at the provider is not revoked; the page says so.
func (c *Catalog) remove(w http.ResponseWriter, r *http.Request, e Entry, address string, deleteDirectories bool) {
	// A first cloud import can take hours. Never queue a browser write
	// behind it and execute that write after the caller has timed out.
	if !c.write.TryLock() {
		fail(w, 503, "native_unavailable")
		return
	}
	defer c.write.Unlock()
	switch exists, err := c.has(e, address); {
	case err != nil:
		fail(w, 503, "native_unavailable")
		return
	case !exists:
		fail(w, 409, string(AccountMissing))
		return
	}
	// A first pass, resumed or chosen, runs without c.write but may hold the
	// provider's native lock for hours; never queue a sibling's removal
	// behind it.
	c.relay.mu.Lock()
	a := c.relay.attempts[e.Provider()]
	sibling := a != nil && a.passRunning() && a.address != address
	c.relay.mu.Unlock()
	if sibling {
		fail(w, 503, "native_unavailable")
		return
	}
	if !c.abandonFor(e.Provider(), address) {
		fail(w, 503, "native_unavailable")
		return
	}
	if e.Provider() == Microsoft {
		release, err := c.fenceMicrosoftPin(address, true)
		if err != nil {
			fail(w, 503, "native_unavailable")
			return
		}
		defer release()
	}
	var dirs []SyncDirectory
	if s, ok := e.(SyncEntry); ok {
		dirs = s.Directories(c.env, address)
	}
	c.sync.stop(key{e.Provider(), address})
	err := e.Remove(r.Context(), c.env, address)
	revokeFailed := e.Provider() == Zoom && errors.Is(err, RevokeFailed)
	if err != nil && !revokeFailed {
		c.reconcile()
		c.log.Warn("integration_remove", "provider", string(e.Provider()), "outcome", "failed", "reason", "native_failure")
		fail(w, 503, "native_unavailable")
		return
	}
	c.forgetRefusal(key{e.Provider(), address})
	// Sync stops before its directory moves, so the client never sees its
	// tree vanish and propagates that as a mass deletion.
	skill := c.reconcile()
	view := changeView{SchemaVersion: 1, Removed: &removed{e.Provider(), catalogAddress(e.Provider(), address), microsoftTenantOf(address)}, Skill: skill}
	view.RevokeFailed = revokeFailed
	if e.Provider() != Microsoft {
		view.Removed.TenantID = ""
	}
	for _, d := range dirs {
		// Only whether the folder is there decides what the reply says; the
		// move itself never follows a link or crosses a filesystem.
		if st, err := os.Lstat(filepath.Join(c.env.Home, d.Path)); err != nil || !st.IsDir() {
			continue
		}
		if deleteDirectories && c.trash(d.Path) == nil {
			view.TrashedDirectories = append(view.TrashedDirectories, "~/"+d.Path)
		} else {
			view.KeptDirectories = append(view.KeptDirectories, "~/"+d.Path)
		}
	}
	c.log.Info("integration_remove", "provider", string(e.Provider()), "outcome", "removed")
	reply(w, view)
}

type loginRequest struct {
	Action      string   `json:"action"`
	Provider    Provider `json:"provider"`
	Address     string   `json:"address"`
	AttemptID   string   `json:"attempt_id"`
	RedirectURL string   `json:"redirect_url"`
	Folders     []string `json:"folders"`
	Level       Level    `json:"level"`
	TenantID    string   `json:"tenant_id"`
	Repository  string   `json:"repository"`
}

// requestTenant is a request's tenant id in the name's lowercase form: only
// an OrganisationEntry takes one, and it must be a GUID.
func requestTenant(e Entry, raw string) (string, bool) {
	if raw == "" {
		return "", true
	}
	if _, ok := e.(OrganisationEntry); !ok {
		return "", false
	}
	tenant, ok := integrationapps.CanonicalTenant(raw)
	return tenant, ok
}

var attemptID = regexp.MustCompile(`^[0-9]{8}T[0-9]{6}\.[0-9]{9}$`)
var folderID = regexp.MustCompile(`^[A-Za-z0-9_-]{1,64}$`)

func (c *Catalog) loginRequest(w http.ResponseWriter, r *http.Request) {
	owners := r.Header.Values("X-Agent-Host-Session")
	if len(owners) != 1 || !sessionOwner.MatchString(owners[0]) {
		fail(w, 403, "cross_user_denied")
		return
	}
	var provider Provider
	if r.URL.RawQuery != "" {
		q := r.URL.Query()
		p := Provider(q.Get("provider"))
		if len(q) != 1 || len(q["provider"]) != 1 || (c.entry(p) == nil && (p != GitHub || c.github == nil && !c.githubSite)) || r.Method != http.MethodGet {
			fail(w, 400, "invalid_request")
			return
		}
		provider = p
	}
	if provider == GitHub && !c.githubSite && !githubCodeHostSession(r) {
		fail(w, 403, "cross_user_denied")
		return
	}
	c.loginRequestOwned(w, r, owners[0], provider)
}

// Ownership is selected by the authenticated adapter, never from request data.
// A read may name the provider whose attempt it asks for (provider is "" when
// it does not); a write's reply is the attempt it addressed.
func (c *Catalog) loginRequestOwned(w http.ResponseWriter, r *http.Request, owner string, provider Provider) {
	if r.Method == http.MethodGet {
		if r.ContentLength > 0 || len(r.TransferEncoding) > 0 {
			fail(w, 400, "invalid_request")
			return
		}
		reply(w, c.integrationLoginView(owner, provider))
		return
	}
	var in loginRequest
	if provider != "" || decode(r, &in, 8192) != nil {
		fail(w, 400, "invalid_request")
		return
	}
	var err error
	// target is the provider whose attempt the reply shows.
	target := in.Provider
	if in.AttemptID != "" {
		c.relay.mu.Lock()
		if a := c.relay.owned(owner, in.AttemptID); a != nil {
			target = a.provider
		}
		c.relay.mu.Unlock()
	}
	if target == GitHub && sessionOwner.MatchString(owner) && !c.githubSite && !githubCodeHostSession(r) {
		fail(w, 403, "cross_user_denied")
		return
	}
	if in.Repository != "" && (r.Method != http.MethodPost || in.Action != "start" || in.Provider != GitHub || !nativegh.RenewalRepository(in.Repository)) {
		fail(w, 400, "invalid_request")
		return
	}
	switch {
	case r.Method == http.MethodPost && in.Action == "start" && in.AttemptID == "" && in.RedirectURL == "" && in.Folders == nil:
		if in.Provider == GitHub {
			if (in.Repository == "" && c.github == nil || in.Repository != "" && c.githubRenew == nil) || !sessionOwner.MatchString(owner) || in.Address != "" || in.TenantID != "" || in.Level != "" {
				fail(w, 400, "invalid_request")
				return
			}
			err = c.startGitHub(owner, in.Repository, transport.OIDCCodeHost(r))
			break
		}
		e, ok := c.entry(in.Provider).(LoginEntry)
		tenant, tenantOK := "", true
		if ok {
			tenant, tenantOK = requestTenant(e, in.TenantID)
		}
		if !ok || !tenantOK || (in.Address != "" && !validRequestAddress(in.Provider, in.Address)) {
			fail(w, 400, "invalid_request")
			return
		}
		le, levels := e.(LevelEntry)
		if in.Level != "" && !levels {
			fail(w, 400, "invalid_request")
			return
		}
		if in.Provider == Microsoft && (microsoftStartPaused(c.env, in.Level) ||
			c.env.microsoftCeiling() != siterules.MicrosoftFull && len(c.env.microsoftTable().cells) != 0 && len(c.env.microsoftOffers().cells) == 0) {
			failWith(w, 409, siterules.CapabilityOff, "The administrator has limited Microsoft 365 access; choose a level still offered in Settings, or keep or remove the saved connection.")
			return
		}
		if levels && cloudProvider(in.Provider) {
			limit := c.env.cloudCeiling(in.Provider)
			if cloudOffersPaused(limit, le.Levels(c.env)) || in.Level != "" && limit != siterules.CloudFull && !limit.Allows(siterules.CloudLevel(in.Level)) {
				service := "Google"
				if in.Provider == Dropbox {
					service = "Dropbox"
				}
				failWith(w, 409, siterules.CapabilityOff, "The administrator has limited "+service+" access; choose a level still offered in Settings, or keep or remove the saved connection.")
				return
			}
		}
		if !e.Available(c.env) {
			c.refuseStart(w, owner, in.Provider, "provider_unavailable")
			return
		}
		if in.Level != "" && !levelAvailable(le.Levels(c.env), in.Level) {
			// An unknown level is as unavailable as one the operator has not
			// registered; neither starts a sign-in.
			c.refuseStart(w, owner, in.Provider, "level_unavailable")
			return
		}
		if oe, ok := e.(OrganisationEntry); ok && in.Address == "" && tenant != "" && !oe.OrganisationAvailable(c.env, tenant, in.Level) {
			// An organisation the operator does not serve at the level, or
			// at all, starts no sign-in: the server's file decides, never
			// the request.
			c.refuseStart(w, owner, in.Provider, "organisation_unavailable")
			return
		}
		if in.Address != "" {
			key, err := c.accountKey(e, in.Address, tenant)
			if errors.Is(err, errOrganisationRequired) {
				c.refuseStart(w, owner, in.Provider, "organisation_required")
				return
			}
			if err != nil {
				fail(w, 503, "native_unavailable")
				return
			}
			in.Address = key
			switch exists, err := c.has(e, in.Address); {
			case err != nil:
				fail(w, 503, "native_unavailable")
				return
			case !exists:
				c.refuseStart(w, owner, in.Provider, string(AccountMissing))
				return
			}
		}
		err = c.startLogin(owner, e, in.Address, in.Level, tenant)
		if errors.Is(err, errAttemptActive) {
			c.refuseStart(w, owner, in.Provider, "attempt_active")
			return
		}
	case r.Method == http.MethodPut && in.Action == "redirect" && attemptID.MatchString(in.AttemptID) && in.Provider == "" && in.TenantID == "" && in.Address == "" && in.Folders == nil && in.Level == "":
		_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(45 * time.Second))
		err = c.redirect(owner, in.AttemptID, in.RedirectURL)
	case r.Method == http.MethodPut && in.Action == "folders" && attemptID.MatchString(in.AttemptID) && in.Provider == "" && in.TenantID == "" && in.Address == "" && in.RedirectURL == "" && in.Level == "" && validFolders(in.Folders):
		err = c.chooseFolders(owner, in.AttemptID, in.Folders)
	case r.Method == http.MethodPut && in.Action == "skip_folders" && attemptID.MatchString(in.AttemptID) && in.Provider == "" && in.TenantID == "" && in.Address == "" && in.RedirectURL == "" && in.Folders == nil && in.Level == "":
		err = c.skipFolders(owner, in.AttemptID)
	case r.Method == http.MethodDelete && in.Action == "cancel" && attemptID.MatchString(in.AttemptID) && in.Provider == "" && in.TenantID == "" && in.Address == "" && in.RedirectURL == "" && in.Folders == nil && in.Level == "":
		err = c.cancelLogin(owner, in.AttemptID)
	default:
		fail(w, 400, "invalid_request")
		return
	}
	switch {
	case errors.Is(err, errAttemptActive):
		fail(w, 409, "attempt_active")
	case errors.Is(err, errAttemptMissing):
		fail(w, 404, "attempt_not_found")
	case errors.Is(err, errRedirectInvalid):
		fail(w, 422, "redirect_invalid")
	case errors.Is(err, errQuota):
		fail(w, 422, "quota_insufficient")
	case err != nil:
		fail(w, 400, "invalid_request")
	default:
		// The tool may print its prompt a moment after starting; a short
		// wait spares the browser one poll without holding the request.
		if r.Method == http.MethodPost || r.Method == http.MethodPut {
			c.settle(r.Context(), owner, target, 1500*time.Millisecond)
		}
		reply(w, c.integrationLoginView(owner, target))
	}
}

func validFolders(ids []string) bool {
	if len(ids) == 0 || len(ids) > 64 {
		return false
	}
	seen := map[string]bool{}
	for _, id := range ids {
		if !folderID.MatchString(id) || seen[id] {
			return false
		}
		seen[id] = true
	}
	return true
}

// settle waits briefly for the attempt to leave its transitional states.
func (c *Catalog) settle(ctx context.Context, owner string, provider Provider, limit time.Duration) {
	deadline := time.Now().Add(limit)
	for time.Now().Before(deadline) && ctx.Err() == nil {
		if s := c.relay.view(owner, provider).State; s != "starting" && s != "completing" {
			return
		}
		time.Sleep(50 * time.Millisecond)
	}
}

func decode(r *http.Request, target any, limit int64) error {
	if r.Header.Get("Content-Type") != "application/json" || len(r.TransferEncoding) != 0 || r.ContentLength <= 0 || r.ContentLength > limit {
		return errors.New("invalid body")
	}
	dec := json.NewDecoder(io.LimitReader(r.Body, limit+1))
	dec.DisallowUnknownFields()
	if dec.Decode(target) != nil || dec.Decode(new(any)) != io.EOF {
		return errors.New("invalid json")
	}
	return nil
}

func reply(w http.ResponseWriter, body any) {
	b, err := json.Marshal(body)
	if err != nil {
		fail(w, 503, "native_unavailable")
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Length", strconv.Itoa(len(b)))
	w.WriteHeader(200)
	_, _ = w.Write(b)
}

// fail answers with the daemon's fixed error shape; native text never
// reaches it.
// refuseStart answers a sign-in start the daemon will not begin. No attempt
// exists yet, so without this event a refused start leaves no trace beside
// the gateway's bare 409. An attempt_active refusal names the provider whose
// sign-in or first sync the start would have had to replace.
func (c *Catalog) refuseStart(w http.ResponseWriter, owner string, provider Provider, code string) {
	attrs := []any{"provider", string(provider), "outcome", "refused", "phase", "start", "reason", code}
	if code == "attempt_active" {
		c.relay.mu.Lock()
		if a := c.busy(owner, provider); a != nil {
			attrs = append(attrs, "busy_provider", string(a.provider), "busy_state", a.state, "busy_syncing", a.syncing)
		}
		c.relay.mu.Unlock()
	}
	c.log.Warn("integration_login", attrs...)
	fail(w, 409, code)
}

func fail(w http.ResponseWriter, status int, code string) {
	failWith(w, status, code, "Request could not be completed")
}

// failCapabilityOff also reaches an agent's command line, which has no page
// that would explain the code.
func failCapabilityOff(w http.ResponseWriter) {
	failWith(w, 409, siterules.CapabilityOff, "The administrator has paused mail, calendar and contacts accounts; saved accounts and passwords are kept, and you can remove the accounts in Settings.")
}

func failWith(w http.ResponseWriter, status int, code, message string) {
	reason := diagnostic.Refusal(w, code, nil)
	if reason == "" && diagnostic.ValidErrorCode(code) {
		reason = code
	}
	if reason != "" {
		w.Header().Set(diagnostic.ErrorCodeHeader, reason)
	}
	b, _ := json.Marshal(map[string]any{"schema_version": 1, "error": map[string]any{"code": code, "message": message, "retryable": false, "correlation_id": "req_00000000"}})
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Content-Length", strconv.Itoa(len(b)))
	w.WriteHeader(status)
	_, _ = w.Write(b)
}
