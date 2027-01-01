//go:build linux

package integrations

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

func TestMicrosoftLaterConsentReachesCatalogAndTools(t *testing.T) {
	env := microsoftEnv(t)
	const old = "User.Read Mail.ReadWrite Mail.Send Calendars.ReadWrite"
	const current = old + " Contacts.ReadWrite Files.ReadWrite.All Sites.ReadWrite.All " + teamsFull
	name, _ := mailboxSignIn(t, env, old, inboxPresent, "")
	m := &microsoft{}
	c := New(env, []Entry{m}, nil, WithQuota(func() Room { return Room{Free: 1 << 40, OK: true} }))
	h := c.Handler(allow)
	const agentListPath = "/agent/v1/integrations"
	agent := c.AgentHandler(func(*http.Request) bool { return true }, agentListPath, "/agent/accounts", "/agent/login", "/agent/gitea", "/agent/gitlab")
	probe := func(discovery, named string) {
		t.Helper()
		data, _ := json.Marshal(microsoftProbeResult{State: "ok", Scopes: strings.Fields(discovery), ToolScopes: strings.Fields(named)})
		if err := os.WriteFile(filepath.Join(env.Home, "mcp-status-result"), data, 0600); err != nil {
			t.Fatal(err)
		}
	}
	listed := func(handler http.Handler, path string, write bool) Account {
		t.Helper()
		code, _, body := call(t, handler, "GET", path, "", nil)
		var list listView
		if code != 200 || json.Unmarshal([]byte(body), &list) != nil || len(list.Accounts) != 1 {
			t.Fatalf("list: %d %s", code, body)
		}
		if write && list.Skill != SkillCurrent {
			t.Fatalf("guide not reconciled: %s", list.Skill)
		}
		return list.Accounts[0]
	}
	check := func(want Access, write bool) {
		t.Helper()
		a := listed(h, ListPath, write)
		cli := listed(agent, agentListPath, write)
		got := accessOf(a.Services)
		if !maps(got, accessOf(cli.Services)) {
			t.Fatalf("browser and CLI disagree: %v vs %v", got, accessOf(cli.Services))
		}
		if got["mail"] != AccessFull || got["calendar"] != AccessFull || got["contacts"] != want || got["onedrive"] != want || got["teams"] != want {
			t.Fatalf("catalog access: %v", got)
		}
		if a.Grant == nil || slices.Contains(a.Grant.Granted, "Files.ReadWrite.All") != write {
			t.Fatalf("grant: %+v", a.Grant)
		}
		binding, err := microsoftBinding(env, name)
		if err != nil || strings.Contains(strings.Join(binding.Args, " "), "Files.ReadWrite.All") != write {
			t.Fatalf("tool binding: %v %v", binding.Args, err)
		}
		if skill := m.Skill(env, name); strings.Contains(skill.Body, "`upload-file-from-path`") != write || slices.Contains(skill.Kinds, "contacts") != write {
			t.Fatalf("guide: %v %s", skill.Kinds, skill.Body)
		}
	}
	probe(old, old)
	check(AccessNone, false)
	// Discovery got all the new permissions, but the token for the proposed
	// tools did not. The old registration and the visible access stay put.
	probe(current, old)
	check(AccessNone, false)
	// Once the named refresh proves the same grant, the list, guide, and
	// native binding all move together in one check, with no device login.
	probe(current, current)
	check(AccessFull, true)
}

func TestMicrosoftReconnectRequestsMissingConsentAtChosenLevel(t *testing.T) {
	env := microsoftLevelEnv(t)
	env.MicrosoftCeiling = func() siterules.MicrosoftLevel { return siterules.MicrosoftRead }
	m := syntheticMicrosoft(t, "person@example.test", "")
	const scopes = "User.Read Mail.Read Calendars.Read"
	token := func(scope string) string {
		return fmt.Sprintf(`{"access_token":"access-secret","refresh_token":"refresh-secret","expires_in":3600,"scope":%q}`, scope)
	}
	response := token(scopes)
	var asked string
	base := m.client.Transport
	m.client.Transport = dropboxTransport(func(r *http.Request) (*http.Response, error) {
		res, err := base.RoundTrip(r)
		if err != nil {
			return res, err
		}
		switch {
		case strings.HasSuffix(r.URL.Path, "/devicecode"):
			asked = r.Form.Get("scope")
			if r.Form.Get("client_id") != env.Config.MicrosoftRead.ClientID {
				t.Error("renewal changed the chosen application")
			}
		case strings.HasSuffix(r.URL.Path, "/token"):
			res.Body.Close()
			res.Body = io.NopCloser(strings.NewReader(response))
		}
		return res, nil
	})
	login, err := m.StartLevelLogin(t.Context(), env, "", LevelRead)
	if err != nil {
		t.Fatal(err)
	}
	first := login.(*microsoftLogin)
	first.interval = 1
	name, err := first.WaitWithPrompt(t.Context(), nil)
	if err != nil {
		t.Fatal(err)
	}
	if err := first.Commit(t.Context(), name); err != nil || asked != microsoftRequest {
		t.Fatal(err, asked)
	}
	// Let the same stand-in refuse, then give a token with the new read
	// scopes. Leave the first login on disk throughout.
	response = `{"error":"authorization_declined"}`
	denied := msLogin(t, m, env, name)
	if _, err := denied.WaitWithPrompt(t.Context(), nil); !errors.Is(err, CredentialsRejected) {
		t.Fatalf("refusal: %v", err)
	}
	if asked != microsoftLevelScopes[LevelRead] || strings.Contains(asked, "ReadWrite") || strings.Contains(asked, "Mail.Send") {
		t.Fatal("renewal scopes:", asked)
	}
	if _, entry := registeredEntry(t, env, name); !strings.Contains(entry[microsoftAllowedEnv], "Mail.Read") || strings.Contains(entry[microsoftAllowedEnv], "Files.Read.All") {
		t.Fatalf("denial changed the registration: %v", entry)
	}
	// Even a discovery refresh that reports writes cannot grow a Read
	// connection beyond its chosen level or the site's ceiling.
	wide := microsoftGranted(strings.Fields(scopes + " Files.ReadWrite.All Mail.Send Contacts.Read"))
	n, err := microsoftReadNative(env, name)
	if err != nil || microsoftWiden(n, wide, LevelRead) != "User.Read Mail.Read Calendars.Read Contacts.Read" {
		t.Fatalf("read-level widening: %q, %v", microsoftWiden(n, wide, LevelRead), err)
	}
	overscoped, _ := json.Marshal(microsoftProbeResult{
		State: "ok", Scopes: strings.Fields(microsoftReadGrant + " Mail.Send"),
		ToolScopes: strings.Fields(microsoftReadGrant + " Mail.Send"),
	})
	if err := os.WriteFile(filepath.Join(env.Home, "mcp-status-result"), overscoped, 0600); err != nil {
		t.Fatal(err)
	}
	c := New(env, []Entry{m}, nil)
	if got := accessOf(c.check(t.Context(), m, name).Services); got["onedrive"] != AccessNone || got["mail"] != AccessRead {
		t.Fatalf("the named refresh exceeded the chosen level: %v", got)
	}
	if _, entry := registeredEntry(t, env, name); strings.Contains(entry[microsoftAllowedEnv], "Files.Read.All") {
		t.Fatal("an overbroad token replaced the registration")
	}
	response = token(microsoftReadGrant)
	renewed := msLogin(t, m, env, name)
	if got, err := renewed.WaitWithPrompt(t.Context(), nil); err != nil || got != name {
		t.Fatal(got, err)
	}
	if err := renewed.Commit(t.Context(), name); err != nil {
		t.Fatal(err)
	}
	if binding, err := microsoftBinding(env, name); err != nil || !strings.Contains(strings.Join(binding.Args, " "), "Files.Read.All") || strings.Contains(strings.Join(binding.Args, " "), "Files.ReadWrite.All") {
		t.Fatalf("renewed tool binding: %v %v", binding.Args, err)
	}
}
