//go:build linux

package integrations

import (
	"slices"
	"strings"
	"testing"
)

// Provider fixtures exercise the shipped entries, not separately constructed
// adapters that could pass while Production registered something else.
var (
	atlassianEntry = remoteMCPOf(Atlassian).entry().(*remoteMCPLevels)
	trelloEntry    = remoteMCPOf(Trello).entry().(*remoteMCPLevels)
	iprallyEntry   = remoteMCPOf(IPRally)
	atlassianMCP   = piMCPOf(Atlassian)
	trelloMCP      = piMCPOf(Trello)
	iprallyMCP     = piMCPOf(IPRally)
)

func TestRemoteMCPEntryDrivesDerivedLists(t *testing.T) {
	original := remoteMCPProviders
	t.Cleanup(func() { remoteMCPProviders = original })
	remoteMCPProviders = append(slices.Clone(original), remoteMCP{
		piMCP: piMCP{provider: "synthetic", base: "open_habitat_synthetic", max: 3, services: []string{"records"}},
		label: "Synthetic", kinds: []skillKind{{"records", "synthetic records"}},
		body: func(*piMCP, Env, string) string { return "Synthetic copy." },
	})
	if !slices.Contains(catalogProviderOrder(), Provider("synthetic")) {
		t.Fatal("entry missing from provider order")
	}
	if piMCPOf("synthetic") == nil || !validCatalogAddress("synthetic", "open_habitat_synthetic_3") || validCatalogAddress("synthetic", "open_habitat_synthetic_4") {
		t.Fatal("entry's native names not used by validation")
	}
	for _, e := range Production() {
		if e.Provider() != "synthetic" {
			continue
		}
		account := e.Skill(Env{}, "open_habitat_synthetic")
		if account.Label != "Synthetic" || account.Body != "Synthetic copy." || !slices.Equal(account.Kinds, []string{"records"}) {
			t.Fatal(account)
		}
		if !strings.Contains(string(renderSkill([]SkillAccount{account})), "own synthetic records across") {
			t.Fatal("entry's kind missing from skill description")
		}
		return
	}
	t.Fatal("entry missing from production")
}

func TestRemoteMCPRegistration(t *testing.T) {
	seen := map[Provider]bool{}
	for i := range remoteMCPProviders {
		m := &remoteMCPProviders[i]
		if seen[m.provider] {
			t.Fatalf("duplicate provider %s", m.provider)
		}
		seen[m.provider] = true
		count := 0
		for _, e := range Production() {
			if e.Provider() != m.provider {
				continue
			}
			count++
			_, levels := e.(LevelEntry)
			if levels != (m.write != "") {
				t.Fatalf("%s level interface does not match its levels", m.provider)
			}
		}
		if count != 1 || !slices.Contains(providerOrder, m.provider) {
			t.Fatalf("%s not registered exactly once", m.provider)
		}
		if piMCPOf(m.provider) != &m.piMCP {
			t.Fatalf("%s native lookup differs from its entry", m.provider)
		}
		for _, name := range []string{m.base, m.base + "_2", m.base + "_9", m.base + "_10", m.base + "_02", m.base + "_1", "person@example.test"} {
			want := name == m.base || (m.max == 9 && (name == m.base+"_2" || name == m.base+"_9"))
			if got := validCatalogAddress(m.provider, name); got != want {
				t.Errorf("%s address %s: %v, want %v", m.provider, name, got, want)
			}
		}
		for _, k := range m.kinds {
			if k.description == "" || !slices.Contains(m.services, k.id) {
				t.Fatalf("%s has incomplete kind %q", m.provider, k.id)
			}
		}
	}
	if piMCPOf(Google) != nil || piMCPOf("unknown") != nil {
		t.Fatal("non-remote provider acquired Pi MCP identity")
	}
}
