package integrationapps

import (
	"errors"
	"net/url"
	"path"
	"regexp"
	"strconv"
	"strings"
	"unicode/utf8"
)

const MaxSlackApps = 16

// SlackApp is one non-distributed app. Only the OAuth exchange authority
// should load these registrations; they do not belong in the public
// integrations file or in browser responses.
type SlackApp struct {
	WorkspaceID string
	Label       string
	ClientID    string
	RedirectURI string

	clientSecret string
}

// ClientSecret returns the secret for the server-to-server token exchange.
func (a SlackApp) ClientSecret() string { return a.clientSecret }

// Default diagnostic formatting must not print the secret in the struct.
func (a SlackApp) String() string   { return "SlackApp(" + a.WorkspaceID + ")" }
func (a SlackApp) GoString() string { return a.String() }

var (
	slackWorkspaceID = regexp.MustCompile(`^T[A-Z0-9]{1,63}$`)
	slackClientID    = regexp.MustCompile(`^[0-9]{1,32}\.[0-9]{1,32}$`)
	slackSecret      = regexp.MustCompile(`^[A-Za-z0-9_-]{1,256}$`)
	slackHost        = regexp.MustCompile(`^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$`)
	slackPath        = regexp.MustCompile(`^(/[A-Za-z0-9._-]+)+/?$`)
)

// ValidSlackWorkspaceID admits workspace IDs, not Enterprise organization
// IDs, domains, display names or paths.
func ValidSlackWorkspaceID(s string) bool { return slackWorkspaceID.MatchString(s) }

func validSlackRedirect(s string) bool {
	if len(s) > 512 {
		return false
	}
	u, err := url.Parse(s)
	if err != nil || u.Scheme != "https" || u.User != nil || s != "https://"+u.Host+u.Path ||
		!slackHost.MatchString(u.Hostname()) || len(u.Hostname()) > 253 || !slackPath.MatchString(u.Path) ||
		path.Clean(u.Path) != strings.TrimSuffix(u.Path, "/") {
		return false
	}
	if p := u.Port(); p != "" {
		n, err := strconv.Atoi(p)
		return err == nil && n > 0 && n <= 65535 && strconv.Itoa(n) == p && u.Host == u.Hostname()+":"+p
	}
	return u.Host == u.Hostname()
}

// Valid reports whether the registration still satisfies the loader's rules.
// A consumer can recheck registrations passed by value because their public
// fields are mutable after loading.
func (a SlackApp) Valid() bool {
	return ValidSlackWorkspaceID(a.WorkspaceID) && ValidLabel(a.Label) &&
		slackClientID.MatchString(a.ClientID) && slackSecret.MatchString(a.clientSecret) &&
		validSlackRedirect(a.RedirectURI)
}

// ReadSlackApps decodes a bounded workspace-ID map. A malformed registration
// refuses the Slack file as a whole; errors never include configuration bytes.
func ReadSlackApps(raw []byte) ([]SlackApp, error) {
	invalid := errors.New("invalid Slack app configuration")
	if len(raw) > MaxFile || !utf8.Valid(raw) {
		return nil, invalid
	}
	members, err := Members(raw)
	if err != nil || len(members) > MaxSlackApps {
		return nil, invalid
	}
	out := make([]SlackApp, 0, len(members))
	clients := make(map[string]bool, len(members))
	for _, m := range members {
		f, ok := ReadSection(m.Value)
		app := SlackApp{WorkspaceID: m.Key, Label: f["label"], ClientID: f["client_id"],
			clientSecret: f["client_secret"], RedirectURI: f["redirect_uri"]}
		if !ok || len(f) != 4 || !app.Valid() || clients[app.ClientID] {
			return nil, invalid
		}
		clients[app.ClientID] = true
		out = append(out, app)
	}
	return out, nil
}

// SlackReadScopes returns the exact user scope ceiling for a read grant.
// Write grants must not be added until their execution guard exists.
func SlackReadScopes() []string {
	return []string{
		"search:read.public", "search:read.private", "search:read.im", "search:read.mpim", "search:read.users",
		"channels:history", "groups:history", "im:history", "mpim:history",
		"channels:read", "groups:read", "im:read", "mpim:read", "users:read",
	}
}
