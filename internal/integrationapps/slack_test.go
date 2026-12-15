package integrationapps

import (
	"encoding/json"
	"fmt"
	"os"
	"slices"
	"strings"
	"testing"
)

func TestReadSlackApps(t *testing.T) {
	const app = `{"label":"Example Workspace","client_id":"12345.67890","client_secret":"synthetic-secret","redirect_uri":"https://connect.example.test/slack/callback"}`
	const single = `{"TEXAMPLE":` + app + `}`
	apps, err := ReadSlackApps([]byte(single))
	if err != nil || len(apps) != 1 || apps[0].WorkspaceID != "TEXAMPLE" || apps[0].ClientSecret() != "synthetic-secret" {
		t.Fatal("valid Slack registration was not read")
	}
	encoded, err := json.Marshal(apps[0])
	if err != nil || strings.Contains(string(encoded), "synthetic-secret") {
		t.Fatal("registration JSON must not contain the app secret")
	}
	if strings.Contains(fmt.Sprintf("%v %+v %#v", apps, apps[0], apps[0]), "synthetic-secret") {
		t.Fatal("diagnostic formatting must not contain the app secret")
	}
	if empty, err := ReadSlackApps([]byte(`{}`)); err != nil || len(empty) != 0 {
		t.Fatal("an empty file must configure no workspaces")
	}
	for name, raw := range map[string]string{
		"array":               `[]`,
		"duplicate workspace": `{"TEXAMPLE":` + app + `,"TEXAMPLE":` + app + `}`,
		"duplicate client":    `{"TEXAMPLE":` + app + `,"TANOTHER":` + app + `}`,
		"enterprise":          strings.Replace(single, "TEXAMPLE", "EEXAMPLE", 1),
		"duplicate field":     strings.Replace(single, `"label":`, `"label":"Other","label":`, 1),
		"missing secret":      strings.Replace(single, `"client_secret":"synthetic-secret",`, "", 1),
		"wrong type":          strings.Replace(single, `"synthetic-secret"`, `null`, 1),
		"unknown field":       strings.Replace(single, `"label":`, `"extra":"ignored","label":`, 1),
		"invalid label":       strings.Replace(single, "Example Workspace", `Example\nWorkspace`, 1),
		"invalid client":      strings.Replace(single, "12345.67890", "without-dot", 1),
		"HTTP":                strings.Replace(single, "https://", "http://", 1),
		"invalid port":        strings.Replace(single, "example.test/", "example.test:65536/", 1),
		"userinfo":            strings.Replace(single, "https://", "https://user@", 1),
		"query":               strings.Replace(single, "/callback", "/callback?dest=example", 1),
		"encoded path":        strings.Replace(single, "/callback", "/%63allback", 1),
		"fragment":            strings.Replace(single, "/callback", "/callback#", 1),
		"untrusted path":      strings.Replace(single, "/callback", "/../callback", 1),
	} {
		t.Run(name, func(t *testing.T) {
			if apps, err := ReadSlackApps([]byte(raw)); len(apps) != 0 || err == nil || strings.Contains(err.Error(), "synthetic-secret") {
				t.Fatal("malformed registration must be refused without exposing its secret")
			}
		})
	}
}

func TestSlackAppsCapacity(t *testing.T) {
	var entries []string
	for i := 0; i <= MaxSlackApps; i++ {
		entries = append(entries, fmt.Sprintf(`"TWORKSPACE%d":{"label":"Example","client_id":"12345.%d","client_secret":"synthetic","redirect_uri":"https://connect.example.test/slack/callback.html"}`, i, i+1))
	}
	last := len(entries) - 1
	parse := func(entries []string) ([]SlackApp, error) {
		return ReadSlackApps([]byte("{" + strings.Join(entries, ",") + "}"))
	}
	if apps, err := parse(entries[:last]); err != nil || len(apps) != MaxSlackApps || apps[1].WorkspaceID != "TWORKSPACE1" {
		t.Fatal("valid workspace map was not accepted in file order")
	}
	if apps, err := parse(entries); len(apps) != 0 || err == nil {
		t.Fatal("over-capacity workspace map was not refused whole")
	}
}

func TestSlackOperatorManifest(t *testing.T) {
	data, err := os.ReadFile("../../docs/slack-app-manifest.json")
	if err != nil {
		t.Fatal(err)
	}
	var manifest struct {
		OAuth struct {
			Redirects []string `json:"redirect_urls"`
			Scopes    struct{ User, Bot []string }
		} `json:"oauth_config"`
		Settings struct {
			MCP        bool `json:"is_mcp_enabled"`
			Rotation   bool `json:"token_rotation_enabled"`
			Enterprise bool `json:"org_deploy_enabled"`
		}
	}
	if err := json.Unmarshal(data, &manifest); err != nil {
		t.Fatal(err)
	}
	if len(manifest.OAuth.Redirects) != 1 || !validSlackRedirect(manifest.OAuth.Redirects[0]) ||
		!slices.Equal(manifest.OAuth.Scopes.User, SlackReadScopes()) || len(manifest.OAuth.Scopes.Bot) != 0 ||
		!manifest.Settings.MCP || manifest.Settings.Rotation || manifest.Settings.Enterprise {
		t.Fatal("manifest does not match the supported workspace user grant")
	}
}
