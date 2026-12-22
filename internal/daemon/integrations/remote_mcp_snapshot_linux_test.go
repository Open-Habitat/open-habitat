//go:build linux

package integrations

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
	"time"
)

// Captured before the data-entry refactor: these bytes pin the migration's
// unchanged external output, rather than computing expectations from entries.
func remoteSnapshot(t *testing.T, name string, got []byte) {
	t.Helper()
	path := filepath.Join("testdata", "remote-mcp", name)
	if os.Getenv("OH_UPDATE_REMOTE_SNAPSHOTS") == "1" {
		if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, got, 0600); err != nil {
			t.Fatal(err)
		}
	}
	want, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(got, want) {
		t.Fatalf("%s changed:\n%s", path, got)
	}
}

func remoteJSONSnapshot(t *testing.T, name string, value any) {
	t.Helper()
	data, err := json.MarshalIndent(value, "", "  ")
	if err != nil {
		t.Fatal(err)
	}
	remoteSnapshot(t, name, append(data, '\n'))
}

func snapshotCatalog(t *testing.T, name string, env Env, entries []Entry) {
	t.Helper()
	c := New(env, entries, nil, WithClock(func() time.Time { return time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC) }))
	w := httptest.NewRecorder()
	c.list(w, httptest.NewRequest("GET", "/", nil))
	if w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	var value any
	if err := json.Unmarshal(w.Body.Bytes(), &value); err != nil {
		t.Fatal(err)
	}
	remoteJSONSnapshot(t, name, value)
}

func TestRemoteMCPMigrationSnapshots(t *testing.T) {
	remoteJSONSnapshot(t, "provider-order.json", providerOrder)
	var production []Provider
	for _, e := range Production() {
		production = append(production, e.Provider())
	}
	remoteJSONSnapshot(t, "production-order.json", production)
	snapshotCatalog(t, "empty-catalog.json", Env{Home: newHome(t)}, Production())
	for _, tc := range []struct {
		p Provider
		m *piMCP
		e Entry
	}{
		{Atlassian, atlassianMCP, atlassianEntry},
		{Trello, trelloMCP, trelloEntry},
		{IPRally, iprallyMCP, iprallyEntry},
	} {
		t.Run(string(tc.p), func(t *testing.T) {
			env := atlassianFixture(t)
			for _, level := range []Level{LevelRead, LevelFull} {
				if tc.p == IPRally && level == LevelFull {
					continue
				}
				requested := level
				if tc.p == IPRally {
					requested = ""
				}
				if _, _, _, err := tc.m.configure(context.Background(), env, tc.m.base, requested); err != nil {
					t.Fatal(err)
				}
				data, err := os.ReadFile(filepath.Join(env.Home, ".pi/agent/mcp.json"))
				if err != nil {
					t.Fatal(err)
				}
				var config any
				if err := json.Unmarshal(data, &config); err != nil {
					t.Fatal(err)
				}
				remoteJSONSnapshot(t, string(tc.p)+"-"+string(level)+"-pi.json", config)
				scope := tc.m.read
				if level == LevelFull {
					scope = tc.m.write
				}
				auth, err := json.Marshal(map[string]any{"mcp__" + tc.m.base + "|" + tc.m.url: map[string]any{
					"tokens":         map[string]any{"access_token": "synthetic-token", "scope": scope},
					"tokensExpireAt": int64(4102444800000),
				}})
				if err != nil {
					t.Fatal(err)
				}
				if err := os.WriteFile(filepath.Join(env.Home, ".pi/agent/mcp-auth.json"), auth, 0600); err != nil {
					t.Fatal(err)
				}
				snapshotCatalog(t, string(tc.p)+"-"+string(level)+"-connected.json", env, []Entry{tc.e})
			}
			c := Catalog{env: env}
			remoteSnapshot(t, string(tc.p)+"-skill.md", renderSkill(c.skillAccounts([]listed{{tc.e, tc.m.base}})))
		})
	}
	remoteSnapshot(t, "full-skill.md", []byte(fullSkill(t)))
}
