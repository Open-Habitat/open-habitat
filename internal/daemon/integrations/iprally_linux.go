//go:build linux

package integrations

import "context"

// IPRally is patent search through IPRally's own remote MCP server, signed
// in by Pi with the person's own licensed IPRally account. It is the first
// read-and-search provider on the native Pi MCP path: no level to choose,
// since the server offers no writes and its OAuth scope says nothing about
// access.
const IPRally Provider = "iprally"
const iprallyServer = "open_habitat_iprally"
const iprallyURL = "https://mcp.iprally.com/mcp"

// iprallyAuthorize is the authorization endpoint IPRally's protected-resource
// metadata names (https://login.iprally.com/).
const iprallyAuthorize = "https://login.iprally.com/authorize"

// iprallyScopes is what the server's protected-resource metadata lists:
// offline_access alone, for a refresh token. What the account reaches is
// its IPRally licence and the MCP permission its company grants.
const iprallyScopes = "offline_access"

var iprallyMCP = piMCP{
	provider: IPRally, base: iprallyServer, max: 1, url: iprallyURL,
	authorize: iprallyAuthorize,
	read:      iprallyScopes,
	services:  []string{"patents"},
	// A held access token is a search connection. IPRally's MCP has no
	// writes to the person's IPRally data; sending feedback is the one
	// tool that sends anything, which the skill keeps to the person's ask.
	access: func(string, map[string]bool) Access { return AccessRead },
}

type iprally struct{}

func (*iprally) Provider() Provider                     { return IPRally }
func (*iprally) Login() LoginKind                       { return PastedRedirect }
func (*iprally) Services() []string                     { return iprallyMCP.services }
func (*iprally) Tools() []string                        { return []string{"pi"} }
func (i *iprally) Available(env Env) bool               { return MissingTools(i, env) == nil }
func (*iprally) Accounts(env Env) ([]string, error)     { return iprallyMCP.accounts(env) }
func (*iprally) SignIn(env Env, address string) *SignIn { return iprallyMCP.signIn(env, address) }

// StartLogin connects IPRally, or renews an existing connection: Pi first
// tries the stored refresh token and asks for a browser sign-in only when
// IPRally no longer accepts it.
func (*iprally) StartLogin(ctx context.Context, env Env, address string) (Login, error) {
	return iprallyMCP.startLogin(ctx, env, address, "")
}
func (*iprally) Remove(ctx context.Context, env Env, address string) error {
	return iprallyMCP.remove(ctx, env, address)
}
func (i *iprally) Check(ctx context.Context, env Env, address string) []Service {
	s, _ := i.CheckGrant(ctx, env, address)
	return s
}
func (*iprally) CheckGrant(_ context.Context, env Env, address string) ([]Service, *Grant) {
	return iprallyMCP.checkGrant(env, address)
}

// iprallySkill is what an agent needs to use IPRally well. Tool names are
// IPRally's documented ones; the server's own descriptions and reference
// documentation are newer, so the text defers to them.
const iprallySkill = "Patent and prior-art search is reached through the Pi MCP server `" + iprallyServer + "`, signed in with the person's own IPRally account; their IPRally licence and their company's MCP permission decide what it can do (a Lite licence returns fewer results and fewer Boolean features than Professional).\n\n" +
	"What it is good for: finding patents similar to a described invention or to a given publication (`searchPatents`, ranked by IPRally's AI similarity), structured Boolean searches by assignee, date, jurisdiction, classification or legal status (`booleanSearch`, no ranking), and reading a full document with its bibliography, claims, specification, family and citations (`getPatentDocument`). It also reads, never changes, the person's saved IPRally work: collections, tags, search cases, projects and agent runs (`listSavedItems`, `listSavedItemDocuments`, `getAgentRunReport`). `readIprallyDoc` serves IPRally's own Boolean grammar and search workflows (novelty, invalidity, freedom to operate); read the relevant one before a non-trivial search instead of guessing syntax.\n\n" +
	"How to use it well: describe the invention as a concrete technical text (problem, solution, key features) rather than keywords, and run several searches that vary the description or the seed publication; narrow with Boolean filters for date, jurisdiction or assignee instead of rewording. Results are lean by default (titles, dates, scores); open the documents that matter and compare their claims feature by feature before saying anything is close. Name every publication you rely on by number with IPRally's link, say which searches you ran, and say what you did not cover (time range, jurisdictions, non-patent literature). Requests count against a per-user rate limit: plan searches rather than looping, and when IPRally says the limit is reached, wait and tell the person instead of retrying in a loop.\n\n" +
	"What it is not: results are research input for the person or their patent attorney, never a legal opinion on novelty, validity, infringement or freedom to operate; say so when the person asks for such a conclusion. IPRally does not save the queries sent through MCP, but a description of an unpublished invention is still confidential: send only what the search needs. `sendFeedback` sends a message to IPRally's team; use it only when the person asks you to.\n\n" +
	"When a call answers that the sign-in has expired or is unauthorised, or that MCP access is not enabled, stop using IPRally and tell the person: renewing is Settings → Integrations → IPRally, and MCP access is enabled by their company's IPRally administrator. Do not start a sign-in yourself, and do not reach IPRally another way."

func (i *iprally) Skill(env Env, address string) SkillAccount {
	return SkillAccount{Label: "IPRally", Kinds: []string{"patents"}, Body: iprallySkill}
}
