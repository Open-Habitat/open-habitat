//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"runtime"
	"slices"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
)

const WorkspaceQuickChoicesPath = "/api/v1/account/workspace-quick-choices"

// Maximums kept beside the contract. answered bounds stale ids in the stored
// file; the quick choices list is the contract's one to five.
const (
	maxQuickChoices    = 5
	maxQuickAnswers    = 64
	quickUseWindowDays = 28
	quickCommonDays    = 3
)

var (
	errQuickChoicesNoList      = errors.New("quick choices have no saved list")
	errQuickChoicesFull        = errors.New("quick choices list is full")
	errQuickChoicesAnswersFull = errors.New("quick choices answers are full")
)

// workspaceQuickChoices is the person's own list in preferences.json: one
// ordered list of one to five workspace ids whose first is the default, and
// the offers of a newly common workspace that were already answered. A missing
// or older file has none, which reads as no list saved.
type workspaceQuickChoices struct {
	List     []string `json:"list,omitempty"`
	Answered []string `json:"answered,omitempty"`
}

func (q *workspaceQuickChoices) empty() bool {
	return q == nil || len(q.List) == 0 && len(q.Answered) == 0
}

func (q *workspaceQuickChoices) normalize() {
	if q == nil {
		return
	}
	if len(q.List) == 0 {
		q.List = nil
	}
	if len(q.Answered) == 0 {
		q.Answered = nil
	}
}

func validWorkspaceIDList(ids []string, max int) bool {
	if len(ids) > max {
		return false
	}
	seen := make(map[string]bool, len(ids))
	for _, id := range ids {
		if !validWorkspaceID(id) || seen[id] {
			return false
		}
		seen[id] = true
	}
	return true
}

func (q *workspaceQuickChoices) valid() bool {
	return q == nil || validWorkspaceIDList(q.List, maxQuickChoices) && validWorkspaceIDList(q.Answered, maxQuickAnswers)
}

// quickChoicesChange is one write to the quick choices: either the whole saved
// list (nil slice clears both list and answered offers) or one offer answer.
type quickChoicesChange struct {
	List  *[]string
	Offer *quickOfferAnswer
}

type quickOfferAnswer struct {
	workspaceID string
	add         bool
}

// decodeQuickChoicesWrite accepts exactly {"list": [...]|null} or
// {"offer": {"workspace_id": "...", "answer": "add"|"no"}}.
func decodeQuickChoicesWrite(body io.Reader) (quickChoicesChange, bool) {
	var change quickChoicesChange
	var outer map[string]json.RawMessage
	dec := json.NewDecoder(body)
	if dec.Decode(&outer) != nil || dec.Decode(new(any)) != io.EOF || len(outer) != 1 {
		return change, false
	}
	if raw, ok := outer["list"]; ok {
		var list []string
		if string(raw) != "null" {
			if json.Unmarshal(raw, &list) != nil || len(list) == 0 || !validWorkspaceIDList(list, maxQuickChoices) {
				return change, false
			}
			change.List = &list
			return change, true
		}
		cleared := []string(nil)
		change.List = &cleared
		return change, true
	}
	raw, ok := outer["offer"]
	if !ok {
		return change, false
	}
	var fields map[string]json.RawMessage
	if json.Unmarshal(raw, &fields) != nil || len(fields) != 2 {
		return change, false
	}
	var id, answer string
	idRaw, idOK := fields["workspace_id"]
	answerRaw, answerOK := fields["answer"]
	if !idOK || !answerOK || json.Unmarshal(idRaw, &id) != nil || json.Unmarshal(answerRaw, &answer) != nil || !validWorkspaceID(id) || answer != "add" && answer != "no" {
		return change, false
	}
	change.Offer = &quickOfferAnswer{workspaceID: id, add: answer == "add"}
	return change, true
}

// applyQuickChoicesChange mutates value under preferencesLock (applyPreferences
// calls it after reading the stored document).
func applyQuickChoicesChange(value *accountPreferences, change *quickChoicesChange) error {
	if change == nil {
		return nil
	}
	if change.List != nil {
		if *change.List == nil {
			if value.WorkspaceQuickChoices != nil {
				value.WorkspaceQuickChoices = nil
			}
			return nil
		}
		if value.WorkspaceQuickChoices == nil {
			value.WorkspaceQuickChoices = &workspaceQuickChoices{}
		}
		value.WorkspaceQuickChoices.List = slices.Clone(*change.List)
		return nil
	}
	if change.Offer == nil {
		return nil
	}
	if value.WorkspaceQuickChoices == nil || len(value.WorkspaceQuickChoices.List) == 0 {
		return errQuickChoicesNoList
	}
	q := value.WorkspaceQuickChoices
	if change.Offer.add && !slices.Contains(q.List, change.Offer.workspaceID) {
		if len(q.List) >= maxQuickChoices {
			return errQuickChoicesFull
		}
		q.List = append(slices.Clone(q.List), change.Offer.workspaceID)
	}
	if !slices.Contains(q.Answered, change.Offer.workspaceID) {
		if len(q.Answered) >= maxQuickAnswers {
			return errQuickChoicesAnswersFull
		}
		q.Answered = append(slices.Clone(q.Answered), change.Offer.workspaceID)
	}
	return nil
}

type workspaceUseView struct {
	DaysUsed     int  `json:"days_used"`
	LastUsedDays *int `json:"last_used_days,omitempty"`
}

type workspaceQuickChoicesReply struct {
	SchemaVersion int                         `json:"schema_version"`
	List          []string                    `json:"list"`
	Answered      []string                    `json:"answered"`
	Quick         []string                    `json:"quick"`
	Default       *string                     `json:"default"`
	Offer         *string                     `json:"offer"`
	Usage         map[string]workspaceUseView `json:"usage"`
}

type quickChoiceWorkspace struct {
	id          string
	name        string
	displayName string
	hidden      bool
}

type quickChoiceCwdUse struct {
	days   map[string]bool
	latest time.Time
	has    bool
}

type quickChoiceUsageCache struct {
	day   string
	sig   string
	byCwd map[string]quickChoiceCwdUse
	valid bool
}

type quickChoicesHandler struct {
	cfg           transport.Config
	trusted       func(*http.Request) bool
	discover      func(transport.Config) Discovery
	readSessions  func(transport.Config) ([]nativeSession, error)
	branch        func(string, int) (branchScan, bool)
	branchContext func(context.Context, string, int) (branchScan, bool)
	now           func() time.Time
	cacheMu       sync.Mutex
	usage         quickChoiceUsageCache
	scanCancel    context.CancelFunc
	scanDone      chan struct{}
	scanMu        sync.Mutex
	scanKick      chan struct{}
	scanWanted    bool
	scanWantedKey string
	scanGen       uint64
}

func WorkspaceQuickChoicesHandler(cfg transport.Config, trusted func(*http.Request) bool, controller *ConversationController) http.Handler {
	ctx := context.Background()
	if controller != nil && controller.life != nil {
		ctx = controller.life
	}
	return newWorkspaceQuickChoicesHandler(ctx, cfg, trusted, controller)
}

func newWorkspaceQuickChoicesHandler(ctx context.Context, cfg transport.Config, trusted func(*http.Request) bool, controller *ConversationController) *quickChoicesHandler {
	var facts *sessionFileFacts
	if controller != nil && controller.facts != nil {
		facts = controller.facts.sessions
	} else {
		facts = &sessionFileFacts{files: map[string]*sessionFile{}, procs: map[string]*sessionProcesses{}}
	}
	return newQuickChoicesHandlerWithScan(ctx, cfg, trusted, discoverWorkspacePlaces, facts.read, facts.branch, facts.branchContext, time.Now)
}

func newQuickChoicesHandler(ctx context.Context, cfg transport.Config, trusted func(*http.Request) bool, discover func(transport.Config) Discovery, readSessions func(transport.Config) ([]nativeSession, error), branch func(string, int) (branchScan, bool), now func() time.Time) *quickChoicesHandler {
	return newQuickChoicesHandlerWithScan(ctx, cfg, trusted, discover, readSessions, branch, nil, now)
}

func newQuickChoicesHandlerWithScan(ctx context.Context, cfg transport.Config, trusted func(*http.Request) bool, discover func(transport.Config) Discovery, readSessions func(transport.Config) ([]nativeSession, error), branch func(string, int) (branchScan, bool), branchContext func(context.Context, string, int) (branchScan, bool), now func() time.Time) *quickChoicesHandler {
	if ctx == nil {
		ctx = context.Background()
	}
	scanCtx, cancel := context.WithCancel(ctx)
	h := &quickChoicesHandler{
		cfg: cfg, trusted: trusted, discover: discover, readSessions: readSessions,
		branch: branch, branchContext: branchContext, now: now,
		scanCancel: cancel, scanDone: make(chan struct{}), scanKick: make(chan struct{}, 1),
	}
	h.requestScan("")
	go h.scanLoop(scanCtx)
	return h
}

func (h *quickChoicesHandler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	h.serve(w, r)
}

func (h *quickChoicesHandler) close() {
	h.scanCancel()
	<-h.scanDone
}

func workspaceQuickChoicesHandlerWith(cfg transport.Config, trusted func(*http.Request) bool, discover func(transport.Config) Discovery, readSessions func(transport.Config) ([]nativeSession, error), now func() time.Time) http.Handler {
	return workspaceQuickChoicesHandlerWithBranch(cfg, trusted, discover, readSessions, scanBranchFile, now)
}

func workspaceQuickChoicesHandlerWithBranch(cfg transport.Config, trusted func(*http.Request) bool, discover func(transport.Config) Discovery, readSessions func(transport.Config) ([]nativeSession, error), branch func(string, int) (branchScan, bool), now func() time.Time) http.Handler {
	return newQuickChoicesHandler(context.Background(), cfg, trusted, discover, readSessions, branch, now)
}

func (h *quickChoicesHandler) serve(w http.ResponseWriter, r *http.Request) {
	if !historyAuthorized(h.cfg, h.trusted, r) {
		snapshotError(w, 403, "cross_user_denied")
		return
	}
	put := r.Method == http.MethodPut
	if r.URL.Path != WorkspaceQuickChoicesPath || r.URL.EscapedPath() != WorkspaceQuickChoicesPath || r.URL.RawQuery != "" || len(r.TransferEncoding) != 0 || (!put && r.Method != http.MethodGet) || (!put && r.ContentLength > 0) {
		snapshotError(w, 400, "invalid_request")
		return
	}
	var value accountPreferences
	var err error
	if put {
		if r.ContentLength < 2 || r.ContentLength > maxPreferencesWrite || r.Header.Get("Content-Type") != "application/json" || len(r.Header.Values("Content-Type")) != 1 {
			snapshotError(w, 400, "invalid_request")
			return
		}
		change, ok := decodeQuickChoicesWrite(io.LimitReader(r.Body, maxPreferencesWrite+1))
		if !ok {
			snapshotError(w, 400, "invalid_request")
			return
		}
		value, err = applyPreferences(h.cfg.Home, preferencesWrite{QuickChoices: &change})
		if errors.Is(err, errQuickChoicesNoList) {
			snapshotError(w, 409, "quick_choices_no_list")
			return
		}
		if errors.Is(err, errQuickChoicesFull) {
			snapshotError(w, 409, "quick_choices_full")
			return
		}
		if errors.Is(err, errQuickChoicesAnswersFull) {
			snapshotError(w, 409, "quick_choices_answers_full")
			return
		}
	} else {
		value, err = readPreferences(h.cfg.Home)
	}
	if err != nil {
		snapshotError(w, 503, "preferences_unavailable")
		return
	}
	reply, err := h.reply(value)
	if err != nil {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	historyJSON(w, reply)
}

func (h *quickChoicesHandler) reply(value accountPreferences) (workspaceQuickChoicesReply, error) {
	reply := workspaceQuickChoicesReply{SchemaVersion: 1, List: nil, Answered: []string{}, Quick: []string{}, Usage: map[string]workspaceUseView{}}
	if value.WorkspaceQuickChoices != nil {
		if len(value.WorkspaceQuickChoices.List) > 0 {
			reply.List = slices.Clone(value.WorkspaceQuickChoices.List)
		}
		if len(value.WorkspaceQuickChoices.Answered) > 0 {
			reply.Answered = slices.Clone(value.WorkspaceQuickChoices.Answered)
		}
	}
	observation := h.discover(h.cfg)
	if observation.State == "error" {
		return reply, errors.New("workspace discovery unavailable")
	}
	visibility, visibilityErr := loadVisibility(h.cfg.Home)
	present := map[string]quickChoiceWorkspace{}
	cwdToWorkspace := map[string]string{}
	workspaces := make([]quickChoiceWorkspace, 0, len(observation.Entries))
	for _, entry := range observation.Entries {
		if entry.Error != "" || entry.Name == "" {
			continue
		}
		id := workspaceIDOf(h.cfg, entry)
		if !idPattern.MatchString(id) || present[id].id != "" {
			continue
		}
		hidden := visibilityErr == nil && visibility.Workspaces[id].Hidden
		display := entry.DisplayName
		if display == "" {
			display = entry.Name
		}
		ws := quickChoiceWorkspace{id: id, name: entry.Name, displayName: display, hidden: hidden}
		present[id] = ws
		workspaces = append(workspaces, ws)
		cwdToWorkspace[h.cfg.Home+"/src/"+entry.Name] = id
		if entry.Kind == "git_main_worktree" {
			places, _ := readWorktreePlaces(h.cfg.Home, entry, id)
			for _, p := range places {
				cwdToWorkspace[p.Path] = id
			}
		}
	}
	sessions, err := h.readSessions(h.cfg)
	if err != nil {
		return reply, err
	}
	today := h.now().UTC().Truncate(24 * time.Hour)
	byCwd, exact := h.usageForDay(today, sessions)
	workspaceDays := map[string]map[string]bool{}
	workspaceLatest := map[string]time.Time{}
	useOf := map[string]workspaceUseView{}
	if exact {
		for cwd, use := range byCwd {
			id, ok := cwdToWorkspace[cwd]
			if !ok {
				continue
			}
			if workspaceDays[id] == nil {
				workspaceDays[id] = map[string]bool{}
			}
			for day := range use.days {
				workspaceDays[id][day] = true
			}
			if use.has && (workspaceLatest[id].IsZero() || use.latest.After(workspaceLatest[id])) {
				workspaceLatest[id] = use.latest
			}
		}
		windowStart := today.AddDate(0, 0, -(quickUseWindowDays - 1))
		for id := range present {
			ys := workspaceDays[id]
			daysUsed := 0
			for day := range ys {
				t, err := time.Parse("2006-01-02", day)
				if err == nil && !t.Before(windowStart) && !t.After(today) {
					daysUsed++
				}
			}
			view := workspaceUseView{DaysUsed: daysUsed}
			if latest := workspaceLatest[id]; !latest.IsZero() {
				last := int(today.Sub(latest.UTC().Truncate(24*time.Hour)).Hours() / 24)
				if last < 0 {
					last = 0
				}
				view.LastUsedDays = &last
			}
			useOf[id] = view
			reply.Usage[id] = view
		}
	}
	// The cheap guess comes from each conversation's directory and last
	// change. A schedule or an agent can advance that time; that only affects
	// the guess until the background scan replaces it.
	recentChange := map[string]time.Time{}
	for _, session := range sessions {
		if session.state != "readable" || session.cwd == "" || session.path == "" {
			continue
		}
		id, ok := cwdToWorkspace[session.cwd]
		if !ok {
			continue
		}
		if t, err := time.Parse(time.RFC3339Nano, session.changedAt); err == nil {
			if t.After(recentChange[id]) {
				recentChange[id] = t
			}
		}
	}
	visible := make([]quickChoiceWorkspace, 0, len(workspaces))
	for _, ws := range workspaces {
		if !ws.hidden {
			visible = append(visible, ws)
		}
	}
	nameLess := func(a, b quickChoiceWorkspace) bool {
		na, nb := strings.ToLower(a.displayName), strings.ToLower(b.displayName)
		if na != nb {
			return na < nb
		}
		if a.displayName != b.displayName {
			return a.displayName < b.displayName
		}
		return a.id < b.id
	}
	byUse := func(a, b quickChoiceWorkspace) bool {
		ua, ub := useOf[a.id], useOf[b.id]
		if ua.DaysUsed != ub.DaysUsed {
			return ua.DaysUsed > ub.DaysUsed
		}
		la, lb := 1<<30, 1<<30
		if ua.LastUsedDays != nil {
			la = *ua.LastUsedDays
		}
		if ub.LastUsedDays != nil {
			lb = *ub.LastUsedDays
		}
		if la != lb {
			return la < lb
		}
		return nameLess(a, b)
	}
	ranked := slices.Clone(visible)
	sort.SliceStable(ranked, func(i, j int) bool {
		a, b := ranked[i], ranked[j]
		usedA, usedB := useOf[a.id].DaysUsed > 0, useOf[b.id].DaysUsed > 0
		if usedA != usedB {
			return usedA
		}
		if usedA {
			return byUse(a, b)
		}
		ta, tb := recentChange[a.id], recentChange[b.id]
		if !ta.Equal(tb) {
			if ta.IsZero() {
				return false
			}
			if tb.IsZero() {
				return true
			}
			return ta.After(tb)
		}
		return nameLess(a, b)
	})
	useSorted := slices.Clone(visible)
	sort.SliceStable(useSorted, func(i, j int) bool { return byUse(useSorted[i], useSorted[j]) })
	usual := ""
	if len(useSorted) > 0 {
		usual = useSorted[0].id
	}
	if reply.List == nil {
		limit := maxQuickChoices
		if len(ranked) < limit {
			limit = len(ranked)
		}
		for _, ws := range ranked[:limit] {
			reply.Quick = append(reply.Quick, ws.id)
		}
	} else {
		for _, id := range reply.List {
			ws, ok := present[id]
			if ok && !ws.hidden && len(reply.Quick) < maxQuickChoices {
				reply.Quick = append(reply.Quick, id)
			}
		}
	}
	if len(reply.Quick) > 0 {
		id := reply.Quick[0]
		reply.Default = &id
	} else if usual != "" {
		id := usual
		reply.Default = &id
	}
	if reply.List != nil && exact {
		common := make([]quickChoiceWorkspace, 0, len(useSorted))
		for _, ws := range useSorted {
			if useOf[ws.id].DaysUsed >= quickCommonDays {
				common = append(common, ws)
			}
		}
		if len(common) > maxQuickChoices {
			common = common[:maxQuickChoices]
		}
		for _, ws := range common {
			if slices.Contains(reply.List, ws.id) || slices.Contains(reply.Answered, ws.id) {
				continue
			}
			id := ws.id
			reply.Offer = &id
			break
		}
	}
	return reply, nil
}

func quickSessionsSignature(sessions []nativeSession) string {
	lines := make([]string, 0, len(sessions))
	for _, s := range sessions {
		lines = append(lines, s.id+"\x00"+s.cwd+"\x00"+s.startedAt+"\x00"+s.changedAt+"\x00"+s.revision+"\x00"+s.state)
	}
	sort.Strings(lines)
	return strings.Join(lines, "\n")
}

func (h *quickChoicesHandler) requestScan(key string) {
	h.scanMu.Lock()
	was := h.scanWanted
	h.scanWanted = true
	h.scanWantedKey = key
	h.scanGen++
	h.scanMu.Unlock()
	if !was {
		select {
		case h.scanKick <- struct{}{}:
		default:
		}
	}
}

func (h *quickChoicesHandler) scanLoop(ctx context.Context) {
	defer close(h.scanDone)
	for {
		select {
		case <-ctx.Done():
			return
		case <-h.scanKick:
		}
		for {
			if ctx.Err() != nil {
				return
			}
			h.scanMu.Lock()
			if !h.scanWanted {
				h.scanMu.Unlock()
				break
			}
			gen := h.scanGen
			h.scanMu.Unlock()
			key, ok := h.scanOnce(ctx)
			if !ok && ctx.Err() != nil {
				return
			}
			h.scanMu.Lock()
			if h.scanWanted && (h.scanGen == gen || ok && h.scanWantedKey == key) {
				h.scanWanted = false
			}
			more := h.scanWanted
			h.scanMu.Unlock()
			if !ok && more {
				// A read error is tried again on the next request, not in a loop.
				h.scanMu.Lock()
				if h.scanGen == gen {
					h.scanWanted = false
					more = false
				}
				h.scanMu.Unlock()
			}
			if !more {
				break
			}
		}
	}
}

func (h *quickChoicesHandler) branchFile(ctx context.Context, path string, uid int) (branchScan, bool) {
	if ctx.Err() != nil {
		return branchScan{}, false
	}
	var scan branchScan
	var ok bool
	if h.branchContext != nil {
		scan, ok = h.branchContext(ctx, path, uid)
	} else {
		scan, ok = h.branch(path, uid)
	}
	if ctx.Err() != nil {
		return branchScan{}, false
	}
	return scan, ok
}

func (h *quickChoicesHandler) scanOnce(ctx context.Context) (string, bool) {
	if ctx.Err() != nil {
		return "", false
	}
	sessions, err := h.readSessions(h.cfg)
	if err != nil {
		return "", false
	}
	today := h.now().UTC().Truncate(24 * time.Hour)
	dayKey := today.UTC().Format("2006-01-02")
	signature := quickSessionsSignature(sessions)
	byCwd := map[string]quickChoiceCwdUse{}
	windowStart := today.AddDate(0, 0, -(quickUseWindowDays - 1))
	addDay := func(cwd, key string) {
		day, err := time.Parse("2006-01-02", key)
		if err != nil || day.After(today) || day.Before(windowStart) {
			return
		}
		use := byCwd[cwd]
		if use.days == nil {
			use.days = map[string]bool{}
		}
		use.days[key] = true
		byCwd[cwd] = use
	}
	addLatest := func(cwd string, t time.Time) {
		use := byCwd[cwd]
		if !use.has || t.After(use.latest) {
			use.latest = t
			use.has = true
		}
		byCwd[cwd] = use
	}
	for _, session := range sessions {
		if ctx.Err() != nil {
			return "", false
		}
		if session.state != "readable" || session.cwd == "" || session.path == "" {
			continue
		}
		scan, ok := h.branchFile(ctx, session.path, h.cfg.UID)
		if ctx.Err() != nil {
			return "", false
		}
		if !ok {
			continue
		}
		for day := range scan.useDays {
			addDay(session.cwd, day)
		}
		if scan.useLatest > 0 {
			addLatest(session.cwd, time.UnixMilli(scan.useLatest).UTC())
		}
		// One file at a time, and give the snapshot and a first conversation
		// start a chance to run between files.
		runtime.Gosched()
	}
	if ctx.Err() != nil {
		return "", false
	}
	h.cacheMu.Lock()
	h.usage = quickChoiceUsageCache{day: dayKey, sig: signature, byCwd: byCwd, valid: true}
	h.cacheMu.Unlock()
	return dayKey + "\x00" + signature, true
}

func (h *quickChoicesHandler) usageForDay(today time.Time, sessions []nativeSession) (map[string]quickChoiceCwdUse, bool) {
	dayKey := today.UTC().Format("2006-01-02")
	signature := quickSessionsSignature(sessions)
	key := dayKey + "\x00" + signature
	h.cacheMu.Lock()
	if h.usage.valid && h.usage.day == dayKey && h.usage.sig == signature {
		byCwd := h.usage.byCwd
		h.cacheMu.Unlock()
		return byCwd, true
	}
	// A working agent changes its history all the time, so the newest scan is
	// nearly always a little old. It is still the exact use, days are counted
	// against today by the caller, and the next scan refreshes it.
	byCwd, valid := h.usage.byCwd, h.usage.valid
	h.cacheMu.Unlock()
	h.requestScan(key)
	return byCwd, valid
}
