//go:build linux

package integrations

import (
	"context"
	"strings"
)

// remoteMCP adds catalog and skill metadata to Pi's native connection path.
// This ordered table is the one registration point for remote MCP providers;
// it holds no account state. Copy and grant interpretation stay provider-owned.
type remoteMCP struct {
	piMCP
	label string
	kinds []skillKind
	body  func(native *piMCP, env Env, address string) string
}

type skillKind struct{ id, description string }

var remoteMCPProviders = []remoteMCP{
	{
		piMCP: piMCP{
			provider: Atlassian, base: atlassianServer, max: 1, url: atlassianURL,
			authorize: atlassianAuthorize,
			read:      atlassianReadScopes, write: atlassianWriteScopes, known: atlassianWriteScopes,
			services: []string{"jira", "confluence"},
			access: func(id string, granted map[string]bool) Access {
				if granted["write:"+id+":agent-interface"] {
					return AccessFull
				}
				if granted["read:"+id+":agent-interface"] || granted["search:"+id+":agent-interface"] {
					return AccessRead
				}
				return AccessNone
			},
		},
		label: "Atlassian",
		kinds: []skillKind{{"jira", "Jira issues"}, {"confluence", "Confluence pages"}},
		body:  atlassianSkill,
	},
	{
		piMCP: piMCP{
			provider: Trello, base: trelloServer, max: trelloMaxConnections, url: trelloURL,
			authorize: atlassianAuthorize,
			read:      trelloReadScopes, write: trelloWriteScopes, known: trelloWriteScopes + " write:organization:trello",
			services: []string{"trello"},
			access: func(_ string, granted map[string]bool) Access {
				// Any granted write, even one Habitat did not ask for, rules out
				// calling the connection read-only.
				for s := range granted {
					if strings.HasPrefix(s, "write:") {
						return AccessFull
					}
				}
				if granted["read:board:trello"] {
					return AccessRead
				}
				return AccessNone
			},
		},
		label: "Trello", kinds: []skillKind{{"trello", "Trello cards"}}, body: trelloSkill,
	},
	{
		piMCP: piMCP{
			provider: IPRally, base: iprallyServer, max: 1, url: iprallyURL,
			authorize: iprallyAuthorize, read: iprallyScopes,
			services: []string{"patents"},
			// A held token is a search connection. The scope says nothing about
			// access; the person's licence and company permission decide it.
			access: func(string, map[string]bool) Access { return AccessRead },
		},
		label: "IPRally", kinds: []skillKind{{"patents", "IPRally patent searches"}},
		body: func(*piMCP, Env, string) string { return iprallySkill },
	},
}

func remoteMCPOf(p Provider) *remoteMCP {
	for i := range remoteMCPProviders {
		if remoteMCPProviders[i].provider == p {
			return &remoteMCPProviders[i]
		}
	}
	return nil
}

func catalogProviderOrder() []Provider {
	order := []Provider{Google, Microsoft}
	for i := range remoteMCPProviders {
		order = append(order, remoteMCPProviders[i].provider)
	}
	return append(order, Zoom, IMAP, CalDAV, CardDAV, Dropbox)
}

func personalDataKinds() []skillKind {
	kinds := []skillKind{{"mail", "mail"}, {"calendar", "calendars"}, {"contacts", "contacts"}, {"files", "cloud files"}, {"meetings", "Zoom meetings"}}
	seen := map[string]bool{}
	for _, k := range kinds {
		seen[k.id] = true
	}
	for _, m := range remoteMCPProviders {
		for _, k := range m.kinds {
			if !seen[k.id] {
				kinds = append(kinds, k)
				seen[k.id] = true
			}
		}
	}
	return kinds
}

// Optional interfaces affect request validation, not just presentation. A
// search-only entry must not become a LevelEntry that accepts level requests.
func (m *remoteMCP) entry() Entry {
	if m.write != "" {
		return &remoteMCPLevels{m}
	}
	return m
}

func (m *remoteMCP) Provider() Provider                 { return m.provider }
func (*remoteMCP) Login() LoginKind                     { return PastedRedirect }
func (m *remoteMCP) Services() []string                 { return m.services }
func (*remoteMCP) Tools() []string                      { return []string{"pi"} }
func (m *remoteMCP) Available(env Env) bool             { return MissingTools(m, env) == nil }
func (m *remoteMCP) Accounts(env Env) ([]string, error) { return m.accounts(env) }
func (m *remoteMCP) StartLogin(ctx context.Context, env Env, address string) (Login, error) {
	level := Level("")
	if m.write != "" {
		level = LevelRead
	}
	return m.startLogin(ctx, env, address, level)
}
func (m *remoteMCP) Remove(ctx context.Context, env Env, address string) error {
	return m.remove(ctx, env, address)
}
func (m *remoteMCP) Check(ctx context.Context, env Env, address string) []Service {
	services, _ := m.CheckGrant(ctx, env, address)
	return services
}
func (m *remoteMCP) CheckGrant(_ context.Context, env Env, address string) ([]Service, *Grant) {
	return m.checkGrant(env, address)
}
func (m *remoteMCP) SignIn(env Env, address string) *SignIn { return m.signIn(env, address) }
func (m *remoteMCP) Skill(env Env, address string) SkillAccount {
	var kinds []string
	for _, k := range m.kinds {
		kinds = append(kinds, k.id)
	}
	return SkillAccount{Label: m.label, Kinds: kinds, Body: m.body(&m.piMCP, env, address)}
}

type remoteMCPLevels struct{ *remoteMCP }

func (*remoteMCPLevels) Levels(Env) []LevelOption {
	return []LevelOption{{ID: LevelRead, Available: true}, {ID: LevelFull, Available: true}}
}
func (m *remoteMCPLevels) StartLevelLogin(ctx context.Context, env Env, address string, level Level) (Login, error) {
	return m.startLogin(ctx, env, address, level)
}
func (m *remoteMCPLevels) Level(_ Env, _ string, services []Service) Level { return m.level(services) }
