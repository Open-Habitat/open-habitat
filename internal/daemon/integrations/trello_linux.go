//go:build linux

package integrations

const Trello Provider = "trello"
const trelloServer = "open_habitat_trello"
const trelloURL = "https://mcp.trello.com/v1"

// Trello's MCP advertises these scopes in its protected-resource metadata.
// Read asks for no write scope; write adds card, inbox and planner changes
// but not Workspace administration (write:organization:trello).
const trelloReadScopes = "read:me read:account offline_access read:board:trello read:organization:trello read:member:trello read:member.inbox:trello read:member.planner:trello"
const trelloWriteScopes = trelloReadScopes + " write:board:trello write:member.inbox:trello write:member.planner:trello"

// trelloMaxConnections bounds the native names, not Workspaces: whether one
// consent reaches one Workspace or several is Trello's choice at sign-in.
const trelloMaxConnections = 9

func trelloSkill(native *piMCP, env Env, address string) string {
	services, _ := native.checkGrant(env, address)
	return "Trello boards and cards are reached through the Pi MCP server `" + address + "`. Each Trello connection is a sign-in of its own, and Trello's consent screen decided which Workspaces it reaches; the connection's name does not say. Ask the server for the signed-in member and the accessible Workspaces and boards before acting, and when the person has several Trello connections, use the one whose Workspace holds the board. Workspace and board permissions and the organisation's Atlassian MCP policy apply as they do in the browser. " + piMCPGrantSkill + accessSummary(services, map[string]string{"trello": "Trello cards"})
}
