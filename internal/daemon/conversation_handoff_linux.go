//go:build linux

package daemon

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"io"
	"net/http"
	"slices"
	"sort"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"
)

const AgentHandoffPath = "/agent/v1/handoff"
const MaxHandoffPrompt = 12000
const handoffRecordKey = "conversation_handoff"

const handoffOfferKey = "conversation_handoff_offer"

type handoffModelChoice struct {
	Provider string `json:"provider"`
	Model    string `json:"model"`
	Thinking string `json:"thinking,omitempty"`
}

func ValidHandoffModelChoice(provider, model, thinking string) bool {
	return piConversationProvider(provider) && model != "" && len(model) <= 160 && utf8.ValidString(model) &&
		strings.TrimSpace(model) == model && strings.IndexFunc(model, unicode.IsControl) < 0 && (thinking == "" || validThinking(thinking))
}

type handoffOfferRequest struct {
	Key     string              `json:"idempotency_key"`
	Title   string              `json:"title"`
	Preview string              `json:"preview"`
	Prompt  string              `json:"prompt"`
	Choice  *handoffModelChoice `json:"model_choice,omitempty"`
}

type handoffOffer struct {
	handoffOfferRequest
	ModelName string `json:"model_name,omitempty"` // only when the model differs from the source
}

type handoffAttempt struct {
	handoffOffer
	generation        uint64
	commands          int
	starting, claimed bool
	to                string
	began             time.Time // press time kept in the handoff link
	pendingAnswers    []handoffPendingAnswer
}

// Keep only the current prompt. A digest makes a spent key comparable even
// after dismissal, a subsequent turn, or an idle stop has dropped the prompt.
type handoffOffers struct {
	Offer     *handoffOffer     `json:"offer,omitempty"`
	OfferedAt time.Time         `json:"offered_at,omitzero"`
	Reason    string            `json:"reason,omitempty"`
	Spent     map[string]string `json:"spent"`
}

func offerDigest(o handoffOfferRequest) string {
	b, _ := json.Marshal(o)
	digest := sha256.Sum256(b)
	return hex.EncodeToString(digest[:])
}

// Offers read from disk have different pointers even when the choice agrees.
func (o *handoffOffer) matches(other handoffOffer) bool {
	return o != nil && o.ModelName == other.ModelName && offerDigest(o.handoffOfferRequest) == offerDigest(other.handoffOfferRequest)
}

func readHandoffOffers(state workspaceVisibility, id string) (handoffOffers, error) {
	var a struct {
		Offers handoffOffers `json:"conversation_handoff_offer"`
	}
	raw := state.Conversations["pi:"+id]
	if raw == nil {
		return a.Offers, nil
	}
	err := json.Unmarshal(raw, &a)
	if a.Offers.Reason == "experiment_reset" {
		a.Offers.Reason = ""
	}
	return a.Offers, err
}

func putHandoffOffers(state workspaceVisibility, id string, value handoffOffers) error {
	b, err := json.Marshal(value)
	if err != nil {
		return err
	}
	return putHandoffField(state, id, handoffOfferKey, b)
}

// The caller holds c.mu. A person prompt retires the offer before admission,
// including a held message sent while Pi is stopped. Idempotency survives it.
func (c *ConversationController) retireHandoffLocked(id string) (err error) {
	c.clearWorkerAttentionLocked(id)
	defer func() {
		if s := c.sessions[id]; s != nil && err == nil {
			s.handoffTurnUnknown = false
		}
	}()
	visibilityWriter.Lock()
	defer visibilityWriter.Unlock()
	state, err := loadVisibility(c.home)
	if err != nil {
		return err
	}
	o, err := readHandoffOffers(state, id)
	if err != nil || o.Offer == nil && o.Reason != "dismissed" {
		return err
	}
	o.Offer, o.Reason = nil, "new_turn"
	if err = putHandoffOffers(state, id, o); err != nil {
		return err
	}
	if err = saveVisibility(c.home, state); err != nil {
		return err
	}
	c.handoffChanged(id)
	return nil
}

type handoffLink struct {
	From             string               `json:"from"`
	To               string               `json:"to"`
	Key              string               `json:"key"`
	Archived         bool                 `json:"archived"`
	ContinuedTitle   string               `json:"continued_title,omitempty"` // proved and transferred, but left open
	StoppedProcesses []archiveProcessWire `json:"stopped_processes,omitempty"`
	Began            string               `json:"began,omitempty"`
	WorkerRunIDs     []string             `json:"worker_run_ids,omitempty"`
}

// handoffLinkView is the browser-facing transition, keeping recovery-only
// fields (the wake fence time and worker ids) out of the contract.
func handoffLinkView(link handoffLink) map[string]any {
	v := map[string]any{"from": link.From, "to": link.To, "key": link.Key, "archived": link.Archived}
	if link.ContinuedTitle != "" {
		v["continued_title"] = link.ContinuedTitle
	}
	if len(link.StoppedProcesses) > 0 {
		v["stopped_processes"] = link.StoppedProcesses
	}
	return v
}

func (l handoffLink) same(other handoffLink) bool {
	if l.From != other.From || l.To != other.To || l.Key != other.Key || l.Archived != other.Archived || l.ContinuedTitle != other.ContinuedTitle || l.Began != other.Began || !slices.Equal(l.StoppedProcesses, other.StoppedProcesses) || !slices.Equal(l.WorkerRunIDs, other.WorkerRunIDs) {
		return false
	}
	return true
}

func (l handoffLink) beganTime() time.Time {
	if l.Began == "" {
		return time.Time{}
	}
	at, err := time.Parse(time.RFC3339Nano, l.Began)
	if err != nil {
		return time.Time{}
	}
	return at
}

func ValidHandoffText(preview, prompt string) bool {
	return len(preview) <= 360 && utf8.ValidString(preview) && strings.TrimSpace(preview) == preview && preview != "" && strings.IndexFunc(preview, func(r rune) bool { return unicode.IsControl(r) || r == '\u2028' || r == '\u2029' }) < 0 && len(prompt) <= MaxHandoffPrompt && utf8.ValidString(prompt) && strings.TrimSpace(prompt) != "" && !strings.ContainsRune(prompt, 0)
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

// A turn, or a handoff successor waiting for its opening turn, is shown as
// running. Caller holds c.mu.
func (s *conversation) shownActive() bool {
	return s.runActive || s.handoffStarting
}

func (o *handoffAttempt) current(s *conversation) bool {
	return o != nil && s != nil && s.handoff == o && !s.handoffTurnUnknown && !s.dead && liveChild(s) && !s.rpc.closing.Load() && !s.rpc.overflow.Load() && s.turnGeneration == o.generation && len(s.commands) == o.commands
}

func (c *ConversationController) handoffViewLocked(state workspaceVisibility, id string) (*handoffOffer, string) {
	s := c.sessions[id]
	if !handoffPersonal(c.home, id) || archiveFact(state, nil, "pi:"+id) != "active" ||
		s != nil && (s.scheduledModel || s.recapOnly || s.handoffOpening) {
		return nil, "unavailable"
	}
	if handoffAnnotation(state, id).To != "" {
		return nil, "started"
	}
	o, err := readHandoffOffers(state, id)
	if err != nil || s != nil && s.handoffTurnUnknown {
		return nil, "unavailable"
	}
	if o.Offer == nil {
		if o.Reason != "" {
			return nil, o.Reason
		}
		return nil, "not_offered"
	}
	if s != nil && (s.handoff != nil && s.handoff.starting || s.state != "stopped" && !handoffIdle(s)) {
		return nil, "busy"
	}
	return o.Offer, "visible"
}

func handoffObservation(w http.ResponseWriter, status int, code string, offer *handoffOffer, reason string) {
	if code != "" {
		details := map[string]any{"reason": reason}
		message := "No handoff card is currently visible"
		if offer != nil {
			details["offer_id"], details["title"] = offer.Key, offer.Title
			message = "A handoff card is currently visible"
		}
		writeSnapshotProblem(w, status, code, message, details)
		return
	}
	view := map[string]any{"schema_version": 1, "reason": reason}
	if offer != nil {
		view["offer"] = offer
	}
	historyJSON(w, view)
}

type handoffOfferCheck struct {
	source     *conversation
	generation uint64
	commands   int
	name       string
}

func decodeHandoffOffer(r *http.Request) (handoffOfferRequest, bool) {
	var wire struct {
		handoffOfferRequest
		ModelChoice json.RawMessage `json:"model_choice"`
	}
	if decodeControl(r, &wire, 76000) != nil || !attachmentID.MatchString(wire.Key) || !validTitle(wire.Title) || !ValidHandoffText(wire.Preview, wire.Prompt) {
		return handoffOfferRequest{}, false
	}
	if wire.ModelChoice != nil {
		var model struct {
			Provider string          `json:"provider"`
			Model    string          `json:"model"`
			Thinking json.RawMessage `json:"thinking"`
		}
		decoder := json.NewDecoder(bytes.NewReader(wire.ModelChoice))
		decoder.DisallowUnknownFields()
		if decoder.Decode(&model) != nil {
			return handoffOfferRequest{}, false
		}
		var thinking string
		if model.Thinking != nil && (json.Unmarshal(model.Thinking, &thinking) != nil || !validThinking(thinking)) ||
			!ValidHandoffModelChoice(model.Provider, model.Model, thinking) {
			return handoffOfferRequest{}, false
		}
		wire.Choice = &handoffModelChoice{Provider: model.Provider, Model: model.Model, Thinking: thinking}
	}
	return wire.handoffOfferRequest, true
}

func (c *ConversationController) offerHandoff(w http.ResponseWriter, r *http.Request) {
	q, invalid := parseAgentConversation(r)
	show := r.Method == http.MethodGet
	if invalid || !q.current || show && (r.ContentLength > 0 || len(r.TransferEncoding) != 0) {
		snapshotError(w, 400, "invalid_arguments")
		return
	}
	var in handoffOfferRequest
	if !show {
		var valid bool
		if in, valid = decodeHandoffOffer(r); !valid {
			snapshotError(w, 400, "invalid_arguments")
			return
		}
	}
	check := c.recordHandoffOffer(w, q, show, in, nil)
	if check == nil {
		return
	}
	// Native catalog work must not hold turn admission or visibility locks.
	// Recheck the launch, turn and offer before writing anything.
	_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(25 * time.Second))
	if refusal := c.handoffRuleRefusal(r.Context(), in.Choice); refusal != nil {
		writeAIRuleRefusal(w, refusal)
		return
	}
	name, code := c.checkHandoffModel(r.Context(), in.Choice)
	if code != "" {
		handoffModelError(w, code)
		return
	}
	check.name = name
	c.recordHandoffOffer(w, q, false, in, check)
}

func (c *ConversationController) checkHandoffModel(ctx context.Context, choice *handoffModelChoice) (string, string) {
	if !ValidHandoffModelChoice(choice.Provider, choice.Model, choice.Thinking) {
		return "", "handoff_model_unavailable"
	}
	name, ok, err := c.conversationCatalogModel(ctx, choice.Provider, choice.Model, choice.Thinking)
	if err != nil {
		return "", "handoff_model_catalog_unavailable"
	}
	if !ok {
		return "", "handoff_model_unavailable"
	}
	return name, ""
}

func (c *ConversationController) handoffRuleRefusal(ctx context.Context, choice *handoffModelChoice) *aiRuleRefusal {
	if choice == nil {
		return nil
	}
	return c.aiRefusal(ctx, choice.Provider, choice.Model, false)
}

func handoffModelError(w http.ResponseWriter, code string) {
	if code == "handoff_model_catalog_unavailable" {
		writeSnapshotProblem(w, 503, code, "The available models could not be checked. Nothing was started on another model.", nil)
		return
	}
	writeSnapshotProblem(w, 409, code, "The chosen model or thinking level is unavailable. No other model was used.", nil)
}

func (c *ConversationController) recordHandoffOffer(w http.ResponseWriter, q agentConversationQuery, show bool, in handoffOfferRequest, check *handoffOfferCheck) *handoffOfferCheck {
	id := strings.TrimPrefix(q.id, "pi:")
	preferencesLock.Lock()
	defer preferencesLock.Unlock()
	c.mu.Lock()
	defer c.mu.Unlock()
	s := c.sessions[id]
	if c.closed || s == nil || !liveChild(s) || s.dead || s.rpc.closing.Load() || s.rpc.processGeneration != q.generation || s.workspace != q.workspace || s.state == "starting" || s.state == "stopping" ||
		check != nil && (check.source != s || check.generation != s.turnGeneration || check.commands != len(s.commands)) {
		snapshotError(w, 409, "current_context_stale")
		return nil
	}
	if !show {
		visibilityWriter.Lock()
		defer visibilityWriter.Unlock()
	}
	state, err := loadVisibility(c.home)
	if err != nil {
		snapshotError(w, 503, "native_source_unavailable")
		return nil
	}
	visible, reason := c.handoffViewLocked(state, id)
	if show {
		handoffObservation(w, 200, "", visible, reason)
		return nil
	}
	if reason == "unavailable" {
		snapshotError(w, 409, "handoff_unavailable")
		return nil
	}
	o, err := readHandoffOffers(state, id)
	if err != nil {
		snapshotError(w, 503, "native_source_unavailable")
		return nil
	}
	digest := offerDigest(in)
	if prior, spent := o.Spent[in.Key]; spent {
		if prior != digest {
			snapshotError(w, 409, "idempotency_conflict")
			return nil
		}
		if o.Offer == nil || o.Offer.Key != in.Key || reason == "started" {
			handoffObservation(w, 409, "handoff_stale", visible, reason)
			return nil
		}
		historyJSON(w, map[string]any{"schema_version": 1, "offer_id": in.Key})
		return nil
	}
	if reason == "started" || len(o.Spent) >= 128 {
		snapshotError(w, 409, "handoff_unavailable")
		return nil
	}
	// A held message has already superseded the offering turn, even before
	// the child takes it. Its admission cannot retire an offer made later.
	if len(s.held) != 0 {
		snapshotError(w, 409, "handoff_busy")
		return nil
	}
	// Dismissing a proposal hides it, but does not permit another in that turn.
	if o.Offer != nil || o.Reason == "dismissed" || s.handoff != nil && s.handoff.starting {
		handoffObservation(w, 409, "handoff_already_offered", visible, reason)
		return nil
	}
	offer := &handoffOffer{handoffOfferRequest: in}
	if in.Choice != nil {
		if check == nil {
			// A held message is admitted before its turn starts.
			return &handoffOfferCheck{source: s, generation: s.turnGeneration, commands: len(s.commands)}
		}
		// The model observed at Pi readiness (or the first-send choice) is
		// fixed for this conversation in Habitat. Do not query a busy source
		// just to label the card: a timed-out RPC can close its writer.
		if chosen := s.startupChoice; chosen == nil || chosen.Provider != in.Choice.Provider || chosen.Model != in.Choice.Model {
			offer.ModelName = check.name
		}
	}
	if o.Spent == nil {
		o.Spent = make(map[string]string)
	}
	o.Spent[in.Key], o.Offer, o.OfferedAt, o.Reason = digest, offer, time.Now().UTC(), ""
	if putHandoffOffers(state, id, o) != nil || saveVisibility(c.home, state) != nil {
		snapshotError(w, 503, "native_source_unavailable")
		return nil
	}
	c.handoffChanged(id)
	historyJSON(w, map[string]any{"schema_version": 1, "offer_id": in.Key})
	return nil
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

// archivedSuccessor names where an archived conversation's work went on: the
// last still-open conversation in its handoff chain, with the title the rail
// shows. It reads durable state and native titles and never sends or starts
// anything.
func (c *ConversationController) archivedSuccessor(id string) map[string]any {
	if c.home == "" {
		return nil
	}
	state, err := loadVisibility(c.home)
	if err != nil || archiveFact(state, nil, "pi:"+id) != "archived" {
		return nil
	}
	return c.archivedSuccessorFrom(state, id)
}

func (c *ConversationController) archivedSuccessorFrom(state workspaceVisibility, id string) map[string]any {
	seen := map[string]bool{id: true}
	current, lastOpen := id, ""
	for {
		link := handoffAnnotation(state, current)
		if link.To == "" {
			break
		}
		next := link.To
		if seen[next] {
			return nil
		}
		seen[next] = true
		switch archiveFact(state, nil, "pi:"+next) {
		case "active":
			lastOpen = next
		case "archived":
		default:
			// Whether this successor is open cannot be read; say what is known.
			return c.successorEntry(lastOpen)
		}
		current = next
	}
	return c.successorEntry(lastOpen)
}

func (c *ConversationController) successorEntry(id string) map[string]any {
	if id == "" {
		return nil
	}
	title, ok := c.conversationTitleIfPresent(id)
	if !ok {
		return nil
	}
	return map[string]any{"agent_id": "pi:" + id, "title": title}
}

func (c *ConversationController) conversationTitleIfPresent(id string) (string, bool) {
	read := nativeSessions
	readTitle := func(s nativeSession) (string, string) {
		return firstPrompt(s, c.cfg.UID), nativeNameDisplay(s, c.cfg.UID)
	}
	if c.facts != nil {
		read = c.facts.sessions.read
		readTitle = func(s nativeSession) (string, string) { return c.facts.sessions.title(s, c.cfg.UID) }
	}
	if sessions, err := read(c.nativeCfg()); err == nil {
		for _, s := range sessions {
			if s.id == id && s.state == "readable" {
				prompt, name := readTitle(s)
				prompt, name = c.titleWithLiveFallback(s, prompt, name)
				name, _ = sessionTitle(prompt, name)
				return name, true
			}
		}
	}
	c.mu.Lock()
	s := c.sessions[id]
	var prompt, name string
	if s != nil {
		prompt, name = s.inMemoryTitleInputs()
		if name == "" {
			name = s.givenName
		}
	}
	c.mu.Unlock()
	if s == nil {
		return "", false
	}
	name, _ = sessionTitle(prompt, name)
	return name, true
}

func putHandoff(state workspaceVisibility, link handoffLink) error {
	var b []byte
	if link.To != "" {
		b, _ = json.Marshal(link)
	}
	return putHandoffField(state, link.From, handoffRecordKey, b)
}

func putHandoffField(state workspaceVisibility, id, field string, value json.RawMessage) error {
	key := "pi:" + id
	annotation := map[string]json.RawMessage{}
	if raw, ok := state.Conversations[key]; ok {
		if err := json.Unmarshal(raw, &annotation); err != nil {
			return err
		}
	}
	if value == nil {
		delete(annotation, field)
	} else {
		annotation[field] = value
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
		Key           string               `json:"offer_id"`
		Action        string               `json:"action"`
		StopProcesses []archiveProcessStop `json:"stop_processes"`
	}
	if decodeControl(r, &in, 32768) != nil || !attachmentID.MatchString(in.Key) || (in.Action != "start" && in.Action != "dismiss") ||
		in.Action == "dismiss" && len(in.StopProcesses) > 0 || !validArchiveStopProcesses(in.StopProcesses) {
		snapshotError(w, 400, "invalid_request")
		return
	}
	if in.Action == "dismiss" {
		c.mu.Lock()
		defer c.mu.Unlock()
		visibilityWriter.Lock()
		defer visibilityWriter.Unlock()
		state, err := loadVisibility(c.home)
		o, readErr := readHandoffOffers(state, id)
		if err != nil || readErr != nil {
			snapshotError(w, 503, "native_source_unavailable")
			return
		}
		if s := c.sessions[id]; s != nil && s.handoff != nil && s.handoff.starting {
			snapshotError(w, 409, "handoff_in_progress")
			return
		}
		if o.Offer != nil && o.Offer.Key == in.Key && handoffAnnotation(state, id).To == "" {
			o.Offer, o.Reason = nil, "dismissed"
			if putHandoffOffers(state, id, o) != nil || saveVisibility(c.home, state) != nil {
				snapshotError(w, 503, "native_source_unavailable")
				return
			}
			c.handoffChanged(id)
		}
		historyJSON(w, map[string]any{"schema_version": 1, "state": "dismissed"})
		return
	}
	// A tab closing or a response being lost must not decide delivery.
	_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(54 * time.Second))
	ctx, cancel := context.WithTimeout(context.WithoutCancel(r.Context()), 47*time.Second)
	defer cancel()
	c.startHandoffFrom(w, ctx, id, in.Key, true, in.StopProcesses)
}

func (c *ConversationController) readHandoff(w http.ResponseWriter, id string) {
	view := map[string]any{"schema_version": 1}
	// Read the card and live state under the same lock as turn admission.
	c.mu.Lock()
	state, err := loadVisibility(c.home)
	s := c.sessions[id]
	var path string
	if s != nil {
		path = s.historyPath
	}
	detached := s == nil || !liveChild(s)
	var visible *handoffOffer
	if err == nil {
		visible, _ = c.handoffViewLocked(state, id)
	}
	c.mu.Unlock()
	if err != nil {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	if visible != nil {
		// The stopped child is not the only possible Pi writer. Check for
		// later input, not a byte change such as a cache-warming write.
		if detached {
			if path == "" {
				if rows, readErr := nativeSessions(c.nativeCfg()); readErr == nil {
					for _, row := range rows {
						if row.id == id {
							path = row.path
							break
						}
					}
				}
			}
			stored, readErr := readHandoffOffers(state, id)
			newer, proved := handoffNativeTurnAfter(path, c.cfg.UID, id, stored.OfferedAt)
			if readErr != nil || newer || !proved {
				visible = nil
			}
		}
		if visible != nil {
			view["offer"] = visible
		}
	}
	if link := handoffAnnotation(state, id); link.To != "" {
		view["transition"] = handoffLinkView(link)
		phase := c.handoffStatus(state, link)
		view["transition_state"] = phase
		view["next_available"] = phase != "source_kept" || c.handoffDestinationExists(link)
	}
	if archiveFact(state, nil, "pi:"+id) == "archived" {
		if successor := c.archivedSuccessorFrom(state, id); successor != nil {
			view["successor"] = successor
		}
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
			phase := c.handoffStatus(state, found)
			view["previous_state"] = phase
			if len(found.StoppedProcesses) > 0 {
				view["previous_stopped_processes"] = found.StoppedProcesses
			}
			if opening, ok := c.handoffOpeningOf(found); ok && phase == "opening" {
				view["opening"] = opening
			}
		}
		if !found.Archived {
			break
		}
		seen[found.From] = true
		ancestors = append(ancestors, "pi:"+found.From)
		current = found.From
	}
	view["ancestors"] = ancestors
	historyJSON(w, view)
}

// An unmanaged terminal Pi can add a prompt while the daemon has no child.
// Compare input timestamps, not the file revision: the offering turn may
// append its answer, and renaming the conversation is not a new turn.
func handoffNativeTurnAfter(path string, uid int, id string, offeredAt time.Time) (newer, proved bool) {
	native := readNativeHeader(path, uid)
	if native.id != id || native.state != "readable" || offeredAt.IsZero() {
		return false, false
	}
	complete := false
	_, stable := readNativeStream(path, uid, func(r io.Reader) {
		tail, err := eachNativeLine(r, func(line []byte) bool {
			var entry struct {
				Type, Timestamp, CustomType string
				Message                     struct{ Role, CustomType string }
			}
			if json.Unmarshal(line, &entry) == nil && (entry.Type == "message" && (entry.Message.Role == "user" || entry.Message.Role == "custom" && entry.Message.CustomType == scheduledWakeMessageType) || entry.Type == "custom_message" && entry.CustomType == scheduledWakeMessageType) {
				at, err := time.Parse(time.RFC3339Nano, entry.Timestamp)
				if err == nil && at.After(offeredAt) {
					newer = true
					return false
				}
			}
			return true
		})
		complete = err == nil && len(tail) == 0
	})
	return newer && stable, stable && (complete || newer)
}

func handoffIdle(s *conversation) bool {
	return s.state == "idle" && heldActivity(s) == "" && !s.compacting && !s.reloading && !s.rewinding && !s.recapping && !s.waking && len(s.queueSteering) == 0 && len(s.queueFollowUp) == 0
}

// handoffPreflight reads the source's live work processes and pending wakes
// before anything is created or stopped. Automatic taskfleet run waits are
// not work: they stop with the switch without a question.
func (c *ConversationController) handoffPreflight(ctx context.Context, s *conversation, began time.Time) ([]archiveProcessWire, string) {
	processCtx, cancel := context.WithTimeout(ctx, 15*time.Second)
	records, ok := s.rpc.archiveProcesses(processCtx)
	cancel()
	if !ok {
		return nil, "handoff_work_unknown"
	}
	var work []processRecord
	for _, p := range records {
		if archiveProcessLive(p.Status) && !p.autoWait {
			work = append(work, p)
		}
	}
	wakes, err := readWakes(c.home)
	if err != nil {
		return nil, "handoff_work_unknown"
	}
	if !wakesCanFollow(wakes, "pi:"+s.id, began) {
		return nil, "handoff_wake_pending"
	}
	return archiveRecordsWire(work), ""
}

func handoffAgreed(list []archiveProcessStop, work []archiveProcessWire) bool {
	agreed := map[string]string{}
	for _, a := range list {
		agreed[a.ID] = a.Token
	}
	for _, p := range work {
		if agreed[p.ID] != p.ProcessToken {
			return false
		}
	}
	return true
}

// handoffWork refuses the final switch while anything still runs after the
// agreed stops, or while an immediate wake may have reached the source.
func (c *ConversationController) handoffWork(ctx context.Context, s *conversation, began time.Time) string {
	processCtx, cancel := context.WithTimeout(ctx, 15*time.Second)
	records, ok := s.rpc.archiveProcesses(processCtx)
	cancel()
	if !ok {
		return "handoff_work_unknown"
	}
	for _, p := range records {
		if archiveProcessLive(p.Status) {
			return "handoff_process_active"
		}
	}
	wakes, err := readWakes(c.home)
	if err != nil {
		return "handoff_work_unknown"
	}
	if !wakesCanFollow(wakes, "pi:"+s.id, began) {
		return "handoff_wake_pending"
	}
	return ""
}

func handoffStoppedPayload(stopped []archiveProcessWire) []map[string]any {
	out := make([]map[string]any, 0, len(stopped))
	for _, p := range stopped {
		item := map[string]any{"name": cleanProcessName(p.Name), "command": p.CommandPreview}
		if dir := cleanProcessDirectory(p.Directory); dir != "" {
			item["directory"] = dir
		}
		out = append(out, item)
	}
	return out
}

// The opening already tells the successor to start its own waits for the
// runs in the handoff. Name the other plain waits, including unresolved
// operands, and every stopped process whose command was more than a plain
// wait so what would have followed it is not silently lost.
func handoffOpeningStops(out processStopOutcome, workerRunIDs []string) []archiveProcessWire {
	stopped := slices.Clone(out.stopped)
	for _, wait := range out.waits {
		if wait.wrapped {
			stopped = append(stopped, wait.process)
			continue
		}
		allMove := len(wait.runIDs) > 0
		for _, id := range wait.runIDs {
			allMove = allMove && slices.Contains(workerRunIDs, id)
		}
		if !allMove {
			stopped = append(stopped, wait.process)
		}
	}
	return stopped
}

// A wrapped wait stopped without agreement is still worth reporting to the
// source and the person if the continuation fails: its command can do more
// than wait once it runs again.
func handoffReportedStops(out processStopOutcome) []archiveProcessWire {
	stopped := slices.Clone(out.stopped)
	for _, wait := range out.waits {
		if wait.wrapped {
			stopped = append(stopped, wait.process)
		}
	}
	return stopped
}

func (p *piRPC) handoffProcessStopped(ctx context.Context, id, generation, key string, stopped []archiveProcessWire) bool {
	var reply struct {
		Written bool `json:"written"`
	}
	err := p.processRequest(ctx, map[string]any{"op": "handoff_process_stopped", "session_id": id, "generation": generation, "handoff_id": key, "stopped_processes": handoffStoppedPayload(stopped)}, &reply)
	return err == nil && reply.Written
}

func (c *ConversationController) tellSourceStopped(s *conversation, key string, stopped []archiveProcessWire) {
	if len(stopped) == 0 || s == nil || s.rpc == nil || s.dead {
		return
	}
	tellCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	_ = s.rpc.handoffProcessStopped(tellCtx, s.id, s.rpc.processGeneration, key, stopped)
}

func handoffErrorDetails(stopped []archiveProcessWire) map[string]any {
	if len(stopped) == 0 {
		return nil
	}
	return map[string]any{"stopped_processes": stopped}
}

func (c *ConversationController) startHandoff(w http.ResponseWriter, ctx context.Context, id, key string) {
	c.startHandoffFrom(w, ctx, id, key, true, nil)
}

func (c *ConversationController) startHandoffFrom(w http.ResponseWriter, ctx context.Context, id, key string, mayResume bool, stopProcesses []archiveProcessStop) {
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
	initialRoute, routeProblem := c.subscriptionConversation(id)
	if routeProblem != "" {
		c.mu.Unlock()
		subscriptionProblem(w, routeProblem)
		return
	}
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
	if !handoffPersonal(c.home, id) {
		c.mu.Unlock()
		snapshotError(w, 409, "handoff_unavailable")
		return
	}
	current, reason := c.handoffViewLocked(state, id)
	stored, readErr := readHandoffOffers(state, id)
	if readErr != nil || link.To != "" || stored.Offer == nil || stored.Offer.Key != key || reason == "unavailable" {
		c.mu.Unlock()
		handoffObservation(w, 409, "handoff_stale", current, reason)
		return
	}
	if s != nil && s.handoff != nil && s.handoff.starting {
		c.mu.Unlock()
		snapshotError(w, 409, "handoff_in_progress")
		return
	}
	if mayResume && current != nil && (s == nil || s.state == "stopped") {
		c.mu.Unlock()
		deferWake = false
		c.wakeFire.Unlock()
		// Use the ordinary continuation ownership proof and startup path. The
		// process inventory and any inherited model still come from live Pi.
		release, ok := c.proofPermit(ctx)
		if !ok {
			snapshotError(w, 409, "handoff_busy")
			return
		}
		started, problem := c.resume(id, s, startHandoffSource)
		release()
		if started != nil {
			for {
				c.mu.Lock()
				starting := c.sessions[id] == started && started.state == "starting" && !started.dead
				c.mu.Unlock()
				if !starting {
					break
				}
				if !handoffPause(ctx) {
					break
				}
			}
			c.startHandoffFrom(w, ctx, id, key, false, stopProcesses)
			return
		}
		code := "handoff_history_unavailable"
		if problem == "capacity_exceeded" || problem == "session_records_exhausted" {
			code = "handoff_capacity"
		} else if problem == "writer_present" {
			code = "handoff_busy"
		}
		snapshotError(w, 409, code)
		return
	}
	if current == nil || s == nil || !liveChild(s) || s.dead || !handoffIdle(s) {
		c.mu.Unlock()
		snapshotError(w, 409, "handoff_busy")
		return
	}
	began := c.wakeNow()
	c.clearWorkerAttentionLocked(id)
	offer := &handoffAttempt{handoffOffer: *current, generation: s.turnGeneration, commands: len(s.commands), starting: true, began: began}
	s.handoff = offer
	path := s.historyPath
	c.mu.Unlock()
	c.wakeFire.Unlock()
	deferWake = false
	async := false
	defer func() {
		if !async {
			c.handoffFinished(s, offer, "")
			c.flushHandoffAnswers(offer, id, "", true)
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
	sourceQuestions, questionsOK := openQuestionsAt(path, c.cfg.UID)
	if !questionsOK {
		snapshotError(w, 409, "handoff_work_unknown")
		return
	}
	work, code := c.handoffPreflight(ctx, s, began)
	if code != "" {
		snapshotError(w, 409, code)
		return
	}
	if !handoffAgreed(stopProcesses, work) {
		writeSnapshotProblem(w, 409, "process_stop_required", "The conversation has running processes that need agreement before the handoff.", map[string]any{"processes": work})
		return
	}
	var model *piStartupChoice
	if choice := offer.Choice; choice != nil {
		if refusal := c.handoffRuleRefusal(ctx, choice); refusal != nil {
			writeAIRuleRefusal(w, refusal)
			return
		}
		if _, code := c.checkHandoffModel(ctx, choice); code != "" {
			handoffModelError(w, code)
			return
		}
		model = &piStartupChoice{Provider: choice.Provider, Model: choice.Model, Thinking: choice.Thinking}
	} else {
		modelState, err := s.rpc.requestQueue("get_state", "", 3*time.Second)
		model = modelState.Choice
		if err != nil || !modelState.Accepted || model == nil || !piConversationProvider(model.Provider) || model.Model == "" || !validThinking(model.Thinking) {
			snapshotError(w, 409, "handoff_model_unavailable")
			return
		}
		if refusal := c.aiRefusal(ctx, model.Provider, model.Model, false); refusal != nil {
			writeAIRuleRefusal(w, refusal)
			return
		}
	}
	to, ok := uuid()
	if !ok {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	link = handoffLink{From: id, To: to, Key: key}
	workers, code := c.handoffWorkers(ctx, link)
	if code != "" {
		snapshotError(w, 409, code)
		return
	}
	// Startup cannot cause inference; neither history nor prompt is supplied.
	if initialRoute.assigned() && model.Provider != "openai-codex" {
		subscriptionProblem(w, "subscription_transfer_unavailable")
		return
	}
	body := conversationCreateBody{WorkspaceID: s.workspace, Provider: model.Provider, Model: model.Model, Thinking: model.Thinking, handoffTitle: offer.Title}
	if initialRoute.choice.Revision != 0 {
		body.ExpectedAssignmentRevision = &initialRoute.choice.Revision
	}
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
		if !sent {
			dest.handoffStarting = false
		}
		c.mu.Unlock()
		if !sent {
			// This child never received a prompt. Reuse normal empty-close checks.
			c.closeEmptyInput(new(handoffResponse), ctx, to)
		}
	}()
	for dest != nil {
		c.mu.Lock()
		state, dead, problem := dest.state, dest.dead, dest.startProblem
		c.mu.Unlock()
		if problem == "handoff_model_unavailable" {
			handoffModelError(w, problem)
			return
		}
		if state == "idle" && !dead {
			break
		}
		// The watcher can reap the child before awaitReady publishes its
		// startup result. Wait for that result, including a model refusal.
		if state != "starting" || !handoffPause(ctx) {
			snapshotError(w, 409, "handoff_start_failed")
			return
		}
	}
	if dest == nil {
		snapshotError(w, 409, "handoff_start_failed")
		return
	}
	if _, code := c.handoffPreflight(ctx, s, began); code != "" {
		snapshotError(w, 409, code)
		return
	}
	runIDs := make([]string, 0, len(workers))
	for _, worker := range workers {
		runIDs = append(runIDs, worker.ID)
	}
	sort.Strings(runIDs)
	link.Began = began.UTC().Format(time.RFC3339Nano)
	link.WorkerRunIDs = runIDs
	// A durable, non-replayable dispatch claim is written first, after every
	// check that can refuse the switch. A crash or lost reply after this
	// point never sends another opening prompt, and nothing is stopped until
	// the continuation is certain to go on.
	preferencesLock.Lock()
	unlockPreferences := func() { preferencesLock.Unlock() }
	locked := true
	defer func() {
		if locked {
			unlockPreferences()
		}
	}()
	if code := c.claimHandoff(ctx, s, dest, offer, link); code != "" {
		unlockPreferences()
		locked = false
		if s.rpc != nil {
			s.rpc.releaseArchive()
		}
		writeSnapshotProblem(w, 409, code, "The handoff could not be started; the conversation was not archived.", nil)
		return
	}
	// Stop the agreed work processes and automatic waits after the claim. The
	// companion's archive_stop rechecks the exact instances atomically, so a
	// process that arrived meanwhile is asked about again and nothing is
	// stopped.
	out := stopProcessesForArchive(context.Background(), s.rpc, stopProcesses, true)
	unclaimStopped := func() bool {
		rollbackCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 10*time.Second)
		unclaimed := c.unclaimHandoffWaiting(rollbackCtx, link)
		cancel()
		if unclaimed {
			return true
		}
		// Nothing was dispatched, so a late rollback is always safe: the link
		// match below protects a claim that changed meanwhile.
		go func() {
			retry, cancel := context.WithTimeout(context.Background(), 10*time.Minute)
			defer cancel()
			c.unclaimHandoffWaiting(retry, link)
		}()
		return false
	}
	reported := handoffReportedStops(out)
	switch out.kind {
	case "refused":
		if !unclaimStopped() {
			unlockPreferences()
			locked = false
			writeSnapshotProblem(w, 409, "handoff_start_failed", "The continuation did not start; the conversation was not archived.", nil)
			return
		}
		unlockPreferences()
		locked = false
		writeSnapshotProblem(w, 409, "process_stop_required", archiveFailureMessage("process_stop_required"), map[string]any{"processes": out.refused})
		return
	case "unknown":
		unclaimed := unclaimStopped()
		if s.rpc != nil {
			s.rpc.releaseArchive()
		}
		unlockPreferences()
		locked = false
		if !unclaimed {
			writeSnapshotProblem(w, 409, "handoff_start_failed", "The continuation did not start; the conversation was not archived.", nil)
			return
		}
		writeSnapshotProblem(w, 409, "process_state_unknown", archiveFailureMessage("process_state_unknown"), nil)
		return
	case "failed":
		c.tellSourceStopped(s, key, reported)
		unclaimed := unclaimStopped()
		if s.rpc != nil {
			s.rpc.releaseArchive()
		}
		unlockPreferences()
		locked = false
		if !unclaimed {
			writeSnapshotProblem(w, 409, "handoff_start_failed", "The continuation did not start; the conversation was not archived.", handoffErrorDetails(reported))
			return
		}
		writeSnapshotProblem(w, 409, "archive_process_stop_failed", archiveFailureMessage("archive_process_stop_failed"), map[string]any{"stopped_processes": reported, "remaining_processes": out.remaining})
		return
	}
	stopped := reported
	if len(stopped) > 0 {
		c.tellSourceStopped(s, key, stopped)
	}
	// A native turn can still start while processes stop, even though sends
	// are fenced by the claim. Do not open a successor for a source that has
	// moved on; the stoppage is reported with the refusal.
	c.mu.Lock()
	stale := !offer.current(s) || !handoffIdle(s)
	c.mu.Unlock()
	if stale {
		unclaimed := unclaimStopped()
		if s.rpc != nil {
			s.rpc.releaseArchive()
		}
		unlockPreferences()
		locked = false
		if !unclaimed {
			writeSnapshotProblem(w, 409, "handoff_start_failed", "The continuation did not start; the conversation was not archived.", handoffErrorDetails(stopped))
			return
		}
		writeSnapshotProblem(w, 409, "handoff_stale", "The handoff could not be started; the conversation was not archived.", handoffErrorDetails(stopped))
		return
	}
	if len(stopped) > 0 {
		withStopped := link
		withStopped.StoppedProcesses = stopped
		if c.recordHandoffStopped(ctx, withStopped) {
			link = withStopped
		}
	}
	sent = true
	var outcome struct {
		Delivered bool `json:"delivered"`
	}
	dispatch, cancel := context.WithTimeout(ctx, 5*time.Second)
	err = dest.rpc.processRequest(dispatch, map[string]any{"op": "conversation_handoff", "session_id": to, "generation": dest.rpc.processGeneration, "handoff_id": key, "title": offer.Title, "prompt": offer.Prompt, "worker_run_ids": runIDs, "stopped_processes": handoffStoppedPayload(handoffOpeningStops(out, runIDs)), "open_questions": handoffOpeningQuestions(sourceQuestions)}, &outcome)
	cancel()
	unlockPreferences() // ordered with disabling the experiment at dispatch
	locked = false
	if err == nil && !outcome.Delivered {
		// An explicit refusal occurred before the companion submitted a turn.
		// Retire the claim only if the write succeeds; otherwise never replay.
		if c.unclaimHandoff(ctx, link) {
			sent = false
			if s.rpc != nil {
				s.rpc.releaseArchive()
			}
			writeSnapshotProblem(w, 409, "handoff_start_failed", "The continuation did not start; the conversation was not archived.", handoffErrorDetails(stopped))
			return
		}
	}
	// Pi need not write a custom opening until its first assistant entry.
	// Finish on native evidence independently of the browser and its deadline.
	async = true
	go c.finishHandoff(s, dest, offer, link, native, began, workers)
	reply := map[string]any{"schema_version": 1, "state": "unconfirmed", "transition": handoffLinkView(link)}
	if err == nil && outcome.Delivered {
		reply["state"] = "opening"
		reply["opening"] = handoffOpeningView(offer.handoffOffer)
	}
	if len(stopped) > 0 {
		reply["stopped_processes"] = stopped
	}
	historyJSON(w, reply)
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
func (c *ConversationController) claimHandoff(ctx context.Context, source, dest *conversation, o *handoffAttempt, link handoffLink) string {
	if code := cloneWriter.waitBriefly(ctx, "handoff_busy"); code != "" {
		return code
	}
	defer cloneWriter.Unlock()
	c.mu.Lock()
	defer c.mu.Unlock()
	visibilityWriter.Lock()
	defer visibilityWriter.Unlock()
	state, err := loadVisibility(c.home)
	if err != nil {
		return "native_source_unavailable"
	}
	c.memberMu.Lock()
	defer c.memberMu.Unlock()
	if problem := c.subscriptionTransfer(source.id, dest.id); problem != "" {
		return problem
	}
	if !handoffPersonal(c.home, source.id) || !handoffPersonal(c.home, dest.id) {
		return "handoff_unavailable"
	}
	stored, err := readHandoffOffers(state, source.id)
	if err != nil || !stored.Offer.matches(o.handoffOffer) || !o.current(source) || !handoffIdle(source) || c.sessions[source.id] != source || archiveFact(state, nil, "pi:"+source.id) != "active" || handoffAnnotation(state, source.id).To != "" {
		return "handoff_stale"
	}
	if c.sessions[dest.id] != dest || !liveChild(dest) || !handoffIdle(dest) || dest.dead || !dest.handoffOpening || dest.cwd != source.cwd || dest.workspace != source.workspace {
		return "handoff_start_failed"
	}
	if putHandoff(state, link) != nil || saveVisibility(c.home, state) != nil {
		return "native_source_unavailable"
	}
	o.claimed = true
	o.to = dest.id
	dest.waking = true
	// The previous agent already provided a title. Do not spend a separate
	// inference call to title this opening or its first person-authored reply.
	dest.handoffTitle = o.Title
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

func (c *ConversationController) handoffFinished(s *conversation, o *handoffAttempt, to string) {
	c.mu.Lock()
	if s.handoff == o {
		s.handoff = nil
	}
	c.mu.Unlock()
	c.handoffChanged(s.id)
	if to != "" {
		c.handoffChanged(to)
	}
	// A due wake held during the switch can now run, with whichever owner
	// the existing wake file names after commit or refusal.
	c.scheduleWakes()
}

var handoffProofTimeout = 45 * time.Second

func (c *ConversationController) finishHandoff(s, dest *conversation, o *handoffAttempt, link handoffLink, native nativeSession, began time.Time, workers []nativeSpinoff) {
	archived := false
	late := false
	answersTarget := link.From
	defer func() {
		c.handoffFinished(s, o, link.To)
		if late {
			if c.holdLateAnswers(link.To, o.pendingAnswers) {
				o.pendingAnswers = nil
			}
			c.recoverLateHandoff(link.To)
			if state, err := loadVisibility(c.home); err == nil && handoffAnnotation(state, link.From).Archived {
				answersTarget = link.To
			}
		}
		c.flushHandoffAnswers(o, answersTarget, link.From, true)
	}()
	// The opening's turn either began (agent_start cleared this) or will not
	// be awaited any longer: an undelivered dispatch must not stay working.
	defer func() {
		c.mu.Lock()
		dest.handoffStarting = false // handoffFinished republishes it
		c.mu.Unlock()
		if !archived && s.rpc != nil && liveChild(s) {
			s.rpc.releaseArchive()
		}
	}()
	ctx, cancel := context.WithTimeout(context.Background(), handoffProofTimeout)
	defer cancel()
	ticker := time.NewTicker(700 * time.Millisecond)
	defer ticker.Stop()
	transferred := false
	defer func() {
		if transferred && !archived {
			c.quietHandoffSource(s, o, link)
		}
	}()
	for {
		c.mu.Lock()
		stop := c.closed || !o.current(s) || dest.dead || dest.authError != ""
		c.mu.Unlock()
		if stop {
			c.forgetLateHandoff(link.To)
			return
		}
		// A positive bridge receipt alone can leave no native successor after
		// a crash. Once the opening exists, its agent has the run IDs and may
		// already be acting on them. The move and the archive must not depend
		// on whether the source can be archived.
		if !transferred && confirmedHandoff(c.handoffNativePath(dest), c.cfg.UID, link.To, link.Key) {
			if c.wakeFire.TryLock() {
				res := new(handoffResponse)
				if c.handoffWork(ctx, s, began) == "" && c.transferHandoffMove(s, dest, o, link, workers) {
					transferred = true
					c.forgetLateHandoff(link.To)
					if c.moveHandoffQuestionsWithRetry(link.From, link.To, link) {
						answersTarget = link.To
						c.flushHandoffAnswers(o, answersTarget, link.From, false)
					}
					// Check again after transfer: a worker not in the opening
					// (for example one adopted since dispatch) must not be hidden.
					if remaining, code := c.handoffWorkers(ctx, link); code == "" && len(remaining) == 0 {
						c.archiveInput(ctx, res, s.id, archiveRequest{WorkspaceID: s.workspace, Archived: true, ObservationToken: archiveObservation(native), PreviousArchive: "active", handoff: &link})
					}
				}
				c.wakeFire.Unlock()
				if transferred {
					archived = res.code == http.StatusOK
					return
				}
			}
		}
		select {
		case <-ctx.Done():
			late = true
			c.rememberLateHandoff(link)
			return
		case <-ticker.C:
		}
	}
}

// recoverHandoffs finishes or reports an unfinished handoff left by a crash.
// The link is the durable record; the successor's native opening is the proof
// that the move may finish. A source whose opening is not proven stays open.
func (c *ConversationController) recoverHandoffs(ctx context.Context) {
	if c.home == "" {
		return
	}
	state, err := loadVisibility(c.home)
	if err != nil {
		return
	}
	for key := range state.Conversations {
		id, ok := strings.CutPrefix(key, "pi:")
		if !ok || !sessionIDPattern.MatchString(id) {
			continue
		}
		link := handoffAnnotation(state, id)
		if link.To == "" || link.Archived || link.ContinuedTitle != "" {
			continue
		}
		if ctx.Err() != nil {
			return
		}
		// An opening may still appear after startup. Remember the link so the
		// successor's own history event runs the same recovery check then.
		if !c.handoffConfirmed(link) {
			c.rememberLateHandoff(link)
			continue
		}
		c.recoverHandoff(ctx, link)
	}
}

func (c *ConversationController) handoffConfirmed(link handoffLink) bool {
	histories, err := nativeSessions(c.nativeCfg())
	if err != nil {
		return false
	}
	for _, native := range histories {
		if native.id == link.To && native.state == "readable" {
			return confirmedHandoff(native.path, c.cfg.UID, link.To, link.Key)
		}
	}
	return false
}

func (c *ConversationController) handoffRecoveryWorkers(ctx context.Context, link handoffLink) ([]nativeSpinoff, string) {
	if len(link.WorkerRunIDs) == 0 {
		return c.handoffWorkers(ctx, link)
	}
	if taskfleetAbsent(c.home) {
		return nil, ""
	}
	runs, warnings, missed, ok := listParentRuns(ctx, c.home, nativeSession{id: link.From})
	if !ok || warnings || missed {
		return nil, "handoff_work_unknown"
	}
	wanted := map[string]bool{}
	for _, id := range link.WorkerRunIDs {
		wanted[id] = true
	}
	var workers []nativeSpinoff
	for _, run := range runs {
		if wanted[run.ID] && belongsSpinoff(run, nativeSession{id: link.From}) {
			workers = append(workers, run)
		}
	}
	return workers, ""
}

func (c *ConversationController) markRecoveryKept(link handoffLink) {
	c.mu.Lock()
	defer c.mu.Unlock()
	visibilityWriter.Lock()
	defer visibilityWriter.Unlock()
	c.memberMu.Lock()
	defer c.memberMu.Unlock()
	state, err := loadVisibility(c.home)
	if err != nil || archiveFact(state, nil, "pi:"+link.From) != "active" || !handoffAnnotation(state, link.From).same(link) {
		return
	}
	stored, err := readHandoffOffers(state, link.From)
	if err != nil || stored.Offer == nil || stored.Offer.Key != link.Key {
		return
	}
	link.ContinuedTitle = stored.Offer.Title
	stored.Offer, stored.Reason = nil, "started"
	if putHandoff(state, link) == nil && putHandoffOffers(state, link.From, stored) == nil && saveVisibility(c.home, state) == nil {
		_, _, _ = setAgentSection(c.home, "pi:"+link.From, "quiet", time.Now())
	}
}

func (c *ConversationController) recoverHandoff(ctx context.Context, link handoffLink) {
	if !c.handoffConfirmed(link) || !c.wakeFire.TryLock() {
		return
	}
	defer c.wakeFire.Unlock()
	began := link.beganTime()
	if began.IsZero() {
		began = c.wakeNow()
	}
	// A live source can still be the one a late opening belongs to. It is
	// safe only while idle, with no new turn retired the offer, and with no
	// live work or due wake.
	c.mu.Lock()
	source := c.sessions[link.From]
	live := source != nil && liveChild(source)
	idle := !live || source.handoff == nil && !source.handoffTurnUnknown && handoffIdle(source)
	c.mu.Unlock()
	if !idle {
		return
	}
	if live {
		if c.handoffWork(ctx, source, began) != "" {
			return
		}
	}
	workers, code := c.handoffRecoveryWorkers(ctx, link)
	if code != "" {
		return
	}
	// Take the same locks in the same order as the move and archive, then
	// recheck what may have changed while Taskfleet was read.
	runOwnersLock.Lock()
	c.mu.Lock()
	visibilityWriter.Lock()
	c.memberMu.Lock()
	wakesLock.Lock()
	state, err := loadVisibility(c.home)
	sourceLive := c.sessions[link.From] != nil && liveChild(c.sessions[link.From])
	valid := err == nil && handoffAnnotation(state, link.From).same(link) &&
		archiveFact(state, nil, "pi:"+link.To) == "active" && archiveFact(state, nil, "pi:"+link.From) == "active" &&
		link.ContinuedTitle == "" && handoffPersonal(c.home, link.From) && handoffPersonal(c.home, link.To) &&
		(!sourceLive || c.sessions[link.From].handoff == nil && !c.sessions[link.From].handoffTurnUnknown && handoffIdle(c.sessions[link.From]))
	if valid {
		stored, readErr := readHandoffOffers(state, link.From)
		valid = readErr == nil && stored.Offer != nil && stored.Offer.Key == link.Key
	}
	moved := false
	if valid {
		moved = moveHandoffState(c.home, c.wakeNow(), link, workers, began)
	}
	wakesLock.Unlock()
	c.memberMu.Unlock()
	visibilityWriter.Unlock()
	c.mu.Unlock()
	runOwnersLock.Unlock()
	if !moved {
		return
	}
	c.handoffChanged(link.From)
	c.handoffChanged(link.To)
	c.moveHandoffQuestionsWithRetry(link.From, link.To, link)
	origin, err := peekBrowserOrigin(c.home, link.From)
	if err != nil {
		c.markRecoveryKept(link)
		return
	}
	ws, cwd, err := c.workspaceFD(origin.Workspace)
	if err != nil || cwd != origin.Cwd {
		if ws != nil {
			_ = ws.Close()
		}
		c.markRecoveryKept(link)
		return
	}
	_ = ws.Close()
	histories, err := nativeSessions(c.nativeCfg())
	if err != nil {
		c.markRecoveryKept(link)
		return
	}
	var native *nativeSession
	for i := range histories {
		if histories[i].id == link.From {
			if native != nil || histories[i].cwd != cwd || histories[i].state != "readable" {
				c.markRecoveryKept(link)
				return
			}
			native = &histories[i]
		}
	}
	if native == nil {
		c.markRecoveryKept(link)
		return
	}
	res := new(handoffResponse)
	c.archiveInput(ctx, res, link.From, archiveRequest{WorkspaceID: origin.Workspace, Archived: true, ObservationToken: archiveObservation(*native), PreviousArchive: "active", handoff: &link, recoverHandoff: true})
	if res.code != http.StatusOK {
		c.markRecoveryKept(link)
	}
}

// Continuing retires the source's old reply, not whatever new turn the
// person may have started while we were checking whether it can be archived.
func (c *ConversationController) quietHandoffSource(source *conversation, o *handoffAttempt, link handoffLink) {
	c.mu.Lock()
	defer c.mu.Unlock()
	visibilityWriter.Lock()
	defer visibilityWriter.Unlock()
	c.memberMu.Lock()
	defer c.memberMu.Unlock()
	state, err := loadVisibility(c.home)
	key := "pi:" + link.From
	if err != nil || c.closed || c.sessions[source.id] != source || !o.current(source) || !handoffIdle(source) ||
		!handoffPersonal(c.home, link.From) || !handoffPersonal(c.home, link.To) ||
		archiveFact(state, nil, key) != "active" || !handoffAnnotation(state, link.From).same(link) {
		return
	}
	stored, err := readHandoffOffers(state, link.From)
	if err != nil || !stored.Offer.matches(o.handoffOffer) {
		return
	}
	link.ContinuedTitle = o.Title
	stored.Offer, stored.Reason = nil, "started"
	if putHandoff(state, link) == nil && putHandoffOffers(state, link.From, stored) == nil && saveVisibility(c.home, state) == nil {
		// Reuse the turn-scoped rail choice. The next turn can claim
		// attention again; an explicit mark from the person still wins.
		_, _, _ = setAgentSection(c.home, key, "quiet", time.Now())
	}
}

func (c *ConversationController) unclaimHandoff(ctx context.Context, link handoffLink) bool {
	if cloneWriter.waitBriefly(ctx, "handoff_busy") != "" {
		return false
	}
	defer cloneWriter.Unlock()
	return c.unclaimHandoffUnderWriter(link)
}

// unclaimHandoffWaiting queues for the writer for the whole context instead
// of the brief person-click wait, for rolling back a claim that was never
// dispatched with no click left to retry.
func (c *ConversationController) unclaimHandoffWaiting(ctx context.Context, link handoffLink) bool {
	if cloneWriter.wait(ctx, "handoff_busy") != "" {
		return false
	}
	defer cloneWriter.Unlock()
	return c.unclaimHandoffUnderWriter(link)
}

func (c *ConversationController) unclaimHandoffUnderWriter(link handoffLink) bool {
	visibilityWriter.Lock()
	defer visibilityWriter.Unlock()
	state, err := loadVisibility(c.home)
	if err != nil {
		return false
	}
	stored := handoffAnnotation(state, link.From)
	if stored.From != link.From || stored.To != link.To || stored.Key != link.Key || stored.Began != link.Began || stored.Archived || stored.ContinuedTitle != "" {
		return false
	}
	return putHandoff(state, handoffLink{From: link.From}) == nil && saveVisibility(c.home, state) == nil
}

// recordHandoffStopped adds the agreed processes that stopped to the durable
// link after the claim. The claim already let the continuation go on, so a
// failed detail write never refuses it; the opening still names them.
func (c *ConversationController) recordHandoffStopped(ctx context.Context, link handoffLink) bool {
	if code := cloneWriter.waitBriefly(ctx, "handoff_busy"); code != "" {
		return false
	}
	defer cloneWriter.Unlock()
	visibilityWriter.Lock()
	defer visibilityWriter.Unlock()
	state, err := loadVisibility(c.home)
	if err != nil {
		return false
	}
	stored := handoffAnnotation(state, link.From)
	if stored.From != link.From || stored.To != link.To || stored.Key != link.Key || stored.Began != link.Began || stored.Archived || stored.ContinuedTitle != "" {
		return false
	}
	stored.StoppedProcesses = link.StoppedProcesses
	return putHandoff(state, stored) == nil && saveVisibility(c.home, state) == nil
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

func (c *ConversationController) handoffStatus(state workspaceVisibility, link handoffLink) string {
	// The archive annotation also reflects operations outside handoff. The
	// link's Archived bit is only proof that the handoff itself completed.
	if archiveFact(state, nil, "pi:"+link.From) == "archived" {
		return "archived"
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if link.ContinuedTitle != "" {
		return "continued"
	}
	if s := c.sessions[link.From]; s != nil && s.handoff != nil && s.handoff.starting {
		return "opening"
	}
	return "source_kept"
}

// While the switch is open, the successor's stored history may not yet carry
// its opening. The browser shows this instead of an empty conversation.
func handoffOpeningView(o handoffOffer) map[string]string {
	return map[string]string{"title": o.Title, "prompt": o.Prompt}
}

func (c *ConversationController) handoffOpeningOf(link handoffLink) (map[string]string, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	s := c.sessions[link.From]
	if s == nil || s.handoff == nil || !s.handoff.starting || !s.handoff.claimed || s.handoff.Key != link.Key {
		return nil, false
	}
	return handoffOpeningView(s.handoff.handoffOffer), true
}

func (c *ConversationController) handoffResult(w http.ResponseWriter, link handoffLink) {
	state, err := loadVisibility(c.home)
	if err != nil {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	historyJSON(w, map[string]any{"schema_version": 1, "state": c.handoffStatus(state, link), "transition": handoffLinkView(link)})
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

// Pi persists the model-facing wrapper and prompt together. Project just the
// prompt in both history transport paths, including existing native entries.
func handoffOpeningText(e nativeEntry) (bool, string) {
	if e.Type != "custom_message" {
		return false, ""
	}
	var entry struct {
		Custom  string          `json:"customType"`
		Display bool            `json:"display"`
		Content json.RawMessage `json:"content"`
	}
	if json.Unmarshal(e.Raw, &entry) != nil || entry.Custom != "oh-conversation-handoff" {
		return false, ""
	}
	var content string
	if !entry.Display || json.Unmarshal(entry.Content, &content) != nil {
		return true, ""
	}
	preamble, prompt, ok := strings.Cut(content, "\n\n")
	if !ok || !strings.HasPrefix(preamble, "[Open Habitat] The person chose to open a fresh conversation.") || !ValidHandoffText("Opening", prompt) {
		return true, ""
	}
	return true, prompt
}

// The opening must precede any user or assistant message. Walk complete
// records with the native per-record bound: Pi can persist a whole provider
// system prompt before the opening, so a fixed byte window is not proof.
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
		_, _ = eachNativeLine(r, func(line []byte) bool {
			var e struct {
				Type    string `json:"type"`
				Custom  string `json:"customType"`
				Message struct {
					Role string `json:"role"`
				} `json:"message"`
				Details json.RawMessage `json:"details"`
			}
			if json.Unmarshal(line, &e) != nil {
				return false
			}
			if e.Type == "custom_message" && e.Custom == "oh-conversation-handoff" {
				var details struct {
					ID string `json:"id"`
				}
				present = json.Unmarshal(e.Details, &details) == nil && details.ID == key
				return false
			}
			if e.Type == "message" && (e.Message.Role == "user" || e.Message.Role == "assistant") {
				return false
			}
			return true
		})
	})
	return ok && present
}
