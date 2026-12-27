//go:build linux

package host

import (
	"context"
	"encoding/json"
	"os"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/provision"
	"github.com/open-habitat/open-habitat/internal/siterules"
)

func TestSiteRulesLegacyNormalizationAndBridge(t *testing.T) {
	base, err := ParseSite(example(t))
	if err != nil {
		t.Fatal(err)
	}
	base.Editor = &Editor{OriginTemplate: "https://oh-code-*.example.org"}
	base.Profiles = append(base.Profiles, "editor")
	base.Views = &Views{OriginTemplate: "https://oh-view-*.example.org"}
	// Use syntactically valid wildcard origins under the example app's domain.
	if err := base.Validate(); err != nil {
		t.Fatal(err)
	}
	decls, err := base.ruleDeclarations()
	if err != nil || len(decls.Entries) != 0 {
		t.Fatalf("an omitted setting locked a rule: %+v %v", decls, err)
	}
	value, days, mode := 5, 120, "builtin"
	legacy := base
	legacy.Editor = &Editor{OriginTemplate: base.Editor.OriginTemplate, Extensions: &mode}
	legacy.Views = &Views{OriginTemplate: base.Views.OriginTemplate, LinkMaxDays: &days}
	legacy.ScheduledRuns = &ScheduledRuns{Enabled: false, MaxActive: &value}
	decls, err = legacy.ruleDeclarations()
	if err != nil || len(decls.Entries) != 3 || string(decls.Entries[2].Value) != "0" {
		t.Fatalf("%+v %v", decls, err)
	}
	legacy.ScheduledRuns = &ScheduledRuns{Enabled: true}
	decls, err = legacy.ruleDeclarations()
	if err != nil || string(decls.Entries[2].Value) != "20" {
		t.Fatalf("%+v %v", decls, err)
	}

	parse := func(s Site, rules string) (Site, error) {
		b, _ := json.Marshal(s)
		return ParseSite(append(append(b[:len(b)-1], []byte(`,"rules":`+rules)...), '}'))
	}
	const rules = `{"version":1,"entries":[{"for":"everyone","id":"scheduled_runs","value":0},{"for":"everyone","id":"public_links","value":120},{"for":"everyone","id":"editor.extensions","value":"builtin"}]}`
	site, err := parse(base, rules)
	if err != nil {
		t.Fatal(err)
	}
	if got := siteFactsFile(site); strings.Contains(got, `"scheduled_runs"`) {
		t.Fatal(got)
	}
	if got := string(gatewayConfiguration(site, "")); !strings.Contains(got, `"view_link_max_days":120`) {
		t.Fatal(got)
	}
	if declared, err := site.ruleDeclarations(); err != nil || len(declared.Entries) != 3 || declared.Entries[2].ID != siterules.EditorExtensions || string(declared.Entries[2].Value) != `"builtin"` {
		t.Fatalf("%+v %v", declared, err)
	}
	const disabled = `{"version":1,"entries":[{"for":"everyone","id":"editor","value":false}]}`
	if _, err := parse(base, disabled); err != nil {
		t.Fatalf("editor with profile: %v", err)
	}
	without, err := ParseSite(example(t))
	if err != nil {
		t.Fatal(err)
	}
	if _, err := parse(without, disabled); err == nil {
		t.Fatal("editor rule without profile")
	}
	for _, key := range []struct {
		field string
		add   func(*Site)
	}{
		{"scheduled_runs", func(s *Site) { s.ScheduledRuns = legacy.ScheduledRuns }},
		{"public_links", func(s *Site) { s.Views = legacy.Views }},
		{"editor.extensions", func(s *Site) { s.Editor = legacy.Editor }},
	} {
		dupe := base
		key.add(&dupe)
		if _, err := parse(dupe, rules); err == nil || !strings.Contains(err.Error(), "duplicate declaration for "+key.field) {
			t.Fatalf("%s: %v", key.field, err)
		}
	}
	for _, invalid := range []string{`null`, `{"version":1,"entries":[{"for":"everyone","id":"read_page","value":"off"}]}`, `{"version":1,"entries":[{"for":"everyone","id":"ai.providers","value":["example"]}]}`} {
		if _, err := parse(base, invalid); err == nil {
			t.Fatalf("accepted %s", invalid)
		}
	}
	base.Views = nil
	if _, err := parse(base, rules); err == nil {
		t.Fatal("enabled public links without views")
	}
}

func TestHostPlanProjectsAndBindsSiteRules(t *testing.T) {
	path, src, s := inspectionFixture(t)
	s.ScheduledRuns = &ScheduledRuns{Enabled: false}
	b, _ := json.Marshal(s)
	if err := os.WriteFile(path, b, 0600); err != nil {
		t.Fatal(err)
	}
	var revision uint64 = 10
	src.siteRules = func(d siterules.Declarations) (provision.SiteRulesProjection, error) {
		f, err := siterules.Resolve(d, siterules.EmptyBrowser())
		return provision.SiteRulesProjection{Revision: revision, Entries: f, Unlocks: []siterules.Key{{For: siterules.Everyone, ID: siterules.PublicLinks}}}, err
	}
	a, err := buildPlan(context.Background(), path, src)
	if err != nil || a.SiteRules == nil || a.SiteRules.Revision != 10 || len(a.SiteRules.Unlocks) != 1 {
		t.Fatalf("%+v %v", a.SiteRules, err)
	}
	data, _ := json.Marshal(a)
	if !strings.Contains(string(data), `"id":"scheduled_runs","value":0,"source":"declared"`) {
		t.Fatal(string(data))
	}
	revision++
	bPlan, err := buildPlan(context.Background(), path, src)
	if err != nil || a.PlanID == bPlan.PlanID {
		t.Fatalf("approval ignored changed revision: %v", err)
	}
}

func TestSharedConversationsRuleRequiresConfiguredMultiplayerKey(t *testing.T) {
	base, err := ParseSite(example(t))
	if err != nil {
		t.Fatal(err)
	}
	parse := func(s *Site, rules string) (Site, error) {
		b, _ := json.Marshal(s)
		return ParseSite(append(append(b[:len(b)-1], []byte(`,"rules":`+rules)...), '}'))
	}
	const rule = `{"version":1,"entries":[{"for":"everyone","id":"shared_conversations","value":"off"}]}`
	if _, err := parse(&base, rule); err == nil || !strings.Contains(err.Error(), "shared_conversations requires the configured multiplayer key") {
		t.Fatalf("accepted without the key: %v", err)
	}
	withKey := base
	withKey.Multiplayer = &Multiplayer{Provider: "openai", APIKeyFile: "/etc/open-habitat/multiplayer.key", Models: []string{"gpt-example"}, DefaultModel: "gpt-example"}
	site, err := parse(&withKey, rule)
	if err != nil {
		t.Fatalf("with the key: %v", err)
	}
	decls, err := site.ruleDeclarations()
	if err != nil || len(decls.Entries) != 1 || decls.Entries[0].ID != siterules.SharedConversations || string(decls.Entries[0].Value) != `"off"` {
		t.Fatalf("declaration with the key: %+v %v", decls, err)
	}
}
