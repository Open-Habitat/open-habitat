package main

import (
	"encoding/json"
	"os"
	"path/filepath"

	"github.com/open-habitat/open-habitat/internal/daemon/integrations"
)

const pinFixtureTenant = "00000000-0000-4000-8000-0000000000aa"
const pinFixtureClient = "00000000-0000-4000-8000-000000000001"
const pinFixtureObject = "00000000-0000-4000-8000-0000000000f1"
const pinFixtureAccount = "person@work.example.test~" + pinFixtureTenant

func microsoftPinFixtureEnabled() bool { return os.Getenv("BROWSER_HOST_MICROSOFT_PIN") == "1" }

// A files-only native registration, with no legacy rclone roots. The lab's
// Graph transcript supplies the pinned adapter protocol; the catalog still
// does real browse/quote, download, publication, observation and stop work.
func seedMicrosoftPinFixture(home, relay string) error {
	cache := filepath.Join(home, ".config/ms-365-mcp-server/open-habitat", pinFixtureAccount)
	pi := filepath.Join(home, ".pi/agent")
	for _, dir := range []string{cache, pi} {
		if err := os.MkdirAll(dir, 0700); err != nil {
			return err
		}
	}
	for _, name := range []string{".token-cache.json", ".selected-account.json", ".cache-key"} {
		if err := os.WriteFile(filepath.Join(cache, name), []byte("synthetic\n"), 0600); err != nil {
			return err
		}
	}
	body, err := json.Marshal(map[string]any{"mcpServers": map[string]any{"ms-files": map[string]any{
		"command": relay,
		"args":    []string{"mcp-relay", "microsoft", "--account", pinFixtureAccount, "--area", "files"},
		"env": map[string]string{
			"MS365_MCP_CLIENT_ID":                pinFixtureClient,
			"MS365_MCP_TENANT_ID":                pinFixtureTenant,
			"MS365_MCP_USE_KEYTAR":               "false",
			"MS365_MCP_TOKEN_CACHE_PATH":         filepath.Join(cache, ".token-cache.json"),
			"MS365_MCP_SELECTED_ACCOUNT_PATH":    filepath.Join(cache, ".selected-account.json"),
			"MS365_MCP_EXPECTED_HOME_ACCOUNT_ID": pinFixtureObject + "." + pinFixtureTenant,
			"OH_MICROSOFT_ALLOWED_SCOPES":        "User.Read Files.ReadWrite.All Sites.ReadWrite.All",
		},
	}}})
	if err != nil {
		return err
	}
	return os.WriteFile(filepath.Join(pi, "mcp.json"), body, 0600)
}

func microsoftPinFixtureConfig(c integrations.Config, repoRoot string) integrations.Config {
	adapter := filepath.Join(repoRoot, "test/fixtures/integrations/microsoft-pin-graph")
	c.Tools["rclone"] = filepath.Join(repoRoot, "test/fixtures/integrations/rclone")
	c.Tools["microsoft-native"] = adapter
	c.Tools["ms-365-mcp-server"] = adapter
	c.Microsoft = &integrations.MicrosoftApp{ClientID: pinFixtureClient, TenantID: pinFixtureTenant}
	c.MicrosoftRead = &integrations.MicrosoftApp{ClientID: "00000000-0000-4000-8000-0000000000bb", TenantID: pinFixtureTenant}
	return c
}
