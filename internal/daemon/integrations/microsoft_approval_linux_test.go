//go:build linux

package integrations

import (
	"net/http"
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/integrationapps"
	"github.com/open-habitat/open-habitat/internal/siterules"
)

func approvalPath(level, tenant, accountType string) string {
	q := url.Values{"level": {level}}
	if tenant != "" {
		q.Set("tenant_id", tenant)
	}
	if accountType != "" {
		q.Set("account_type", accountType)
	}
	return "/agent/v1/integrations/login/approval?" + q.Encode()
}

func TestAgentIntegrationApprovalFacts(t *testing.T) {
	env := microsoftLevelEnv(t)
	c := New(env, []Entry{&microsoft{}}, nil)
	h := c.AgentHandler(allow, "/agent/v1/integrations", "/agent/v1/integrations/accounts", "/agent/v1/integrations/login", "/agent/v1/integrations/gitea", "/agent/v1/integrations/gitlab")

	for _, tc := range []struct {
		level, client, path string
	}{
		{"full", env.Config.Microsoft.ClientID, approvalPath("full", "", "")},
		{"read", env.Config.MicrosoftRead.ClientID, approvalPath("read", strings.ToUpper(testTenant), "")},
	} {
		code, out, raw := call(t, h, "GET", tc.path, "", nil)
		if code != 200 || out["possible"] != true {
			t.Fatalf("%s: %d %s", tc.level, code, raw)
		}
		if out["provider"] != "microsoft" || out["level"] != tc.level || out["client_id"] != tc.client || out["level_name"] == "" || out["allows"] != integrationapps.MicrosoftLevelAbilities[tc.level] || out["unverified"] != integrationapps.MicrosoftUnverified || out["personal_account"] != integrationapps.MicrosoftPersonalAccount {
			t.Fatalf("%s: %v", tc.level, out)
		}
		org := out["organisation"].(map[string]any)
		if org["tenant_id"] != testTenant || org["own"] != true {
			t.Fatalf("organisation: %v", org)
		}
		want := integrationapps.MicrosoftConsentURL(testTenant, tc.client, tc.level)
		if out["consent_url"] != want {
			t.Fatalf("%s link = %v, want %s", tc.level, out["consent_url"], want)
		}
		u, _ := url.Parse(out["consent_url"].(string))
		if u.Query().Get("client_id") != tc.client || !strings.Contains(u.Query().Get("scope"), "User.Read") {
			t.Fatalf("link content: %s", out["consent_url"])
		}
	}

	// An organisation on the allowed list gets the shared application at its
	// own authority, and the command names that organisation.
	shared := sharedEnv(t)
	shared.Config.MicrosoftSharedRead = &MicrosoftApp{ClientID: "00000000-0000-0000-0000-000000000002", TenantID: testTenant}
	sharedC := New(shared, []Entry{&microsoft{}}, nil)
	sharedH := sharedC.AgentHandler(allow, "/agent/v1/integrations", "/agent/v1/integrations/accounts", "/agent/v1/integrations/login", "/agent/v1/integrations/gitea", "/agent/v1/integrations/gitlab")
	code, out, raw := call(t, sharedH, "GET", approvalPath("read", clientOne, ""), "", nil)
	if code != 200 || out["possible"] != true || out["client_id"] != shared.Config.MicrosoftSharedRead.ClientID {
		t.Fatalf("shared: %d %s", code, raw)
	}
	org := out["organisation"].(map[string]any)
	if org["tenant_id"] != clientOne || org["label"] != "Client One" || org["own"] != false {
		t.Fatalf("shared organisation: %v", org)
	}
	if out["consent_url"] != integrationapps.MicrosoftConsentURL(clientOne, shared.Config.MicrosoftSharedRead.ClientID, "read") {
		t.Fatalf("shared link: %v", out["consent_url"])
	}
}

func TestAgentIntegrationApprovalImpossible(t *testing.T) {
	env := microsoftLevelEnv(t)
	c := New(env, []Entry{&microsoft{}}, nil)
	h := c.AgentHandler(allow, "/agent/v1/integrations", "/agent/v1/integrations/accounts", "/agent/v1/integrations/login", "/agent/v1/integrations/gitea", "/agent/v1/integrations/gitlab")

	// A level the site's operator has not registered.
	code, out, raw := call(t, h, "GET", approvalPath("drafts", "", ""), "", nil)
	if code != 200 || out["possible"] != false || out["reason"] != "application_missing" || out["consent_url"] != nil || out["client_id"] != nil || out["message"] == "" {
		t.Fatalf("missing app: %d %s", code, raw)
	}
	// An organisation the server does not serve at that level.
	code, out, raw = call(t, h, "GET", approvalPath("read", clientOne, ""), "", nil)
	if code != 200 || out["possible"] != false || out["reason"] != "application_missing" || out["consent_url"] != nil {
		t.Fatalf("unknown organisation: %d %s", code, raw)
	}

	// A site rule limits the levels the server may use.
	limit := siterules.MicrosoftRead
	env.MicrosoftCeiling = func() siterules.MicrosoftLevel { return limit }
	c = New(env, []Entry{&microsoft{}}, nil)
	h = c.AgentHandler(allow, "/agent/v1/integrations", "/agent/v1/integrations/accounts", "/agent/v1/integrations/login", "/agent/v1/integrations/gitea", "/agent/v1/integrations/gitlab")
	code, out, raw = call(t, h, "GET", approvalPath("full", "", ""), "", nil)
	if code != 200 || out["possible"] != false || out["reason"] != "site_rule" || out["consent_url"] != nil || out["message"] == "" {
		t.Fatalf("site rule: %d %s", code, raw)
	}
	code, out, raw = call(t, h, "GET", approvalPath("read", "", ""), "", nil)
	if code != 200 || out["possible"] != true {
		t.Fatalf("read under rule: %d %s", code, raw)
	}
	limit = siterules.MicrosoftOff
	c = New(env, []Entry{&microsoft{}}, nil)
	h = c.AgentHandler(allow, "/agent/v1/integrations", "/agent/v1/integrations/accounts", "/agent/v1/integrations/login", "/agent/v1/integrations/gitea", "/agent/v1/integrations/gitlab")
	code, out, raw = call(t, h, "GET", approvalPath("read", "", ""), "", nil)
	if code != 200 || out["possible"] != false || out["reason"] != "site_rule" {
		t.Fatalf("site off: %d %s", code, raw)
	}

	// A personal account has no administrator to approve the organisation's
	// app, and no link is produced.
	env = microsoftLevelEnv(t)
	c = New(env, []Entry{&microsoft{}}, nil)
	h = c.AgentHandler(allow, "/agent/v1/integrations", "/agent/v1/integrations/accounts", "/agent/v1/integrations/login", "/agent/v1/integrations/gitea", "/agent/v1/integrations/gitlab")
	code, out, raw = call(t, h, "GET", approvalPath("read", "", "personal"), "", nil)
	if code != 200 || out["possible"] != false || out["reason"] != "personal_account" || out["consent_url"] != nil || out["message"] != integrationapps.MicrosoftPersonalAccount {
		t.Fatalf("personal: %d %s", code, raw)
	}

	// Missing tools make sign-in unavailable rather than inventing a link.
	delete(env.Config.Tools, "ms-365-mcp-server")
	c = New(env, []Entry{&microsoft{}}, nil)
	h = c.AgentHandler(allow, "/agent/v1/integrations", "/agent/v1/integrations/accounts", "/agent/v1/integrations/login", "/agent/v1/integrations/gitea", "/agent/v1/integrations/gitlab")
	code, out, raw = call(t, h, "GET", approvalPath("read", "", ""), "", nil)
	if code != 200 || out["possible"] != false || out["reason"] != "tool_unavailable" {
		t.Fatalf("missing tool: %d %s", code, raw)
	}
}

func TestAgentIntegrationApprovalRefusesBadInput(t *testing.T) {
	env := microsoftLevelEnv(t)
	c := New(env, []Entry{&microsoft{}}, nil)
	h := c.AgentHandler(allow, "/agent/v1/integrations", "/agent/v1/integrations/accounts", "/agent/v1/integrations/login", "/agent/v1/integrations/gitea", "/agent/v1/integrations/gitlab")
	for _, tc := range []struct {
		method, path string
	}{
		{"POST", approvalPath("read", "", "")},
		{"GET", "/agent/v1/integrations/login/approval"},
		{"GET", "/agent/v1/integrations/login/approval?level=read&level=full"},
		{"GET", "/agent/v1/integrations/login/approval?level=unknown"},
		{"GET", "/agent/v1/integrations/login/approval?level=read&tenant_id=consumers"},
		{"GET", "/agent/v1/integrations/login/approval?level=read&account_type=other"},
		{"GET", "/agent/v1/integrations/login/approval?level=read&extra=1"},
	} {
		if code, _, raw := call(t, h, tc.method, tc.path, "", nil); code != 400 {
			t.Fatalf("%s %s: %d %s", tc.method, tc.path, code, raw)
		}
	}
	denied := c.AgentHandler(func(*http.Request) bool { return false }, "/agent/v1/integrations", "/agent/v1/integrations/accounts", "/agent/v1/integrations/login", "/agent/v1/integrations/gitea", "/agent/v1/integrations/gitlab")
	if code, _, _ := call(t, denied, "GET", approvalPath("read", "", ""), "", nil); code != 403 {
		t.Fatal("unauthenticated peer read approval facts")
	}
}

// The browser's sign-in view carries the same approval facts as the agent's
// command, for the attempt's level and organisation, so the dialog message
// and the agent's message use one source for the link, app ID and words.
func TestLoginViewCarriesCurrentLevelApprovalFacts(t *testing.T) {
	env := microsoftLevelEnv(t)
	c := New(env, []Entry{&microsoft{}}, nil)
	h := c.Handler(allow)
	id := "20261019T094000.000000001"
	put := func(level Level) {
		c.relay.put(&attempt{
			owner: ownerA, id: id, provider: Microsoft, level: level, tenant: testTenant,
			state: "device_code", until: time.Now().Add(time.Hour),
			prompt: Prompt{Flow: "files", VerificationURI: "https://login.microsoft.com/device", UserCode: "K7QM2PXDW", ExpiresAt: time.Now().Add(15 * time.Minute)},
		})
	}
	for _, tc := range []struct {
		level  Level
		client string
	}{
		{LevelRead, env.Config.MicrosoftRead.ClientID},
		{LevelFull, env.Config.Microsoft.ClientID},
	} {
		put(tc.level)
		code, out, raw := call(t, h, "GET", LoginPath+"?provider=microsoft", ownerA, nil)
		if code != 200 || out["state"] != "device_code" || out["approval"] == nil {
			t.Fatalf("%s: %d %s", tc.level, code, raw)
		}
		approval := out["approval"].(map[string]any)
		if approval["possible"] != true || approval["level"] != string(tc.level) || approval["client_id"] != tc.client || approval["allows"] != integrationapps.MicrosoftLevelAbilities[string(tc.level)] || approval["unverified"] != integrationapps.MicrosoftUnverified {
			t.Fatalf("%s approval: %v", tc.level, approval)
		}
		want := integrationapps.MicrosoftConsentURL(testTenant, tc.client, string(tc.level))
		if approval["consent_url"] != want {
			t.Fatalf("%s link = %v, want %s", tc.level, approval["consent_url"], want)
		}
	}
}
