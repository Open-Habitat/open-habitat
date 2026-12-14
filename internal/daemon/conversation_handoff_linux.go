//go:build linux

package daemon

import (
	"bufio"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"strings"
	"sync"
	"sync/atomic"
	"time"
	"unicode"
	"unicode/utf8"
)

const AgentHandoffPath = "/agent/v1/handoff"
const HandoffFeature = "conversation-handoff"
const MaxHandoffPrompt = 12000
const handoffRecordKey = "conversation_handoff"

// The offer is valid only for this launch and turn. The visibility annotation
// holds just the transition identities, never a second copy of the prompt.
type handoffOffer struct {
	Key                          string `json:"idempotency_key"`
	Title                        string `json:"title"`
	Preview                      string `json:"preview"`
	Prompt                       string `json:"prompt"`
	generation, preference       uint64
	commands                     int
	dismissed, starting, claimed bool
	began                        time.Time // existing wake delivery and transfer use this fence
}

type handoffLink struct {
	From     string `json:"from"`
	To       string `json:"to"`
	Key      string `json:"key"`
	Archived bool   `json:"archived"`
}

// A fast off/on cycle must not revive offers from before the disable.
// This is an in-memory fence like offers themselves, not a preference store.
var handoffEpochs sync.Map

func handoffEpoch(home string) uint64 {
	if epoch, ok := handoffEpochs.Load(home); ok {
		return epoch.(*atomic.Uint64).Load()
	}
	return 0
}

func invalidateHandoffOffers(home string) {
	epoch, _ := handoffEpochs.LoadOrStore(home, new(atomic.Uint64))
	epoch.(*atomic.Uint64).Add(1)
}

func ValidHandoffText(preview, prompt string) bool {
	return len(preview) <= 360 && utf8.ValidString(preview) && strings.TrimSpace(preview) == preview && preview != "" && strings.IndexFunc(preview, func(r rune) bool { return unicode.IsControl(r) || r == '\u2028' || r == '\u2029' }) < 0 && len(prompt) <= MaxHandoffPrompt && utf8.ValidString(prompt) && strings.TrimSpace(prompt) != "" && !strings.ContainsRune(prompt, 0)
}

func handoffEnabled(home string) bool {
	p, err := readPreferences(home)
	return err == nil && p.Experimental[HandoffFeature]
}

func handoffPersonal(home, id string) bool {
	model, err := readMultiplayerModel(home, id)
	if err != nil || model != "" {
		return false
	}
	members, err := loadMembership(home)
	if err != nil {
		return false
	}
	_, shared := members.Conversations["pi:"+id]
	return !shared
}

func (o *handoffOffer) current(home string, s *conversation) bool {
	return o != nil && o.preference == handoffEpoch(home) && s != nil && s.handoff == o && !o.dismissed && !s.dead && liveChild(s) && !s.rpc.closing.Load() && !s.rpc.overflow.Load() && s.turnGeneration == o.generation && len(s.commands) == o.commands
}

func (c *ConversationController) offerHandoff(w http.ResponseWriter, r *http.Request) {
	q, invalid := parseAgentConversation(r)
	var in handoffOffer
	if invalid || !q.current || decodeControl(r, &in, 76000) != nil || !attachmentID.MatchString(in.Key) || !validTitle(in.Title) || !ValidHandoffText(in.Preview, in.Prompt) {
		snapshotError(w, 400, "invalid_arguments")
		return
	}
	id := strings.TrimPrefix(q.id, "pi:")
	preferencesLock.Lock()
	defer preferencesLock.Unlock()
	c.mu.Lock()
	defer c.mu.Unlock()
	s := c.sessions[id]
	if c.closed || s == nil || !liveChild(s) || s.dead || s.rpc.processGeneration != q.generation || s.workspace != q.workspace || s.state == "starting" || s.state == "stopping" {
		snapshotError(w, 409, "current_context_stale")
		return
	}
	state, err := loadVisibility(c.home)
	if !handoffEnabled(c.home) || !handoffPersonal(c.home, id) || s.scheduledModel || s.recapOnly || s.handoffOpening || archiveFact(state, err, q.id) != "active" || handoffAnnotation(state, id).To != "" {
		snapshotError(w, 409, "handoff_unavailable")
		return
	}
	if old := s.handoff; old != nil {
		if old.Key == in.Key {
			if old.Title != in.Title || old.Preview != in.Preview || old.Prompt != in.Prompt {
				snapshotError(w, 409, "idempotency_conflict")
				return
			}
			if !old.current(c.home, s) {
				snapshotError(w, 409, "handoff_stale")
				return
			}
			historyJSON(w, map[string]any{"schema_version": 1, "offer_id": in.Key})
			return
		}
		// One proposal per turn. An old key cannot be revived by alternating keys.
		if old.starting || old.preference == handoffEpoch(c.home) && s.turnGeneration == old.generation && len(s.commands) == old.commands {
			snapshotError(w, 409, "handoff_already_offered")
			return
		}
	}
	if _, spent := s.handoffKeys[in.Key]; spent {
		snapshotError(w, 409, "handoff_stale")
		return
	}
	if len(s.handoffKeys) >= 128 {
		snapshotError(w, 409, "handoff_unavailable")
		return
	}
	if s.handoffKeys == nil {
		s.handoffKeys = make(map[string]struct{})
	}
	s.handoffKeys[in.Key] = struct{}{}
	in.generation, in.commands, in.preference = s.turnGeneration, len(s.commands), handoffEpoch(c.home)
	s.handoff = &in
	c.handoffChanged(id)
	historyJSON(w, map[string]any{"schema_version": 1, "offer_id": in.Key})
}

func handoffAnnotation(state workspaceVisibility, id string) handoffLink {
	var a struct {
		Link handoffLink `json:"conversation_handoff"`
	}
	if json.Unmarshal(state.Conversations["pi:"+id], &a) != nil || a.Link.From != id || !attachmentID.MatchString(id) || a.Link.To == id || !attachmentID.MatchString(a.Link.To) || !attachmentID.MatchString(a.Link.Key) {
		return handoffLink{}
	}
	return a.Link
}

func putHandoff(state workspaceVisibility, link handoffLink) error {
	key := "pi:" + link.From
	annotation := map[string]json.RawMessage{}
	if raw, ok := state.Conversations[key]; ok {
		if err := json.Unmarshal(raw, &annotation); err != nil {
			return err
		}
	}
	if link.To == "" {
		delete(annotation, handoffRecordKey)
	} else {
		annotation[handoffRecordKey], _ = json.Marshal(link)
	}
	if len(annotation) == 0 {
		delete(state.Conversations, key)
	} else {
		state.Conversations[key], _ = json.Marshal(annotation)
	}
	return nil
}

func (c *ConversationController) handoffChanged(id string) {
	if c.journal != nil {
		c.journal.appendInvalidation("pi:" + id)
	}
}

func (c *ConversationController) browserHandoff(w http.ResponseWriter, r *http.Request, id string) {
	w.Header().Set("Cache-Control", "no-store")
	if r.Method == http.MethodGet {
		if r.ContentLength > 0 || len(r.TransferEncoding) != 0 {
			snapshotError(w, 400, "invalid_request")
			return
		}
		c.readHandoff(w, id)
		return
	}
	var in struct {
		Key    string `json:"offer_id"`
		Action string `json:"action"`
	}
	if decodeControl(r, &in, 256) != nil || !attachmentID.MatchString(in.Key) || (in.Action != "start" && in.Action != "dismiss") {
		snapshotError(w, 400, "invalid_request")
		return
	}
	if in.Action == "dismiss" {
		c.mu.Lock()
		defer c.mu.Unlock()
		if s := c.sessions[id]; s != nil && s.handoff != nil && s.handoff.Key == in.Key && !s.handoff.starting && handoffEnabled(c.home) {
			s.handoff.dismissed = true
			c.handoffChanged(id)
		}
		historyJSON(w, map[string]any{"schema_version": 1, "state": "dismissed"})
		return
	}
	// A tab closing or a response being lost must not decide delivery.
	_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(54 * time.Second))
	ctx, cancel := context.WithTimeout(context.WithoutCancel(r.Context()), 47*time.Second)
	defer cancel()
	c.startHandoff(w, ctx, id, in.Key)
}

func (c *ConversationController) readHandoff(w http.ResponseWriter, id string) {
	view := map[string]any{"schema_version": 1}
	state, err := loadVisibility(c.home)
	if err != nil {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	if link := handoffAnnotation(state, id); link.To != "" {
		view["transition"] = link
		phase := c.handoffStatus(link)
		view["transition_state"] = phase
		view["next_available"] = phase != "source_kept" || c.handoffDestinationExists(link)
	}
	// Follow durable identities only. An unfinished switch is a link for
	// recovery, not authority to inherit material from the source.
	ancestors := []string{}
	seen := map[string]bool{id: true}
	current := id
	parents := make(map[string]handoffLink)
	for key := range state.Conversations {
		link := handoffAnnotation(state, strings.TrimPrefix(key, "pi:"))
		if link.To == "" {
			continue
		}
		if _, ambiguous := parents[link.To]; ambiguous {
			parents[link.To] = handoffLink{}
		} else {
			parents[link.To] = link
		}
	}
	for {
		found := parents[current]
		if found.From == "" || seen[found.From] {
			break
		}
		if current == id {
			view["previous"] = "pi:" + found.From
			view["previous_state"] = c.handoffStatus(found)
		}
		if !found.Archived {
			break
		}
		seen[found.From] = true
		ancestors = append(ancestors, "pi:"+found.From)
		current = found.From
	}
	view["ancestors"] = ancestors
	if handoffEnabled(c.home) && archiveFact(state, nil, "pi:"+id) == "active" {
		c.mu.Lock()
		if s := c.sessions[id]; s != nil && s.handoff.current(c.home, s) && !s.handoff.starting && heldActivity(s) == "" && s.state == "idle" && handoffPersonal(c.home, id) {
			view["offer"] = *s.handoff
		}
		c.mu.Unlock()
	}
	historyJSON(w, view)
}

func handoffIdle(s *conversation) bool {
	return s.state == "idle" && heldActivity(s) == "" && !s.compacting && !s.reloading && !s.rewinding && !s.recapping && !s.waking && len(s.queueSteering) == 0 && len(s.queueFollowUp) == 0
}

func (c *ConversationController) handoffWork(ctx context.Context, s *conversation, began time.Time) string {
	processCtx, cancel := context.WithTimeout(ctx, 2*time.Second)
	inv := s.rpc.inventory(processCtx)
	cancel()
	if inv.Availability != "available" {
		return "handoff_work_unknown"
	}
	for _, p := range inv.Processes {
		if p.Status != "exited" && p.Status != "killed" {
			return "handoff_process_active"
		}
	}
	if len(inv.ForegroundRunIDs) != 0 {
		return "handoff_process_active"
	}
	wakes, err := readWakes(c.home)
	if err != nil {
		return "handoff_work_unknown"
	}
	if !wakesCanFollow(wakes, "pi:"+s.id, began) {
		return "handoff_wake_pending"
	}
	if !taskfleetAbsent(c.home) {
		runs, warnings, missed, ok := listParentRuns(ctx, c.home, nativeSession{id: s.id, cwd: s.cwd})
		if !ok || warnings || missed {
			return "handoff_work_unknown"
		}
		for _, run := range runs {
			if run.ownerSession() != s.id {
				continue
			}
			switch spinoffState(run) {
			case "merged", "failed", "unmerged":
			default:
				return "handoff_worker_active"
			}
		}
	}
	return ""
}

func (c *ConversationController) startHandoff(w http.ResponseWriter, ctx context.Context, id, key string) {
	// Do not start the switch while a scheduler delivery is in flight.
	// It may have already sent a wake but not saved its receipt.
	if !c.wakeFire.TryLock() {
		snapshotError(w, 409, "handoff_busy")
		return
	}
	deferWake := true
	defer func() {
		if deferWake {
			c.wakeFire.Unlock()
		}
	}()
	c.mu.Lock()
	state, err := loadVisibility(c.home)
	link := handoffAnnotation(state, id)
	s := c.sessions[id]
	if err != nil {
		c.mu.Unlock()
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	if link.To != "" && link.Key == key {
		if s != nil && s.handoff != nil && s.handoff.starting {
			c.mu.Unlock()
			snapshotError(w, 409, "handoff_in_progress")
			return
		}
		c.mu.Unlock()
		c.handoffResult(w, link)
		return
	}
	if !handoffEnabled(c.home) || !handoffPersonal(c.home, id) {
		c.mu.Unlock()
		snapshotError(w, 409, "handoff_unavailable")
		return
	}
	if s == nil || !s.handoff.current(c.home, s) || s.handoff.Key != key || archiveFact(state, nil, "pi:"+id) != "active" || link.To != "" {
		c.mu.Unlock()
		snapshotError(w, 409, "handoff_stale")
		return
	}
	offer := s.handoff
	if offer.starting {
		c.mu.Unlock()
		snapshotError(w, 409, "handoff_in_progress")
		return
	}
	if !handoffIdle(s) {
		c.mu.Unlock()
		snapshotError(w, 409, "handoff_busy")
		return
	}
	offer.starting = true
	began := c.wakeNow()
	offer.began = began
	path := s.historyPath
	c.mu.Unlock()
	c.wakeFire.Unlock()
	deferWake = false
	async := false
	defer func() {
		if !async {
			c.handoffFinished(s, offer, "")
		}
	}()
	if path == "" {
		path = c.handoffNativePath(s)
	}
	native := readNativeHeader(path, c.cfg.UID)
	if native.state != "readable" || native.id != id || native.cwd != s.cwd {
		snapshotError(w, 409, "handoff_history_unavailable")
		return
	}
	if code := c.handoffWork(ctx, s, began); code != "" {
		snapshotError(w, 409, code)
		return
	}
	current, err := s.rpc.requestQueue("get_state", "", 3*time.Second)
	model := current.Choice
	if err != nil || !current.Accepted || model == nil || !piConversationProvider(model.Provider) || model.Model == "" || !validThinking(model.Thinking) {
		snapshotError(w, 409, "handoff_model_unavailable")
		return
	}
	to, ok := uuid()
	if !ok {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	link = handoffLink{From: id, To: to, Key: key}
	// Startup cannot cause inference; neither history nor prompt is supplied.
	body := conversationCreateBody{WorkspaceID: s.workspace, Provider: model.Provider, Model: model.Model, Thinking: model.Thinking}
	res := new(handoffResponse)
	c.createInput(res, ctx, body, &scheduleModelChoice{Provider: model.Provider, Model: model.Model, thinking: model.Thinking}, to)
	if res.code != 200 {
		if res.code == http.StatusTooManyRequests {
			snapshotError(w, 409, "handoff_capacity")
			return
		}
		snapshotError(w, 409, "handoff_start_failed")
		return
	}
	c.mu.Lock()
	dest := c.sessions[to]
	c.mu.Unlock()
	sent := false
	defer func() {
		if dest == nil {
			return
		}
		c.mu.Lock()
		dest.handoffOpening = false
		dest.waking = false
		c.mu.Unlock()
		if !sent {
			// This child never received a prompt. Reuse normal empty-close checks.
			c.closeEmptyInput(new(handoffResponse), ctx, to)
		}
	}()
	for dest != nil {
		c.mu.Lock()
		state, dead := dest.state, dest.dead
		c.mu.Unlock()
		if state == "idle" && !dead {
			break
		}
		if state != "starting" || dead || !handoffPause(ctx) {
			snapshotError(w, 409, "handoff_start_failed")
			return
		}
	}
	if dest == nil {
		snapshotError(w, 409, "handoff_start_failed")
		return
	}
	if code := c.handoffWork(ctx, s, began); code != "" {
		snapshotError(w, 409, code)
		return
	}
	// A durable, non-replayable dispatch claim is written first. A crash or
	// lost reply after this point never sends another opening prompt.
	preferencesLock.Lock()
	if code := c.claimHandoff(ctx, s, dest, offer, link); code != "" {
		preferencesLock.Unlock()
		snapshotError(w, 409, code)
		return
	}
	sent = true
	var outcome struct {
		Delivered bool `json:"delivered"`
	}
	dispatch, cancel := context.WithTimeout(ctx, 5*time.Second)
	err = dest.rpc.processRequest(dispatch, map[string]any{"op": "conversation_handoff", "session_id": to, "generation": dest.rpc.processGeneration, "handoff_id": key, "title": offer.Title, "prompt": offer.Prompt}, &outcome)
	cancel()
	preferencesLock.Unlock() // ordered with disabling the experiment at dispatch
	if err == nil && !outcome.Delivered {
		// An explicit refusal occurred before the companion submitted a turn.
		// Retire the claim only if the write succeeds; otherwise never replay.
		if c.unclaimHandoff(ctx, link) {
			sent = false
			snapshotError(w, 409, "handoff_start_failed")
			return
		}
	}
	// Pi need not write a custom opening until its first assistant entry.
	// Finish on native evidence independently of the browser and its deadline.
	async = true
	go c.finishHandoff(s, dest, offer, link, native, began)
	if err == nil && outcome.Delivered {
		historyJSON(w, map[string]any{"schema_version": 1, "state": "opening", "transition": link})
		return
	}
	historyJSON(w, map[string]any{"schema_version": 1, "state": "unconfirmed", "transition": link})
}

func handoffPause(ctx context.Context) bool {
	select {
	case <-ctx.Done():
		return false
	case <-time.After(100 * time.Millisecond):
		return true
	}
}

// The caller holds preferencesLock through dispatch, so a successful disable
// never races a newly submitted opening turn.
func (c *ConversationController) claimHandoff(ctx context.Context, source, dest *conversation, o *handoffOffer, link handoffLink) string {
	if code := cloneWriter.waitBriefly(ctx, "handoff_busy"); code != "" {
		return code
	}
	defer cloneWriter.Unlock()
	c.mu.Lock()
	defer c.mu.Unlock()
	state, err := loadVisibility(c.home)
	if err != nil {
		return "native_source_unavailable"
	}
	c.memberMu.Lock()
	defer c.memberMu.Unlock()
	if !handoffEnabled(c.home) || !handoffPersonal(c.home, source.id) || !handoffPersonal(c.home, dest.id) {
		return "handoff_unavailable"
	}
	if !o.current(c.home, source) || !handoffIdle(source) || c.sessions[source.id] != source || archiveFact(state, nil, "pi:"+source.id) != "active" || handoffAnnotation(state, source.id).To != "" {
		return "handoff_stale"
	}
	if c.sessions[dest.id] != dest || !liveChild(dest) || !handoffIdle(dest) || dest.dead || !dest.handoffOpening || dest.cwd != source.cwd || dest.workspace != source.workspace {
		return "handoff_start_failed"
	}
	if putHandoff(state, link) != nil || saveVisibility(c.home, state) != nil {
		return "native_source_unavailable"
	}
	o.claimed = true
	dest.waking = true
	// The previous agent already provided a title. Do not spend a separate
	// inference call to title this opening or its first person-authored reply.
	dest.handoffTitle, dest.automaticFirst, dest.automaticRefined = o.Title, true, true
	c.handoffChanged(dest.id)
	return ""
}

func (c *ConversationController) handoffNativePath(s *conversation) string {
	c.mu.Lock()
	path := s.historyPath
	c.mu.Unlock()
	if path != "" {
		return path
	}
	histories, err := nativeSessions(c.nativeCfg())
	if err == nil {
		for _, n := range histories {
			if n.id == s.id && n.cwd == s.cwd && n.state == "readable" {
				return n.path
			}
		}
	}
	return ""
}

func (c *ConversationController) handoffFinished(s *conversation, o *handoffOffer, to string) {
	c.mu.Lock()
	o.starting, o.claimed = false, false
	c.mu.Unlock()
	c.handoffChanged(s.id)
	if to != "" {
		c.handoffChanged(to)
	}
	// A due wake held during the switch can now run, with whichever owner
	// the existing wake file names after commit or refusal.
	c.scheduleWakes()
}

func (c *ConversationController) finishHandoff(s, dest *conversation, o *handoffOffer, link handoffLink, native nativeSession, began time.Time) {
	defer c.handoffFinished(s, o, link.To)
	ctx, cancel := context.WithTimeout(context.Background(), 45*time.Second)
	defer cancel()
	ticker := time.NewTicker(700 * time.Millisecond)
	defer ticker.Stop()
	for {
		c.mu.Lock()
		stop := c.closed || !o.current(c.home, s) || dest.dead || dest.authError != ""
		c.mu.Unlock()
		if stop || !handoffEnabled(c.home) {
			return
		}
		if confirmedHandoff(c.handoffNativePath(dest), c.cfg.UID, link.To, link.Key) && c.wakeFire.TryLock() {
			if c.handoffWork(ctx, s, began) == "" {
				c.archiveInput(ctx, new(handoffResponse), s.id, archiveRequest{WorkspaceID: s.workspace, Archived: true, ObservationToken: archiveObservation(native), PreviousArchive: "active", handoff: &link})
			}
			c.wakeFire.Unlock()
			return
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}

func (c *ConversationController) unclaimHandoff(ctx context.Context, link handoffLink) bool {
	if cloneWriter.waitBriefly(ctx, "handoff_busy") != "" {
		return false
	}
	defer cloneWriter.Unlock()
	state, err := loadVisibility(c.home)
	if err != nil || handoffAnnotation(state, link.From) != link {
		return false
	}
	return putHandoff(state, handoffLink{From: link.From}) == nil && saveVisibility(c.home, state) == nil
}

func (c *ConversationController) handoffDestinationExists(link handoffLink) bool {
	c.mu.Lock()
	s := c.sessions[link.To]
	live := s != nil && liveChild(s)
	c.mu.Unlock()
	if live {
		return true
	}
	histories, err := nativeSessions(c.nativeCfg())
	if err != nil {
		return false
	}
	for _, n := range histories {
		if n.id == link.To && n.state == "readable" {
			return true
		}
	}
	return false
}

func (c *ConversationController) handoffStatus(link handoffLink) string {
	if link.Archived {
		return "archived"
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if s := c.sessions[link.From]; s != nil && s.handoff != nil && s.handoff.starting {
		return "opening"
	}
	return "source_kept"
}

func (c *ConversationController) handoffResult(w http.ResponseWriter, link handoffLink) {
	historyJSON(w, map[string]any{"schema_version": 1, "state": c.handoffStatus(link), "transition": link})
}

// Internal uses of existing control paths keep the status, not another
// request/response transport or a copy of the handler's payload.
type handoffResponse struct {
	code    int
	headers http.Header
}

func (r *handoffResponse) Header() http.Header {
	if r.headers == nil {
		r.headers = make(http.Header)
	}
	return r.headers
}
func (r *handoffResponse) WriteHeader(code int) {
	if r.code == 0 {
		r.code = code
	}
}
func (r *handoffResponse) Write(p []byte) (int, error) {
	r.WriteHeader(http.StatusOK)
	return len(p), nil
}

// Read a small native prefix. The opening must be the first message; a
// positive bridge reply alone doesn't prove Pi persisted the branch.
func confirmedHandoff(path string, uid int, id, key string) bool {
	if path == "" {
		return false
	}
	native := readNativeHeader(path, uid)
	if native.id != id || native.state != "readable" {
		return false
	}
	present := false
	_, ok := readNativeStream(path, uid, func(r io.Reader) {
		scanner := bufio.NewScanner(io.LimitReader(r, 128<<10))
		scanner.Buffer(make([]byte, 4096), 128<<10)
		for scanner.Scan() {
			var e struct {
				Type    string `json:"type"`
				Custom  string `json:"customType"`
				Details struct {
					ID string `json:"id"`
				} `json:"details"`
			}
			if json.Unmarshal(scanner.Bytes(), &e) != nil {
				return
			}
			if e.Type == "custom_message" {
				present = e.Custom == "oh-conversation-handoff" && e.Details.ID == key
				return
			}
			if e.Type == "message" {
				return
			}
		}
	})
	return ok && present
}
