//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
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
	c.fixtureWorkspaceSubscriptions = true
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
	if dir, problem := c.subscriptionAgent(context.Background(), assigned); dir == "" || problem != "" {
		t.Fatalf("assigned login not selected: %s", problem)
	}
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
