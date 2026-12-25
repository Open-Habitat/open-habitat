//go:build linux

package daemon

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/guestmessage"
	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/internal/transport"
)

var noSiteRules siteRulesReader = func() (siterules.Snapshot, error) { return siterules.Snapshot{}, nil }

// ruleSwitch is a published snapshot the test changes while work goes on.
type ruleSwitch struct {
	now atomic.Pointer[siterules.Snapshot]
	bad atomic.Bool
}

func (r *ruleSwitch) set(t *testing.T, providers, ownKeys string) {
	t.Helper()
	d := siterules.EmptyDeclarations()
	for id, v := range map[siterules.ID]string{siterules.AIProviders: providers, siterules.AIOwnKeys: ownKeys} {
		d.Entries = append(d.Entries, siterules.Entry{Key: siterules.Key{For: siterules.Everyone, ID: id}, Value: json.RawMessage(v)})
	}
	facts, err := siterules.Resolve(d, siterules.EmptyBrowser())
	if err != nil {
		t.Fatal(err)
	}
	r.now.Store(&siterules.Snapshot{Version: siterules.Version, Revision: 1, Entries: facts})
}

func (r *ruleSwitch) read() (siterules.Snapshot, error) {
	if r.bad.Load() {
		return siterules.Snapshot{}, siterules.ErrUnavailable
	}
	if s := r.now.Load(); s != nil {
		return *s, nil
	}
	return siterules.Snapshot{}, nil
}

func TestAIRuleExtensionCarriesThePersonsLanguage(t *testing.T) {
	if got := string(aiRuleExtensionFor("/host", "person", true)); !strings.Contains(got, "const language = 'fi';") {
		t.Fatal("Finnish preference did not reach the rule extension")
	}
	if got := string(aiRuleExtensionFor("/host", "person", false)); !strings.Contains(got, "const language = 'en';") {
		t.Fatal("default preference did not reach the rule extension")
	}
}

func TestMicrosoftCeilingReadsAppliedRulesAtUse(t *testing.T) {
	rules := &ruleSwitch{}
	ceiling := siteRulesReader(rules.read).microsoftCeiling
	if got := ceiling(); got != siterules.MicrosoftFull {
		t.Fatal("an earlier snapshot should retain Full", got)
	}
	rules.now.Store(&siterules.Snapshot{Revision: 7, Entries: []siterules.Fact{{Entry: siterules.Entry{
		Key: siterules.Key{ID: siterules.MicrosoftMaxLevel, For: siterules.Everyone}, Value: json.RawMessage(`"read"`),
	}}}})
	if got := ceiling(); got != siterules.MicrosoftRead {
		t.Fatal("did not reread the ceiling", got)
	}
	rules.bad.Store(true)
	if got := ceiling(); got != siterules.MicrosoftOff {
		t.Fatal("unreadable rules didn't fail closed", got)
	}
	legacy := siteRulesReader(func() (siterules.Snapshot, error) { return siterules.Snapshot{}, core.ErrOperatorFileMissing })
	if got := legacy.microsoftCeiling(); got != siterules.MicrosoftFull {
		t.Fatal("a pre-rules installation did not retain Full", got)
	}
}

func TestCloudCeilingsReadTheSameAppliedRulesAtUse(t *testing.T) {
	rules := &ruleSwitch{}
	ceiling := siteRulesReader(rules.read).cloudCeilings
	full := siterules.CloudCeilings{Google: siterules.CloudFull, Dropbox: siterules.CloudFull}
	if got := ceiling(); got != full {
		t.Fatal("earlier snapshot", got)
	}
	rules.now.Store(&siterules.Snapshot{Revision: 7, Entries: []siterules.Fact{
		{Entry: siterules.Entry{Key: siterules.Key{ID: siterules.GoogleMaxLevel, For: siterules.Everyone}, Value: json.RawMessage(`"read"`)}},
		{Entry: siterules.Entry{Key: siterules.Key{ID: siterules.DropboxMaxLevel, For: siterules.Everyone}, Value: json.RawMessage(`"app_folder"`)}},
	}})
	if got := ceiling(); got.Google != siterules.CloudRead || got.Dropbox != siterules.CloudAppFolder {
		t.Fatal("updated rules", got)
	}
	rules.bad.Store(true)
	if got := ceiling(); got.Google != siterules.CloudOff || got.Dropbox != siterules.CloudOff {
		t.Fatal("unreadable rules", got)
	}
	legacy := siteRulesReader(func() (siterules.Snapshot, error) { return siterules.Snapshot{}, core.ErrOperatorFileMissing })
	if got := legacy.cloudCeilings(); got != full {
		t.Fatal("no rule file", got)
	}
}

func modelProviders(r piModelsResponse) []string {
	out := []string{}
	for _, m := range r.Models {
		if !slices.Contains(out, m.Provider) {
			out = append(out, m.Provider)
		}
	}
	slices.Sort(out)
	return out
}

func ruleOff(r piModelsResponse, provider string) string {
	for _, route := range r.Routes {
		if route.Provider == provider {
			return route.RuleOff
		}
	}
	return "missing"
}

// The pinned Pi's own catalog, credentials and default while the rules narrow
// and widen: nothing native changes, so lifting the rule restores everything.
func TestAIRulesPauseNativeModelsWithoutChangingThem(t *testing.T) {
	p, home := piFixture(t)
	rules := &ruleSwitch{}
	p.SiteRules = rules.read
	ctx := context.Background()
	siteKey, ownKey := "sk-ant-api03-"+strings.Repeat("S", 40), "sk-"+strings.Repeat("o", 40)
	if got := p.SeedSiteKey(ctx, "anthropic", siteKey); got != "seeded" {
		t.Fatal(got)
	}
	if _, err := p.credentials(ctx, "save", "openai", ownKey); err != nil {
		t.Fatal(err)
	}
	auth, settings := filepath.Join(home, ".pi/agent/auth.json"), filepath.Join(home, ".pi/agent/settings.json")
	native := func() string {
		a, _ := os.ReadFile(auth)
		s, _ := os.ReadFile(settings)
		return string(a) + string(s)
	}
	before := native()
	open, err := p.catalog(ctx, "")
	if err != nil || open.DefaultProvider == nil || *open.DefaultProvider != "openai" || !slices.Contains(modelProviders(open), "anthropic") {
		t.Fatalf("unlimited: %+v %v", open.DefaultProvider, err)
	}

	rules.set(t, `["anthropic"]`, `true`)
	narrow, err := p.catalog(ctx, "")
	if err != nil {
		t.Fatal(err)
	}
	if got := modelProviders(narrow); !slices.Equal(got, []string{"anthropic"}) || ruleOff(narrow, "openai") != siterules.RouteOff || ruleOff(narrow, "claude-bridge") != siterules.RouteOff || ruleOff(narrow, "anthropic") != "" {
		t.Fatalf("narrowed catalog: %v %+v", got, narrow.Routes)
	}
	if narrow.DefaultProvider == nil || *narrow.DefaultProvider != "anthropic" || narrow.DefaultModel == nil || narrow.PausedDefault != "openai/"+*open.DefaultModel {
		t.Fatalf("stand-in: %+v", narrow)
	}

	// Personal keys off: the site's copy works, the person's own is paused.
	rules.set(t, `"all"`, `false`)
	keys, err := p.catalog(ctx, "")
	if err != nil || slices.Contains(modelProviders(keys), "openai") || !slices.Contains(modelProviders(keys), "anthropic") || ruleOff(keys, "openai") != siterules.OwnKeyOff || ruleOff(keys, "anthropic") != "" {
		t.Fatalf("own keys off: %v %+v %v", modelProviders(keys), keys.Routes, err)
	}

	for name, limit := range map[string]func(){
		"an empty list":    func() { rules.set(t, `[]`, `true`) },
		"unreadable rules": func() { rules.bad.Store(true) },
	} {
		limit()
		none, err := p.catalog(ctx, "")
		if err != nil || len(none.Models) != 0 || none.DefaultProvider != nil || none.DefaultModel != nil || none.PausedDefault == "" {
			t.Fatalf("%s: %+v %v", name, none, err)
		}
		rules.bad.Store(false)
	}
	if native() != before {
		t.Fatal("a rule changed Pi's own credentials or settings")
	}
	rules.set(t, `"all"`, `true`)
	again, err := p.catalog(ctx, "")
	if err != nil || again.PausedDefault != "" || *again.DefaultProvider != "openai" || *again.DefaultModel != *open.DefaultModel || len(again.Models) != len(open.Models) {
		t.Fatalf("restored: %+v %v", again, err)
	}
}

// A copy given before copies were marked looks like a personal key until the
// gateway's fingerprints mark it; a personal key never is.
func TestMarkSiteKeyMarksOnlyTheSitesCopy(t *testing.T) {
	p, home := piFixture(t)
	ctx := context.Background()
	site := "sk-ant-api03-" + strings.Repeat("S", 40)
	auth := filepath.Join(home, ".pi/agent/auth.json")
	if err := os.MkdirAll(filepath.Dir(auth), 0700); err != nil {
		t.Fatal(err)
	}
	for held, want := range map[string]struct {
		state  string
		marked bool
	}{site: {"current", true}, "sk-ant-api03-" + strings.Repeat("P", 40): {"own", false}} {
		if err := os.WriteFile(auth, []byte(`{"anthropic":{"type":"api_key","key":"`+held+`"}}`), 0600); err != nil {
			t.Fatal(err)
		}
		state, err := p.MarkSiteKey(ctx, "anthropic", SiteKeyInput{Salt: testSalt, Current: testFingerprint(site), Earlier: []string{}})
		if err != nil || state != want.state || siteKeyCopy(home, "anthropic") != want.marked {
			t.Fatalf("%s: %s %v", want.state, state, err)
		}
		if b, _ := os.ReadFile(auth); !strings.Contains(string(b), held) {
			t.Fatal("marking changed the key")
		}
	}
}

func TestAIRulesRefuseConnectingButNotWithdrawing(t *testing.T) {
	p, home := piFixture(t)
	rules := &ruleSwitch{}
	p.SiteRules = rules.read
	cfg := transport.Config{Home: home, UID: os.Geteuid(), Provider: "local", Subject: "synthetic"}
	yes := func(*http.Request) bool { return true }
	credentials := PiCredentialsHandler(cfg, yes, p)
	call := func(h http.Handler, method, path, body string) (int, string) {
		t.Helper()
		var r *http.Request
		if body == "" {
			r = httptest.NewRequest(method, "http://unix"+path, nil)
		} else {
			r = httptest.NewRequest(method, "http://unix"+path, strings.NewReader(body))
			r.Header.Set("Content-Type", "application/json")
		}
		r.RequestURI = path
		r.Header.Set("X-Agent-Host-Session", strings.Repeat("s", 43))
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		var e struct {
			Error struct {
				Code string `json:"code"`
			} `json:"error"`
		}
		_ = json.Unmarshal(w.Body.Bytes(), &e)
		return w.Code, e.Error.Code
	}
	save := `{"provider":"openai","key":"sk-` + strings.Repeat("o", 40) + `"}`
	if code, _ := call(credentials, "POST", PiCredentialsPath, save); code != 200 {
		t.Fatalf("save without rules: %d", code)
	}
	rules.set(t, `["openai"]`, `false`)
	if code, reason := call(credentials, "POST", PiCredentialsPath, save); code != 409 || reason != siterules.CapabilityOff {
		t.Fatalf("personal key filed against the rule: %d %s", code, reason)
	}
	for path, h := range map[string]http.Handler{
		claudeLoginPath:                 ClaudeLoginHandler(cfg, yes, p),
		googleLoginPath:                 GoogleLoginHandler(cfg, yes, p),
		"/api/v1/onboarding/pi/attempt": PiAttemptHandler(cfg, yes, p, func() {}),
	} {
		if code, reason := call(h, "POST", path, ""); code != 409 || reason != siterules.CapabilityOff {
			t.Errorf("%s started a sign-in: %d %s", path, code, reason)
		}
	}
	if code, reason := call(ClaudeLoginHandler(cfg, yes, p), "PUT", claudeLoginPath, `{"attempt_id":"x","code":"synthetic-code"}`); reason != siterules.CapabilityOff {
		t.Errorf("a pending sign-in was completed: %d %s", code, reason)
	}
	if code, _ := call(credentials, "DELETE", PiCredentialsPath+"/openai", ""); code != 200 {
		t.Fatalf("a paused key could not be removed: %d", code)
	}
}

func refusalOf(t *testing.T, w *httptest.ResponseRecorder) aiRuleRefusal {
	t.Helper()
	var reply struct {
		Error struct {
			Code    string        `json:"code"`
			Message string        `json:"message"`
			Details aiRuleRefusal `json:"details"`
		} `json:"error"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &reply); err != nil || w.Code != 409 || reply.Error.Code != siterules.CapabilityOff || reply.Error.Message == "" {
		t.Fatalf("not a rule refusal: %d %s", w.Code, w.Body)
	}
	return reply.Error.Details
}

// The rule narrows during a turn: the turn's reply arrives, the next message
// is refused with the alternative and is not in Pi's history, and the same
// conversation goes on once the rule is lifted.
func TestAIRuleRefusesTheNextTurnOnly(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	rules := &ruleSwitch{}
	c.FixtureSetSiteRules(rules.read)
	c.FixtureSetAIAlternative(func(l siterules.AI) string {
		if l.Off("openai-codex", false) == "" {
			return "openai-codex/gpt-example"
		}
		return ""
	})
	w := h.post(c.create, `{"workspace_id":"`+h.workspace+`","provider":"claude-bridge","model":"claude-example"}`)
	if w.Code != 200 {
		t.Fatalf("create: %d %s", w.Code, w.Body)
	}
	var made struct {
		AgentID string `json:"agent_id"`
	}
	_ = json.Unmarshal(w.Body.Bytes(), &made)
	id := strings.TrimPrefix(made.AgentID, "pi:")
	h.converse(c, id, "First", heldA)

	rules.set(t, `["openai-codex"]`, `true`)
	if r := refusalOf(t, h.send(c, id, "Second", heldB)); r.Provider != "claude-bridge" || r.Reason != siterules.RouteOff || r.Alternative != "openai-codex/gpt-example" {
		t.Fatalf("refusal %+v", r)
	}
	// The message that was already taken is still that message.
	if w := h.send(c, id, "First", heldA); w.Code != 200 {
		t.Fatalf("a repeat of the finished turn: %d %s", w.Code, w.Body)
	}
	if got := h.prompts(); len(got) != 1 {
		t.Fatalf("Pi received a refused message: %q", got)
	}
	refusalOf(t, h.post(c.create, `{"workspace_id":"`+h.workspace+`","provider":"claude-bridge","model":"claude-example"}`))
	if w := h.post(c.create, `{"workspace_id":"`+h.workspace+`","provider":"openai-codex","model":"gpt-example"}`); w.Code != 200 {
		t.Fatalf("the allowed route: %d %s", w.Code, w.Body)
	}
	rules.set(t, `[]`, `true`)
	if r := refusalOf(t, h.send(c, id, "Third", heldB)); r.Alternative != "" {
		t.Fatalf("an empty list named an alternative: %+v", r)
	}
	rules.bad.Store(true)
	if r := refusalOf(t, h.send(c, id, "Third", heldB)); r.Reason != siterules.RulesUnknown {
		t.Fatalf("unreadable rules: %+v", r)
	}
	rules.bad.Store(false)
	rules.set(t, `"all"`, `true`)
	h.converse(c, id, "Second", heldB)
}

// A scheduled run on a paused route is skipped, never moved to another model,
// never counted as a failure, and runs again after the rule is lifted.
func TestAIRuleSkipsScheduledRunsWithoutPausingTheSchedule(t *testing.T) {
	h := newHeldHarness(t)
	c, stop := h.daemon()
	defer stop()
	rules := &ruleSwitch{}
	c.FixtureSetSiteRules(rules.read)
	id := h.create(c)
	h.converse(c, id, "Every day", heldA)
	cur := h.current(c, id)
	var clock atomic.Int64
	at := func(day int) { clock.Store(time.Date(2026, 12, day, 6, 0, 0, 0, time.UTC).Unix()) }
	at(1)
	c.wakeClock = func() time.Time { return time.Unix(clock.Load(), 0).UTC() }
	fake := &fakeRuns{outcome: "done"}
	c.scheduleStart, c.runOutcomeOf = fake.start, fake.outcomeOf
	const model = "claude-bridge/claude-example"
	body := scheduleBodyJSON("Check notes", map[string]any{"every": "daily", "on": nil, "time": "03:00", "zone": "UTC", "model": model})
	rules.set(t, `["openai-codex"]`, `true`)
	if status, reply := h.agentSchedule(c, "POST", "", cur, body); status != 409 || errCode(reply) != siterules.CapabilityOff {
		t.Fatalf("created on a paused route: %d %v", status, reply)
	}
	rules.set(t, `"all"`, `true`)
	if status, reply := h.agentSchedule(c, "POST", "", cur, body); status != 200 {
		t.Fatalf("create: %d %v", status, reply)
	}
	rules.set(t, `["openai-codex"]`, `true`)
	const days = scheduleFailuresToPause + 1
	for day := 2; day < 2+days; day++ {
		at(day)
		c.processDueSchedules(context.Background())
	}
	s := h.storedSchedules()[0]
	if s.State != "active" || s.Model != model || len(s.Runs) != days || s.Runs[days-1].State != "skipped" || s.Runs[days-1].Reason != siterules.CapabilityOff {
		t.Fatalf("after %d skipped runs: %+v", days, s)
	}
	if reply, status, code := c.runNow(s.ID, "person"); status != 409 || code != siterules.CapabilityOff || reply["refusal"] == nil {
		t.Fatalf("run now: %v %d %s", reply, status, code)
	}
	rules.set(t, `"all"`, `true`)
	at(2 + days)
	if c.processDueSchedules(context.Background()) != 1 {
		t.Fatal("the schedule did not resume by itself")
	}
	s = h.storedSchedules()[0]
	if r := s.Runs[len(s.Runs)-1]; r.State == "skipped" || r.Model == nil || *r.Model != model {
		t.Fatalf("run after the rule: %+v", r)
	}
}

func TestAIRuleRefusesWorkersByName(t *testing.T) {
	cfg, runtime, root := workerTestRuntime(t)
	t.Chdir(root)
	rules := &ruleSwitch{}
	resolve := func(harness string, args ...string) workerModelReply {
		t.Helper()
		b, _ := json.Marshal(workerModelRequest{SchemaVersion: 1, Harness: harness, Profile: "default", Executable: harness, Args: append([]string{}, args...), LaunchDir: root, Interaction: "autonomous"})
		var out bytes.Buffer
		if err := resolveWorkerModelWire(context.Background(), cfg, bytes.NewReader(b), &out, func() (*core.PiRuntimeConfig, error) { return runtime, nil }, rules.read); err != nil {
			t.Fatal(err)
		}
		var reply workerModelReply
		if err := json.Unmarshal(out.Bytes(), &reply); err != nil {
			t.Fatal(err)
		}
		return reply
	}
	workerTestFile(t, filepath.Join(cfg.Home, ".pi", "agent", "auth.json"), `{"anthropic":{"type":"api_key","key":"synthetic-only"},"deepseek":{"type":"api_key","key":"synthetic-only"}}`, 0600)
	rules.set(t, `["deepseek"]`, `true`)
	refused := resolve("pi", "--model", eligibleWorkerModel)
	if refused.Code != siterules.CapabilityOff || refused.Args != nil || refused.Detail == nil || refused.Detail.Reason != siterules.RouteOff || len(refused.Detail.Alternatives) == 0 || !strings.HasPrefix(refused.Detail.Alternatives[0], "deepseek/") {
		t.Fatalf("worker on a paused route: %+v", refused)
	}
	detail, _ := json.Marshal(refused.Detail)
	shown := (&taskfleetModelRefusal{Code: refused.Code, Message: refused.Message, Detail: detail, Selection: &workerRefusalSelection{Harness: "pi", Profile: "default", ProfileSource: "default"}, Launch: &workerRefusalLaunch{Kind: "create"}, At: "2026-12-01T00:00:00Z"}).browserRefusal()
	if shown == nil || shown.Code != siterules.CapabilityOff {
		t.Fatal("the refusal does not reach the worker's card")
	}
	t.Setenv("ANTHROPIC_BASE_URL", "")
	t.Setenv("CLAUDE_CONFIG_DIR", "")
	if got := resolve("claude", "--model", "sonnet"); got.Code != siterules.CapabilityOff || got.Detail.Provider != "claude-bridge" {
		t.Fatalf("Claude Code worker: %+v", got)
	}
	if got := resolve("pi", "--model", refused.Detail.Alternatives[0]); got.Code != "" || got.Model != refused.Detail.Alternatives[0] {
		t.Fatalf("the named alternative: %+v", got)
	}
}

// One proxy token stands for a person's own key and the site's. Neither giving
// nor marking the site key may relabel the token of a personal key.
func TestSiteKeyDoesNotRelabelAPersonalProxyToken(t *testing.T) {
	p, home := piFixture(t)
	ctx := context.Background()
	token := "ohp_" + strings.Repeat("t", 32)
	if got, err := p.SaveProxyToken(ctx, "openai", token, "abcd", ""); err != nil || got != "saved" {
		t.Fatalf("personal token: %s %v", got, err)
	}
	if got, err := p.MarkSiteKey(ctx, "openai", SiteKeyInput{Salt: testSalt, Current: testFingerprint(token), Earlier: []string{}}); err != nil || got != "current" {
		t.Fatalf("mark: %s %v", got, err)
	}
	if got, err := p.GiveSiteKey(ctx, "openai", SiteKeyInput{Salt: testSalt, Key: token, Earlier: []string{}}); err != nil || got != "already_current" {
		t.Fatalf("give: %s %v", got, err)
	}
	if siteKeyCopy(home, "openai") {
		t.Fatal("a personal key passes for the site's")
	}
}

func TestExcludedRouteEndsAPendingSignIn(t *testing.T) {
	rules := &ruleSwitch{}
	rules.set(t, `["openai"]`, `true`)
	p := &PiDevice{Home: t.TempDir(), SiteRules: rules.read}
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	p.endWhenExcluded(ctx, cancel, "openai-codex")
	if ctx.Err() != context.Canceled {
		t.Fatal(ctx.Err())
	}
}

// A multiplayer conversation runs on the operator's key: personal keys off
// leaves it alone, and an excluded route stops the turns its Pi starts itself.
func TestTurnRuleKnowsWhoseKeyPays(t *testing.T) {
	home := t.TempDir()
	rules := &ruleSwitch{}
	ask := func(key string) string {
		t.Helper()
		var out bytes.Buffer
		if err := piTurnRule(context.Background(), rules.read, home, key, "openai", "example", &out); err != nil {
			t.Fatal(err)
		}
		return strings.TrimSpace(out.String())
	}
	rules.set(t, `"all"`, `false`)
	if got := ask("operator"); got != "{}" {
		t.Fatalf("the operator's key was taken for a personal one: %s", got)
	}
	rules.set(t, `["openai-codex"]`, `true`)
	if got := ask("operator"); !strings.Contains(got, siterules.RouteOff) {
		t.Fatalf("an excluded route: %s", got)
	}
	rules.bad.Store(true)
	if got := ask("operator"); !strings.Contains(got, siterules.RulesUnknown) {
		t.Fatalf("unreadable rules: %s", got)
	}
}

func TestClaudeWorkerChecksEveryEndpointSource(t *testing.T) {
	home, cwd := t.TempDir(), t.TempDir()
	t.Setenv("CLAUDE_CONFIG_DIR", "")
	t.Setenv("ANTHROPIC_BASE_URL", "https://api.z.ai/anthropic")
	workerTestFile(t, filepath.Join(cwd, ".claude", "settings.json"), `{"env":{"ANTHROPIC_BASE_URL":"https://api.minimax.io/anthropic"}}`, 0600)
	rules := &ruleSwitch{}
	rules.set(t, `["minimax"]`, `true`)
	req := workerModelRequest{Harness: "claude", Executable: "claude", Args: []string{"--model", "example"}}
	got := resolveClaudeWorkerModel(home, cwd, t.TempDir(), req, workerModelReply{Code: "worker_model_required"}, func() {}, siteRulesReader(rules.read).limits())
	if got.Code != siterules.CapabilityOff || got.Detail.Provider != "zai" {
		t.Fatalf("one of two endpoints is paused: %+v", got)
	}
}

// A shared conversation runs on the site's own key. When a rule leaves its
// route out, a new one and a message to one are refused by that name, like an
// ordinary conversation's, not as a missing key whose outcome is unknown.
func TestSharedConversationNamesTheRuleThatStopsIt(t *testing.T) {
	c, _ := membershipFixture(t)
	c.runtime = &core.PiRuntimeConfig{Node: "/bin/false"}
	c.sessions[memberConv] = &conversation{id: memberConv, workspace: "ws_12345678", cwd: c.home, rpc: stoppedRPC(), state: "stopped", dead: true, commands: map[string]bool{}}
	if code, _, raw := memberCall(t, c, "POST", control("invite", ville.Subject, ville.DisplayName)); code != 200 {
		t.Fatalf("invite: %d %s", code, raw)
	}
	if _, ok := c.joinMember(memberConv, ville); !ok {
		t.Fatal("join")
	}
	rules := &ruleSwitch{}
	rules.set(t, `["openai-codex"]`, `true`)
	c.siteRules = rules.read
	refused := func(name string, w *httptest.ResponseRecorder) {
		t.Helper()
		var body struct {
			Error struct {
				Code    string `json:"code"`
				Details struct {
					Reason string `json:"reason"`
					Shared bool   `json:"shared"`
				} `json:"details"`
			} `json:"error"`
		}
		if err := json.Unmarshal(w.Body.Bytes(), &body); err != nil || w.Code != 409 || body.Error.Code != siterules.CapabilityOff || body.Error.Details.Reason != siterules.RouteOff || !body.Error.Details.Shared {
			t.Fatalf("%s: %d %s", name, w.Code, w.Body)
		}
	}
	post := func(call func(http.ResponseWriter, *http.Request), body string) *httptest.ResponseRecorder {
		r := httptest.NewRequest("POST", "http://unix/", strings.NewReader(body))
		r.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		call(w, r)
		return w
	}
	refused("new", post(c.create, `{"workspace_id":"ws_12345678","multiplayer":true}`))
	send := func(w http.ResponseWriter, r *http.Request) { c.admitMessage(w, r, memberConv, "send", true, nil) }
	const message = `{"message":"example","command_id":"99999999-2222-4333-8444-555555555555"}`
	refused("message", post(send, message))
	if s := c.sessions[memberConv]; len(s.held) != 0 || len(s.commands) != 0 {
		t.Fatalf("a refused message was taken: %+v", s)
	}
	if _, status, code := c.holdParticipantMessage(memberConv, ville, guestmessage.Send{Text: "example"}); status != 409 || code != siterules.CapabilityOff {
		t.Fatalf("participant: %d %s", status, code)
	}
	// A message already taken stays what it was.
	c.sessions[memberConv].commands["99999999-2222-4333-8444-555555555555"] = true
	if w := post(send, message); w.Code != 200 {
		t.Fatalf("repeat: %d %s", w.Code, w.Body)
	}
	// A missing key is still not a rule.
	c.fixtureMultiplayer = func(string) (string, string) { return "", multiplayerUnavailable }
	if w := post(c.create, `{"workspace_id":"ws_12345678","multiplayer":true}`); w.Code != 503 || !strings.Contains(w.Body.String(), multiplayerUnavailable) {
		t.Fatalf("missing key: %d %s", w.Code, w.Body)
	}
}
