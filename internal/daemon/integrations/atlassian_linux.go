//go:build linux

package integrations

const Atlassian Provider = "atlassian"
const atlassianServer = "open_habitat_atlassian"
const atlassianURL = "https://mcp.atlassian.com/v2/mcp"

// atlassianAuthorize is Atlassian's authorization endpoint, which Trello's
// MCP server also signs in through.
const atlassianAuthorize = "https://auth.atlassian.com/authorize"
const atlassianReadScopes = "read:me read:account offline_access read:jira:agent-interface search:jira:agent-interface read:confluence:agent-interface search:confluence:agent-interface"
const atlassianWriteScopes = atlassianReadScopes + " write:jira:agent-interface write:confluence:agent-interface"

func atlassianSkill(native *piMCP, env Env, address string) string {
	services, _ := native.checkGrant(env, address)
	return "Jira issues and Confluence pages are reached through the Pi MCP server `" + atlassianServer + "`. The sign-in decided which Atlassian account and sites it reaches, and nothing here records them: ask the server's identity and accessible-resources tools before choosing a site, since a site named in the conversation may not be one this connection reaches. The organisation's policy and the person's project and page permissions apply as they do in the browser. " + piMCPGrantSkill + accessSummary(services, map[string]string{"jira": "Jira issues", "confluence": "Confluence pages"})
}
