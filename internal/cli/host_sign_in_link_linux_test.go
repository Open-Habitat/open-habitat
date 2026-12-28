//go:build linux

package cli

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/host"
	"github.com/open-habitat/open-habitat/internal/provision"
)

const linkSecret = "c2VjcmV0LXNlY3JldC1zZWNyZXQtc2VjcmV0LXNlY3I"

// linkHost replaces what `host sign-in-link` reaches on the host and
// records what the command asked of it.
type linkHost struct {
	grant    provision.SignInGrant
	mintErr  error
	siteErr  error
	source   string
	euid     int
	invoker  string
	recordOK bool

	sitePath  string
	suggested string
	person    string
	mints     int
	previews  int
	journal   [][]byte
}

func (l *linkHost) install(t *testing.T) {
	t.Helper()
	old := signInLink
	t.Cleanup(func() { signInLink = old })
	signInLink = signInLinkHost{
		euid: func() int { return l.euid },
		site: func(path string) (string, string, error) {
			l.sitePath = path
			return "https://habitat.example.org", l.source, l.siteErr
		},
		preview: func(_ context.Context, suggested, person string) (provision.SignInGrant, error) {
			l.previews++
			l.suggested, l.person = suggested, person
			g := l.grant
			g.Secret = ""
			return g, l.mintErr
		},
		mint: func(_ context.Context, suggested, person string) (provision.SignInGrant, error) {
			l.mints++
			l.suggested, l.person = suggested, person
			return l.grant, l.mintErr
		},
		invoker: func() string { return l.invoker },
		record: func(line []byte) error {
			l.journal = append(l.journal, append([]byte{}, line...))
			if !l.recordOK {
				return errors.New("no journal")
			}
			return nil
		},
	}
}

func setupLinkHost() *linkHost {
	return &linkHost{source: host.SignInLocal, recordOK: true, invoker: "admin", grant: provision.SignInGrant{Kind: provision.GrantSetup, Secret: linkSecret, Created: "2026-12-04T09:00:00Z", Expires: "2026-12-04T09:30:00Z", Suggested: "admin"}}
}

type linkResult struct {
	SchemaVersion int `json:"schema_version"`
	Data          struct {
		Kind             string `json:"kind"`
		Link             string `json:"link"`
		ExpiresAt        string `json:"expires_at"`
		ValidMinutes     int    `json:"valid_minutes"`
		SingleUse        bool   `json:"single_use"`
		Replaced         bool   `json:"replaced_earlier_link"`
		Account          string `json:"account"`
		SuggestedAccount string `json:"suggested_account"`
		DryRun           bool   `json:"dry_run"`
		WouldReplace     *bool  `json:"would_replace_earlier_link"`
	} `json:"data"`
	Warnings []struct {
		Code    string `json:"code"`
		Message string `json:"message"`
		Fix     string `json:"fix_suggestion"`
	} `json:"warnings"`
	Error struct {
		Code    string `json:"code"`
		Message string `json:"message"`
	} `json:"error"`
}

func runLink(t *testing.T, args ...string) (int, linkResult, string, string) {
	t.Helper()
	var out, errOut bytes.Buffer
	code := Run(append([]string{"host", "sign-in-link"}, args...), &out, &errOut)
	var r linkResult
	raw := out.Bytes()
	if code != 0 {
		raw = errOut.Bytes()
	}
	if slicesContains(args, "--json") {
		if e := json.Unmarshal(raw, &r); e != nil {
			t.Fatalf("not JSON (exit %d): %q %q", code, out.String(), errOut.String())
		}
	}
	return code, r, out.String(), errOut.String()
}

func slicesContains(a []string, s string) bool {
	for _, x := range a {
		if x == s {
			return true
		}
	}
	return false
}

func TestHostSignInLinkSetup(t *testing.T) {
	l := setupLinkHost()
	l.install(t)
	code, r, out, errOut := runLink(t, "--json")
	if code != 0 || errOut != "" {
		t.Fatalf("exit %d: %s %s", code, out, errOut)
	}
	d := r.Data
	if r.SchemaVersion != schemaVersion || d.Kind != "setup" || d.Link != "https://habitat.example.org/setup#"+linkSecret || d.ExpiresAt != "2026-12-04T09:30:00Z" || d.ValidMinutes != 30 || !d.SingleUse || d.Replaced || d.Account != "" || d.SuggestedAccount != "admin" || d.DryRun {
		t.Fatalf("data: %+v", d)
	}
	// The secret is in the fragment, which reaches no proxy or access log.
	if strings.Count(out, linkSecret) != 1 || !strings.Contains(d.Link, "#") || strings.Contains(strings.SplitN(d.Link, "#", 2)[0], linkSecret) {
		t.Fatalf("link: %s", d.Link)
	}
	if len(r.Warnings) != 1 || r.Warnings[0].Code != "link_is_a_credential" || !strings.Contains(r.Warnings[0].Message, "first") || r.Warnings[0].Fix == "" {
		t.Fatalf("warnings: %+v", r.Warnings)
	}
	if l.mints != 1 || l.previews != 0 || l.suggested != "admin" || l.sitePath != "/etc/open-habitat/site.json" {
		t.Fatalf("host calls: %+v", l)
	}
	// The journal records that a link was made, never the link.
	if len(l.journal) != 1 {
		t.Fatalf("journal: %q", l.journal)
	}
	var record map[string]any
	if json.Unmarshal(l.journal[0], &record) != nil || record["event"] != "sign_in_link" || record["outcome"] != "minted" || record["grant"] != "setup" || record["replaced"] != false || record["component"] != "host" || record["expires"] != "2026-12-04T09:30:00Z" {
		t.Fatalf("journal record: %s", l.journal[0])
	}
	if bytes.Contains(l.journal[0], []byte(linkSecret)) || bytes.Contains(l.journal[0], []byte("habitat.example.org")) {
		t.Fatalf("the journal carries the link: %s", l.journal[0])
	}
}

func TestHostSignInLinkRecoveryNamesItsAccount(t *testing.T) {
	l := setupLinkHost()
	l.grant = provision.SignInGrant{Kind: provision.GrantRecovery, Secret: linkSecret, Created: "2026-12-04T09:00:00Z", Expires: "2026-12-04T09:30:00Z", Subject: "local:abcdefghijklmnopqrstuvwxyz", Account: "owner", Replaced: true}
	l.install(t)
	code, r, out, _ := runLink(t, "--site", "/srv/site.json", "--json")
	if code != 0 || r.Data.Kind != "recovery" || r.Data.Account != "owner" || !r.Data.Replaced || r.Data.SuggestedAccount != "" || r.Data.Link != "https://habitat.example.org/setup#"+linkSecret {
		t.Fatalf("exit %d: %+v", code, r.Data)
	}
	if l.sitePath != "/srv/site.json" {
		t.Fatalf("site: %s", l.sitePath)
	}
	// The subject is the gateway's and the broker's word for the person,
	// never shown.
	if strings.Contains(out, "local:") {
		t.Fatalf("output carries the subject: %s", out)
	}
	var record map[string]any
	if len(l.journal) != 1 || json.Unmarshal(l.journal[0], &record) != nil || record["grant"] != "recovery" || record["user"] != "owner" || record["replaced"] != true {
		t.Fatalf("journal: %q", l.journal)
	}
	// Text output is the same result; the warning goes to stderr.
	l.journal = nil
	code, _, out, errOut := runLink(t)
	if code != 0 || !strings.Contains(out, `"link": "https://habitat.example.org/setup#`+linkSecret+`"`) || !strings.Contains(out, `"account": "owner"`) || !strings.Contains(errOut, "warning: whoever opens this link first gets the account.") {
		t.Fatalf("text: %s / %s", out, errOut)
	}
}

func TestHostSignInLinkInvitedPerson(t *testing.T) {
	l := setupLinkHost()
	l.grant = provision.SignInGrant{Kind: provision.GrantRecovery, Secret: linkSecret, Account: "example-guest", Replaced: true}
	l.install(t)
	code, preview, out, _ := runLink(t, "--person", "example-guest", "--dry-run", "--json")
	if code != 0 || !preview.Data.DryRun || preview.Data.Account != "example-guest" || preview.Data.WouldReplace == nil || !*preview.Data.WouldReplace || l.person != "example-guest" || l.mints != 0 || len(l.journal) != 0 || strings.Contains(out, linkSecret) {
		t.Fatalf("named preview: %d %s", code, out)
	}
	code, minted, out, errOut := runLink(t, "--person", "example-guest", "--json")
	if code != 0 || errOut != "" || minted.Data.Account != "example-guest" || l.person != "example-guest" || !minted.Data.Replaced || strings.Count(out, linkSecret) != 1 || len(minted.Warnings) != 1 || !strings.Contains(minted.Warnings[0].Fix, "--person example-guest") {
		t.Fatalf("named mint: %d %s %s", code, out, errOut)
	}
	var record map[string]any
	if len(l.journal) != 1 || json.Unmarshal(l.journal[0], &record) != nil || record["user"] != "example-guest" || record["grant"] != "recovery" || record["outcome"] != "minted" || bytes.Contains(l.journal[0], []byte(linkSecret)) {
		t.Fatalf("journal record: %q", l.journal)
	}
}

func TestHostSignInLinkNamedRefusals(t *testing.T) {
	for _, tc := range []struct {
		err        error
		code, hint string
	}{
		{provision.ErrRecoveryPersonNotFound, "recovery_account_not_found", "Linux account"},
		{provision.ErrRecoveryPersonNotLocal, "recovery_account_not_local", "provider"},
		{provision.ErrRecoveryPersonSuspended, "recovery_account_suspended", "restore"},
		{provision.ErrRecoveryPersonRemoving, "recovery_account_removing", "cancel"},
		{provision.ErrRecoveryPersonDrift, "recovery_account_binding_drift", "host check"},
	} {
		t.Run(tc.code, func(t *testing.T) {
			l := setupLinkHost()
			l.mintErr = tc.err
			l.install(t)
			code, r, out, errOut := runLink(t, "--person", "example-guest", "--json")
			if code != 1 || r.Error.Code != tc.code || !strings.Contains(r.Error.Message, tc.hint) || out != "" || strings.Contains(errOut, linkSecret) || len(l.journal) != 0 || l.mints != 1 {
				t.Fatalf("exit %d: %s %s", code, out, errOut)
			}
		})
	}
}

func TestHostSignInLinkDryRunWritesNothing(t *testing.T) {
	l := setupLinkHost()
	l.grant.Replaced = true
	l.install(t)
	code, r, out, errOut := runLink(t, "--dry-run", "--json")
	if code != 0 || errOut != "" {
		t.Fatalf("exit %d: %s %s", code, out, errOut)
	}
	if !r.Data.DryRun || r.Data.Kind != "setup" || r.Data.Link != "" || r.Data.SuggestedAccount != "admin" || r.Data.WouldReplace == nil || !*r.Data.WouldReplace || r.Data.ValidMinutes != 30 || len(r.Warnings) != 0 {
		t.Fatalf("data: %+v %+v", r.Data, r.Warnings)
	}
	if l.mints != 0 || l.previews != 1 || len(l.journal) != 0 || strings.Contains(out, linkSecret) {
		t.Fatalf("a dry run minted or recorded: %+v", l)
	}
}

func TestHostSignInLinkRefusals(t *testing.T) {
	for _, tt := range []struct {
		name   string
		change func(*linkHost)
		args   []string
		exit   int
		code   string
	}{
		{"not root", func(l *linkHost) { l.euid = 1000 }, nil, 2, "permission_denied"},
		{"not root, named", func(l *linkHost) { l.euid = 1000 }, []string{"--person", "example-guest"}, 2, "permission_denied"},
		{"github installation", func(l *linkHost) { l.source = host.SignInGitHub }, nil, 1, "sign_in_source_not_local"},
		{"github installation, dry run", func(l *linkHost) { l.source = host.SignInGitHub }, []string{"--dry-run"}, 1, "sign_in_source_not_local"},
		{"OIDC named recovery", func(l *linkHost) { l.source = host.SignInOIDC }, []string{"--person", "example-guest"}, 1, "sign_in_source_not_local"},
		{"invalid site", func(l *linkHost) { l.siteErr = host.ErrSite }, nil, 1, "invalid_site"},
		{"untrusted site file", func(l *linkHost) { l.siteErr = host.ErrTrust }, nil, 1, "unsafe_host_input"},
		{"broker state", func(l *linkHost) { l.mintErr = provision.ErrInvalid }, nil, 2, "broker_state_unavailable"},
		{"broker state, dry run", func(l *linkHost) { l.mintErr = provision.ErrInvalid }, []string{"--dry-run"}, 2, "broker_state_unavailable"},
		{"write failed", func(l *linkHost) { l.mintErr = provision.ErrGrantWrite }, nil, 2, "sign_in_link_uncertain"},
		{"owner drift", func(l *linkHost) { l.mintErr = provision.ErrGrantOwnerDrift }, nil, 1, "owner_binding_drift"},
		{"unknown flag", nil, []string{"--account", "owner"}, 1, "invalid_arguments"},
		{"missing person value", nil, []string{"--person"}, 1, "invalid_arguments"},
		{"invalid person value", nil, []string{"--person", " Example User "}, 1, "invalid_arguments"},
		{"duplicate person", nil, []string{"--person", "owner", "--person", "guest"}, 1, "invalid_arguments"},
		{"positional", nil, []string{"owner"}, 1, "invalid_arguments"},
		{"relative site", nil, []string{"--site", "site.json"}, 1, "invalid_arguments"},
		{"site twice", nil, []string{"--site", "/a", "--site", "/b"}, 1, "invalid_arguments"},
		{"site without a value", nil, []string{"--site"}, 1, "invalid_arguments"},
		{"dry run twice", nil, []string{"--dry-run", "--dry-run"}, 1, "invalid_arguments"},
	} {
		t.Run(tt.name, func(t *testing.T) {
			l := setupLinkHost()
			if tt.change != nil {
				tt.change(l)
			}
			l.install(t)
			code, r, out, errOut := runLink(t, append(tt.args, "--json")...)
			if code != tt.exit || r.Error.Code != tt.code || out != "" {
				t.Fatalf("exit %d code %q: %s %s", code, r.Error.Code, out, errOut)
			}
			// No refusal prints a link or records one as made, and a
			// refused argument or site reaches no broker state.
			if strings.Contains(errOut, linkSecret) || len(l.journal) != 0 {
				t.Fatalf("refusal leaked or recorded: %s %q", errOut, l.journal)
			}
			if tt.code != "broker_state_unavailable" && tt.code != "owner_binding_drift" && tt.code != "sign_in_link_uncertain" && l.mints+l.previews != 0 {
				t.Fatalf("refusal reached the broker: %+v", l)
			}
		})
	}
}

// A journal that does not take the record never loses the link: the link
// is already made, and the result says the record is missing.
func TestHostSignInLinkJournalUnavailable(t *testing.T) {
	l := setupLinkHost()
	l.recordOK = false
	l.install(t)
	code, r, _, _ := runLink(t, "--json")
	if code != 0 || r.Data.Link == "" || len(r.Warnings) != 2 || r.Warnings[1].Code != "journal_unavailable" {
		t.Fatalf("exit %d: %+v %+v", code, r.Data, r.Warnings)
	}
}

func TestHostSignInLinkHelp(t *testing.T) {
	var out, errOut bytes.Buffer
	if code := Run([]string{"host", "sign-in-link", "--help", "--json"}, &out, &errOut); code != 0 {
		t.Fatalf("exit %d: %s", code, errOut.String())
	}
	for _, want := range []string{"sign-in-link", "--site", "--dry-run", "one use"} {
		if !strings.Contains(out.String(), want) {
			t.Fatalf("help lacks %q: %s", want, out.String())
		}
	}
	if signInLinkCalls := strings.Contains(out.String(), "setup#"); signInLinkCalls {
		t.Fatal("help minted a link")
	}
}
