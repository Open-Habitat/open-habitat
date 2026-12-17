package host

import (
	"encoding/json"
	"os"
	"slices"
	"strings"
	"testing"
)

func example(t *testing.T) []byte {
	t.Helper()
	b, e := os.ReadFile("../../site/example.json")
	if e != nil {
		t.Fatal(e)
	}
	return b
}
func TestSiteStrictAndBounded(t *testing.T) {
	b := example(t)
	if _, e := ParseSite(b); e != nil {
		t.Fatal(e)
	}
	for _, bad := range []string{
		strings.Replace(string(b), "example-client", "example-\xff", 1),
		strings.Replace(string(b), `"schema_version": 1`, `"schema_version": 1,"schema_version":1`, 1),
		strings.Replace(string(b), `"uid": 31000`, `"uid": 31000,"uid":31000`, 1),
		strings.Replace(string(b), `"site_id": "example-site"`, `"site_id": "example-site","SENSITIVE_UNKNOWN":"SECRET_SENTINEL"`, 1),
		strings.Replace(string(b), `"core"`, `"core", "core"`, 1),
		strings.Replace(string(b), `"admission": [`, `"admission": null, "secret": [`, 1),
		strings.Replace(string(b), `32015`, `61000`, 1),
		strings.Replace(string(b), `31000`, `32000`, 1),
		strings.Replace(string(b), `10737418240`, `1025`, 1),
		strings.Replace(string(b), `"ext4"`, `"xfs"`, 1),
		strings.Replace(string(b), `/secrets/github`, `/secrets/../github`, 1),
		string(b) + ` {}`,
		strings.Repeat("[", 40) + "0" + strings.Repeat("]", 40),
	} {
		if _, e := ParseSite([]byte(bad)); e == nil {
			t.Fatal("accepted malformed site")
		} else if strings.Contains(e.Error(), "SECRET") || strings.Contains(e.Error(), "SENSITIVE") {
			t.Fatal("secret reflected")
		}
	}
}
func TestSiteCanonicalSetsAndImmutable(t *testing.T) {
	s, e := ParseSite(example(t))
	if e != nil {
		t.Fatal(e)
	}
	s.Identities.Admission = []string{"456", "123"}
	b, _ := json.Marshal(s)
	s, e = ParseSite(b)
	if e != nil || strings.Join(s.Identities.Admission, ",") != "123,456" {
		t.Fatal("not canonical", e)
	}
	before := s.Immutable()
	doubled := s.Storage.DefaultLimit() * 2
	s.Storage.DefaultLimitBytes = &doubled
	s.Profiles = append(s.Profiles, "workflow")
	s.Identities.Admission = []string{}
	if s.Immutable() != before {
		t.Fatal("mutable state treated as migration")
	}
	s.Storage.HomeUUID = "00000000-0000-4000-8000-000000000002"
	if s.Immutable() == before {
		t.Fatal("mount migration hidden")
	}
}

func TestSiteLoginShell(t *testing.T) {
	s, e := ParseSite(example(t))
	if e != nil {
		t.Fatal(e)
	}
	if shell, subjects := s.LoginShellPolicy(); shell != "" || subjects == nil || len(subjects) != 0 {
		t.Fatal("absent login_shell is not the empty declaration", shell, subjects)
	}
	with := func(v string) string {
		return strings.Replace(string(example(t)), `"admission": [`, `"login_shell": `+v+`, "admission": ["777",`, 1)
	}
	s, e = ParseSite([]byte(with(`{"shell": "/bin/bash", "subjects": ["777", "123456"]}`)))
	if e != nil {
		t.Fatal(e)
	}
	if shell, subjects := s.LoginShellPolicy(); shell != "/bin/bash" || strings.Join(subjects, ",") != "123456,777" {
		t.Fatal(shell, subjects)
	}
	for v, path := range map[string]string{
		`{"shell": "/bin/bash", "subjects": ["888"]}`:         "$.identities.login_shell.subjects[0]",
		`{"shell": "/bin/bash", "subjects": []}`:              "$.identities.login_shell.subjects",
		`{"shell": "/usr/sbin/nologin", "subjects": ["777"]}`: "$.identities.login_shell.shell",
		`{"shell": "bash", "subjects": ["777"]}`:              "$.identities.login_shell.shell",
		`{"shell": "/bin/bash", "subjects": ["777", "777"]}`:  "$.identities.login_shell.subjects[1]",
		`{"shell": "/bin/bash"}`:                              "$.identities.login_shell.subjects",
		`{"shell": "/bin/bash", "subjects": ["777"], "x": 1}`: "$.identities.login_shell",
		`null`: "$.identities.login_shell",
	} {
		_, e := ParseSite([]byte(with(v)))
		se, ok := e.(*SiteError)
		if !ok || se.Path != path {
			t.Errorf("%s: want %s, got %v", v, path, e)
		}
	}
}

func TestSiteAccountNames(t *testing.T) {
	s, e := ParseSite(example(t))
	if e != nil {
		t.Fatal(e)
	}
	if names := s.AccountNamesPolicy(); names == nil || len(names) != 0 {
		t.Fatal("absent account_names is not the empty declaration", names)
	}
	with := func(v string) string {
		return strings.Replace(string(example(t)), `"admission": [`, `"account_names": `+v+`, "admission": ["777",`, 1)
	}
	s, e = ParseSite([]byte(with(`{"777": "bob_oh", "123456": "admin"}`)))
	if e != nil {
		t.Fatal(e)
	}
	if names := s.AccountNamesPolicy(); len(names) != 2 || names["777"] != "bob_oh" || names["123456"] != "admin" {
		t.Fatal(names)
	}
	for v, path := range map[string]string{
		`{"888": "bob"}`:                  "$.identities.account_names.888",
		`{"777": "bob", "123456": "bob"}`: "$.identities.account_names.777",
		`{"777": "bob-secrets"}`:          "$.identities.account_names.777",
		`{"777": "Bob"}`:                  "$.identities.account_names.777",
		`{"777": ""}`:                     "$.identities.account_names.777",
		`{"0777": "bob"}`:                 "$.identities.account_names",
		`{"777": "bob", "777": "carol"}`:  "$.identities.account_names.777",
		`{"777": 1}`:                      "$.identities.account_names.777",
		`["bob"]`:                         "$.identities.account_names",
		`null`:                            "$.identities.account_names",
	} {
		_, e := ParseSite([]byte(with(v)))
		se, ok := e.(*SiteError)
		if !ok || se.Path != path {
			t.Errorf("%s: want %s, got %v", v, path, e)
		}
	}
}

// Root's lists of people take a local subject (ADR 0041) beside a GitHub
// id; an account name is declared for a GitHub person only.
func TestSiteListsCarryLocalSubjects(t *testing.T) {
	const local = "local:abcdefghijklmnopqrstuvwxyz"
	with := func(admission, rest string) string {
		return strings.Replace(string(example(t)), `"admission": [`, rest+`"admission": [`+admission, 1)
	}
	s, e := ParseSite([]byte(with(`"`+local+`", "777",`, `"login_shell": {"shell": "/bin/bash", "subjects": ["`+local+`"]}, `)))
	if e != nil {
		t.Fatal(e)
	}
	if !slices.Contains(s.Identities.Admission, local) || !slices.Contains(s.Identities.Admission, "777") {
		t.Fatal(s.Identities.Admission)
	}
	if shell, subjects := s.LoginShellPolicy(); shell != "/bin/bash" || len(subjects) != 1 || subjects[0] != local {
		t.Fatal(shell, subjects)
	}
	administrators := strings.Replace(string(example(t)), `"administrators": [`, `"administrators": ["`+local+`", `, 1)
	if s, e = ParseSite([]byte(administrators)); e != nil || !slices.Contains(s.Identities.Administrators, local) {
		t.Fatal(e, s.Identities.Administrators)
	}
	for input, path := range map[string]string{
		with(`"local:abcdefghijklmnopqrstuvwxy", `, ``):                                       "$.identities.admission[0]",
		with(`"local:ABCDEFGHIJKLMNOPQRSTUVWXYZ", `, ``):                                      "$.identities.admission[0]",
		with(`"github:777", `, ``):                                                            "$.identities.admission[0]",
		with(`"oidc:abcdefghijklmnopqrstuvwxyz", `, ``):                                       "$.identities.admission[0]",
		with(`"`+local+`", "`+local+`", `, ``):                                                "$.identities.admission[1]",
		with(`"777", `, `"login_shell": {"shell": "/bin/bash", "subjects": ["`+local+`"]}, `): "$.identities.login_shell.subjects[0]",
		with(`"`+local+`", `, `"account_names": {"`+local+`": "owner"}, `):                    "$.identities.account_names",
	} {
		_, e := ParseSite([]byte(input))
		se, ok := e.(*SiteError)
		if !ok || se.Path != path {
			t.Errorf("want %s, got %v", path, e)
		}
	}
}

// localExample is the example site as a local installation: the source
// named and no OAuth app.
func localExample(t *testing.T) string {
	t.Helper()
	b := string(example(t))
	for _, line := range []string{
		`    "oauth_callback": "https://habitat.example.org/auth/github/callback",` + "\n",
		`    "oauth_client_id": "example-client",` + "\n",
		`    "oauth_secret_file": "/etc/open-habitat/secrets/github",` + "\n",
	} {
		if !strings.Contains(b, line) {
			t.Fatal("example site changed shape")
		}
		b = strings.Replace(b, line, "", 1)
	}
	return strings.Replace(b, `"listen":`, `"sign_in": "local", "listen":`, 1)
}

// gateway.sign_in (ADR 0041): which fields each source takes and refuses,
// and where a local site may live.
func TestSiteSignInSource(t *testing.T) {
	github, local := string(example(t)), localExample(t)
	named := strings.Replace(github, `"listen":`, `"sign_in": "github", "listen":`, 1)
	const origin = `"origin": "https://habitat.example.org"`
	callback := `"oauth_callback": "https://habitat.example.org/auth/github/callback",`
	client := `"oauth_client_id": "example-client",`
	secret := `"oauth_secret_file": "/etc/open-habitat/secrets/github",`
	tests := []struct{ name, site, old, new, path, rule string }{
		{"source omitted", github, "", "", "", ""},
		{"github named", named, "", "", "", ""},
		{"local", local, "", "", "", ""},
		{"local on a port", local, origin, `"origin": "https://habitat.example.org:8443"`, "", ""},
		{"local on localhost", local, origin, `"origin": "https://localhost:8443"`, "", ""},
		{"local on a numeric first label", local, origin, `"origin": "https://1.example.org"`, "", ""},
		{"local on a name in its ASCII form", local, origin, `"origin": "https://xn--exmple-cua.org"`, "", ""},
		{"github on a name outside ASCII", github, "https://habitat.example.org", "https://ex\u00e4mple.org", "", ""},
		{"github on an address", github, "https://habitat.example.org", "https://192.0.2.1", "", ""},

		{"unknown source", github, `"listen":`, `"sign_in": "saml", "listen":`, "$.gateway.sign_in", "must equal github, local, or oidc when set"},
		{"empty source", github, `"listen":`, `"sign_in": "", "listen":`, "$.gateway.sign_in", "must equal github, local, or oidc when set"},
		{"null source", github, `"listen":`, `"sign_in": null, "listen":`, "$.gateway.sign_in", "require string (not null)"},
		{"source of another type", github, `"listen":`, `"sign_in": true, "listen":`, "$.gateway.sign_in", "require string (not null)"},

		{"source omitted without a callback", github, callback, "", "$.gateway.oauth_callback", "required field is missing"},
		{"source omitted without a client id", github, client, "", "$.gateway.oauth_client_id", "required field is missing"},
		{"source omitted without a secret file", github, secret, "", "$.gateway.oauth_secret_file", "required field is missing"},
		{"github named without a callback", named, callback, "", "$.gateway.oauth_callback", "required field is missing"},
		{"github named without a client id", named, client, "", "$.gateway.oauth_client_id", "required field is missing"},
		{"github named without a secret file", named, secret, "", "$.gateway.oauth_secret_file", "required field is missing"},
		{"github with an empty client id", github, `"example-client"`, `""`, "$.gateway.oauth_client_id", "require 1..256 characters with no surrounding whitespace"},
		{"github with a null client id", github, `"example-client"`, `null`, "$.gateway.oauth_client_id", "require string (not null)"},
		{"github with a foreign callback", github, "habitat.example.org/auth", "other.example.org/auth", "$.gateway.oauth_callback", "must equal gateway.origin + /auth/github/callback"},

		{"local with a callback", local, `"listen":`, callback + ` "listen":`, "$.gateway.oauth_callback", "must be absent when gateway.sign_in is local"},
		{"local with a client id", local, `"listen":`, client + ` "listen":`, "$.gateway.oauth_client_id", "must be absent when gateway.sign_in is local"},
		{"local with a secret file", local, `"listen":`, secret + ` "listen":`, "$.gateway.oauth_secret_file", "must be absent when gateway.sign_in is local"},
		{"local with an empty client id", local, `"listen":`, `"oauth_client_id": "", "listen":`, "$.gateway.oauth_client_id", "must be absent when gateway.sign_in is local"},
		{"local with the whole app", github, `"listen":`, `"sign_in": "local", "listen":`, "$.gateway.oauth_callback", "must be absent when gateway.sign_in is local"},

		{"local on IPv4", local, origin, `"origin": "https://192.0.2.1"`, "$.gateway.origin", ""},
		{"local on IPv4 and a port", local, origin, `"origin": "https://192.0.2.1:8443"`, "$.gateway.origin", ""},
		{"local on IPv6", local, origin, `"origin": "https://[2001:db8::1]"`, "$.gateway.origin", ""},
		{"local on a short address", local, origin, `"origin": "https://127.1"`, "$.gateway.origin", ""},
		{"local on a hexadecimal address", local, origin, `"origin": "https://0x7f.1"`, "$.gateway.origin", ""},
		{"local on a numeric last label", local, origin, `"origin": "https://habitat.example.123"`, "$.gateway.origin", ""},
		{"local on a rooted address", local, origin, `"origin": "https://192.0.2.1."`, "$.gateway.origin", ""},
		{"local on an address with an ideographic full stop", local, origin, `"origin": "https://192.0.2.1\u3002"`, "$.gateway.origin", ""},
		{"local on an address in fullwidth digits", local, origin, `"origin": "https://\uff11\uff19\uff12.\uff10.\uff12.\uff11"`, "$.gateway.origin", ""},
		{"local on a name outside ASCII", local, origin, `"origin": "https://ex\u00e4mple.org"`, "$.gateway.origin", ""},
		{"local on one label", local, origin, `"origin": "https://habitat"`, "$.gateway.origin", ""},
		{"local on a rooted name", local, origin, `"origin": "https://habitat.example.org."`, "$.gateway.origin", ""},
		{"local on a name in capitals", local, origin, `"origin": "https://Habitat.example.org"`, "$.gateway.origin", ""},
		{"local on a label that starts with a hyphen", local, origin, `"origin": "https://-habitat.example.org"`, "$.gateway.origin", ""},
		{"local over plain HTTP", local, origin, `"origin": "http://habitat.example.org"`, "$.gateway.origin", "require HTTPS origin with host and no credentials, path, query or fragment"},
	}
	for _, tt := range tests {
		site := tt.site
		if tt.old != "" {
			if !strings.Contains(site, tt.old) {
				t.Fatalf("%s: fixture lacks %q", tt.name, tt.old)
			}
			site = strings.Replace(site, tt.old, tt.new, -1)
		}
		s, e := ParseSite([]byte(site))
		if tt.path == "" {
			if e != nil {
				t.Errorf("%s: refused: %v", tt.name, e)
			} else if s.LocalSignIn() != (tt.site == local) {
				t.Errorf("%s: LocalSignIn() = %v", tt.name, s.LocalSignIn())
			}
			continue
		}
		se, ok := e.(*SiteError)
		if !ok || se.Path != tt.path || tt.rule != "" && se.Rule != tt.rule || tt.rule == "" && !strings.Contains(se.Rule, "in its ASCII form, not an IP address, when gateway.sign_in is local") {
			t.Errorf("%s: want %s (%s), got %v", tt.name, tt.path, tt.rule, e)
		}
	}
	// A parsed site writes itself back as it was declared: a local one gains
	// no OAuth field and a github one keeps its three.
	for _, site := range []string{github, named, local} {
		s, e := ParseSite([]byte(site))
		if e != nil {
			t.Fatal(e)
		}
		b, _ := json.Marshal(s)
		again, e := ParseSite(b)
		if e != nil || again.LocalSignIn() != s.LocalSignIn() || again.Gateway.OAuthApp() != s.Gateway.OAuthApp() || strings.Contains(string(b), "oauth_") != !s.LocalSignIn() {
			t.Errorf("site did not survive a round trip: %v %s", e, b)
		}
	}
}

// The same table as the gateway's own check has, where it is also held
// against the passkey library.
func TestPasskeyHost(t *testing.T) {
	for host, want := range map[string]bool{
		"habitat.example.org": true, "localhost": true, "xn--exmple-cua.org": true, "1.example.org": true, "a-b.example.org": true, "example.1a": true, "123.example": true,
		// One label names no relying party, except localhost.
		"habitat": false, "": false, ".": false, "example.org.": false, "habitat..example.org": false, ".example.org": false,
		"-habitat.example.org": false, "habitat-.example.org": false, "habitat.example.-org": false,
		"Habitat.example.org": false, "habitat_1.example.org": false, "habitat.example.org:8443": false, "habitat.example.org/": false, "ha bitat.example.org": false,
		"192.0.2.1": false, "2001:db8::1": false, "127.1": false, "0x7f.1": false, "habitat.example.123": false, "192.0.2.1.": false,
		"192.0.2.1\u3002": false, "\uff11\uff19\uff12.\uff10.\uff12.\uff11": false, "ex\u00e4mple.org": false,
		strings.Repeat("a", 63) + ".example.org": true, strings.Repeat("a", 64) + ".example.org": false,
		strings.Repeat("a.", 126) + "a": true, strings.Repeat("a.", 127) + "a": false,
	} {
		if got := passkeyHost(host); got != want {
			t.Errorf("passkeyHost(%q) = %v, want %v", host, got, want)
		}
	}
}

func TestIPHost(t *testing.T) {
	for host, want := range map[string]bool{
		"192.0.2.1": true, "2001:db8::1": true, "::1": true, "127.1": true, "1": true, "0x7f.1": true, "0X7F": true, "0x": true,
		"example.123": true, "192.0.2.1.": true, "habitat.example.org": false, "habitat": false, "localhost": false,
		"1.example.org": false, "192.0.2.1\u3002": true, "\uff11\uff19\uff12.\uff10.\uff12.\uff11": true, "ex\u00e4mple.org": true, "xn--exmple-cua.org": false, "123.example": false, "0xg.example": false, "example.0xg": false, "example.1a": false, "": false, ".": false,
	} {
		if got := ipHost(host); got != want {
			t.Errorf("ipHost(%q) = %v, want %v", host, got, want)
		}
	}
}
