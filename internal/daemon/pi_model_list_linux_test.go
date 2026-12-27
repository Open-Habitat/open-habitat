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
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/jsoncheck"
	"github.com/open-habitat/open-habitat/internal/transport"
)

func piModelListFixture(t *testing.T) (*PiDevice, string, transport.Config) {
	t.Helper()
	p, home := piFixture(t)
	dir := filepath.Join(home, ".pi", "agent")
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	auth, _ := json.Marshal(map[string]any{
		"openai-codex": map[string]any{"type": "oauth", "access": "synthetic", "refresh": "synthetic", "expires": time.Now().Add(time.Hour).UnixMilli()},
	})
	if err := os.WriteFile(filepath.Join(dir, "auth.json"), auth, 0600); err != nil {
		t.Fatal(err)
	}
	model := func(id, name string) map[string]any {
		return map[string]any{"provider": "openai-codex", "id": id, "name": name, "api": "openai-codex-responses", "reasoning": true, "input": []string{"text"}, "contextWindow": 128000, "maxTokens": 4096}
	}
	store := map[string]any{"openai-codex": map[string]any{
		"lastModified": int64(4102444800000),
		"models": []any{
			model("gpt-99.3-astra", "GPT-99.3 Astra"),
			model("gpt-99.2-sol", "GPT-99.2 Sol"),
			model("gpt-99.1-terra", "GPT-99.1 Terra"),
			model("gpt-99.0-luna", "GPT-99.0 Luna"),
			model("gpt-98-sol", "GPT-98 Sol"),
		},
	}}
	data, _ := json.Marshal(store)
	if err := os.WriteFile(filepath.Join(dir, "models-store.json"), data, 0600); err != nil {
		t.Fatal(err)
	}
	cfg := transport.Config{Home: home, UID: os.Geteuid(), Provider: "github", Subject: "42"}
	return p, home, cfg
}

func modelListRequest(t *testing.T, handler http.Handler, method, body string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(method, "http://unix"+PiModelListPath, strings.NewReader(body))
	if body != "" {
		req.Header.Set("Content-Type", "application/json")
	}
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, req)
	return w
}

func currentModelListRevision(t *testing.T, handler http.Handler) string {
	t.Helper()
	w := modelListRequest(t, handler, http.MethodGet, "")
	if w.Code != 200 {
		t.Fatalf("get revision: %d %s", w.Code, w.Body)
	}
	var reply modelListResponse
	if err := json.Unmarshal(w.Body.Bytes(), &reply); err != nil || len(reply.Revision) != 64 {
		t.Fatalf("revision reply: %q %v", reply.Revision, err)
	}
	return reply.Revision
}

func putModelList(t *testing.T, handler http.Handler, entries string) *httptest.ResponseRecorder {
	t.Helper()
	return modelListRequest(t, handler, http.MethodPut, `{"revision":"`+currentModelListRevision(t, handler)+`","entries":`+entries+`}`)
}

func runPiSettingsNode(t *testing.T, p *PiDevice, home, body string) string {
	t.Helper()
	script := `import { pathToFileURL } from "node:url";
const { SettingsManager } = await import(pathToFileURL(process.env.PI_ENTRY).href);
const settings = SettingsManager.create(process.env.HOME, process.env.HOME + "/.pi/agent", { projectTrusted: false });
for (const failure of settings.drainErrors()) throw failure.error;
` + body
	cmd := exec.Command(p.Node, "--input-type=module", "--eval", script)
	cmd.Env = []string{"HOME=" + home, "PATH=" + os.Getenv("PATH"), "PI_OFFLINE=1", "PI_ENTRY=" + p.Entry}
	out, err := cmd.CombinedOutput()
	if err != nil {
		t.Fatalf("pinned Pi settings script: %v: %s", err, out)
	}
	return strings.TrimSpace(string(out))
}

func TestPiModelListStartsWithoutWriting(t *testing.T) {
	p, home, cfg := piModelListFixture(t)
	handler := PiModelListHandler(cfg, func(*http.Request) bool { return true }, p)
	w := modelListRequest(t, handler, http.MethodGet, "")
	if w.Code != 200 {
		t.Fatalf("get: %d %s", w.Code, w.Body)
	}
	var reply modelListResponse
	if err := json.Unmarshal(w.Body.Bytes(), &reply); err != nil {
		t.Fatal(err)
	}
	if reply.SchemaVersion != 1 || reply.Chosen || reply.KeptOld == nil || len(reply.KeptOld) != 0 {
		t.Fatalf("starting reply: %+v", reply)
	}
	openai := []string{}
	for _, entry := range reply.Entries {
		if entry.Provider == "openai-codex" {
			openai = append(openai, entry.Model+":"+entry.Thinking)
		}
	}
	want := []string{"gpt-99.3-astra:medium", "gpt-99.2-sol:medium", "gpt-99.0-luna:medium"}
	if !slices.Equal(openai, want) {
		t.Fatalf("starting basic models: got %v want %v (all %+v)", openai, want, reply.Entries)
	}
	if _, err := os.Stat(filepath.Join(home, ".pi", "agent", "settings.json")); !os.IsNotExist(err) {
		t.Fatalf("a read wrote settings: %v", err)
	}
}

func TestPiModelListRoundTripsWithPinnedPi(t *testing.T) {
	p, home, cfg := piModelListFixture(t)
	settingsPath := filepath.Join(home, ".pi", "agent", "settings.json")
	if err := os.WriteFile(settingsPath, []byte(`{"theme":"dark","defaultProvider":"openai-codex","defaultModel":"gpt-99.2-sol","defaultThinkingLevel":"low","modelThinkingLevels":{"openai-codex/gpt-99.3-astra":"high"}}`), 0600); err != nil {
		t.Fatal(err)
	}
	handler := PiModelListHandler(cfg, func(*http.Request) bool { return true }, p)
	w := putModelList(t, handler, `[{"provider":"openai-codex","model":"gpt-99.2-sol","thinking":"high"},{"provider":"openai-codex","model":"gpt-99.0-luna","thinking":"low"}]`)
	if w.Code != 200 {
		t.Fatalf("put: %d %s", w.Code, w.Body)
	}
	var reply modelListResponse
	if err := json.Unmarshal(w.Body.Bytes(), &reply); err != nil {
		t.Fatal(err)
	}
	if !reply.Chosen || len(reply.Entries) != 2 || reply.Entries[0].Model != "gpt-99.2-sol" || reply.Entries[0].Thinking != "high" || reply.Entries[1].Model != "gpt-99.0-luna" || reply.Entries[1].Thinking != "low" {
		t.Fatalf("put reply: %+v", reply)
	}
	read := runPiSettingsNode(t, p, home, `console.log(JSON.stringify({enabled: settings.getEnabledModels(), levels: settings.getAllModelThinkingLevels(), theme: settings.getGlobalSettings().theme, provider: settings.getDefaultProvider(), model: settings.getDefaultModel(), low: settings.getModelThinkingLevel("openai-codex", "gpt-99.0-luna")}));`)
	var piRead struct {
		Enabled  []string          `json:"enabled"`
		Levels   map[string]string `json:"levels"`
		Theme    string            `json:"theme"`
		Provider string            `json:"provider"`
		Model    string            `json:"model"`
		Low      string            `json:"low"`
	}
	if err := json.Unmarshal([]byte(read), &piRead); err != nil {
		t.Fatalf("pinned Pi read: %v: %s", err, read)
	}
	if !slices.Equal(piRead.Enabled, []string{"openai-codex/gpt-99.2-sol", "openai-codex/gpt-99.0-luna"}) || piRead.Levels["openai-codex/gpt-99.2-sol"] != "high" || piRead.Levels["openai-codex/gpt-99.3-astra"] != "high" || piRead.Low != "low" || piRead.Theme != "dark" || piRead.Provider != "openai-codex" || piRead.Model != "gpt-99.2-sol" {
		t.Fatalf("pinned Pi read wrong: %+v", piRead)
	}

	// Pi itself writes a new order and levels; the daemon reads them back.
	runPiSettingsNode(t, p, home, `settings.setEnabledModels(["openai-codex/gpt-99.3-astra", "openai-codex/gpt-99.2-sol"]);
settings.setModelThinkingLevel("openai-codex", "gpt-99.3-astra", "medium");
settings.setModelThinkingLevel("openai-codex", "gpt-99.2-sol", "high");
await settings.flush();
for (const failure of settings.drainErrors()) throw failure.error;`)
	w = modelListRequest(t, handler, http.MethodGet, "")
	if w.Code != 200 {
		t.Fatalf("get after Pi write: %d %s", w.Code, w.Body)
	}
	if err := json.Unmarshal(w.Body.Bytes(), &reply); err != nil {
		t.Fatal(err)
	}
	if !reply.Chosen || len(reply.Entries) != 2 || reply.Entries[0].Model != "gpt-99.3-astra" || reply.Entries[0].Thinking != "medium" || reply.Entries[1].Model != "gpt-99.2-sol" || reply.Entries[1].Thinking != "high" {
		t.Fatalf("Pi-written list not read back: %+v", reply)
	}

	before, _ := os.ReadFile(settingsPath)
	rev := currentModelListRevision(t, handler)
	for _, body := range []string{
		`{"revision":"` + rev + `","entries":[]}`,
		`{"entries":[{"provider":"openai-codex","model":"gpt-99.2-sol","thinking":"high"}]}`,
		`{"revision":"not-a-revision","entries":[{"provider":"openai-codex","model":"gpt-99.2-sol","thinking":"high"}]}`,
		`{"revision":"` + rev + `","entries":[{"provider":"openai-codex","model":"gpt-99.2-sol","thinking":"extreme"}]}`,
		`{"revision":"` + rev + `","entries":[{"provider":"openai-codex","model":"gpt-99.2-sol","thinking":"high"},{"provider":"openai-codex","model":"gpt-99.2-sol","thinking":"low"}]}`,
		`{"revision":"` + rev + `","entries":[{"provider":"openai-codex","model":"gpt-99.2-sol","thinking":"high"}],"extra":1}`,
	} {
		if w := modelListRequest(t, handler, http.MethodPut, body); w.Code != 400 {
			t.Fatalf("accepted %s: %d %s", body, w.Code, w.Body)
		}
	}
	after, _ := os.ReadFile(settingsPath)
	if string(before) != string(after) {
		t.Fatal("a refused list write changed settings")
	}
	if !jsoncheck.NoDuplicates(after) {
		t.Fatal("settings became invalid JSON")
	}
}

func TestPiModelListChosenLevelStartsConversation(t *testing.T) {
	p, home, cfg := piModelListFixture(t)
	cfg.Home = home
	cfg.Username = "synthetic"
	settingsPath := filepath.Join(home, ".pi", "agent", "settings.json")
	if err := os.WriteFile(settingsPath, []byte(`{"defaultProvider":"openai-codex","defaultModel":"gpt-99.2-sol","defaultThinkingLevel":"low"}`), 0600); err != nil {
		t.Fatal(err)
	}
	handler := PiModelListHandler(cfg, func(*http.Request) bool { return true }, p)
	w := putModelList(t, handler, `[{"provider":"openai-codex","model":"gpt-99.2-sol","thinking":"high"},{"provider":"openai-codex","model":"gpt-99.0-luna","thinking":"low"}]`)
	if w.Code != 200 {
		t.Fatalf("put: %d %s", w.Code, w.Body)
	}
	read := runPiSettingsNode(t, p, home, `console.log(JSON.stringify({enabled: settings.getEnabledModels(), levels: settings.getAllModelThinkingLevels(), level: settings.getModelThinkingLevel("openai-codex", "gpt-99.2-sol")}));`)
	var piRead struct {
		Enabled []string          `json:"enabled"`
		Levels  map[string]string `json:"levels"`
		Level   string            `json:"level"`
	}
	if err := json.Unmarshal([]byte(read), &piRead); err != nil {
		t.Fatalf("pinned Pi read: %v: %s", err, read)
	}
	if !slices.Equal(piRead.Enabled, []string{"openai-codex/gpt-99.2-sol", "openai-codex/gpt-99.0-luna"}) || piRead.Levels["openai-codex/gpt-99.2-sol"] != "high" || piRead.Level != "high" {
		t.Fatalf("pinned Pi read wrong: %+v", piRead)
	}
	// A conversation started after the page's list write runs with the chosen
	// model and its own level, not Pi's former defaultThinkingLevel.
	if err := os.MkdirAll(filepath.Join(home, "src", "project"), 0700); err != nil {
		t.Fatal(err)
	}
	script := filepath.Join(home, "fake-pi")
	if err := os.WriteFile(script, []byte(heldFakePi), 0700); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	c := ConversationHandlerWithFixtureRuntime(ctx, cfg, func(*http.Request) bool { return true }, func(context.Context) string { return "connected" }, home, &core.PiRuntimeConfig{Node: script, Entry: filepath.Join(home, "pi", "entry"), Manifest: filepath.Join(home, "pi", "manifest")})
	c.writerProc = t.TempDir()
	defer func() {
		c.shutdown()
		cancel()
	}()
	workspace := opaque("ws_", cfg.QualifiedSubject()+":project")
	req := httptest.NewRequest(http.MethodPost, "http://unix/x", strings.NewReader(`{"workspace_id":"`+workspace+`"}`))
	req.Header.Set("Content-Type", "application/json")
	reply := httptest.NewRecorder()
	c.create(reply, req)
	if reply.Code != 200 {
		t.Fatalf("create: %d %s", reply.Code, reply.Body)
	}
	var started struct {
		StartupChoice *piStartupChoice `json:"startup_choice"`
	}
	if err := json.Unmarshal(reply.Body.Bytes(), &started); err != nil {
		t.Fatal(err)
	}
	if started.StartupChoice == nil || started.StartupChoice.Provider != "openai-codex" || started.StartupChoice.Model != "gpt-99.2-sol" || started.StartupChoice.Thinking != "high" {
		t.Fatalf("started conversation choice: %+v", started.StartupChoice)
	}
}

func TestPiModelListKeepOldAndUses(t *testing.T) {
	p, home, cfg := piModelListFixture(t)
	if err := os.MkdirAll(filepath.Join(home, "src", "project"), 0700); err != nil {
		t.Fatal(err)
	}
	handler := PiModelListHandler(cfg, func(*http.Request) bool { return true }, p)
	w := putModelList(t, handler, `[{"provider":"openai-codex","model":"gpt-98-sol","thinking":"high"}]`)
	if w.Code != 200 {
		t.Fatalf("put old: %d %s", w.Code, w.Body)
	}
	var reply modelListResponse
	if err := json.Unmarshal(w.Body.Bytes(), &reply); err != nil || len(reply.Entries) != 1 || reply.Entries[0].Update == nil || reply.Entries[0].Update.Model != "gpt-99.2-sol" || reply.Entries[0].Update.Name != "GPT-99.2 Sol" {
		t.Fatalf("newer offer: %+v %v", reply, err)
	}
	workspace := workspaceID(cfg, Workspace{Name: "project"})
	choice := piStartupChoice{Provider: "openai-codex", Model: "gpt-98-sol", Thinking: "high"}
	if _, err := applyPreferences(home, preferencesWrite{WorkspaceModel: &workspaceModelChange{id: workspace, choice: &choice}}); err != nil {
		t.Fatal(err)
	}
	sched := schedule{ID: "sch_0123456789abcdef", Name: "Weekly review", WorkspaceID: workspace, Prompt: "Check the output.", Every: "daily", Time: "06:00", Zone: "UTC", Model: "openai-codex/gpt-98-sol", Notify: "always", State: "active", CreatedBy: scheduleChange{At: stamp(time.Now()), What: "created"}, Runs: []scheduleRun{}}
	if err := saveSchedules(home, schedulesFile{Schedules: []schedule{sched}}); err != nil {
		t.Fatal(err)
	}
	w = modelListRequest(t, handler, http.MethodGet, "")
	if err := json.Unmarshal(w.Body.Bytes(), &reply); err != nil || w.Code != 200 {
		t.Fatalf("get uses: %d %s %v", w.Code, w.Body, err)
	}
	entry := reply.Entries[0]
	if len(entry.UsedBy.Schedules) != 1 || entry.UsedBy.Schedules[0].ID != sched.ID || entry.UsedBy.Schedules[0].Name != sched.Name || len(entry.UsedBy.Workspaces) != 1 || entry.UsedBy.Workspaces[0].ID != workspace || entry.UsedBy.Workspaces[0].Name != "project" {
		t.Fatalf("used_by: %+v", entry.UsedBy)
	}

	w = modelListRequest(t, handler, http.MethodPost, `{"action":"keep_old","provider":"openai-codex","model":"gpt-98-sol"}`)
	var keptReply modelListResponse
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &keptReply) != nil || keptReply.Entries[0].Update != nil || !slices.Equal(keptReply.KeptOld, []string{"openai-codex/gpt-98-sol"}) {
		t.Fatalf("keep old: %d %s", w.Code, w.Body)
	}
	// Another device reads the same answer from the account preferences.
	other := PiModelListHandler(cfg, func(*http.Request) bool { return true }, p)
	w = modelListRequest(t, other, http.MethodGet, "")
	var otherReply modelListResponse
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &otherReply) != nil || otherReply.Entries[0].Update != nil {
		t.Fatalf("another device saw kept offer: %d %s", w.Code, w.Body)
	}
	prefs, err := readPreferences(home)
	if err != nil || !slices.Equal(prefs.ModelUpdatesKept, []string{"openai-codex/gpt-98-sol"}) {
		t.Fatalf("preferences kept: %+v %v", prefs.ModelUpdatesKept, err)
	}
	w = modelListRequest(t, handler, http.MethodPost, `{"action":"forget_old","provider":"openai-codex","model":"gpt-98-sol"}`)
	var forgotten modelListResponse
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &forgotten) != nil || forgotten.Entries[0].Update == nil || len(forgotten.KeptOld) != 0 {
		t.Fatalf("forget old: %d %s", w.Code, w.Body)
	}
	// Taking the newer version replaces it in place and keeps the level.
	w = putModelList(t, handler, `[{"provider":"openai-codex","model":"gpt-99.2-sol","thinking":"high"}]`)
	var taken modelListResponse
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &taken) != nil || len(taken.Entries) != 1 || taken.Entries[0].Model != "gpt-99.2-sol" || taken.Entries[0].Thinking != "high" || taken.Entries[0].Update != nil {
		t.Fatalf("taking newer version: %d %s", w.Code, w.Body)
	}
	// A missing old preferences file reads as nothing kept.
	if err := os.Remove(filepath.Join(home, ".config", "open-habitat", "preferences.json")); err != nil {
		t.Fatal(err)
	}
	prefs, err = readPreferences(home)
	if err != nil || len(prefs.ModelUpdatesKept) != 0 {
		t.Fatalf("missing preferences: %+v %v", prefs.ModelUpdatesKept, err)
	}
}

func TestPiModelListRejectsStaleWrite(t *testing.T) {
	p, home, cfg := piModelListFixture(t)
	settingsPath := filepath.Join(home, ".pi", "agent", "settings.json")
	if err := os.WriteFile(settingsPath, []byte(`{"enabledModels":["openai-codex/gpt-99.2-sol","openai-codex/gpt-99.0-luna"],"modelThinkingLevels":{"openai-codex/gpt-99.2-sol":"medium","openai-codex/gpt-99.0-luna":"medium"}}`), 0600); err != nil {
		t.Fatal(err)
	}
	handler := PiModelListHandler(cfg, func(*http.Request) bool { return true }, p)
	stale := currentModelListRevision(t, handler)
	// Pi changes the levels (not the list) after this revision was read.
	runPiSettingsNode(t, p, home, `settings.setModelThinkingLevel("openai-codex", "gpt-99.0-luna", "high"); await settings.flush(); for (const failure of settings.drainErrors()) throw failure.error;`)
	before, _ := os.ReadFile(settingsPath)
	w := modelListRequest(t, handler, http.MethodPut, `{"revision":"`+stale+`","entries":[{"provider":"openai-codex","model":"gpt-99.2-sol","thinking":"low"}]}`)
	if w.Code != 409 || !strings.Contains(w.Body.String(), `"model_list_stale"`) {
		t.Fatalf("stale level write: %d %s", w.Code, w.Body)
	}
	after, _ := os.ReadFile(settingsPath)
	if string(before) != string(after) {
		t.Fatal("stale write changed settings")
	}
	// A fresh revision succeeds, then another device's list change makes it stale.
	rev := currentModelListRevision(t, handler)
	runPiSettingsNode(t, p, home, `settings.setEnabledModels(["openai-codex/gpt-99.0-luna"]); await settings.flush(); for (const failure of settings.drainErrors()) throw failure.error;`)
	w = modelListRequest(t, handler, http.MethodPut, `{"revision":"`+rev+`","entries":[{"provider":"openai-codex","model":"gpt-99.2-sol","thinking":"low"}]}`)
	if w.Code != 409 || !strings.Contains(w.Body.String(), `"model_list_stale"`) {
		t.Fatalf("stale list write: %d %s", w.Code, w.Body)
	}
}

func TestPiModelListPreservesUnrepresentedPatterns(t *testing.T) {
	p, home, cfg := piModelListFixture(t)
	settingsPath := filepath.Join(home, ".pi", "agent", "settings.json")
	if err := os.WriteFile(settingsPath, []byte(`{"enabledModels":["openai-codex/gpt-*","openai-codex/gpt-99.2-sol:low","anthropic/claude-*","openai-codex/gpt-99.0-luna"]}`), 0600); err != nil {
		t.Fatal(err)
	}
	handler := PiModelListHandler(cfg, func(*http.Request) bool { return true }, p)
	w := modelListRequest(t, handler, http.MethodGet, "")
	var reply modelListResponse
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &reply) != nil || len(reply.Entries) != 2 || reply.Entries[0].Model != "gpt-99.2-sol" || reply.Entries[0].Thinking != "low" {
		t.Fatalf("projection: %d %s %+v", w.Code, w.Body, reply)
	}
	w = putModelList(t, handler, `[{"provider":"openai-codex","model":"gpt-99.2-sol","thinking":"high"},{"provider":"openai-codex","model":"gpt-99.0-luna","thinking":"low"}]`)
	if w.Code != 200 {
		t.Fatalf("put: %d %s", w.Code, w.Body)
	}
	read := runPiSettingsNode(t, p, home, `console.log(JSON.stringify({enabled: settings.getEnabledModels(), levels: settings.getAllModelThinkingLevels()}));`)
	var piRead struct {
		Enabled []string          `json:"enabled"`
		Levels  map[string]string `json:"levels"`
	}
	if err := json.Unmarshal([]byte(read), &piRead); err != nil {
		t.Fatalf("pinned Pi read: %v: %s", err, read)
	}
	want := []string{"openai-codex/gpt-*", "openai-codex/gpt-99.2-sol", "anthropic/claude-*", "openai-codex/gpt-99.0-luna"}
	if !slices.Equal(piRead.Enabled, want) || piRead.Levels["openai-codex/gpt-99.2-sol"] != "high" || piRead.Levels["openai-codex/gpt-99.0-luna"] != "low" {
		t.Fatalf("preserved patterns wrong: %+v want %v", piRead, want)
	}
}

func TestPiModelListPutStartsOneHelper(t *testing.T) {
	p, _, cfg := piModelListFixture(t)
	handler := PiModelListHandler(cfg, func(*http.Request) bool { return true }, p)
	revision := currentModelListRevision(t, handler)
	dir := t.TempDir()
	wrapper, calls := filepath.Join(dir, "node"), filepath.Join(dir, "calls")
	if err := os.Symlink(p.Node, filepath.Join(dir, "real-node")); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(wrapper, []byte("#!/bin/sh\nprintf '%s\\n' \"$6\" >> \"${0%/*}/calls\"\nexec \"${0%/*}/real-node\" \"$@\"\n"), 0700); err != nil {
		t.Fatal(err)
	}
	p.Node = wrapper
	w := modelListRequest(t, handler, http.MethodPut, `{"revision":"`+revision+`","entries":[{"provider":"openai-codex","model":"gpt-99.0-luna","thinking":"high"}]}`)
	if w.Code != 200 {
		t.Fatalf("put: %d %s", w.Code, w.Body)
	}
	data, err := os.ReadFile(calls)
	if err != nil || string(data) != "model-list-update\n" {
		t.Fatalf("expected just model-list-update, got %q: %v", data, err)
	}
}

func TestPiModelListReportsUnrepresentedPatterns(t *testing.T) {
	p, home, cfg := piModelListFixture(t)
	settingsPath := filepath.Join(home, ".pi", "agent", "settings.json")
	if err := os.WriteFile(settingsPath, []byte(`{"enabledModels":["openai-codex/*"]}`), 0600); err != nil {
		t.Fatal(err)
	}
	handler := PiModelListHandler(cfg, func(*http.Request) bool { return true }, p)
	var reply struct {
		Chosen                   bool  `json:"chosen"`
		Entries                  []any `json:"entries"`
		HasUnrepresentedPatterns bool  `json:"has_unrepresented_patterns"`
	}
	w := modelListRequest(t, handler, http.MethodGet, "")
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &reply) != nil || !reply.Chosen || len(reply.Entries) != 0 || !reply.HasUnrepresentedPatterns {
		t.Fatalf("pattern-only list: %d %s %+v", w.Code, w.Body, reply)
	}
	if err := os.WriteFile(settingsPath, []byte(`{"enabledModels":["openai-codex/gpt-99.2-sol"]}`), 0600); err != nil {
		t.Fatal(err)
	}
	w = modelListRequest(t, handler, http.MethodGet, "")
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &reply) != nil || !reply.Chosen || len(reply.Entries) != 1 || reply.HasUnrepresentedPatterns {
		t.Fatalf("exact list: %d %s %+v", w.Code, w.Body, reply)
	}
}

func TestPiModelListRemovalKeepsLevel(t *testing.T) {
	p, home, cfg := piModelListFixture(t)
	settingsPath := filepath.Join(home, ".pi", "agent", "settings.json")
	if err := os.WriteFile(settingsPath, []byte(`{"enabledModels":["openai-codex/gpt-99.2-sol","openai-codex/gpt-99.0-luna"],"defaultProvider":"openai-codex","defaultModel":"gpt-99.2-sol","defaultThinkingLevel":"low","modelThinkingLevels":{"openai-codex/gpt-99.2-sol":"high"}}`), 0600); err != nil {
		t.Fatal(err)
	}
	handler := PiModelListHandler(cfg, func(*http.Request) bool { return true }, p)
	w := putModelList(t, handler, `[{"provider":"openai-codex","model":"gpt-99.0-luna","thinking":"medium"}]`)
	if w.Code != 200 {
		t.Fatalf("put: %d %s", w.Code, w.Body)
	}
	read := runPiSettingsNode(t, p, home, `console.log(JSON.stringify({enabled: settings.getEnabledModels(), levels: settings.getAllModelThinkingLevels()}));`)
	var piRead struct {
		Enabled []string          `json:"enabled"`
		Levels  map[string]string `json:"levels"`
	}
	if err := json.Unmarshal([]byte(read), &piRead); err != nil {
		t.Fatalf("pinned Pi read: %v: %s", err, read)
	}
	if !slices.Equal(piRead.Enabled, []string{"openai-codex/gpt-99.0-luna"}) || piRead.Levels["openai-codex/gpt-99.2-sol"] != "high" {
		t.Fatalf("removal changed a level: %+v", piRead)
	}
	c := &ConversationController{home: home, runtime: &core.PiRuntimeConfig{Node: p.Node, Entry: p.Entry, Manifest: p.Manifest}}
	choice, err := c.defaultStartupChoice(context.Background())
	if err != nil || choice == nil || choice.Model != "gpt-99.2-sol" || choice.Thinking != "high" {
		t.Fatalf("default conversation lost its level: %+v %v", choice, err)
	}
}

func TestBasicModelPairsRule(t *testing.T) {
	models := []piModel{
		{Provider: "openai-codex", ID: "gpt-6.1-astra", Name: "Astra"},
		{Provider: "openai-codex", ID: "gpt-6.1-sol", Name: "Sol"},
		{Provider: "openai-codex", ID: "gpt-6.1-terra", Name: "Terra"},
		{Provider: "openai-codex", ID: "gpt-6.1-luna", Name: "Luna"},
		{Provider: "claude-bridge", ID: "claude-opus-5-6", Name: "Opus"},
		{Provider: "claude-bridge", ID: "claude-sonnet-5-6", Name: "Sonnet"},
		{Provider: "claude-bridge", ID: "claude-haiku-5-6", Name: "Haiku"},
		{Provider: "claude-bridge", ID: "claude-fable-5-6", Name: "Fable"},
		{Provider: "claude-bridge", ID: "claude-fable-5-5", Name: "Older Fable"},
		{Provider: "anthropic", ID: "claude-opus-5-6", Name: "Opus key"},
		{Provider: "kimi-coding", ID: "k3", Name: "Kimi"},
		{Provider: "openai-codex", ID: "gpt-6-sol", Name: "Older Sol"},
	}
	groupModels(models)
	got := basicModelPairs(models)
	want := []string{
		"openai-codex/gpt-6.1-astra", "openai-codex/gpt-6.1-sol", "openai-codex/gpt-6.1-luna",
		"claude-bridge/claude-opus-5-6", "claude-bridge/claude-sonnet-5-6", "claude-bridge/claude-fable-5-6",
		"kimi-coding/k3",
	}
	if !slices.Equal(got, want) {
		t.Fatalf("basic list: got %v want %v", got, want)
	}
	enabled := []string{"claude-bridge/claude-sonnet-5-6"}
	entries, chosen := modelListEntries(piModelSettingsResult{EnabledModels: &enabled}, models, nil, nil)
	if !chosen || len(entries) != 1 || entries[0].Model != "claude-sonnet-5-6" {
		t.Fatalf("chosen list changed: %v", entries)
	}
	models[0].Outcome, models[0].ObservedAt = "refused", time.Now().UTC().Format(time.RFC3339)
	if got := basicModelPairs(models); slices.Contains(got, "openai-codex/gpt-6.1-astra") {
		t.Fatalf("recently refused model stayed in basic list: %v", got)
	}
}
