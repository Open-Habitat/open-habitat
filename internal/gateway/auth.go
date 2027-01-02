package gateway

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"math"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"os"
	"slices"
	"strings"
	"sync"
	"sync/atomic"

	"time"

	"github.com/go-webauthn/webauthn/webauthn"

	"github.com/open-habitat/open-habitat/internal/clientip"
	"github.com/open-habitat/open-habitat/internal/diagnostic"
	"github.com/open-habitat/open-habitat/internal/publication"
	"github.com/open-habitat/open-habitat/internal/serverrelease"
	"github.com/open-habitat/open-habitat/internal/sitekeys"
	"github.com/open-habitat/open-habitat/internal/subject"
	"github.com/open-habitat/open-habitat/internal/uiroutes"
)

// Identity is a root-configured route. Its socket is never derived from a browser field.
type Identity struct {
	Provider string `json:"provider"`
	Subject  string `json:"subject"`
	UID      int    `json:"uid"`
	Username string `json:"username"`
	Socket   string `json:"socket"`
}
type OAuthConfig struct {
	// SignIn is the installation's primary sign-in source. Host apply writes
	// it from site.json; empty means GitHub. OIDC retains the owner's passkey.
	SignIn                string      `json:"sign_in,omitempty"`
	OIDC                  *OIDCConfig `json:"oidc,omitempty"`
	PreferredEmailDomains []string    `json:"preferred_email_domains,omitempty"`
	// The GitHub OAuth app; all three are empty when the source is local.
	ClientID     string `json:"client_id,omitempty"`
	ClientSecret string `json:"client_secret,omitempty"`
	CallbackURL  string `json:"callback_url,omitempty"`
	Origin       string `json:"origin"`
	// EditorOrigin is a per-person DNS template (https://code-*.example.org)
	// or a base namespace (https://code.example.org).
	// Identity-specific subdomains require wildcard routing and TLS. Empty disables it.
	EditorOrigin string `json:"editor_origin,omitempty"`
	// ViewOrigin is the per-view DNS template for agent HTML views
	// (https://oh-view-*.example.org, ADR 0032). Empty offers no views.
	ViewOrigin string `json:"view_origin,omitempty"`
	// ViewLinkMaxDays enables public sharing of view addresses (ADR 0033,
	// ADR 0035) and is a publication's longest period in days; 0 shares
	// none. It needs a view origin.
	ViewLinkMaxDays     int    `json:"view_link_max_days,omitempty"`
	ViewInternalSharing string `json:"view_internal_sharing,omitempty"`
	// ViewLinkOrigin is the one fixed host published view addresses are
	// served on (https://share.example.org, ADR 0032's public-host
	// amendment): a public link is then https://<host>/<token>/ with no
	// redirect. Empty keeps each address on its own host of the view
	// namespace. It needs a view origin.
	ViewLinkOrigin string `json:"view_link_origin,omitempty"`
	// DefaultLanguage is the installation's default interface language
	// (system, fi, en-US, en-GB or legacy en; empty is system). An administrator's choice in
	// Settings takes its place.
	DefaultLanguage     string           `json:"default_language,omitempty"`
	Identities          []Identity       `json:"identities"`
	Access              *AccessConfig    `json:"access,omitempty"`
	SignInClientIP      *clientip.Config `json:"sign_in_client_ip,omitempty"`
	SessionIdleDays     *int             `json:"session_idle_days,omitempty"`
	SessionAbsoluteDays *int             `json:"session_absolute_days,omitempty"`
}

// Provider must validate the authorization code and obtain an authenticated account ID.
// Token is transient: implementations must not log request/response bodies.
// extraScopes are scopes asked for beyond the provider's own fixed set; only
// the person's own explicit reconnect asks for any (allowedExtraScopes).
type Provider interface {
	AuthorizationURL(state, challenge string, extraScopes []string) string
	Exchange(context.Context, string, string) (token string, numericID string, login string, err error)
}

// AccountChooser is a provider that can ask the person which of their
// accounts signs in, for a confirmation (confirm.go).
type AccountChooser interface {
	AuthorizationURLChoosingAccount(state, challenge string) string
}

// TokenSink consumes a token in one attempt; a failure is terminal for this login.
// Phase 2 supplies the authenticated local UDS implementation.
type TokenSink interface {
	Deliver(context.Context, Identity, string, string) (Handoff, error)
}

// Handoff is the daemon's answer on what became of the token. HandoffUnused
// means the person's gh kept its own login of the same account and positively
// holds another token, so this one went nowhere; anything else is in use.
type Handoff string

const (
	HandoffInUse  Handoff = "in_use"
	HandoffUnused Handoff = "unused"
)

// ReplacingSink delivers the token of an explicit reconnect, which may take
// the place of gh's working login of the same account. An ordinary sign-in
// keeps that login.
type ReplacingSink interface {
	DeliverReplacing(context.Context, Identity, string, string) (Handoff, error)
}

// TokenRevoker revokes a token the gateway itself just obtained. Only an
// unused token is revoked: GitHub keeps ten tokens per person and scope and
// revokes the oldest, which is the one the person's gh holds.
type TokenRevoker interface {
	RevokeToken(context.Context, string) error
}

// RepositoryPlan is the part of the site onboarding the binding-creating
// login hands to the person's daemon with the token (ADR 0030): the mode
// and only the defaults the gateway's own check found this person can read.
type RepositoryPlan struct {
	Mode     string // auto or skip; preselected imports nothing by itself
	Defaults []string
}

// PlanOutcome is the daemon's per-default answer: queued or already_present.
type PlanOutcome struct {
	FullName, Outcome string
}

// FirstLogin is what the binding-creating login hands over with the token,
// in the same one-time handoff (ADR 0030): the repository plan, the site AI
// key, or both.
type FirstLogin struct {
	Plan *RepositoryPlan
	Seed *SiteKeySeed
}

// FirstLoginReply answers a FirstLogin. Defaults are in the plan's order;
// AIKey is seeded, already_present (the person's Pi had a credential for
// that provider, which stays) or failed.
type FirstLoginReply struct {
	Token    Handoff
	Defaults []PlanOutcome
	AIKey    string
}

// FirstLoginSink delivers the token and the first login's parts. An error
// means the handoff's effect is unknown, exactly as for Deliver.
type FirstLoginSink interface {
	DeliverFirst(context.Context, Identity, string, string, FirstLogin) (FirstLoginReply, error)
}

// ErrBrokerUnavailable identifies a broker outage, not an admission denial.
var ErrBrokerUnavailable = errors.New("broker temporarily unavailable")

// BrokerFailure is a closed diagnostic vocabulary; no broker error text is logged.
type BrokerFailure string

const (
	BrokerTransport        BrokerFailure = "transport"
	BrokerStateUnavailable BrokerFailure = "state_unavailable"
	BrokerDenied           BrokerFailure = "denied"
	BrokerNameCollision    BrokerFailure = "name_collision"
	BrokerDrift            BrokerFailure = "drift"
	BrokerInvalidReply     BrokerFailure = "invalid_reply"
	BrokerBindingChanged   BrokerFailure = "binding_changed"
	BrokerUnconfirmed      BrokerFailure = "admission_unconfirmed"
	// BrokerUIDsExhausted: no UID in the broker's pool is free.
	BrokerUIDsExhausted BrokerFailure = "uids_exhausted"
)

// BrokerCollision is a name_collision refusal that names the Unix account in
// the way. The name goes to the operator's journal only, never to a browser.
type BrokerCollision struct{ Name string }

func (BrokerCollision) Error() string { return "broker refused" }
func (BrokerCollision) Unwrap() error { return BrokerNameCollision }

func (f BrokerFailure) Error() string { return "broker refused" }
func (f BrokerFailure) Is(target error) bool {
	return target == ErrBrokerUnavailable && (f == BrokerTransport || f == BrokerStateUnavailable)
}
func brokerReason(err error, valid bool) BrokerFailure {
	if err != nil {
		var f BrokerFailure
		if errors.As(err, &f) {
			switch f {
			case BrokerTransport, BrokerStateUnavailable, BrokerDenied, BrokerNameCollision, BrokerDrift, BrokerInvalidReply, BrokerUIDsExhausted:
				return f
			}
		}
		return BrokerTransport
	}
	if !valid {
		return BrokerInvalidReply
	}
	return BrokerBindingChanged
}

// brokerCallbackCode is what the browser is told about a broker refusal.
// Only a denial is about access; an outage asks the person to try again, and
// a refused account name or a full UID pool says the server could not create
// the account, which the operator resolves from the journal.
func brokerCallbackCode(reason BrokerFailure) (int, string) {
	switch reason {
	case BrokerTransport, BrokerStateUnavailable:
		return http.StatusServiceUnavailable, "temporarily_unavailable"
	case BrokerNameCollision:
		return http.StatusForbidden, "account_name_unavailable"
	case BrokerUIDsExhausted:
		return http.StatusServiceUnavailable, "account_unavailable"
	}
	return http.StatusForbidden, "identity_mapping_denied"
}

type BrokerRequest struct {
	Operation, ID, Candidate string
	DefaultLimitBytes        uint64
}
type BrokerRoute struct {
	UID              uint32
	Username, Socket string
}
type BrokerReply struct {
	Route             *BrokerRoute
	Generation, Epoch uint64
	// Created marks the ensure that committed the binding: the one login
	// whose handoff carries the site's onboarding plan (ADR 0030).
	Created   bool
	LinkOwner bool // root's setup-link owner, confirmed by the broker with the route
}
type Broker interface {
	Exchange(context.Context, BrokerRequest) (BrokerReply, error)
}
type AuthOptions struct {
	AuditDir           string            // gateway-private state directory; empty only in synthetic hosts
	GitHubExpiryFile   string            // gateway-private observation; empty only in synthetic tests
	Version            string            // running gateway binary version, supplied by the composition root
	Commit             string            // 40-hex source commit of the running binary; empty when unknown
	ReleaseTransport   http.RoundTripper // synthetic release source; nil uses public GitHub
	Broker             Broker
	Multiplayer        bool                               // the operator configured the key of shared conversations
	AdmissionRechecker AdmissionRechecker                 // optional external admission source refresh
	AdminFile          string                             // gateway-private name and browser roles; empty only in synthetic tests
	SiteKeyFile        string                             // gateway-private site AI key (site_key.go); empty: the site holds none
	SiteKeyScopeProbe  func(context.Context, string) bool // Anthropic scope check; nil in synthetic hosts without a provider
	SessionFile        string                             // gateway-private persistent state; empty only in synthetic tests
	// LocalFile is the gateway-private record of local people and their
	// passkeys (local_identities.go). It is read only where the sign-in
	// source is local; empty only in synthetic tests.
	LocalFile      string
	IdentityFile   string       // gateway-private verified emails and credential links; empty only in synthetic tests
	OIDCHTTPClient *http.Client // synthetic TLS provider only
	Provider       Provider
	Sink           TokenSink
	Now            func() time.Time
	Random         io.Reader
	// Log receives only fixed event fields and server-generated attempt IDs.
	// Production defaults to JSONL on stderr.
	Log              *slog.Logger
	SnapshotDial     func(context.Context, string) (net.Conn, error) // test seam; production uses one Unix dial
	SnapshotPeerUID  func(*net.UnixConn) int                         // test seam; production reads SO_PEERCRED
	MessagingFixture messagingCaller                                 // synthetic host only; production uses the control socket
	MicrosoftFixture microsoftCaller                                 // synthetic host only; production uses the control socket
	// MicrosoftAppsFile is root's gateway-private record of the approved
	// protected Microsoft applications and their certificate keys
	// (microsoft_apps_linux.go); a missing file means there are none.
	MicrosoftAppsFile string
	// ServerResourcesFixture replaces machine sampling in the synthetic browser host.
	ServerResourcesFixture ServerResourcesFixture
	// ServerResourcesHistoryFixture replaces machine history in the synthetic browser host.
	ServerResourcesHistoryFixture ServerResourcesHistoryFixture
	// AccountResourcesFixture replaces the own-work sweep in the synthetic browser host.
	AccountResourcesFixture AccountResourcesFixture
	ServerCensus            bool         // host declaration, never supplied by a browser
	ServerCensusSource      CensusSource // synthetic browser host only
	ServerCensusSiteFixture func() bool  // synthetic browser host only
}
type pending struct {
	verifier, nonce, browser, returnTo, attempt, accessEmail string
	// reconnect is the subject whose own session started an explicit
	// reconnect; empty for an ordinary sign-in.
	reconnect string
	// confirm is the subject whose own session started a confirmation
	// before an administrator write (confirm.go), with that session's store
	// key and public id; empty for an ordinary sign-in.
	confirm, confirmKey, confirmID string
	until                          time.Time
	serial                         uint64
}
type session struct {
	identity    Identity
	profile     AccountProfile
	accessEmail string
	csrf        string
	idle        time.Time
	idleDays    int // zero means the original default (including legacy stored sessions)
	absolute    time.Time
	// id names the session to its person in the session list; it is never
	// the cookie secret or its store key.
	id      string
	method  string // github, oidc, passkey (ADR 0041), or link (ADR 0018)
	device  string // coarse label from the fixed User-Agent vocabulary
	created time.Time
	// authAt is the last sign-in the person proved with their sign-in
	// source: GitHub's, or a passkey's. A link session inherits its parent's
	// time, so a QR never counts as a recent sign-in.
	authAt time.Time
	// credential is the passkey that made a local person's session, as its
	// credential id. A link session inherits it, so revoking the passkey
	// ends both (sessionHonouredLocked). Empty for a GitHub person.
	credential    string
	oidcSource    string // issuer/client fingerprint; inherited by device links
	ownerFallback bool   // this passkey session was routed as the root setup-link owner
	// passkeyAt is the last passkey assertion made in this session itself.
	// Adding or revoking a passkey needs a recent one. It is never
	// inherited: a link session has none, so it can do neither.
	passkeyAt time.Time
	// confirmedAt is the last time the person proved their sign-in source
	// in this session itself: the sign-in that made it, or a confirmation
	// made from it since (confirm.go). An administrator write needs one
	// within adminConfirmWindow. It is never inherited, so a session a
	// device link made confirms before its first administrator write.
	confirmedAt time.Time
}
type Auth struct {
	audit *auditRecorder
	// endMessaging tells the person's companion that a session ended, so its
	// link attempt and staged keys go now, not at expiry
	// (publishSessions).
	endMessaging               func(session)
	messagingFixture           messagingCaller
	microsoft                  microsoftSignIns
	githubExpiryFile           string
	githubExpiryMu             sync.Mutex
	version                    string
	commit                     string
	serverReleases             *serverrelease.Cache
	siteAPIProbe               func(context.Context, *url.URL, string, string) error // synthetic HTTPS probe seam
	siteHealth                 siteAPIHealth
	cfg                        OAuthConfig
	idleDays                   int
	absoluteTTL                time.Duration
	provider                   Provider
	oidc                       *oidcProvider
	oidcFile, oidcSource       string
	verifiedEmailMu            sync.Mutex // serialize GitHub email checks with first binding creation
	oidcFault, oidcEstablished bool
	oidcIDs                    oidcIdentities
	oidcMigration              map[string]string
	sink                       TokenSink
	broker                     Broker
	rechecker                  AdmissionRechecker
	now                        func() time.Time
	random                     io.Reader
	log                        *slog.Logger
	mu                         sync.Mutex
	// accessMu serializes admission changes, which span broker exchanges
	// and so cannot hold mu throughout.
	accessMu sync.Mutex
	// aiRulesMu keeps the AI rules, the site key and the onboarding offer
	// consistent while a rule edit spans a broker exchange. Take it before mu
	// and after the site key's own operation lock.
	aiRulesMu sync.Mutex
	// ownKeysOff is whether this process has seen personal keys off and asked
	// for the site's copies to be marked (ai_rules.go).
	ownKeysOff atomic.Bool
	// marking keeps one marking pass at a time; unmarked is that the latest
	// one could not reach everybody.
	marking, unmarked atomic.Bool
	pending           map[string]pending
	serial            uint64
	revoked           map[string]uint64
	live              map[string]map[*liveRelay]struct{}
	// shareLive holds the relays of each conversation share by share ID
	// (ADR 0038), so removing a participant ends theirs.
	shareLive map[string]map[*liveRelay]struct{}
	// terminals counts each session's relayed browser terminals (cap per session).
	terminals        map[string]int
	sessions         map[string]session
	links            map[string]*linkGrant // keyed by the minting session's store key
	editorGrants     map[string]editorGrant
	editors          map[string]editorSession
	viewGrants       map[string]viewGrant
	views            map[string]viewSession
	viewAddresses    map[string]viewAddress // keyed by reservation ID
	viewLinkHosts    map[string]string      // content host -> reservation ID
	viewEntries      map[string]string      // viewEntryKey(entry) -> reservation ID
	viewTokens       map[string]string      // viewTokenKey(token) -> reservation ID, for the public link host
	viewAddressFault string                 // why the address store is unusable
	viewLinkTraffic  viewLinkTraffic
	viewShareTraffic viewLinkTraffic
	viewEnded        []endedViewShare       // recipients' rows of ended following shares
	followRetry      map[string]followRetry // keyed by reservation ID
	followSoon       map[string]bool        // syncs a press started; true: look once more
	followFreeze     chan struct{}          // one background recording at a time
	followOnce       sync.Once
	followKick       chan struct{}
	publicationOnce  sync.Once
	publicationStore *publication.Store
	shares           map[string]shareEntry // participation index, keyed by share ID
	shareFault       string                // why the participation index is unusable
	sessionFile      string
	// Local sign-in (ADR 0041): the relying party, the record of local
	// people and their passkeys, and the WebAuthn ceremonies in progress.
	passkeys         *webauthn.WebAuthn
	localFile        string
	localEstablished bool
	people           map[string]localPerson
	ceremonies       map[string]ceremony
	// redeeming counts, per subject, the grant redemptions the broker has
	// been sent and not yet answered; nothing settles such a subject.
	redeeming               map[string]int
	adminFile               string
	adminEstablished        bool
	settings                serverSettings
	keys                    *sitekeys.Manager
	siteKeyScopeProbe       func(context.Context, string) bool
	signInClientIP          clientip.Resolver
	admission               map[netip.Addr]*admission
	unmatchedLog            admission // process-wide budget; never keyed by request input
	unmatchedAudit          admission // separate from the troubleshooting log budget
	auditLinkMinute         int64
	auditLinkCounts         map[string]uint8
	accessLog               admission // bound anonymous Access denials independently
	clientDiagnosticLog     admission
	snapshotDial            func(context.Context, string) (net.Conn, error)
	snapshotPeerUID         func(*net.UnixConn) int
	multiplayer             bool // configured; the shared_conversations rule applies
	access                  *accessVerifier
	resourcesFixture        ServerResourcesFixture
	historyFixture          ServerResourcesHistoryFixture
	accountResourcesFixture AccountResourcesFixture
	resourcesProcRoot       string
	resourcesHistoryPath    string
	resourcesClock          serverResourcesClock
	resources               *serverResourcesSampler
	resourcesOnce           sync.Once
	census                  *serverCensus
	censusRoleEpoch         uint64 // changed under mu when administrators or denial change
}
type admission struct {
	tokens float64
	at     time.Time
}

const cookieName = "__Host-agent-host"
const flowCookie = "__Host-agent-host-flow"
const githubOAuthIssuer = "https://github.com/login/oauth"

func NewAuth(cfg OAuthConfig, opts AuthOptions) (*Auth, error) {
	origin, err := url.Parse(cfg.Origin)
	if err != nil || origin.Scheme != "https" || origin.Host == "" || origin.User != nil || origin.Path != "" || origin.RawQuery != "" || origin.Fragment != "" {
		return nil, errors.New("invalid auth origin")
	}
	if (cfg.SignIn == SignInOIDC) != (cfg.OIDC != nil) {
		return nil, errors.New("OIDC configuration required only for oidc sign-in")
	}
	switch cfg.SignIn {
	case "", SignInGitHub:
		callback, err := url.Parse(cfg.CallbackURL)
		if err != nil || callback.Scheme != "https" || callback.Host != origin.Host || callback.Path != "/auth/github/callback" || callback.RawQuery != "" || callback.Fragment != "" || callback.User != nil {
			return nil, errors.New("invalid auth callback")
		}
		if cfg.ClientID == "" || cfg.ClientSecret == "" || opts.Provider == nil {
			return nil, errors.New("auth dependencies missing")
		}
	case SignInLocal, SignInOIDC:
		// A non-GitHub installation has no GitHub OAuth app.
		if cfg.ClientID != "" || cfg.ClientSecret != "" || cfg.CallbackURL != "" || opts.Provider != nil {
			return nil, errors.New("sign-in source takes no GitHub OAuth app")
		}
		// A passkey belongs to a relying party, which is localhost or a DNS
		// name of at least two labels and never an IP address. host check
		// refuses any other site first; this is the gateway's own check.
		if !passkeyHost(origin.Hostname()) {
			return nil, errors.New("local sign-in needs a DNS name")
		}
		if o := cfg.OIDC; o != nil && (o.ClientSecret == "" || len(o.ClientSecret) > 4096 || strings.ContainsAny(o.ClientSecret, "\r\n\x00") || ValidateOIDC(o.Issuer, o.ClientID, o.OrganisationRestricted, o.MigrationEmails) != nil) {
			return nil, errors.New("invalid OIDC configuration")
		}
	default:
		return nil, errors.New("invalid sign-in source")
	}
	if err := ValidatePreferredEmailDomains(cfg.PreferredEmailDomains); err != nil {
		return nil, errors.New("oauth.preferred_email_domains: " + err.Error())
	}
	cfg.PreferredEmailDomains = slices.Clone(cfg.PreferredEmailDomains)
	for i, domain := range cfg.PreferredEmailDomains {
		cfg.PreferredEmailDomains[i] = strings.ToLower(domain)
	}
	if !ValidSessionDays(cfg.SessionIdleDays) || !ValidSessionDays(cfg.SessionAbsoluteDays) {
		return nil, errors.New("session lifetimes must be between 1 and 365 days")
	}
	if opts.Sink == nil {
		return nil, errors.New("auth dependencies missing")
	}
	if cfg.EditorOrigin != "" && !validEditorOrigin(cfg.Origin, cfg.EditorOrigin) {
		return nil, errors.New("invalid editor origin")
	}
	if cfg.ViewOrigin != "" && !validViewOrigin(cfg.Origin, cfg.EditorOrigin, cfg.ViewOrigin) {
		return nil, errors.New("invalid view origin")
	}
	if !ValidViewInternalSharing(cfg.ViewInternalSharing) || cfg.ViewOrigin == "" && (cfg.ViewInternalSharing == "named" || cfg.ViewInternalSharing == "server") {
		return nil, errors.New("invalid internal view sharing policy")
	}
	if cfg.ViewLinkMaxDays < 0 || cfg.ViewLinkMaxDays > viewLinkMaxDays || cfg.ViewLinkMaxDays > 0 && cfg.ViewOrigin == "" {
		return nil, errors.New("invalid view link expiry")
	}
	if cfg.ViewLinkOrigin != "" && (cfg.ViewOrigin == "" || !validViewLinkOrigin(cfg.Origin, cfg.EditorOrigin, cfg.ViewOrigin, cfg.ViewLinkOrigin)) {
		return nil, errors.New("invalid view link origin")
	}
	if cfg.DefaultLanguage != "" && !validLanguage(cfg.DefaultLanguage) {
		return nil, errors.New("invalid default language")
	}
	if len(cfg.Identities) != 0 {
		return nil, errors.New("fixed identity mappings are not supported")
	}
	if opts.Broker == nil {
		return nil, errors.New("broker dependency missing")
	}
	if opts.Now == nil {
		opts.Now = time.Now
	}
	if opts.Random == nil {
		opts.Random = rand.Reader
	}
	if opts.Log == nil {
		opts.Log = CallbackLogger(os.Stderr)
	}
	access, err := newAccessVerifier(cfg.Access, opts.Now)
	if err != nil {
		return nil, err
	}
	signInClientIP, err := clientip.New(cfg.SignInClientIP)
	if err != nil {
		return nil, errors.New("oauth.sign_in_client_ip: " + err.Error())
	}
	a := &Auth{serverReleases: serverrelease.NewCache(opts.ReleaseTransport), messagingFixture: opts.MessagingFixture, microsoft: microsoftSignIns{call: opts.MicrosoftFixture, appsFile: opts.MicrosoftAppsFile}, githubExpiryFile: opts.GitHubExpiryFile, version: opts.Version, commit: opts.Commit, sessionFile: opts.SessionFile, cfg: cfg, multiplayer: opts.Multiplayer, provider: opts.Provider, sink: opts.Sink, broker: opts.Broker, rechecker: opts.AdmissionRechecker, now: opts.Now, random: opts.Random, log: opts.Log, pending: map[string]pending{}, sessions: map[string]session{}, links: map[string]*linkGrant{}, admission: map[netip.Addr]*admission{}, signInClientIP: signInClientIP, snapshotDial: opts.SnapshotDial, snapshotPeerUID: opts.SnapshotPeerUID, access: access, resourcesFixture: opts.ServerResourcesFixture, historyFixture: opts.ServerResourcesHistoryFixture, accountResourcesFixture: opts.AccountResourcesFixture, census: newServerCensus(opts.ServerCensus, opts.ServerCensusSource)}
	a.census.siteFixture = opts.ServerCensusSiteFixture
	a.absoluteTTL = sessionAbsolute
	if cfg.SessionAbsoluteDays != nil {
		a.absoluteTTL = time.Duration(*cfg.SessionAbsoluteDays) * sessionDay
	}
	if cfg.SessionIdleDays != nil {
		a.idleDays = *cfg.SessionIdleDays
	}
	if err := a.loadAdministration(opts.AdminFile); err != nil {
		return nil, err
	}
	a.siteKeyScopeProbe = opts.SiteKeyScopeProbe
	if err := a.loadKeys(opts.SiteKeyFile); err != nil {
		return nil, err
	}
	a.loadViewLinks()
	a.loadShares()
	a.people, a.ceremonies, a.redeeming = map[string]localPerson{}, map[string]ceremony{}, map[string]int{}
	if !a.githubSignIn() {
		if a.passkeys, err = newRelyingParty(origin, cfg.Origin); err != nil {
			return nil, errors.New("invalid passkey relying party")
		}
		if err := a.loadLocalIdentities(opts.LocalFile); err != nil {
			return nil, err
		}
	}
	if o := cfg.OIDC; o != nil {
		a.oidc = newOIDCProvider(*o, cfg.Origin, opts.Now, opts.OIDCHTTPClient)
		a.oidcSource = subject.NewOIDC(o.Issuer, o.ClientID)
		a.oidcMigration = map[string]string{}
		for id, email := range o.MigrationEmails {
			a.oidcMigration[oidcEmail(email)] = id
		}
	}
	if a.loadOIDCIdentities(opts.IdentityFile) != nil {
		// Refuse OIDC, but leave the independent owner recovery path open.
		a.oidcFault = true
		a.log.Warn("sign_in_identity_store", "outcome", "rejected", "reason", "invalid_identity_store")
	}
	a.startAudit(opts.AuditDir)
	if err := a.loadSessions(); err != nil {
		// Unusable state cannot authenticate any cookie. Permit a new OAuth
		// login to replace it, without trusting or copying its old contents.
		a.log.Warn("session_store_discarded", "outcome", "rejected", "reason", "invalid_session_store")
		a.sessions = map[string]session{}
	}
	a.serverResources().syncHistoryCollection()
	return a, nil
}
func (a *Auth) secret() (string, error) {
	b := make([]byte, 32)
	if _, err := io.ReadFull(a.random, b); err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(b), nil
}

// CallbackLogger emits the CLI's JSONL envelope to a caller-owned writer.
// These security diagnostics are always on, independently of --verbose.
func CallbackLogger(w io.Writer) *slog.Logger { return diagnostic.New(w, "gateway") }

// attemptID is independent of OAuth state and of the injectable OAuth random
// source. It is never sent to a browser, provider, broker or untrusted header.
func attemptID() string {
	b := make([]byte, 16)
	if _, err := io.ReadFull(rand.Reader, b); err != nil {
		return "" // Diagnostics must not change the authentication outcome.
	}
	return base64.RawURLEncoding.EncodeToString(b)
}
func (a *Auth) brokerEvent(attempt, operation string, err error, valid bool) BrokerFailure {
	reason := brokerReason(err, valid)
	if operation != "ensure" && operation != "authorize" {
		return reason
	}
	switch reason {
	case BrokerTransport, BrokerStateUnavailable, BrokerDenied, BrokerNameCollision, BrokerDrift, BrokerInvalidReply, BrokerBindingChanged, BrokerUIDsExhausted:
	default:
		reason = BrokerInvalidReply
	}
	fields := []any{"outcome", "rejected", "reason", "broker_denied", "broker_operation", operation, "broker_reason", string(reason)}
	var collision BrokerCollision
	if reason == BrokerNameCollision && errors.As(err, &collision) && collision.Name != "" {
		// The operator's next step, as in the operations guide's section:
		// the existing account is never adopted, so root declares another
		// name for this person in site.json identities.account_names.
		fields = append(fields, "user", collision.Name, "next_step", "declare_identities_account_names")
	}
	if attempt != "" {
		fields = append(fields, "attempt_id", attempt)
	}
	a.log.Info("oauth_callback", fields...)
	return reason
}

// exchangeGrant redeems the callback's code. ExpiresIn is -1 when the
// provider does not say.
func (a *Auth) exchangeGrant(r *http.Request, verifier string) (GitHubGrant, error) {
	code := r.URL.Query().Get("code")
	// Preserve the lightweight Provider seam for synthetic login tests.
	if provider, ok := a.provider.(interface {
		ExchangeGrant(context.Context, string, string) (GitHubGrant, error)
	}); ok {
		return provider.ExchangeGrant(r.Context(), code, verifier)
	}
	g := GitHubGrant{ExpiresIn: -1}
	var e error
	if provider, ok := a.provider.(interface {
		ExchangeProfile(context.Context, string, string) (string, string, string, AccountProfile, error)
	}); ok {
		g.Token, g.ID, g.Login, g.Profile, e = provider.ExchangeProfile(r.Context(), code, verifier)
	} else {
		g.Token, g.ID, g.Login, e = a.provider.Exchange(r.Context(), code, verifier)
	}
	return g, e
}

// exchangeCode is exchangeGrant without the profile.
func (a *Auth) exchangeCode(r *http.Request, verifier string) (string, string, string, error) {
	g, e := a.exchangeGrant(r, verifier)
	return g.Token, g.ID, g.Login, e
}

// revokeUnused revokes the token this login obtained when the daemon answered
// that the person's gh kept another one. The sign-in goes on either way: a
// token left live only counts against GitHub's limit, as before.
func (a *Auth) revokeUnused(attempt, token string) {
	a.revokeToken(attempt, token, "unused_by_native_gh")
}

// revokeToken revokes one token this app obtained and nobody uses; reason
// is a fixed word for the journal.
func (a *Auth) revokeToken(attempt, token, reason string) {
	revoker, ok := a.provider.(TokenRevoker)
	if !ok {
		return
	}
	// A browser that leaves mid-callback must not leave the token live.
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	outcome := "revoked"
	if revoker.RevokeToken(ctx, token) != nil {
		outcome = "failed"
	}
	a.log.Info("github_token_revoke", "outcome", outcome, "reason", reason, "attempt_id", attempt)
}
func (a *Auth) authEvent(attempt, outcome, reason string) {
	// Only these internally chosen literals may enter the structured log.
	if attempt == "" {
		a.log.Info("oauth_callback", "outcome", outcome, "reason", reason)
		return
	}
	a.log.Info("oauth_callback", "outcome", outcome, "reason", reason, "attempt_id", attempt)
}

// callbackShapeReason is diagnostic only. exact() remains the acceptance
// authority; classification runs only after exact has rejected the request.
func (a *Auth) callbackShapeReason(r *http.Request) string {
	if r.URL.Path != "/auth/github/callback" || r.URL.Fragment != "" {
		return "shape_malformed"
	}
	if r.Host != strings.TrimPrefix(a.cfg.Origin, "https://") {
		return "host_mismatch"
	}
	if r.TLS == nil {
		return "tls_missing"
	}
	q, err := url.ParseQuery(r.URL.RawQuery)
	if err != nil {
		return "shape_malformed"
	}
	for _, values := range q {
		if len(values) > 1 {
			return "shape_duplicate_key"
		}
	}
	if len(q["state"]) != 1 || q.Get("state") == "" ||
		(len(q["code"]) == 0 && len(q["error"]) == 0) ||
		(len(q["code"]) == 1 && q.Get("code") == "") ||
		(len(q["error"]) == 1 && q.Get("error") == "") {
		return "shape_missing_or_empty"
	}
	if len(q["iss"]) == 1 && q.Get("iss") != githubOAuthIssuer {
		return "shape_issuer_mismatch"
	}
	return "shape_extra_key"
}
func (a *Auth) routes(mux *http.ServeMux) {
	// An installation whose source is local has no GitHub sign-in: its
	// routes do not exist there, so nothing can start or finish one.
	if a.githubSignIn() {
		mux.HandleFunc("GET /auth/github/start", a.auditedHTTP("sign_in", "start", "github", a.start))
		mux.HandleFunc("GET /auth/github/callback", a.auditedHTTP("sign_in", "callback", "github", a.callback))
	} else {
		a.passkeyRoutes(mux)
	}
	if a.oidc != nil {
		mux.HandleFunc("GET /auth/oidc/start", a.auditedHTTP("sign_in", "start", "oidc", a.oidcStart))
		mux.HandleFunc("GET "+OIDCCallbackPath, a.auditedHTTP("sign_in", "callback", "oidc", a.oidcCallback))
	}
	mux.HandleFunc("GET /auth/session", a.current)
	mux.HandleFunc("POST /auth/profile", a.updateProfile)
	mux.HandleFunc("POST /auth/logout", a.logout)
	mux.HandleFunc("GET /auth/sessions", a.listSessions)
	mux.HandleFunc("POST /auth/sessions/end", a.endSession)
	mux.HandleFunc("GET /auth/link", a.linkStatus)
	mux.HandleFunc("POST /auth/link", a.auditedHTTP("device_link", "mint", "", a.mintLink))
	mux.HandleFunc("POST /auth/link/cancel", a.auditedHTTP("device_link", "cancel", "", a.cancelLink))
	mux.HandleFunc("POST /auth/link/describe", a.describeLink)
	mux.HandleFunc("POST /auth/link/redeem", a.auditedHTTP("device_link", "redeem", "", a.redeemLink))
	mux.HandleFunc("POST "+editorHandoffPath, a.mintEditorHandoff)
	mux.HandleFunc("POST "+viewHandoffPath, a.mintViewHandoff)
}
func (a *Auth) exact(r *http.Request, path string, params ...string) bool {
	if r.URL.Path != path || r.URL.Fragment != "" || r.Host != strings.TrimPrefix(a.cfg.Origin, "https://") || r.TLS == nil {
		return false
	}
	q, err := url.ParseQuery(r.URL.RawQuery)
	if err != nil || len(q) != len(params) {
		return false
	}
	for _, p := range params {
		if len(q[p]) != 1 || q.Get(p) == "" {
			return false
		}
	}
	return true
}

// callbackExact admits the historical two-key shape and the three-key GitHub
// response only when its issuer is exactly the pinned OAuth issuer. Keep the
// generic exact validator strict for all other gateway routes.
func (a *Auth) callbackExact(r *http.Request) bool {
	for _, outcome := range []string{"code", "error"} {
		if a.exact(r, "/auth/github/callback", "state", outcome) ||
			a.exact(r, "/auth/github/callback", "state", outcome, "iss") && r.URL.Query().Get("iss") == githubOAuthIssuer {
			return true
		}
	}
	return false
}
func safe(w http.ResponseWriter, status int, code string) {
	safeWithDetails(w, status, code, nil)
}

func safeWithDetails(w http.ResponseWriter, status int, code string, details map[string]any) {
	diagnostic.Refusal(w, code, details)
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	problem := map[string]any{"code": code, "message": "Request could not be completed", "retryable": false, "correlation_id": "req_00000000"}
	if len(details) > 0 {
		problem["details"] = details
	}
	_ = json.NewEncoder(w).Encode(map[string]any{"schema_version": 1, "error": problem})
}

// Settings return targets are exact paths, not an arbitrary prefix that could
// admit query strings, fragments or traversal into non-UI endpoints.
func settingsUIRoute(path string) bool {
	return uiroutes.IsSettings(path)
}

// uiReturn accepts only known same-origin selection routes; never API/auth/events or external URLs.
// A view's entry address (/n/<secret>) returns to it: the pending flow keeps
// it server-side, so the provider never sees it.
func uiReturn(path string) bool {
	if path == "/" || path == "/workspaces" || settingsUIRoute(path) || path == "/administration" || path == "/server" || path == "/resources" || path == "/shares" || path == "/schedules" {
		return true
	}
	if entry, ok := strings.CutPrefix(path, viewEntryPrefix); ok {
		return validViewLinkToken(entry)
	}
	if id, ok := strings.CutPrefix(path, "/shares?received="); ok {
		return viewAddressIDPattern.MatchString(id)
	}
	if share, ok := strings.CutPrefix(path, "/shared/"); ok {
		return shareIDPattern.MatchString(share)
	}
	if raw, ok := strings.CutPrefix(path, "/offer?"); ok && len(raw) < 4096 && !strings.ContainsAny(raw, "#\r\n") {
		q, err := url.ParseQuery(raw)
		return err == nil && len(q["id"]) == 1 && validAddressItem("", q.Get("id")) && (len(q) == 1 || len(q) == 2 && len(q["path"]) == 1)
	}
	if strings.HasPrefix(path, "/agents/pi:") {
		id := strings.TrimPrefix(path, "/agents/pi:")
		if len(id) != 36 {
			return false
		}
		for _, c := range id {
			if c != '-' && !((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F')) {
				return false
			}
		}
		return true
	}
	if !strings.HasPrefix(path, "/workspaces/") {
		return false
	}
	id := strings.TrimPrefix(path, "/workspaces/")
	if len(id) < 11 || len(id) > 83 || !strings.HasPrefix(id, "ws_") {
		return false
	}
	for _, c := range id[3:] {
		if !((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '_' || c == '-') {
			return false
		}
	}
	return true
}

// allowedExtraScopes are the scopes a reconnect may add to the sign-in's
// own: workflow, for agents that change GitHub Actions workflows. The person
// opts in on Settings › Code hosts; their daemon remembers the choice.
var allowedExtraScopes = []string{"workflow"}

func (a *Auth) start(w http.ResponseWriter, r *http.Request) {
	returnTo := "/workspaces"
	reconnect, intent := "", "none"
	var confirm, confirmKey, confirmID string
	var extra []string
	reconnecting := a.exact(r, "/auth/github/start", "return_to", "reconnect") && r.URL.Query().Get("reconnect") == "1"
	// A reconnect may also ask for one more scope from a fixed list. It only
	// widens what the person themselves approves on GitHub, so the browser
	// may ask; it is honoured under the same guard as the reconnect.
	scoped := a.exact(r, "/auth/github/start", "return_to", "reconnect", "scope") && r.URL.Query().Get("reconnect") == "1" && slices.Contains(allowedExtraScopes, r.URL.Query().Get("scope"))
	if (reconnecting || scoped) && uiReturn(r.URL.Query().Get("return_to")) {
		returnTo = r.URL.Query().Get("return_to")
		// A reconnect replaces gh's working login, so only the person's own
		// page may ask for it: a cross-site navigation carries the Lax
		// session cookie but not a same-origin fetch site. A refused intent
		// is an ordinary sign-in, and asks for no extra scope.
		intent = "reconnect_refused"
		if s, ok := a.authenticated(r); ok && r.Header.Get("Sec-Fetch-Site") == "same-origin" && len(r.Header.Values("Sec-Fetch-Site")) == 1 {
			reconnect, intent = s.identity.Subject, "reconnect"
			if scoped {
				extra, intent = []string{r.URL.Query().Get("scope")}, "reconnect_scope"
			}
		}
	} else if a.exact(r, "/auth/github/start", "return_to", confirmQuery) && r.URL.Query().Get(confirmQuery) == "1" && uiReturn(r.URL.Query().Get("return_to")) {
		returnTo = r.URL.Query().Get("return_to")
		// A confirmation changes no login and never replaces the session,
		// so only the person's own page may start one; any other start is
		// an ordinary sign-in, as a refused reconnect is.
		intent = "confirm_refused"
		if s, ok := a.authenticated(r); ok && s.identity.Provider == providerGitHub && r.Header.Get("Sec-Fetch-Site") == "same-origin" && len(r.Header.Values("Sec-Fetch-Site")) == 1 {
			c, _ := r.Cookie(cookieName)
			confirm, confirmKey, confirmID, intent = s.identity.Subject, a.cookieKey(c.Value), s.id, "confirm"
		}
	} else if a.exact(r, "/auth/github/start", "return_to") && uiReturn(r.URL.Query().Get("return_to")) {
		returnTo = r.URL.Query().Get("return_to")
	} else if !a.exact(r, "/auth/github/start") {
		safe(w, 400, "invalid_request")
		return
	}
	state, e := a.secret()
	if e != nil {
		safe(w, 503, "authentication_required")
		return
	}
	verifier, e := a.secret()
	if e != nil {
		safe(w, 503, "authentication_required")
		return
	}
	browser, e := a.secret()
	if e != nil {
		safe(w, 503, "authentication_required")
		return
	}
	h := sha256.Sum256([]byte(verifier))
	challenge := base64.RawURLEncoding.EncodeToString(h[:])
	client := a.admissionKey(r)
	a.mu.Lock()
	now := a.now()
	if status := a.admit(client, now); status != 0 {
		a.mu.Unlock()
		safe(w, status, "authentication_required")
		return
	}
	for k, v := range a.pending {
		if !now.Before(v.until) {
			delete(a.pending, k)
		}
	}
	if len(a.pending) >= 4096 {
		a.mu.Unlock()
		safe(w, 503, "authentication_required")
		return
	}
	attempt := attemptID()
	a.serial++
	a.pending[state] = pending{verifier: verifier, browser: browser, returnTo: returnTo, attempt: attempt, accessEmail: accessEmail(r), reconnect: reconnect, confirm: confirm, confirmKey: confirmKey, confirmID: confirmID, until: now.Add(5 * time.Minute), serial: a.serial}
	a.mu.Unlock()
	a.authEvent(attempt, "started", intent)
	// return_to may hold a view's entry secret; the provider gets no referrer.
	w.Header().Set("Referrer-Policy", "no-referrer")
	http.SetCookie(w, &http.Cookie{Name: flowCookie, Value: browser, Path: "/", Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode, MaxAge: 300})
	w.Header().Set("Cache-Control", "no-store")
	authorize := a.provider.AuthorizationURL(state, challenge, extra)
	if chooser, ok := a.provider.(AccountChooser); ok && confirm != "" {
		// GitHub shows its account picker, so confirming with another
		// account is a choice the person sees, not the browser's last one.
		authorize = chooser.AuthorizationURLChoosingAccount(state, challenge)
	}
	http.Redirect(w, r, authorize, http.StatusFound)
}

const (
	admissionBurst      = 16
	admissionRefill     = 8.0 // tokens per minute
	admissionMaxClients = 4096
)

func (a *Auth) admissionKey(r *http.Request) netip.Addr {
	client := a.signInClientIP.Addr(r)
	if client.Is6() {
		return netip.PrefixFrom(client, 64).Masked().Addr()
	}
	return client
}

// admit spends one token from the client bucket shared by sign-in starts and
// device-link lookups. Call under mu.
func (a *Auth) admit(client netip.Addr, now time.Time) int {
	bucket := a.admission[client]
	if bucket == nil {
		if len(a.admission) >= admissionMaxClients && !a.evictIdleAdmission(now) {
			return http.StatusServiceUnavailable
		}
		bucket = &admission{tokens: admissionBurst, at: now}
		a.admission[client] = bucket
	}
	tokens := math.Min(admissionBurst, bucket.tokensAt(now))
	if tokens < 1 {
		return http.StatusTooManyRequests
	}
	bucket.tokens = tokens - 1
	bucket.at = now
	return 0
}

func (b admission) tokensAt(now time.Time) float64 {
	return b.tokens + now.Sub(b.at).Minutes()*admissionRefill
}

func (a *Auth) evictIdleAdmission(now time.Time) bool {
	// Only evict a fully replenished bucket: eviction must not award tokens
	// to a client that wouldn't have them otherwise. Scan only at capacity.
	var oldest netip.Addr
	var at time.Time
	found := false
	for client, bucket := range a.admission {
		if (!found || bucket.at.Before(at)) && bucket.tokensAt(now) >= admissionBurst {
			oldest, at, found = client, bucket.at, true
		}
	}
	if found {
		delete(a.admission, oldest)
	}
	return found
}

func (a *Auth) callbackFailure(w http.ResponseWriter, r *http.Request, status int, code string) {
	if ar := requestAudit(r.Context()); ar != nil {
		ar.status, ar.reason = status, code
	}
	// A browser can recover at the login card; API callers retain typed errors.
	// Codes below are fixed internal constants, never provider-controlled strings.
	if r.TLS != nil && r.Host == strings.TrimPrefix(a.cfg.Origin, "https://") && strings.Contains(r.Header.Get("Accept"), "text/html") {
		w.Header().Set("Cache-Control", "no-store")
		http.Redirect(w, r, "/workspaces?auth_error="+code, http.StatusSeeOther)
		return
	}
	safe(w, status, code)
}

// ensureGitHub returns a preferred profile address only from this sign-in's
// successfully recorded verification, never from an earlier observation alone.
func (a *Auth) ensureGitHub(ctx context.Context, attempt, id, login, token string, limit uint64) (BrokerReply, string, error) {
	provider, supported := a.provider.(interface {
		verifiedEmails(context.Context, string) (githubEmailSnapshot, string)
	})
	var snapshot githubEmailSnapshot
	var observed bool
	if supported {
		var failure string
		snapshot, failure = provider.verifiedEmails(ctx, token)
		observed = failure == ""
		if !observed {
			a.log.Info("github_verified_email", "subject", id, "attempt_id", attempt, "outcome", "unavailable", "reason", failure)
		}
	}
	req := BrokerRequest{Operation: "ensure", ID: id, Candidate: login, DefaultLimitBytes: limit}
	var email string
	if observed {
		a.verifiedEmailMu.Lock()
		defer a.verifiedEmailMu.Unlock()
		a.mu.Lock()
		emailChoice, ambiguous := snapshot.preferred(a.oidcIDs.Emails[id], a.cfg.PreferredEmailDomains)
		email = emailChoice
		owner := a.verifiedEmailOwner(email)
		a.mu.Unlock()
		if ambiguous {
			a.log.Info("github_verified_email", "subject", id, "attempt_id", attempt, "outcome", "no_new_address", "reason", "ambiguous_preferred_domain")
		}
		if owner != "" && owner != id {
			// A linked GitHub login still opens its own account. It cannot
			// claim the address or create a fresh account while it conflicts.
			req = BrokerRequest{Operation: "ensure_existing", ID: id}
			email = ""
			a.authEvent(attempt, "degraded", "verified_email_conflict")
		}
	}
	a.mu.Lock()
	if a.oidcFault || a.oidcEstablished && !a.oidcFilePrivate() {
		// An unreadable index must not create another account for an email
		// it may already hold. Existing GitHub identities can still sign in.
		req = BrokerRequest{Operation: "ensure_existing", ID: id}
	}
	a.mu.Unlock()
	ensured, err := a.broker.Exchange(ctx, req)
	var preferredEmail string
	if _, valid := brokerIdentity(id, ensured); err == nil && valid && observed {
		a.mu.Lock()
		stored := a.rememberVerifiedEmail(id, email)
		a.mu.Unlock()
		if stored != nil {
			a.authEvent(attempt, "degraded", "verified_email_store_failed")
		} else if containsEmailDomain(a.cfg.PreferredEmailDomains, email) {
			preferredEmail = email
		}
	}
	return ensured, preferredEmail, err
}

func (a *Auth) callback(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	// Consume the flow before inspecting any provider outcome. No replay even after errors.
	state := r.URL.Query().Get("state")
	a.mu.Lock()
	p, exists := a.pending[state]
	delete(a.pending, state)
	logCallback := exists
	if !exists {
		// Bound unauthenticated journal emission without changing callback handling.
		now := a.now()
		if a.unmatchedLog.at.IsZero() {
			a.unmatchedLog.tokens = 32
		} else {
			a.unmatchedLog.tokens = math.Min(32, a.unmatchedLog.tokens+now.Sub(a.unmatchedLog.at).Seconds())
		}
		logCallback = a.unmatchedLog.tokens >= 1
		if logCallback {
			a.unmatchedLog.tokens--
		}
		a.unmatchedLog.at = now
	}
	a.mu.Unlock()
	http.SetCookie(w, &http.Cookie{Name: flowCookie, Path: "/", Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode, MaxAge: -1})
	c, e := r.Cookie(flowCookie)
	attempt := p.attempt
	if ar := requestAudit(r.Context()); ar != nil {
		ar.attempt = attempt
	}
	if !exists && logCallback {
		attempt = attemptID() // Never derive correlation from untrusted state.
	}
	if !a.callbackExact(r) {
		if logCallback {
			a.authEvent(attempt, "rejected", a.callbackShapeReason(r))
		}
		a.callbackFailure(w, r, 400, "invalid_request")
		return
	}
	if !exists || !a.now().Before(p.until) {
		if logCallback {
			a.authEvent(attempt, "rejected", "flow_missing_or_expired")
		}
		if exists && p.confirm != "" {
			// The page that started it says the confirmation ran out;
			// nothing about the session changed.
			confirmAudit(r, p, confirmOutcomeExpired)
			http.Redirect(w, r, confirmReturn(p.returnTo, confirmOutcomeExpired, ""), http.StatusSeeOther)
			return
		}
		a.callbackFailure(w, r, 403, "authentication_required")
		return
	}
	if e != nil || subtle.ConstantTimeCompare([]byte(c.Value), []byte(p.browser)) != 1 || p.accessEmail != accessEmail(r) {
		a.authEvent(attempt, "rejected", "browser_mismatch")
		a.callbackFailure(w, r, 403, "authentication_required")
		return
	}
	if p.confirm != "" {
		a.confirmCallback(w, r, p)
		return
	}
	if r.URL.Query().Has("error") {
		a.authEvent(attempt, "rejected", "provider_denied")
		a.callbackFailure(w, r, 403, "authentication_required")
		return
	}
	grant, e := a.exchangeGrant(r, p.verifier)
	token, id, login, profile, expires := grant.Token, grant.ID, grant.Login, grant.Profile, grant.ExpiresIn
	if e != nil || token == "" {
		a.authEvent(attempt, "rejected", "exchange_failed")
		a.callbackFailure(w, r, 403, "authentication_required")
		return
	}
	if ar := requestAudit(r.Context()); ar != nil && githubSubject(id) {
		ar.subject = id
	}
	a.recordGitHubExpiry(expires)
	if expires > 0 {
		// The OAuth app hands out expiring tokens. The sign-in goes on, but
		// the token gh receives stops working when it expires; only the app
		// registration can change that (docs/operations.md).
		a.log.Warn("github_token_expiring", "outcome", "degraded", "reason", "oauth_app_expiring_tokens", "expires_in_s", int64(expires/time.Second), "attempt_id", attempt)
	}
	if !githubSubject(id) || login == "" {
		a.authEvent(attempt, "rejected", "identity_denied")
		a.callbackFailure(w, r, 403, "identity_mapping_denied")
		return
	}
	// A finished removal leaves a deny and receipt behind until the
	// gateway settles it; settle before they refuse or shape this sign-in.
	a.settleRemovalOf(r.Context(), id)
	a.mu.Lock()
	revoked := a.subjectClosedLocked(id, p.serial)
	a.mu.Unlock()
	if revoked {
		a.authEvent(attempt, "rejected", "subject_revoked")
		a.callbackFailure(w, r, 403, "authentication_required")
		return
	}
	a.mu.Lock()
	defaultLimit := a.settings.DefaultLimitBytes
	ready := a.administrationHealthy()
	a.mu.Unlock()
	if a.adminFile != "" && !ready {
		a.authEvent(attempt, "rejected", "administration_unavailable")
		a.callbackFailure(w, r, 503, "temporarily_unavailable")
		return
	}
	// Team membership is asked of GitHub with this sign-in's token and told
	// to the broker before ensure, which then decides admission from it.
	teamsUnavailable, teamsRecorded := a.signInTeams(r.Context(), attempt, id, login, token)
	if !teamsRecorded {
		a.callbackFailure(w, r, 503, "temporarily_unavailable")
		return
	}
	// The broker owns the storage mode: under user quotas it refuses to create
	// an account without this default, and without them it sets no limit.
	ensured, preferredEmail, err := a.ensureGitHub(r.Context(), attempt, id, login, token, defaultLimit)
	target, valid := brokerIdentity(id, ensured)
	if err != nil || !valid {
		if a.adminFile != "" && defaultLimit == 0 && errors.Is(err, BrokerInvalidReply) {
			// Installation configuration, not this person's identity.
			a.authEvent(attempt, "rejected", "quota_default_missing")
			a.callbackFailure(w, r, 503, "account_unavailable")
			return
		}
		reason := a.brokerEvent(attempt, "ensure", err, valid)
		if teamsUnavailable && errors.Is(err, BrokerDenied) {
			// Honest about why without naming any team: GitHub did not
			// answer, so membership could not be confirmed.
			a.callbackFailure(w, r, 403, "membership_unavailable")
			return
		}
		status, code := brokerCallbackCode(reason)
		a.callbackFailure(w, r, status, code)
		return
	}
	// Old anonymous flows are identified only after the provider exchange.
	a.mu.Lock()
	revoked = a.subjectClosedLocked(id, p.serial)
	a.mu.Unlock()
	if revoked {
		a.authEvent(attempt, "rejected", "subject_revoked")
		a.callbackFailure(w, r, 403, "authentication_required")
		return
	}
	// An admitted person's iron token works; a restore normally resumed it
	// already, and a root-side re-admission is only noticed here.
	a.resumeIronAtSignIn(r.Context(), id)
	// The token is handed off exactly once. A lost acknowledgement is terminal.
	// Only the login that created the binding carries the site's repository
	// plan and the site AI key, and keeps its record even when the
	// handoff's answer is lost. Nothing is retried: a later login never
	// carries either.
	var delivered error
	var handoff Handoff
	if ensured.Created {
		receipt, keep, use, err := a.deliverFirstLogin(r.Context(), target, id, token)
		delivered, handoff = err, use
		if keep && a.recordReceipt(id, receipt) != nil {
			a.authEvent(attempt, "degraded", "onboarding_record_failed")
		}
	} else if replacing, ok := a.sink.(ReplacingSink); ok && p.reconnect == id {
		// Only a reconnect of the account that started it: signing in to
		// GitHub as someone else there is an ordinary sign-in.
		handoff, delivered = replacing.DeliverReplacing(r.Context(), target, id, token)
	} else {
		handoff, delivered = a.sink.Deliver(r.Context(), target, id, token)
	}
	if delivered != nil {
		a.authEvent(attempt, "rejected", "handoff_failed")
		a.callbackFailure(w, r, 503, "native_adapter_error")
		return
	}
	if handoff == HandoffUnused {
		a.revokeUnused(attempt, token)
	}
	if ensured.Created {
		a.giveFirstLoginServiceKeys(target)
	}
	sid, e := a.secret()
	if e != nil {
		a.authEvent(attempt, "rejected", "session_failed")
		a.callbackFailure(w, r, 503, "authentication_required")
		return
	}
	csrf, e := a.secret()
	if e != nil {
		a.authEvent(attempt, "rejected", "session_failed")
		a.callbackFailure(w, r, 503, "authentication_required")
		return
	}
	publicID, e := a.sessionID()
	if e != nil {
		a.authEvent(attempt, "rejected", "session_failed")
		a.callbackFailure(w, r, 503, "authentication_required")
		return
	}
	// Recheck after handoff. Epoch and immutable binding must still match the
	// ensure response; no session is issued based on stale authorization.
	checked, err := a.broker.Exchange(r.Context(), BrokerRequest{Operation: "authorize", ID: id})
	rebound, valid := brokerIdentity(id, checked)
	if err != nil || !valid || checked.Epoch != ensured.Epoch || checked.Generation < ensured.Generation || rebound != target {
		status, code := brokerCallbackCode(a.brokerEvent(attempt, "authorize", err, valid))
		a.callbackFailure(w, r, status, code)
		return
	}
	a.mu.Lock()
	if a.subjectClosedLocked(id, p.serial) {
		a.mu.Unlock()
		a.authEvent(attempt, "rejected", "subject_revoked")
		a.callbackFailure(w, r, 403, "authentication_required")
		return
	}
	// The broker has just confirmed the binding, so a subject root declared,
	// or an administrator designated, before it existed holds the role from
	// this session's first request. A failed grant leaves the declaration pending for the
	// next sign-in or host apply; it does not refuse the login.
	if a.grantPendingLocked(id) != nil {
		a.authEvent(attempt, "degraded", "administrator_grant_failed")
	}
	// The native handoff ran without mu. Do not copy a proof superseded
	// during handoff, or one an unavailable index could not confirm.
	if preferredEmail != "" && a.oidcIDs.Emails[id] == preferredEmail && !a.oidcFault && (!a.oidcEstablished || a.oidcFilePrivate()) {
		profile.Email = preferredEmail
	}
	now := a.now()
	err = a.changeAuditedSessions(r, "sign_in", func(next map[string]session) {
		for k, v := range next {
			if !now.Before(v.idle) || !now.Before(v.absolute) {
				delete(next, k)
			}
		}
		if old, e := r.Cookie(cookieName); e == nil {
			delete(next, a.cookieKey(old.Value))
		}
		next[a.sessionKey(sid)] = session{identity: target, profile: profile, accessEmail: accessEmail(r), csrf: csrf, idle: newIdleDeadline(now, a.idleDays, now.Add(a.absoluteTTL)), idleDays: a.idleDays, absolute: now.Add(a.absoluteTTL), id: publicID, method: "github", device: deviceLabel(r.UserAgent()), created: now, authAt: now, confirmedAt: now}
	})
	a.mu.Unlock()
	if err != nil {
		a.authEvent(attempt, "rejected", "session_failed")
		a.callbackFailure(w, r, 503, "authentication_required")
		return
	}
	http.SetCookie(w, &http.Cookie{Name: cookieName, Value: sid, Path: "/", Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode, Expires: now.Add(a.absoluteTTL)})
	// The broker-verified route, not the provider login or callback input,
	// is the source of the user attached to a completed login.
	a.log.Info("oauth_callback", "outcome", "accepted", "reason", "none", "attempt_id", attempt, "user", target.Username)
	http.Redirect(w, r, p.returnTo, http.StatusSeeOther)
}
