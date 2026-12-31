//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/transport"
)

func TestWorkspaceSubscriptionNativeDeviceEnrolment(t *testing.T) {
	device, home := piFixture(t)
	t.Setenv("MOCK_ACCOUNT", "personal-asteroid")
	if _, err := device.run(context.Background(), "login", func(PiDeviceEvent) {}); err != nil {
		t.Fatal(err)
	}
	personalPath := filepath.Join(home, ".pi", "agent", "auth.json")
	personalBefore, err := os.ReadFile(personalPath)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(filepath.Join(home, "src", "asteroid"), 0700); err != nil {
		t.Fatal(err)
	}
	cfg := transport.Config{Home: home, UID: os.Geteuid(), Username: "fixture", Provider: "local", Subject: "fixture-subject"}
	c := ConversationHandlerWithFixtureRuntime(context.Background(), cfg, func(*http.Request) bool { return true }, nil, home, &core.PiRuntimeConfig{Node: device.Node, Entry: device.Entry, Manifest: device.Manifest})
	t.Cleanup(c.FixtureShutdown)
	var mode atomic.Value
	mode.Store("on")
	c.FixtureSetSubscriptionMode(func() string { return mode.Load().(string) })
	h := c.WorkspaceSubscriptions()
	call := func(method, path, body string) *httptest.ResponseRecorder {
		t.Helper()
		r := httptest.NewRequest(method, path, strings.NewReader(body))
		if body != "" {
			r.Header.Set("Content-Type", "application/json")
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w
	}
	await := func(payload string) workspaceSubscriptionAttempt {
		t.Helper()
		w := call("POST", workspaceSubscriptionsLogin, payload)
		var a workspaceSubscriptionAttempt
		if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &a) != nil || a.Status != "pending" {
			t.Fatalf("new attempt: %d %s", w.Code, w.Body)
		}
		until := time.Now().Add(10 * time.Second)
		for time.Now().Before(until) {
			w = call("GET", workspaceSubscriptionsLogin+"/"+a.ID, "")
			a = workspaceSubscriptionAttempt{}
			if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &a) != nil {
				t.Fatalf("attempt poll: %d %s", w.Code, w.Body)
			}
			if a.Status != "pending" && a.Status != "code" {
				if strings.Contains(w.Body.String(), "SYNTHETIC-REFRESH-SECRET") || strings.Contains(w.Body.String(), "personal-asteroid") || strings.Contains(w.Body.String(), "work-nebula") {
					t.Fatal("native data escaped the daemon")
				}
				return a
			}
			time.Sleep(20 * time.Millisecond)
		}
		t.Fatal("native login did not settle")
		return a
	}
	const add = `{"intent":"add","label":"Nebula Tools"}`
	if duplicate := await(add); duplicate.Status != "refused" || duplicate.Reason != "subscription_identity_duplicate" {
		t.Fatalf("duplicate device login: %+v", duplicate)
	}
	if _, err := os.Stat(filepath.Join(home, ".local", "state", "open-habitat", workspaceSubscriptionFile)); !os.IsNotExist(err) {
		t.Fatal("duplicate created an assignment record")
	}
	t.Setenv("MOCK_ACCOUNT", "work-nebula")
	connected := await(add)
	if connected.Status != "connected" || !subscriptionID.MatchString(connected.SubscriptionID) {
		t.Fatalf("native login: %+v", connected)
	}
	records, err := readWorkspaceSubscriptionRecords(home)
	if err != nil || len(records.Choices) != 1 || records.SignIns[connected.SubscriptionID].AccountID != "work-nebula" {
		t.Fatalf("unexpected saved choice or native account: %v", err)
	}
	previous := records.SignIns[connected.SubscriptionID]
	t.Setenv("MOCK_ACCOUNT", "a-different-nebula")
	reconnect := `{"intent":"reconnect","subscription_id":"` + connected.SubscriptionID + `"}`
	if wrong := await(reconnect); wrong.Status != "refused" || wrong.Reason != "subscription_identity_mismatch" {
		t.Fatalf("wrong reconnect: %+v", wrong)
	}
	if records, err = readWorkspaceSubscriptionRecords(home); err != nil || records.SignIns[connected.SubscriptionID] != previous {
		t.Fatal("wrong reconnect replaced the previous native store")
	}
	if after, err := os.ReadFile(personalPath); err != nil || string(personalBefore) != string(after) {
		t.Fatal("separate device login touched personal credentials")
	}
	var workspace string
	for id := range records.Choices {
		workspace = id
	}
	change := `{"workspace_id":"` + workspace + `","expected_revision":0,"subscription_id":"` + connected.SubscriptionID + `"}`
	if w := call("PUT", WorkspaceSubscriptionsPath, change); w.Code != 204 {
		t.Fatalf("assign: %d %s", w.Code, w.Body)
	}
	if w := call("PUT", WorkspaceSubscriptionsPath, change); w.Code != 409 {
		t.Fatalf("stale assignment: %d %s", w.Code, w.Body)
	}
	assigned, problem := c.subscriptionRouteForWorkspace(workspace)
	if problem != "" || !assigned.assigned() || assigned.choice.Revision != 1 {
		t.Fatalf("assigned route: %s %d", problem, assigned.choice.Revision)
	}
	dir, problem := c.subscriptionAgent(context.Background(), assigned)
	if dir == "" || problem != "" {
		t.Fatalf("assigned login not selected: %s", problem)
	}
	mode.Store("off")
	paused, problem := c.subscriptionRouteForWorkspace(workspace)
	if problem != "" || paused != assigned {
		t.Fatalf("turning the experiment off did not preserve the route: %s", problem)
	}
	if dir, problem := c.subscriptionAgent(context.Background(), paused); dir != "" || problem != subscriptionExperimentOff {
		t.Fatalf("paused route was not refused: %q", problem)
	}
	mode.Store("on")
	initGit := exec.Command("git", "init", "-q")
	initGit.Dir = filepath.Join(home, "src", "asteroid")
	initGit.Env = []string{"PATH=/usr/bin:/bin", "HOME=" + home, "GIT_CONFIG_NOSYSTEM=1"}
	if err := initGit.Run(); err != nil {
		t.Fatal(err)
	}
	if route, reason := c.subscriptionRouteForWorkspace(workspace); reason != "" || route.choice != assigned.choice {
		t.Fatalf("initializing Git changed the sign-in of the same workspace: %s", reason)
	}
	if err := os.Mkdir(filepath.Join(home, "src", "new-observatory"), 0700); err != nil {
		t.Fatal(err)
	}
	var fresh string
	for _, workspace := range c.discover(c.cfg).Entries {
		if workspace.Name == "new-observatory" {
			fresh = workspaceIDOf(c.nativeCfg(), workspace)
		}
	}
	if fresh == "" {
		t.Fatal("new workspace was not discovered")
	}
	if _, reason := c.subscriptionRouteForWorkspace(fresh); reason != "subscription_choice_required" {
		t.Fatalf("new workspace did not ask before starting: %q", reason)
	}
	if w := call("PUT", WorkspaceSubscriptionsPath, `{"workspace_id":"`+fresh+`","expected_revision":0,"subscription_id":null}`); w.Code != 204 {
		t.Fatalf("save personal choice: %d %s", w.Code, w.Body)
	}
	if route, reason := c.subscriptionRouteForWorkspace(fresh); reason != "" || route.assigned() || route.choice.Revision != 0 {
		t.Fatalf("personal choice should keep the original route: %s", reason)
	}
	t.Run("proven transfers", func(t *testing.T) {
		origin := func(ws, name string, choice workspaceSignInAssignment) string {
			t.Helper()
			id, ok := uuid()
			if !ok {
				t.Fatal("generate conversation ID")
			}
			owner, err := acquirePiOwnership(home, id)
			if err != nil {
				t.Fatal(err)
			}
			defer owner.release()
			if err := owner.writeOrigin(browserOrigin{Workspace: ws, Cwd: filepath.Join(home, "src", name), SubscriptionID: choice.SubscriptionID, AssignmentRevision: choice.Revision}); err != nil {
				t.Fatal(err)
			}
			return id
		}
		a := origin(workspace, "asteroid", assigned.choice)
		b := origin(workspace, "asteroid", assigned.choice)
		personal := origin(fresh, "new-observatory", workspaceSignInAssignment{})
		previous := origin(workspace, "asteroid", workspaceSignInAssignment{})
		if reason := c.subscriptionTransfer(a, b); reason != "" {
			t.Fatalf("same sign-in refused: %q", reason)
		}
		for _, test := range []struct{ from, to, reason string }{
			{a, personal, "subscription_transfer_unavailable"}, {personal, a, "subscription_transfer_unavailable"},
			{previous, a, "subscription_history_read_only"}, {a, previous, "subscription_history_read_only"},
		} {
			if reason := c.subscriptionTransfer(test.from, test.to); reason != test.reason {
				t.Fatalf("transfer returned %q; want %q", reason, test.reason)
			}
		}
		// Check admission itself in both directions. A stopped destination
		// must not start a Pi or accept a receipt for a refused transfer.
		for _, pair := range [][2]string{{a, personal}, {personal, a}} {
			key, ok := uuid()
			if !ok {
				t.Fatal("generate command ID")
			}
			body := `{"message":"Observatory notes","command_id":"` + key + `","from":{"agent_id":"pi:` + pair[0] + `"}}`
			r := httptest.NewRequest("POST", AgentConversationsPath+"/"+pair[1]+"/send", strings.NewReader(body))
			r.Header.Set("Content-Type", "application/json")
			w := httptest.NewRecorder()
			c.sendAgentMessage(w, r, pair[1], "send")
			if w.Code != 409 || !strings.Contains(w.Body.String(), "subscription_transfer_unavailable") {
				t.Fatalf("cross-sign-in admission: %d %s", w.Code, w.Body)
			}
			c.mu.Lock()
			started := c.sessions[pair[1]] != nil
			c.mu.Unlock()
			if started {
				t.Fatal("refused transfer started a conversation")
			}
		}
		if _, reason := c.subscriptionReadScope(httptest.NewRequest("GET", AgentHistoryPath, nil)); reason != "subscription_history_read_only" {
			t.Fatalf("history read without proven caller: %q", reason)
		}
		// A previously saved opt-in must not override the release's catalog.
		if _, err := applyPreferences(home, preferencesWrite{Experimental: map[string]bool{workspaceSubscriptionsExperiment: true}}); err != nil {
			t.Fatal(err)
		}
		mode.Store("")
		if dir, problem := c.subscriptionAgent(context.Background(), assigned); dir != "" || problem != subscriptionWithheld {
			t.Fatalf("withheld route was not refused: %q", problem)
		}
		if w := call("POST", workspaceSubscriptionsLogin, add); w.Code != 404 {
			t.Fatalf("enrolment while withheld: %d %s", w.Code, w.Body)
		}
		if w := call("PUT", WorkspaceSubscriptionsPath, change); w.Code != 404 {
			t.Fatalf("assignment while withheld: %d %s", w.Code, w.Body)
		}
		if w := call("GET", WorkspaceSubscriptionsPath, ""); w.Code != 200 || !strings.Contains(w.Body.String(), `"recovery_only":true`) || strings.Contains(w.Body.String(), fresh) {
			t.Fatalf("expected only existing assignments: %d %s", w.Code, w.Body)
		}
		const newWorkspace = "personal-notebook"
		if err := os.Mkdir(filepath.Join(home, "src", newWorkspace), 0700); err != nil {
			t.Fatal(err)
		}
		var newID string
		for _, w := range c.discover(c.cfg).Entries {
			if w.Name == newWorkspace {
				newID = workspaceIDOf(c.nativeCfg(), w)
			}
		}
		if route, reason := c.subscriptionRouteForWorkspace(newID); reason != "" || route.assigned() {
			t.Fatalf("new workspace while withheld: %q", reason)
		}
		back := `{"workspace_id":"` + workspace + `","expected_revision":1,"subscription_id":null}`
		if w := call("PUT", WorkspaceSubscriptionsPath, back); w.Code != 204 {
			t.Fatalf("reassign to personal: %d %s", w.Code, w.Body)
		}
		if _, reason := c.subscriptionConversation(a); reason != "subscription_history_read_only" {
			t.Fatalf("old chat could continue after reassignment: %q", reason)
		}
		if w := call("GET", WorkspaceSubscriptionsPath, ""); w.Code != 404 {
			t.Fatalf("recovery stayed visible after the last move: %d %s", w.Code, w.Body)
		}
		mode.Store("on")
		current, reason := c.subscriptionRouteForWorkspace(workspace)
		if current.assigned() || current.choice.Revision != 2 || reason != "" {
			t.Fatalf("new personal route: %+v, %q", current.choice, reason)
		}
	})
	t.Run("nested tools", func(t *testing.T) { testSubscriptionNestedTools(t, device, home, dir) })
	t.Setenv("MOCK_ACCOUNT", "work-nebula")
	if _, err := device.run(context.Background(), "login", func(PiDeviceEvent) {}); err != nil {
		t.Fatal(err)
	}
	if dir, problem := c.subscriptionAgent(context.Background(), assigned); dir != "" || problem != "subscription_reconnect_required" {
		t.Fatalf("duplicate personal login did not block assigned start: %s", problem)
	}
	if dir, problem := c.subscriptionAgent(context.Background(), workspaceSubscriptionRoute{}); dir != "" || problem != "" {
		t.Fatalf("original route was affected: %s", problem)
	}
}

func testSubscriptionNestedTools(t *testing.T, device *PiDevice, home, assigned string) {
	t.Helper()
	originalSelection := agentSelectedRuntime
	agentSelectedRuntime = func() string { return "" } // do not consult this developer's installation
	t.Cleanup(func() { agentSelectedRuntime = originalSelection })
	isolated, err := setupSubscriptionTools(home, assigned)
	if err != nil {
		t.Fatal(err)
	}
	bin := filepath.Join(home, ".local", "bin")
	if err := os.MkdirAll(bin, 0700); err != nil {
		t.Fatal(err)
	}
	cli := filepath.Join(filepath.Dir(device.Entry), "bundle", "cli.js")
	if err := os.WriteFile(filepath.Join(bin, "pi"), []byte("#!/bin/sh\nexec \""+device.Node+"\" \""+cli+"\" \"$@\"\n"), 0700); err != nil {
		t.Fatal(err)
	}
	base := []string{"HOME=" + home, "SHELL=/bin/bash", "PI_OFFLINE=1", agentPath(home), "CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1", "HTTP_PROXY=http://127.0.0.1:9", "HTTPS_PROXY=http://127.0.0.1:9"}
	invoke := func(shell string, separate bool) ([]byte, error) {
		t.Helper()
		ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
		defer cancel()
		cmd := exec.CommandContext(ctx, "/bin/bash", "--noprofile", "--norc", "-c", shell)
		cmd.Dir, cmd.Env = home, append([]string(nil), base...)
		if separate {
			cmd.Env = append(cmd.Env, isolated...)
		}
		return cmd.CombinedOutput()
	}
	credential := func(path string) string {
		t.Helper()
		data, err := os.ReadFile(path)
		var store map[string]struct {
			Access string `json:"access"`
		}
		if err != nil || json.Unmarshal(data, &store) != nil || store["openai-codex"].Access == "" {
			t.Fatal("synthetic native credential missing")
		}
		return store["openai-codex"].Access
	}
	personal := credential(filepath.Join(home, ".pi", "agent", "auth.json"))
	work := credential(filepath.Join(assigned, "auth.json"))
	if work == personal {
		t.Fatal("fixture did not establish two distinct sign-ins")
	}
	for _, tc := range []struct {
		separate bool
		want     string
	}{{false, personal}, {true, work}} {
		if output, err := invoke("pi auth print-bearer-token --provider openai-codex", tc.separate); err != nil || strings.TrimSpace(string(output)) != tc.want {
			t.Fatalf("nested Pi selected the wrong store (separate=%t, %v)", tc.separate, err)
		}
	}
	arch := runtime.GOARCH
	if arch == "amd64" {
		arch = "x64"
	}
	claude, err := filepath.Abs(filepath.Join("pi-device-test", "node_modules", "@anthropic-ai", "claude-agent-sdk-linux-"+arch, "claude"))
	if err == nil {
		if _, err := os.Stat(claude); err == nil {
			if err := os.Symlink(claude, filepath.Join(bin, "claude")); err != nil {
				t.Fatal(err)
			}
			if err := os.Mkdir(filepath.Join(home, ".claude"), 0700); err != nil {
				t.Fatal(err)
			}
			if err := os.WriteFile(filepath.Join(home, ".claude", ".credentials.json"), []byte(`{"claudeAiOauth":{"accessToken":"fixture-personal", "refreshToken":"fixture-refresh", "expiresAt":4102444800000, "scopes":["user:inference"]}}`), 0600); err != nil {
				t.Fatal(err)
			}
			for _, separate := range []bool{false, true} {
				output, _ := invoke("claude auth status", separate)
				var status struct {
					LoggedIn *bool `json:"loggedIn"`
				}
				if json.Unmarshal(output, &status) != nil || status.LoggedIn == nil || *status.LoggedIn == separate {
					t.Fatalf("nested Claude did not distinguish its private and personal configuration (separate=%t)", separate)
				}
			}
		}
	}
	// Standalone Codex is not shipped with Habitat. Check the installed
	// native CLI if present, with only a synthetic personal file credential.
	if codex, err := exec.LookPath("codex"); err == nil {
		if err := os.Symlink(codex, filepath.Join(bin, "codex")); err != nil {
			t.Fatal(err)
		}
		if err := os.Mkdir(filepath.Join(home, ".codex"), 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(home, ".codex", "auth.json"), []byte(`{"OPENAI_API_KEY":"sk-synthetic-fixture-key"}`), 0600); err != nil {
			t.Fatal(err)
		}
		for _, separate := range []bool{false, true} {
			output, err := invoke("codex login status", separate)
			if (err == nil) == separate || separate && !strings.Contains(string(output), "Not logged in") {
				t.Fatalf("nested Codex did not distinguish its private and personal configuration (separate=%t)", separate)
			}
		}
	}
	if output, err := invoke("taskfleet run list", true); err == nil || !strings.Contains(string(output), "separate sign-in") {
		t.Fatal("nested Taskfleet did not refuse")
	}
}
