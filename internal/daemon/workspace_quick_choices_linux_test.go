//go:build linux

package daemon

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/scheduleblock"
	"github.com/open-habitat/open-habitat/internal/transport"
)

type quickFixture struct {
	t   *testing.T
	cfg transport.Config
	now time.Time
	seq int
}

type quickMessage struct {
	at, text string
}

type quickReply struct {
	SchemaVersion int      `json:"schema_version"`
	List          []string `json:"list"`
	Answered      []string `json:"answered"`
	Quick         []string `json:"quick"`
	Default       *string  `json:"default"`
	Offer         *string  `json:"offer"`
	Usage         map[string]struct {
		DaysUsed     int  `json:"days_used"`
		LastUsedDays *int `json:"last_used_days"`
	} `json:"usage"`
}

func newQuickFixture(t *testing.T) *quickFixture {
	t.Helper()
	home := t.TempDir()
	if err := os.MkdirAll(filepath.Join(home, "src"), 0700); err != nil {
		t.Fatal(err)
	}
	cfg := transport.Config{Home: home, UID: os.Geteuid(), Username: "synthetic", Provider: "github", Subject: "42"}
	return &quickFixture{t: t, cfg: cfg, now: time.Date(2026, 12, 26, 12, 0, 0, 0, time.UTC)}
}

func (f *quickFixture) handler() http.Handler {
	trusted := func(*http.Request) bool { return true }
	facts := &sessionFileFacts{files: map[string]*sessionFile{}, procs: map[string]*sessionProcesses{}}
	return workspaceQuickChoicesHandlerWithBranch(f.cfg, trusted, Discover, facts.read, facts.branch, func() time.Time { return f.now })
}

func (f *quickFixture) workspace(name string) string {
	f.t.Helper()
	if err := os.Mkdir(filepath.Join(f.cfg.Home, "src", name), 0700); err != nil {
		f.t.Fatal(err)
	}
	return workspaceIDOf(f.cfg, Workspace{Name: name})
}

func (f *quickFixture) writeConversation(ws string, messages []quickMessage) string {
	f.t.Helper()
	f.seq++
	id := fmt.Sprintf("11111111-1111-4111-8111-%012d", f.seq)
	dir := filepath.Join(f.cfg.Home, historyRoot, "--synthetic--")
	if err := os.MkdirAll(filepath.Join(f.cfg.Home, ".pi"), 0700); err != nil {
		f.t.Fatal(err)
	}
	if err := os.MkdirAll(filepath.Join(f.cfg.Home, ".pi", "agent"), 0700); err != nil {
		f.t.Fatal(err)
	}
	if err := os.MkdirAll(dir, 0700); err != nil {
		f.t.Fatal(err)
	}
	path := filepath.Join(dir, id+".jsonl")
	header := fmt.Sprintf(`{"type":"session","version":3,"id":%q,"timestamp":%q,"cwd":%q}`, id, messages[0].at, filepath.Join(f.cfg.Home, "src", ws))
	lines := []string{header}
	parent := ""
	for i, m := range messages {
		pid := fmt.Sprintf("m%d", i+1)
		parentField := "null"
		if parent != "" {
			parentField = fmt.Sprintf("%q", parent)
		}
		content, _ := json.Marshal(m.text)
		lines = append(lines, fmt.Sprintf(`{"type":"message","id":%q,"parentId":%s,"timestamp":%q,"message":{"role":"user","content":%s}}`, pid, parentField, m.at, content))
		parent = pid
	}
	if err := os.WriteFile(path, []byte(strings.Join(lines, "\n")+"\n"), 0600); err != nil {
		f.t.Fatal(err)
	}
	if t, err := time.Parse(time.RFC3339Nano, messages[len(messages)-1].at); err == nil {
		if err := os.Chtimes(path, t, t); err != nil {
			f.t.Fatal(err)
		}
	}
	return path
}

func (f *quickFixture) session(ws, started, changed string) {
	f.t.Helper()
	messages := []quickMessage{{started, "First message"}}
	if changed != started {
		messages = append(messages, quickMessage{changed, "Continued here"})
	}
	f.writeConversation(ws, messages)
}

func (f *quickFixture) day(ws, date string) {
	f.t.Helper()
	f.session(ws, date+"T12:00:00Z", date+"T12:00:00Z")
}

func (f *quickFixture) scheduledDay(ws, date string) {
	f.t.Helper()
	at := date + "T12:00:00Z"
	run, err := time.Parse(time.RFC3339, at)
	if err != nil {
		f.t.Fatal(err)
	}
	block := scheduleblock.Build(scheduleblock.Run{ScheduleID: "sch_0123456789abcdef", Name: "Daily", N: 1, DueAt: run, StartedAt: run, Trigger: "schedule"}, "Check the repo.")
	f.writeConversation(ws, []quickMessage{{at, block}})
}

func (f *quickFixture) request(h http.Handler, method, suffix, body string) *httptest.ResponseRecorder {
	f.t.Helper()
	r := httptest.NewRequest(method, "http://unix"+WorkspaceQuickChoicesPath+suffix, strings.NewReader(body))
	if body != "" {
		r.Header.Set("Content-Type", "application/json")
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	return w
}

func (f *quickFixture) get(h http.Handler) quickReply {
	f.t.Helper()
	w := f.request(h, "GET", "", "")
	if w.Code != 200 {
		f.t.Fatalf("GET %d: %s", w.Code, w.Body.String())
	}
	var reply quickReply
	if err := json.Unmarshal(w.Body.Bytes(), &reply); err != nil {
		f.t.Fatal(err)
	}
	return reply
}

func (f *quickFixture) put(h http.Handler, body string, status int) quickReply {
	f.t.Helper()
	w := f.request(h, "PUT", "", body)
	if w.Code != status {
		f.t.Fatalf("PUT %s: %d %s", body, w.Code, w.Body.String())
	}
	var reply quickReply
	if w.Code == 200 {
		if err := json.Unmarshal(w.Body.Bytes(), &reply); err != nil {
			f.t.Fatal(err)
		}
	}
	return reply
}

func (f *quickFixture) hide(ids ...string) {
	f.t.Helper()
	workspaces := map[string]any{}
	for _, id := range ids {
		workspaces[id] = map[string]any{"hidden": true, "updated_at": "2026-12-26T00:00:00Z"}
	}
	dir := filepath.Join(f.cfg.Home, ".local", "state", "open-habitat")
	if err := os.MkdirAll(dir, 0700); err != nil {
		f.t.Fatal(err)
	}
	for _, d := range []string{
		filepath.Join(f.cfg.Home, ".local"),
		filepath.Join(f.cfg.Home, ".local", "state"),
		dir,
	} {
		if err := os.Chmod(d, 0700); err != nil {
			f.t.Fatal(err)
		}
	}
	body, err := json.Marshal(map[string]any{"schema_version": 1, "workspaces": workspaces, "conversations": map[string]any{}})
	if err != nil {
		f.t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "user-state.json"), body, 0600); err != nil {
		f.t.Fatal(err)
	}
}

func TestWorkspaceQuickChoicesMostUsedWithoutSavedList(t *testing.T) {
	f := newQuickFixture(t)
	alpha, beta, gamma, delta, epsilon, zeta := f.workspace("alpha"), f.workspace("beta"), f.workspace("gamma"), f.workspace("delta"), f.workspace("epsilon"), f.workspace("zeta")
	for _, d := range []string{"2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"} {
		f.day("alpha", d)
	}
	for _, d := range []string{"2026-12-06", "2026-12-07", "2026-12-08"} {
		f.day("beta", d)
	}
	f.day("gamma", "2026-12-09")
	f.day("gamma", "2026-12-10")
	f.day("delta", "2026-12-11")
	_ = epsilon
	_ = zeta
	first := f.get(f.handler())
	if first.List != nil || first.SchemaVersion != 1 {
		t.Fatalf("no saved list: %+v", first)
	}
	want := []string{alpha, beta, gamma, delta}
	if !reflect.DeepEqual(first.Quick, want) {
		t.Fatalf("quick %v, want %v", first.Quick, want)
	}
	if first.Default == nil || *first.Default != alpha || first.Offer != nil || len(first.Answered) != 0 {
		t.Fatalf("default/offer/answered: %+v", first)
	}
	if first.Usage[alpha].DaysUsed != 4 || first.Usage[beta].DaysUsed != 3 || first.Usage[gamma].DaysUsed != 2 || first.Usage[delta].DaysUsed != 1 || first.Usage[epsilon].DaysUsed != 0 {
		t.Fatalf("usage: %+v", first.Usage)
	}
	if first.Usage[alpha].LastUsedDays == nil || *first.Usage[alpha].LastUsedDays != 21 {
		t.Fatalf("last used: %+v", first.Usage[alpha])
	}
	// Another browser (another handler instance) reads the same computed choices.
	second := f.get(f.handler())
	if !reflect.DeepEqual(first, second) {
		t.Fatalf("browsers differ: %+v vs %+v", first, second)
	}
}

func TestWorkspaceQuickChoicesSavedListOrderAndRestart(t *testing.T) {
	f := newQuickFixture(t)
	alpha, _, gamma := f.workspace("alpha"), f.workspace("beta"), f.workspace("gamma")
	for _, d := range []string{"2026-12-01", "2026-12-02", "2026-12-03"} {
		f.day("alpha", d)
	}
	h := f.handler()
	reply := f.put(h, fmt.Sprintf(`{"list":[%q,%q]}`, gamma, alpha), 200)
	if reply.List == nil || !reflect.DeepEqual(reply.List, []string{gamma, alpha}) || !reflect.DeepEqual(reply.Quick, []string{gamma, alpha}) || reply.Default == nil || *reply.Default != gamma {
		t.Fatalf("saved order: %+v", reply)
	}
	// Use never changes a saved list.
	for _, d := range []string{"2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14"} {
		f.day("beta", d)
	}
	if got := f.get(h); !reflect.DeepEqual(got.Quick, []string{gamma, alpha}) || *got.Default != gamma {
		t.Fatalf("use changed saved list: %+v", got)
	}
	// A fresh daemon handler reads the same list from preferences.json.
	restarted := f.get(f.handler())
	if restarted.List == nil || !reflect.DeepEqual(restarted.List, []string{gamma, alpha}) || !reflect.DeepEqual(restarted.Quick, []string{gamma, alpha}) || *restarted.Default != gamma {
		t.Fatalf("after restart: %+v", restarted)
	}
	raw, err := os.ReadFile(filepath.Join(f.cfg.Home, ".config/open-habitat/preferences.json"))
	if err != nil || !strings.Contains(string(raw), `"workspace_quick_choices"`) || !strings.Contains(string(raw), gamma) {
		t.Fatalf("stored file: %v %s", err, raw)
	}
}

func TestWorkspaceQuickChoicesHiddenAndGoneKeepTheirPlace(t *testing.T) {
	f := newQuickFixture(t)
	alpha, beta, gamma := f.workspace("alpha"), f.workspace("beta"), f.workspace("gamma")
	h := f.handler()
	f.put(h, fmt.Sprintf(`{"list":[%q,%q,%q]}`, alpha, beta, gamma), 200)
	f.hide(beta)
	hidden := f.get(h)
	if !reflect.DeepEqual(hidden.List, []string{alpha, beta, gamma}) || !reflect.DeepEqual(hidden.Quick, []string{alpha, gamma}) || *hidden.Default != alpha {
		t.Fatalf("hidden: %+v", hidden)
	}
	f.hide() // shown again
	back := f.get(h)
	if !reflect.DeepEqual(back.Quick, []string{alpha, beta, gamma}) || *back.Default != alpha {
		t.Fatalf("shown again: %+v", back)
	}
	if err := os.Remove(filepath.Join(f.cfg.Home, "src", "beta")); err != nil {
		t.Fatal(err)
	}
	gone := f.get(h)
	if !reflect.DeepEqual(gone.List, []string{alpha, beta, gamma}) || !reflect.DeepEqual(gone.Quick, []string{alpha, gamma}) {
		t.Fatalf("gone: %+v", gone)
	}
	if _, ok := gone.Usage[beta]; ok {
		t.Fatalf("gone workspace still in usage: %+v", gone.Usage)
	}
	if err := os.Mkdir(filepath.Join(f.cfg.Home, "src", "beta"), 0700); err != nil {
		t.Fatal(err)
	}
	restored := f.get(h)
	if !reflect.DeepEqual(restored.Quick, []string{alpha, beta, gamma}) {
		t.Fatalf("restored: %+v", restored)
	}
}

func TestWorkspaceQuickChoicesOfferAnsweredOnce(t *testing.T) {
	f := newQuickFixture(t)
	alpha, beta, gamma, delta := f.workspace("alpha"), f.workspace("beta"), f.workspace("gamma"), f.workspace("delta")
	h := f.handler()
	f.put(h, fmt.Sprintf(`{"list":[%q,%q]}`, alpha, beta), 200)
	// Two use days in four weeks are not common yet.
	f.day("gamma", "2026-12-01")
	f.day("gamma", "2026-12-02")
	if got := f.get(h); got.Offer != nil {
		t.Fatalf("two days offered: %+v", got)
	}
	f.day("gamma", "2026-12-03")
	offered := f.get(h)
	if offered.Offer == nil || *offered.Offer != gamma {
		t.Fatalf("common not offered: %+v", offered)
	}
	if again := f.get(h); again.Offer == nil || *again.Offer != gamma {
		t.Fatalf("offer not repeated before answer: %+v", again)
	}
	answered := f.put(h, fmt.Sprintf(`{"offer":{"workspace_id":%q,"answer":"no"}}`, gamma), 200)
	if answered.Offer != nil || !reflect.DeepEqual(answered.Answered, []string{gamma}) || !reflect.DeepEqual(answered.List, []string{alpha, beta}) {
		t.Fatalf("answered no: %+v", answered)
	}
	restarted := f.get(f.handler())
	if restarted.Offer != nil || !reflect.DeepEqual(restarted.Answered, []string{gamma}) {
		t.Fatalf("answer not remembered after restart: %+v", restarted)
	}
	for _, d := range []string{"2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07"} {
		f.day("delta", d)
	}
	next := f.get(h)
	if next.Offer == nil || *next.Offer != delta {
		t.Fatalf("next common not offered: %+v", next)
	}
	added := f.put(h, fmt.Sprintf(`{"offer":{"workspace_id":%q,"answer":"add"}}`, delta), 200)
	if added.Offer != nil || !reflect.DeepEqual(added.List, []string{alpha, beta, delta}) || !reflect.DeepEqual(added.Answered, []string{gamma, delta}) || !reflect.DeepEqual(added.Quick, []string{alpha, beta, delta}) {
		t.Fatalf("answered add: %+v", added)
	}
	cleared := f.put(h, `{"list":null}`, 200)
	if cleared.List != nil || len(cleared.Answered) != 0 || cleared.Offer != nil {
		t.Fatalf("cleared: %+v", cleared)
	}
}

func TestWorkspaceQuickChoicesOfferWhileListIsFull(t *testing.T) {
	f := newQuickFixture(t)
	names := []string{"a1", "b2", "c3", "d4", "e5", "f6"}
	ids := make([]string, len(names))
	for i, name := range names {
		ids[i] = f.workspace(name)
	}
	quoted := make([]string, 5)
	for i := range quoted {
		quoted[i] = fmt.Sprintf("%q", ids[i])
	}
	h := f.handler()
	f.put(h, `{"list":[`+strings.Join(quoted, ",")+`]}`, 200)
	for _, d := range []string{"2026-12-01", "2026-12-02", "2026-12-03"} {
		f.day("f6", d)
	}
	if got := f.get(h); got.Offer == nil || *got.Offer != ids[5] {
		t.Fatalf("offer with full list: %+v", got)
	}
	w := f.request(h, "PUT", "", fmt.Sprintf(`{"offer":{"workspace_id":%q,"answer":"add"}}`, ids[5]))
	if w.Code != 409 || !strings.Contains(w.Body.String(), "quick_choices_full") {
		t.Fatalf("full add: %d %s", w.Code, w.Body.String())
	}
	if got := f.get(h); len(got.List) != 5 || len(got.Answered) != 0 || got.Offer == nil || *got.Offer != ids[5] {
		t.Fatalf("full add changed state: %+v", got)
	}
	no := f.put(h, fmt.Sprintf(`{"offer":{"workspace_id":%q,"answer":"no"}}`, ids[5]), 200)
	if no.Offer != nil || !reflect.DeepEqual(no.Answered, []string{ids[5]}) {
		t.Fatalf("full list no: %+v", no)
	}
}

func TestWorkspaceQuickChoicesFourWeekEdgeAndDayChange(t *testing.T) {
	f := newQuickFixture(t)
	alpha := f.workspace("alpha")
	f.session("alpha", "2026-11-28T23:59:59Z", "2026-11-28T23:59:59Z") // 28 days before today: outside
	f.session("alpha", "2026-11-29T00:00:00Z", "2026-11-29T00:00:00Z") // 27 days before today: inside
	f.session("alpha", "2026-12-26T00:00:00Z", "2026-12-26T00:00:00Z") // today
	h := f.handler()
	before := f.get(h)
	if before.Usage[alpha].DaysUsed != 2 || before.Usage[alpha].LastUsedDays == nil || *before.Usage[alpha].LastUsedDays != 0 {
		t.Fatalf("four-week edge: %+v", before.Usage[alpha])
	}
	if !reflect.DeepEqual(before.Quick, []string{alpha}) {
		t.Fatalf("quick at edge: %+v", before)
	}
	// The same cached handler crosses into the next UTC day.
	f.now = time.Date(2026, 12, 27, 0, 0, 1, 0, time.UTC)
	after := f.get(h)
	if after.Usage[alpha].DaysUsed != 1 || after.Usage[alpha].LastUsedDays == nil || *after.Usage[alpha].LastUsedDays != 1 {
		t.Fatalf("after day change: %+v", after.Usage[alpha])
	}
	// A session that spans midnight counts both calendar days.
	beta := f.workspace("beta")
	f.session("beta", "2026-12-26T23:59:59Z", "2026-12-27T00:00:01Z")
	crossed := f.get(h)
	if crossed.Usage[beta].DaysUsed != 2 || crossed.Usage[beta].LastUsedDays == nil || *crossed.Usage[beta].LastUsedDays != 0 {
		t.Fatalf("across midnight: %+v", crossed.Usage[beta])
	}
}

func TestWorkspaceQuickChoicesOldPreferencesReadAsNothingChosen(t *testing.T) {
	f := newQuickFixture(t)
	alpha := f.workspace("alpha")
	dir := filepath.Join(f.cfg.Home, ".config", "open-habitat")
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	for _, d := range []string{filepath.Join(f.cfg.Home, ".config"), dir} {
		if err := os.Chmod(d, 0700); err != nil {
			t.Fatal(err)
		}
	}
	old := `{"engine":"codemirror6","language":"en","experimental":{}}`
	if err := os.WriteFile(filepath.Join(dir, "preferences.json"), []byte(old), 0600); err != nil {
		t.Fatal(err)
	}
	h := f.handler()
	got := f.get(h)
	if got.List != nil || len(got.Answered) != 0 || !reflect.DeepEqual(got.Quick, []string{alpha}) || got.Default == nil || *got.Default != alpha {
		t.Fatalf("old file: %+v", got)
	}
	// The old account-preferences reply keeps its old shape.
	r := httptest.NewRequest("GET", "http://unix"+AccountPreferencesPath, nil)
	w := httptest.NewRecorder()
	AccountPreferencesHandler(f.cfg, func(*http.Request) bool { return true }).ServeHTTP(w, r)
	if w.Code != 200 || strings.Contains(w.Body.String(), "workspace_quick_choices") {
		t.Fatalf("account preferences reply changed: %d %s", w.Code, w.Body.String())
	}
	matchesSchema(t, "account-preferences.schema.json", w.Body.String())
	// A missing file reads the same.
	fresh := newQuickFixture(t)
	if err := os.Mkdir(filepath.Join(fresh.cfg.Home, "src", "alpha"), 0700); err != nil {
		t.Fatal(err)
	}
	missing := fresh.get(fresh.handler())
	if missing.List != nil || len(missing.Answered) != 0 {
		t.Fatalf("missing file: %+v", missing)
	}
}

func TestWorkspaceQuickChoicesHTTPBoundary(t *testing.T) {
	f := newQuickFixture(t)
	alpha := f.workspace("alpha")
	trusted := true
	h := workspaceQuickChoicesHandlerWith(f.cfg, func(*http.Request) bool { return trusted }, Discover, func(transport.Config) ([]nativeSession, error) {
		return nil, nil
	}, func() time.Time { return f.now })
	ok := f.put(h, fmt.Sprintf(`{"list":[%q]}`, alpha), 200)
	if ok.List == nil || !reflect.DeepEqual(ok.List, []string{alpha}) {
		t.Fatalf("set list: %+v", ok)
	}
	w := f.request(h, "GET", "", "")
	if w.Code != 200 {
		t.Fatalf("GET %d", w.Code)
	}
	matchesSchema(t, "workspace-quick-choices.schema.json", w.Body.String())
	w = f.request(h, "PUT", "", fmt.Sprintf(`{"offer":{"workspace_id":%q,"answer":"no"}}`, alpha))
	if w.Code != 200 {
		t.Fatalf("answer: %d %s", w.Code, w.Body.String())
	}
	matchesSchema(t, "workspace-quick-choices.schema.json", w.Body.String())
	for _, tc := range []struct {
		method, suffix, body string
		status               int
	}{
		{"GET", "?uid=2", "", 400},
		{"POST", "", `{"list":null}`, 400},
		{"GET", "", "", 200},
		{"GET", "", strings.Repeat("x", 1), 400},
		{"PUT", "", `{}`, 400},
		{"PUT", "", `{"list":[]}`, 400},
		{"PUT", "", `{"list":["ws_short"]}`, 400},
		{"PUT", "", `{"list":[` + fmt.Sprintf("%q,%q", alpha, alpha) + `]}`, 400},
		{"PUT", "", `{"list":["ws_aaaaaaaa","ws_bbbbbbbb","ws_cccccccc","ws_dddddddd","ws_eeeeeeee","ws_ffffffff"]}`, 400},
		{"PUT", "", `{"list":null,"offer":{"workspace_id":"ws_example789","answer":"no"}}`, 400},
		{"PUT", "", `{"offer":{"workspace_id":"ws_example789","answer":"yes"}}`, 400},
		{"PUT", "", `{"offer":{"workspace_id":"ws_example789"}}`, 400},
		{"PUT", "", `{"list":null,"unknown":true}`, 400},
	} {
		w := f.request(h, tc.method, tc.suffix, tc.body)
		if w.Code != tc.status {
			t.Fatalf("%+v: %d %s", tc, w.Code, w.Body.String())
		}
	}
	// The gateway's 512-byte write cap is enforced here too.
	big := `{"list":[` + strings.Repeat(" ", 520) + fmt.Sprintf("%q", alpha) + `]}`
	if w := f.request(h, "PUT", "", big); w.Code != 400 {
		t.Fatalf("oversized body: %d", w.Code)
	}
	// answer:add without a saved list is a conflict, not a silent write.
	f2 := newQuickFixture(t)
	h2 := f2.handler()
	w = f2.request(h2, "PUT", "", fmt.Sprintf(`{"offer":{"workspace_id":%q,"answer":"add"}}`, f2.workspace("beta")))
	if w.Code != 409 || !strings.Contains(w.Body.String(), "quick_choices_no_list") {
		t.Fatalf("add without list: %d %s", w.Code, w.Body.String())
	}
	trusted = false
	if w := f.request(h, "GET", "", ""); w.Code != 403 {
		t.Fatalf("untrusted: %d", w.Code)
	}
}

func TestWorkspaceQuickChoicesReadsPersonDaysFromHistoryAndCaches(t *testing.T) {
	f := newQuickFixture(t)
	alpha := f.workspace("alpha")
	f.writeConversation("alpha", []quickMessage{
		{"2026-12-21T12:00:00Z", "One"},
		{"2026-12-22T12:00:00Z", "Two"},
	})
	facts := &sessionFileFacts{files: map[string]*sessionFile{}, procs: map[string]*sessionProcesses{}}
	branchCalls := 0
	branch := func(path string, uid int) (branchScan, bool) {
		branchCalls++
		return facts.branch(path, uid)
	}
	h := workspaceQuickChoicesHandlerWithBranch(f.cfg, func(*http.Request) bool { return true }, Discover, facts.read, branch, func() time.Time {
		return time.Date(2026, 12, 26, 12, 0, 0, 0, time.UTC)
	})
	first := f.get(h)
	if first.Usage[alpha].DaysUsed != 2 || first.Usage[alpha].LastUsedDays == nil || *first.Usage[alpha].LastUsedDays != 4 {
		t.Fatalf("history use: %+v", first.Usage[alpha])
	}
	if branchCalls != 1 {
		t.Fatalf("branch reads: %d", branchCalls)
	}
	// The usage cache keeps the file's cached facts; it does not read a whole
	// history on every reply.
	if second := f.get(h); !reflect.DeepEqual(first, second) || branchCalls != 1 {
		t.Fatalf("cached use: %+v calls=%d", second, branchCalls)
	}
}

func TestWorkspaceQuickChoicesScheduledRunsAreNotPersonUse(t *testing.T) {
	f := newQuickFixture(t)
	alpha, beta := f.workspace("alpha"), f.workspace("beta")
	days := []quickMessage{}
	for _, d := range []string{"2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10"} {
		days = append(days, quickMessage{d + "T12:00:00Z", "Asked on " + d})
	}
	f.writeConversation("alpha", days)
	for _, d := range []string{"2026-12-03", "2026-12-04", "2026-12-05"} {
		f.scheduledDay("beta", d)
	}
	run, err := time.Parse(time.RFC3339, "2026-12-06T12:00:00Z")
	if err != nil {
		t.Fatal(err)
	}
	block := scheduleblock.Build(scheduleblock.Run{ScheduleID: "sch_0123456789abcdef", Name: "Daily", N: 1, DueAt: run, StartedAt: run, Trigger: "schedule"}, "Check the repo.")
	f.writeConversation("beta", []quickMessage{
		{"2026-12-06T12:00:00Z", block},
		{"2026-12-07T12:00:00Z", "Person wrote here"},
	})
	reply := f.get(f.handler())
	if reply.Usage[alpha].DaysUsed != 10 {
		t.Fatalf("alpha days: %+v", reply.Usage[alpha])
	}
	if reply.Usage[beta].DaysUsed != 1 || reply.Usage[beta].LastUsedDays == nil || *reply.Usage[beta].LastUsedDays != 19 {
		t.Fatalf("beta days: %+v", reply.Usage[beta])
	}
	if reply.Default == nil || *reply.Default != alpha || len(reply.Quick) == 0 || reply.Quick[0] != alpha {
		t.Fatalf("scheduled beta outranked alpha: %+v", reply)
	}
	// A workspace only a schedule used has not been used by the person at all.
	gamma := f.workspace("gamma")
	for _, d := range []string{"2026-12-08", "2026-12-09", "2026-12-10"} {
		f.scheduledDay("gamma", d)
	}
	after := f.get(f.handler())
	if after.Usage[gamma].DaysUsed != 0 || after.Usage[gamma].LastUsedDays != nil {
		t.Fatalf("scheduled-only workspace counted: %+v", after.Usage[gamma])
	}
}
