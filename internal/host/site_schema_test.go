package host

import (
	"encoding/json"
	"maps"
	"os"
	"os/exec"
	"slices"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/contracts"
	"github.com/open-habitat/open-habitat/internal/testpython"
)

// The gate already installs Python jsonschema for contract validation. Exercise
// the shipped schema against the real parser, not a second Go schema model.
func TestSiteSchemaDrift(t *testing.T) {
	var base map[string]any
	if e := json.Unmarshal(example(t), &base); e != nil {
		t.Fatal(e)
	}
	base["gateway"].(map[string]any)["origin"] = "https://habitat.other.test"
	base["gateway"].(map[string]any)["oauth_callback"] = "https://habitat.other.test/auth/github/callback"
	base["gateway"].(map[string]any)["origin_ca_file"] = "/etc/open-habitat/ca.pem"
	base["gateway"].(map[string]any)["sign_in_client_ip"] = map[string]any{"header": "X-Forwarded-For", "trusted_proxies": []any{"192.0.2.1", "2001:db8:1::/64"}}
	base["gateway"].(map[string]any)["session_idle_days"] = 1
	base["gateway"].(map[string]any)["session_absolute_days"] = 365
	base["integrations"] = map[string]any{"browser_setup": false}
	base["identities"].(map[string]any)["login_shell"] = map[string]any{"shell": "/bin/bash", "subjects": []any{"123456"}}
	base["identities"].(map[string]any)["account_names"] = map[string]any{"123456": "admin_oh"}
	base["profiles"] = []any{"core", "editor", "integrations"}
	base["editor"] = map[string]any{"origin_template": "https://oh-code-*.example.org"}
	base["views"] = map[string]any{"origin_template": "https://oh-view-*.example.org", "link_max_days": 90, "link_origin": "https://share.example.net"}
	base["ui"] = map[string]any{"default_language": "en"}
	base["rules"] = map[string]any{"version": 1, "entries": []any{map[string]any{"for": "everyone", "id": "scheduled_runs", "value": 0}}}
	base["multiplayer"] = map[string]any{
		"provider": "anthropic", "api_key_file": "/etc/open-habitat/multiplayer.key",
		"models": []any{"claude-sonnet-4-6"}, "default_model": "claude-sonnet-4-6",
	}
	var cases []json.RawMessage
	add := func(v any) {
		b, e := json.Marshal(v)
		if e != nil {
			t.Fatal(e)
		}
		cases = append(cases, b)
	}
	add(base)
	// At every declared field, check omission, null and wrong JSON types. This
	// catches required/optional drift and Go's permissive scalar/alias decoding.
	var walk func(map[string]any, []string)
	walk = func(obj map[string]any, path []string) {
		for key, v := range obj {
			full := append(append([]string{}, path...), key)
			mutate := func(replacement any, remove bool) {
				b, _ := json.Marshal(base)
				var c map[string]any
				json.Unmarshal(b, &c)
				parent := c
				for _, p := range path {
					parent = parent[p].(map[string]any)
				}
				if remove {
					delete(parent, key)
				} else {
					parent[key] = replacement
				}
				add(c)
			}
			mutate(nil, true)
			mutate(nil, false)
			for _, bad := range []any{false, 0.5, "", []any{}, map[string]any{}} {
				mutate(bad, false)
			}
			if child, ok := v.(map[string]any); ok {
				walk(child, full)
			}
		}
	}
	walk(base, nil)
	// Numeric boundaries plus the exact pilot failure and namespace regressions.
	change := func(path string, v any) {
		b, _ := json.Marshal(base)
		var c map[string]any
		json.Unmarshal(b, &c)
		parts := strings.Split(path, ".")
		parent := c
		for _, p := range parts[:len(parts)-1] {
			parent = parent[p].(map[string]any)
		}
		parent[parts[len(parts)-1]] = v
		add(c)
	}
	change("gateway.sign_in_client_ip.header", "X-Real-IP")
	change("gateway.sign_in_client_ip.trusted_proxies", []any{nil})
	for _, key := range []string{"gateway.session_idle_days", "gateway.session_absolute_days"} {
		for _, v := range []int{0, 1, 365, 366} {
			change(key, v)
		}
	}
	for _, value := range []any{-1, 0, 100, 101, false, "0", nil, []any{}} {
		change("rules.entries", []any{map[string]any{"for": "everyone", "id": "scheduled_runs", "value": value}})
	}
	for _, value := range []any{int64(512 << 20), int64(1 << 30), int64(2 << 30), int64(5 << 30), int64(512<<20) + 1, int64(3 << 30), 0, "536870912"} {
		change("rules.entries", []any{map[string]any{"for": "everyone", "id": "file_offers.max_bytes", "value": value}})
	}
	for id, values := range map[string][]any{
		"read_page":      {true, false, "off", nil},
		"server_browser": {"full", "nosave", "off", "private", false},
	} {
		for _, v := range values {
			change("rules.entries", []any{map[string]any{"for": "everyone", "id": id, "value": v}})
		}
	}
	change("multiplayer.provider", "openai")
	change("multiplayer.provider", "openai-codex")
	team := map[string]string{"provider": "github", "org_id": "700", "org": "example-org", "team_id": "900", "slug": "ops"}
	change("identities.teams", []any{team})
	change("identities.teams", []any{team, team})
	change("identities.teams", []any{nil})
	for key, value := range map[string]string{"provider": "oidc", "org_id": "0700", "team_id": "0", "org": "example--org", "slug": "Not/A/Slug"} {
		bad := maps.Clone(team)
		bad[key] = value
		change("identities.teams", []any{bad})
		delete(bad, key)
		change("identities.teams", []any{bad})
	}
	for _, p := range []string{"gateway.uid", "gateway.gid", "identities.uid_min", "identities.uid_max"} {
		for _, v := range []int{999, 60001} {
			change(p, v)
		}
	}
	for _, v := range []map[string]any{{}, {"123456": "a"}, {"123456": "admin-secrets"}, {"123456": "admin-secrets2"}, {"123456": "Admin"}, {"123456": "1admin"}, {"123456": "a" + strings.Repeat("b", 31)}, {"123456": "a" + strings.Repeat("b", 32)}, {"0123456": "admin"}, {"0": "admin"}, {"123456": "admin\n"}} {
		change("identities.account_names", v)
	}
	for _, v := range []any{1048575, 1048576, 1125899906842624, 1125899906843648, 1048577} {
		change("storage.default_limit_bytes", v)
	}
	// Without user quotas the default limit must be absent, even as zero.
	without := func(limit any) {
		b, _ := json.Marshal(base)
		var c map[string]any
		json.Unmarshal(b, &c)
		st := c["storage"].(map[string]any)
		st["enforce_user_quota"] = false
		delete(st, "default_limit_bytes")
		if limit != nil {
			st["default_limit_bytes"] = limit
		}
		add(c)
	}
	without(nil)
	without(0)
	without(10737418240)
	for _, v := range []string{"https://oh-code-*.example.org", "https://*.example.org", "https://code-{identity}.example.org", "https://code.example.org", "https://code-*.example.org/", "https://code-*.example.org:443", "https://verylongcode-*.example.org", "https://code.*.example.org", "http://code-*.example.org", "https://code-*.example.org?", "https://code-*.example.org\n"} {
		change("editor.origin_template", v)
	}
	for _, v := range []string{"gallery", "builtin", "", "Builtin", "none", "allowlist"} {
		change("editor.extensions", v)
	}
	for _, v := range []string{"https://oh-view-*.example.org", "https://*.example.org", "https://view.example.org", "https://view-*.example.org:443", "https://verylongview-*.example.org", "http://view-*.example.org"} {
		change("views.origin_template", v)
	}
	for _, v := range []int{0, 1, 365, 366, -1} {
		change("views.link_max_days", v)
	}
	for _, v := range []string{"https://share.example.org", "https://s.example.org", "https://share.example.org:443", "https://share.example.org/", "https://*.example.org", "http://share.example.org", "https://share", "https://Share.example.org", "https://-share.example.org"} {
		change("views.link_origin", v)
	}
	for _, v := range []string{"system", "fi", "en", "en-US", "en-GB", "zh-CN", "zh-TW", "ja", "ja-JP", "zh-HK", "en-AU", "sv", "EN", "fi-FI"} {
		change("ui.default_language", v)
	}
	for _, v := range []string{"/bin/bash", "/usr/bin/zsh", "/opt/fish-3.7/bin/fish", "bin/bash", "/bin/bash/", "//bin/bash", "/bin/../bin/bash", "/bin/./bash", "/usr/sbin/nologin", "/sbin/nologin", "/bin/false", "/usr/bin/false", "/bin/nologin.sh", "/bin/ba sh", "/bin/ba:sh", "/bin/bash\n", "/" + strings.Repeat("a", 127), "/" + strings.Repeat("a", 128)} {
		change("identities.login_shell.shell", v)
	}
	for _, v := range [][]any{{}, {"123456", "123456"}, {"0123456"}} {
		change("identities.login_shell.subjects", v)
	}
	for _, v := range [][]any{{"core", "editor"}, {"integrations", "editor"}, {"editor", "integrations", "core"}} {
		change("profiles", v)
	}
	for _, v := range []string{" client", "client ", "client\n", "\u0085client", "client\ufeff", strings.Repeat("é", 200), strings.Repeat("é", 257), strings.Repeat("😀", 256), strings.Repeat("😀", 257)} {
		change("gateway.oauth_client_id", v)
	}
	// A person is a GitHub id's decimal or a local subject (ADR 0041) in
	// every list of people; an account name is declared for a GitHub
	// person only.
	const local = "local:abcdefghijklmnopqrstuvwxyz"
	for _, p := range []string{"identities.admission", "identities.administrators"} {
		for _, v := range []string{local, "local:22222222222222222222222222", "local:abcdefghijklmnopqrstuvwxy", "local:abcdefghijklmnopqrstuvwxyza", "local:ABCDEFGHIJKLMNOPQRSTUVWXYZ", "local:abcdefghijklmnopqrstuvwxy1", "local:abcdefghijklmnopqrstuvwxyz\n", "github:123456", "oidc:abcdefghijklmnopqrstuvwxyz", "abcdefghijklmnopqrstuvwxyz"} {
			change(p, []any{"123456", v})
		}
		change(p, []any{"123456", local, local})
	}
	{
		b, _ := json.Marshal(base["identities"])
		var identities map[string]any
		json.Unmarshal(b, &identities)
		identities["admission"] = []any{"123456", local}
		identities["login_shell"] = map[string]any{"shell": "/bin/bash", "subjects": []any{local}}
		change("identities", identities)
		identities["account_names"] = map[string]any{local: "owner"}
		change("identities", identities)
	}
	// The sign-in source (ADR 0041). A github site, named or not, declares
	// its whole OAuth app; a local site declares none of it.
	for _, v := range []any{"github", "local", "oidc", "Local", "passkey"} {
		change("gateway.sign_in", v)
	}
	oauth := []string{"oauth_callback", "oauth_client_id", "oauth_secret_file"}
	sourced := func(source any, keep ...string) map[string]any {
		b, _ := json.Marshal(base)
		var c map[string]any
		json.Unmarshal(b, &c)
		g := c["gateway"].(map[string]any)
		if source != nil {
			g["sign_in"] = source
		}
		for _, k := range oauth {
			if !slices.Contains(keep, k) {
				delete(g, k)
			}
		}
		return c
	}
	for _, source := range []any{nil, "github", "local"} {
		add(sourced(source))
		add(sourced(source, oauth...))
		for i, k := range oauth {
			add(sourced(source, k))
			add(sourced(source, slices.Delete(slices.Clone(oauth), i, i+1)...))
			c := sourced(source)
			c["gateway"].(map[string]any)[k] = ""
			add(c)
		}
	}
	for _, domains := range []any{
		[]string{"Example.invalid", "xn--bcher-kva.example.invalid"}, []string{}, nil, "example.invalid",
		[]string{""}, []string{"a.test", "a.test"}, []string{"*.example.invalid"},
		[]string{"@example.invalid"}, []string{"bücher.example.invalid"}, []string{"K.example.invalid"},
		[]string{" example.invalid"}, []string{"example.invalid\n"}, []string{"example.invalid."},
		[]string{"-example.invalid"}, []string{"example..invalid"}, []string{strings.Repeat("a", 64) + ".invalid"},
	} {
		change("gateway.preferred_email_domains", domains)
	}
	localStart := len(cases)
	add(sourced("local"))
	oidcStart := len(cases)
	for _, issuer := range []string{"https://issuer.example.org/realm", "https://login.microsoftonline.com/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/v2.0"} {
		c := sourced("oidc")
		c["gateway"].(map[string]any)["oidc"] = map[string]any{"issuer": issuer, "client_id": "synthetic-client", "client_secret_file": "/etc/open-habitat/keys/oidc.secret", "organisation_restricted": true, "migration_emails": map[string]string{"123456": "person@example.org"}}
		c["gateway"].(map[string]any)["preferred_email_domains"] = []string{"Example.org"}
		add(c)
	}
	// Deliberate runtime-only restrictions documented by the schema. Pin the
	// direction as well as the rule so they cannot silently become generic drift.
	runtimeOnlyStart := len(cases)
	for _, raw := range []string{`"uid": 31000.0`, `"uid": 3.1e4`} {
		cases = append(cases, json.RawMessage(strings.Replace(string(example(t)), `"uid": 31000`, raw, 1)))
	}
	change("identities.admission", []any{"18446744073709551616"})
	change("gateway.origin", "https://")
	change("gateway.origin", "https://habitat.other.test/path")
	change("gateway.oauth_callback", "https://different.test/auth/github/callback")
	change("gateway.oauth_secret_file", "/etc/../secret")
	change("identities.uid_max", 37000)
	change("gateway.uid", 32000)
	change("identities.login_shell.subjects", []any{"654321"})
	change("views.origin_template", "https://oh-code-*.example.org")
	change("views.link_origin", "https://habitat.other.test")
	change("views.link_origin", "https://oh-view-x.example.org")
	change("views.link_origin", "https://oh-code-x.example.org")
	change("views.link_origin", "https://127.0.0.1")
	change("identities.account_names", map[string]any{"654321": "admin"})
	// A passkey cannot be made for an address, in any way a browser reads
	// one, nor for a name that is no relying party's; only host check
	// knows that.
	addresses := []string{"https://habitat", "https://habitat.example.org.", "https://Habitat.example.org", "https://192.0.2.1", "https://192.0.2.1:8443", "https://[2001:db8::1]", "https://127.1", "https://0x7f.1", "https://habitat.example.123", "https://192.0.2.1.", "https://192.0.2.1\u3002", "https://\uff11\uff19\uff12.\uff10.\uff12.\uff11"}
	for _, origin := range addresses {
		c := sourced("local")
		c["gateway"].(map[string]any)["origin"] = origin
		add(c)
	}
	change("gateway.preferred_email_domains", []string{"Example.org", "example.ORG"})
	payload, _ := json.Marshal(cases)
	cmd := exec.Command(testpython.Validator(t), "-c", `
import json,sys
from jsonschema import Draft202012Validator
schema=json.load(open('../../site/schema.json'))
Draft202012Validator.check_schema(schema)
v=Draft202012Validator(schema)
print(json.dumps([v.is_valid(c) for c in json.load(sys.stdin)]))
`)
	cmd.Stdin = strings.NewReader(string(payload))
	out, e := cmd.CombinedOutput()
	if e != nil {
		t.Fatalf("schema check (requires CI jsonschema): %v: %s", e, out)
	}
	var accepted []bool
	if e := json.Unmarshal(out, &accepted); e != nil {
		t.Fatal(e, string(out))
	}
	if len(accepted) != len(cases) {
		t.Fatal("schema result count")
	}
	if _, e := ParseSite(cases[localStart]); e != nil || !accepted[localStart] {
		t.Fatalf("a local site without an OAuth app: schema=%v parser=%v", accepted[localStart], e)
	}
	for i := oidcStart; i < runtimeOnlyStart; i++ {
		if _, e := ParseSite(cases[i]); e != nil || !accepted[i] {
			t.Fatalf("valid OIDC site refused: schema=%v parser=%v", accepted[i], e)
		}
	}
	for i, b := range cases {
		_, e := ParseSite(b)
		if i >= runtimeOnlyStart {
			wantPaths := []string{"$.gateway.uid", "$.gateway.uid", "$.identities.admission[0]", "$.gateway.origin", "$.gateway.origin", "$.gateway.oauth_callback", "$.gateway.oauth_secret_file", "$.identities.uid_max", "$.gateway.uid", "$.identities.login_shell.subjects[0]", "$.views.origin_template", "$.views.link_origin", "$.views.link_origin", "$.views.link_origin", "$.views.link_origin", "$.identities.account_names.654321"}
			for range addresses {
				wantPaths = append(wantPaths, "$.gateway.origin")
			}
			wantPaths = append(wantPaths, "$.gateway.preferred_email_domains")
			se, ok := e.(*SiteError)
			if !accepted[i] || !ok || se.Path != wantPaths[i-runtimeOnlyStart] {
				t.Errorf("declared runtime-only boundary changed case %d: schema=%v parser=%v", i, accepted[i], e)
			}
			continue
		}
		// The schema cannot relate login_shell.subjects to admission, so a
		// mutation that empties admission is refused only by the parser.
		if se, ok := e.(*SiteError); ok && accepted[i] && (strings.HasPrefix(se.Path, "$.identities.login_shell.subjects[") || strings.HasPrefix(se.Path, "$.identities.account_names.")) && se.Rule == "must also be listed in identities.admission" {
			continue
		}
		if (e == nil) != accepted[i] {
			t.Errorf("schema/parser drift case %d: schema=%v parser=%v input=%s", i, accepted[i], e, b)
		}
	}
}

func TestSiteErrorPathsAndRedaction(t *testing.T) {
	tests := []struct{ old, new, path string }{
		{`"uid_min": 32000`, `"uid_min": 999`, "$.identities.uid_min"},
		{`"uid": 31000`, `"uid": null`, "$.gateway.uid"},
		{`"uid": 31000`, `"UID": 31000`, "$.gateway"},
		{`"uid": 31000`, `"uid": "SECRET_SENTINEL"`, "$.gateway.uid"},
		{`"uid": 31000`, `"uid": 31000,"uid": 31000`, "$.gateway.uid"},
		{`"site_id": "example-site"`, `"site_id": "example-site","SECRET_KEY":"SECRET_VALUE"`, "$"},
		{`"uid_max": 32015`, `"uid_max": 31000`, "$.identities.uid_max"},
		{`"default_limit_bytes": 10737418240`, `"default_limit_bytes": 1025`, "$.storage.default_limit_bytes"},
	}
	for _, tt := range tests {
		_, e := ParseSite([]byte(strings.Replace(string(example(t)), tt.old, tt.new, 1)))
		se, ok := e.(*SiteError)
		if !ok || se.Path != tt.path || se.Rule == "" || strings.Contains(e.Error(), "SECRET") {
			t.Errorf("expected %s, got %v", tt.path, e)
		}
	}
}

func TestSitePilotWildcard(t *testing.T) {
	s, e := ParseSite(example(t))
	if e != nil {
		t.Fatal(e)
	}
	s.Profiles = append(s.Profiles, "editor")
	s.Editor = &Editor{OriginTemplate: "https://oh-code-*.example.org"}
	if e := s.Validate(); e != nil {
		t.Fatal(e)
	}
	s.Editor.OriginTemplate = "https://oh-code-{identity}.example.org"
	if e := s.Validate(); e == nil || !strings.Contains(e.Error(), "$.editor.origin_template") {
		t.Fatal(e)
	}
}

// The site file's ui.default_language is validated against the contract's
// one list of languages; its published schema must offer the same choices.
func TestSiteSchemaLanguagesMatchContract(t *testing.T) {
	b, e := os.ReadFile("../../site/schema.json")
	if e != nil {
		t.Fatal(e)
	}
	var schema struct {
		Properties struct {
			UI struct {
				Properties struct {
					DefaultLanguage struct {
						Enum []string `json:"enum"`
					} `json:"default_language"`
				} `json:"properties"`
			} `json:"ui"`
		} `json:"properties"`
	}
	if e := json.Unmarshal(b, &schema); e != nil {
		t.Fatal(e)
	}
	if got := schema.Properties.UI.Properties.DefaultLanguage.Enum; !slices.Equal(got, contracts.V1LanguageChoices) {
		t.Fatalf("site schema languages %v, contract %v", got, contracts.V1LanguageChoices)
	}
}
