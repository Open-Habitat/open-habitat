//go:build linux

package integrations

import (
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

func TestDraftMicrosoftCatalogChecksGrantAndRecovers(t *testing.T) {
	env := microsoftEnv(t)
	const address = "person@example.test"
	adapter := filepath.Join(t.TempDir(), "microsoft-native")
	if err := os.WriteFile(adapter, []byte(`#!/usr/bin/python3
import json, os, pathlib, sys, time
assert sys.argv[1:] == ['mail-draft']
req = json.load(sys.stdin)
assert req['home_account_id'] == os.environ['MS365_MCP_EXPECTED_HOME_ACCOUNT_ID']
assert req['tenant_id'] == os.environ['MS365_MCP_TENANT_ID']
state = pathlib.Path(os.environ['HOME']) / 'graph-drafts'
if req['repeat']:
    assert 'draft' not in req
    print(json.dumps({'state':'ok', 'id':'saved='} if state.read_text() == req['mark'] else {'state':'not_found'}))
else:
    assert req['draft']['body'] == 'Päivää'
    with state.open('x') as out:
        out.write(req['mark'])
    while (state.parent / 'hold-draft').exists():
        time.sleep(0.01)
    sys.exit(1) # Graph saved it but the adapter never answered.
`), 0700); err != nil {
		t.Fatal(err)
	}
	env.Config.Tools["microsoft-native"] = adapter
	if err := os.MkdirAll(filepath.Join(env.Home, microsoftMCPDir, testName), 0700); err != nil {
		t.Fatal(err)
	}
	limit := siterules.MicrosoftFull
	env.MicrosoftCeiling = func() siterules.MicrosoftLevel { return limit }
	register := func(scope string) {
		t.Helper()
		if err := microsoftRegister(t.Context(), env, *env.Config.Microsoft, testName, scope, microsoftPin{home: testHome}, false, false); err != nil {
			t.Fatal(err)
		}
	}
	entry := &microsoft{}
	catalog := New(env, []Entry{entry}, nil)
	newHandler := func(allow bool) http.Handler {
		return catalog.AgentHandler(func(*http.Request) bool { return allow }, "/list", "/accounts", "/login", "/gitea", "/gitlab")
	}
	draft := mailDraft{Address: address, Tenant: testTenant, Provider: Microsoft, Key: "a-stable-key", To: []string{"other@example.test"}, Body: "Päivää"}
	invoke := func(want string) {
		t.Helper()
		status, out, _ := call(t, newHandler(true), http.MethodPost, AgentMailDraftPath, "", draft)
		if errorCode(out) != want || status != 409 {
			t.Fatalf("want %s, got %d %v", want, status, out)
		}
	}
	register("User.Read Mail.Read Mail.Read.Shared")
	invoke(string(draftUnavailable))
	register("User.Read Mail.ReadWrite Mail.Read.Shared")
	if skill := entry.Skill(env, testName).Body; !strings.Contains(skill, "`provider` is `microsoft`") || !strings.Contains(skill, testTenant) {
		t.Fatal("writable connection lacks draft guidance")
	}
	if status, _, _ := call(t, newHandler(false), http.MethodPost, AgentMailDraftPath, "", draft); status != 403 {
		t.Fatal(status)
	}
	limit = siterules.MicrosoftRead
	invoke(string(draftUnavailable))
	limit = siterules.MicrosoftFull
	statePath := filepath.Join(env.Home, "graph-drafts")
	gate := filepath.Join(env.Home, "hold-draft")
	if err := os.WriteFile(gate, nil, 0600); err != nil {
		t.Fatal(err)
	}
	defer os.Remove(gate)
	done := make(chan string, 1)
	go func() {
		_, out, _ := call(t, newHandler(true), http.MethodPost, AgentMailDraftPath, "", draft)
		done <- errorCode(out)
	}()
	deadline := time.Now().Add(5 * time.Second)
	for {
		if _, err := os.Stat(statePath); err == nil {
			break
		}
		if time.Now().After(deadline) {
			t.Fatal("stand-in did not save the draft")
		}
		time.Sleep(10 * time.Millisecond)
	}
	if status, out, _ := call(t, newHandler(true), http.MethodPost, AgentMailDraftPath, "", draft); status != 503 || errorCode(out) != "draft_busy" {
		t.Fatalf("second request while the first is running: %d %v", status, out)
	}
	if err := os.Remove(gate); err != nil {
		t.Fatal(err)
	}
	if outcome := <-done; outcome != string(draftUnknown) {
		t.Fatal(outcome)
	}
	// Use a fresh catalog/handler; only disk and the stand-in remember it.
	entry = &microsoft{}
	catalog = New(env, []Entry{entry}, nil)
	if status, out, _ := call(t, newHandler(true), http.MethodPost, AgentMailDraftPath, "", draft); status != 200 || out["schema_version"] != float64(1) || out["id"] != "saved=" || out["reused"] != true {
		t.Fatal(status, out)
	}
	draft.Body = "changed content"
	invoke(string(draftConflict))
	draft.Body = "Päivää"
	if err := os.WriteFile(statePath, nil, 0600); err != nil {
		t.Fatal(err)
	}
	invoke(string(draftGone))
	if err := entry.Remove(t.Context(), env, testName); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(env.Home, microsoftMCPDir, draftReceiptDir(testName))); !os.IsNotExist(err) {
		t.Fatalf("receipt still present after disconnect: %v", err)
	}
}
