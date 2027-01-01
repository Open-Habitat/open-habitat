//go:build linux

package daemon

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode/utf8"
)

// eventJournal belongs to one mapped UID and one daemon lifetime. Frames are
// transient presentation hints; native Pi history remains authoritative.
const eventWindowCount = 1024
const eventWindowBytes = 16 << 20
const eventFrameBytes = 1 << 20

type turnTail struct {
	activity string
	frames   []json.RawMessage
	bytes    int
	text     string
	index    int
	textKind string
	timer    *time.Timer
	overflow bool
	// The newest tail frame is text of this kind and index. The next flush of
	// the same text extends that frame rather than taking a frame of its own,
	// so the frame bound counts structure, not seconds of streaming.
	textOpen  bool
	lastKind  string
	lastIndex int
	lastText  string
}

type eventJournal struct {
	mu            sync.Mutex
	instance      string
	seq           uint64
	frames        [][]byte
	bytes         int
	changed       chan struct{}
	pending       bool            // one trailing invalidation coalesces bursty Pi deltas
	pendingAgents map[string]bool // per-session file hints do not reload unrelated histories
	nativeGen     uint64
	// Which native generation last changed each agent's history, and the
	// last one whose change named no agent: a snapshot that raced changes
	// names the agents it may have missed instead of every open history.
	agentGen  map[string]uint64
	globalGen uint64
	tails     map[string]*turnTail
}

// raceAgentLimit bounds the agent-scoped notices one raced snapshot leaves;
// more changed agents than this are announced with one notice for all.
const raceAgentLimit = 16

// agentGenLimit bounds agentGen. Forgetting it counts as a change of every
// history, which only makes a racing snapshot's notice global.
const agentGenLimit = 4096

// noteNativeLocked counts one native change, of agent's history or ("") of
// anything.
func (j *eventJournal) noteNativeLocked(agent string) {
	j.nativeGen++
	if agent == "" {
		j.globalGen = j.nativeGen
		return
	}
	if len(j.agentGen) >= agentGenLimit {
		clear(j.agentGen)
		j.globalGen = j.nativeGen
	}
	j.agentGen[agent] = j.nativeGen
}

func newEventJournal() *eventJournal {
	id, _ := uuid()
	return &eventJournal{instance: id, changed: make(chan struct{}), tails: make(map[string]*turnTail), pendingAgents: make(map[string]bool), agentGen: make(map[string]uint64)}
}
func (j *eventJournal) cursor(seq uint64) string { return fmt.Sprintf("ev1:%s:%d", j.instance, seq) }

// The oldest replay cursor is the predecessor of the first retained event.
func (j *eventJournal) watermark() (string, string) {
	j.mu.Lock()
	defer j.mu.Unlock()
	oldest := j.seq - uint64(len(j.frames))
	return j.cursor(j.seq), j.cursor(oldest)
}

// position is the newest published cursor, or "" once the journal is closed.
func (j *eventJournal) position() string {
	j.mu.Lock()
	defer j.mu.Unlock()
	if j.instance == "" {
		return ""
	}
	return j.cursor(j.seq)
}

// A single trailing invalidation covers all deltas in a burst, including the
// last one. Never merely suppress a delta after publishing: a client may have
// already resnapshotted at the earlier cursor.
func (j *eventJournal) invalidateNative() {
	j.mu.Lock()
	if j.pending || j.instance == "" {
		j.mu.Unlock()
		return
	}
	j.pending = true
	j.mu.Unlock()
	time.AfterFunc(250*time.Millisecond, func() {
		j.mu.Lock()
		j.pending = false
		j.mu.Unlock()
		j.appendInvalidation("")
	})
}

// Coalesce repeated writes to one file without forcing every open history in
// every browser to re-read. Global invalidations still cover unknown paths.
func (j *eventJournal) invalidateNativeAgent(agent string) {
	j.mu.Lock()
	if j.instance == "" || j.pending || j.pendingAgents[agent] {
		j.mu.Unlock()
		return
	}
	j.pendingAgents[agent] = true
	j.mu.Unlock()
	time.AfterFunc(250*time.Millisecond, func() {
		j.mu.Lock()
		delete(j.pendingAgents, agent)
		j.mu.Unlock()
		j.appendInvalidation(agent)
	})
}

// A snapshot can straddle a native write. Its recovery notification must not
// itself count as another native write to snapshots running in other tabs.
// It names the agents whose histories changed since the snapshot began
// (generation before), one agent-scoped notice each, so a page reads only
// those histories again; a change that named no agent, or more agents than
// raceAgentLimit, leaves one notice for everything. Each such change already
// had its own notice, at or before the snapshot's cursor; this one only says
// that the snapshot may not show it.
func (j *eventJournal) appendSnapshotRaceInvalidation(before uint64) {
	j.mu.Lock()
	defer j.mu.Unlock()
	if j.instance == "" || j.nativeGen == before {
		return
	}
	var agents []string
	if j.globalGen <= before {
		for agent, gen := range j.agentGen {
			if gen > before {
				agents = append(agents, agent)
			}
		}
	}
	if len(agents) == 0 || len(agents) > raceAgentLimit {
		j.appendLocked("snapshot.invalidated", "", "", map[string]string{"reason": "source_changed"})
		return
	}
	sort.Strings(agents)
	for _, agent := range agents {
		j.appendLocked("snapshot.invalidated", agent, "", map[string]string{"reason": "source_changed"})
	}
}

// appendSnapshotNotice tells every page to read the snapshot again without
// counting as a native change (a GitHub connection check that ended).
func (j *eventJournal) appendSnapshotNotice() {
	j.mu.Lock()
	defer j.mu.Unlock()
	if j.instance != "" {
		j.appendLocked("snapshot.invalidated", "", "", map[string]string{"reason": "source_changed"})
	}
}

// appendInvalidation returns the cursor of the published event, or "" when
// nothing was published; a mutation reply carries it as its journal position.
func (j *eventJournal) appendInvalidation(agent string) string {
	j.mu.Lock()
	defer j.mu.Unlock()
	if j.instance == "" {
		return ""
	}
	j.noteNativeLocked(agent)
	before := j.seq
	j.appendLocked("snapshot.invalidated", agent, "", map[string]string{"reason": "source_changed"})
	if j.seq == before {
		return ""
	}
	return j.cursor(j.seq)
}

// appendWorkspaceChange publishes the facts a workspace write changed, so
// other tabs apply them without a snapshot. It returns the event's cursor.
func (j *eventJournal) appendWorkspaceChange(change map[string]any, commandID string) string {
	j.mu.Lock()
	defer j.mu.Unlock()
	if j.instance == "" {
		return ""
	}
	// A snapshot that read user-state.json before this write must not claim
	// to cover it: count it as a native change for the snapshot race check.
	j.noteNativeLocked("")
	resource := map[string]string{"workspace_id": change["workspace_id"].(string)}
	if commandID != "" {
		resource["client_command_id"] = commandID
	}
	before := j.seq
	j.appendFrameLocked("workspace.changed", resource, "", change)
	if j.seq == before {
		return ""
	}
	return j.cursor(j.seq)
}

// appendEvent serializes publication with cursor allocation. Oversized native
// content is never partially presented as if complete: invalidate instead.
func (j *eventJournal) appendEvent(kind, agent string, payload any) {
	j.mu.Lock()
	defer j.mu.Unlock()
	if j.instance == "" {
		return
	}
	j.appendLocked(kind, agent, "", payload)
}

func (j *eventJournal) appendLocked(kind, agent, nativeKey string, payload any) {
	resource := map[string]string{"scope": "user"}
	if agent != "" {
		resource = map[string]string{"agent_id": agent}
	}
	j.appendFrameLocked(kind, resource, nativeKey, payload)
}
func (j *eventJournal) appendFrameLocked(kind string, resource map[string]string, nativeKey string, payload any) {
	id, ok := uuid()
	if !ok {
		return
	}
	frame := map[string]any{"schema_version": 1, "event_id": "evt_" + strings.ReplaceAll(id, "-", ""), "cursor": j.cursor(j.seq + 1), "server_instance_id": j.instance, "sequence": j.seq + 1, "emitted_at": time.Now().UTC().Format(time.RFC3339Nano), "kind": kind, "resource": resource, "payload": payload}
	if nativeKey != "" {
		frame["native_key"] = nativeKey
	}
	b, err := json.Marshal(frame)
	if err != nil {
		return
	}
	if len(b) > eventFrameBytes {
		// A bounded invalidation still tells clients to reload native sources.
		kind = "snapshot.invalidated"
		b, _ = json.Marshal(map[string]any{"schema_version": 1, "event_id": "evt_" + strings.ReplaceAll(id, "-", ""), "cursor": j.cursor(j.seq + 1), "server_instance_id": j.instance, "sequence": j.seq + 1, "emitted_at": time.Now().UTC().Format(time.RFC3339Nano), "kind": kind, "resource": resource, "payload": map[string]string{"reason": "ring_truncated"}})
	}
	j.seq++
	j.frames = append(j.frames, b)
	j.bytes += len(b)
	for len(j.frames) > eventWindowCount || j.bytes > eventWindowBytes {
		j.bytes -= len(j.frames[0])
		j.frames = j.frames[1:]
	}
	close(j.changed)
	j.changed = make(chan struct{})
}

// All tail changes and the corresponding cursor allocations use the journal lock.
// A snapshot copies both under that same lock. Text is coalesced for at most
// 50ms or 4096 bytes; non-text events flush it first to preserve RPC order.
func (j *eventJournal) tail(agent string) *turnTail {
	t := j.tails[agent]
	if t == nil {
		t = &turnTail{activity: "idle"}
		j.tails[agent] = t
	}
	return t
}
func (j *eventJournal) flushTextLocked(agent string, t *turnTail) {
	if t.text == "" {
		return
	}
	text, index, kind := t.text, t.index, t.textKind
	t.text = ""
	if t.overflow {
		return
	}
	before := j.seq
	j.appendLocked(kind, agent, "", map[string]any{"text": text, "content_index": index})
	if j.seq == before {
		return
	}
	// Subscribers receive every flush. The snapshot tail keeps the earliest
	// envelope of a run of text, so its sequence still precedes the snapshot
	// cursor and the browser's item identity stays stable.
	if last := len(t.frames) - 1; t.textOpen && last >= 0 && t.lastKind == kind && t.lastIndex == index {
		// These two event kinds have the stream's 4096 limit in the
		// event schema, which also validates frames inside a snapshot.
		// Use a byte bound just as the stream does, keeping UTF-8 intact.
		bounded := kind == "assistant.toolcall.delta" || kind == "bash.output"
		if !bounded || len(t.lastText)+len(text) <= deltaBytes {
			if merged, ok := withPayloadText(t.frames[last], t.lastText+text); ok && len(merged) <= tailFrameBytes && t.bytes-len(t.frames[last])+len(merged) <= tailBytes {
				t.bytes += len(merged) - len(t.frames[last])
				t.frames[last] = merged
				t.lastText += text
				return
			}
		}
	}
	if j.admitTailLocked(agent, t) {
		t.textOpen, t.lastKind, t.lastIndex, t.lastText = true, kind, index, text
	}
}
func (j *eventJournal) appendTailLocked(agent string, t *turnTail, kind string, payload any) {
	if t.overflow {
		return
	}
	before := j.seq
	j.appendLocked(kind, agent, "", payload)
	if j.seq == before {
		return
	}
	j.admitTailLocked(agent, t)
}

// admitTailLocked keeps the frame just published in the snapshot tail, or
// gives up the tail for the rest of this model turn.
func (j *eventJournal) admitTailLocked(agent string, t *turnTail) bool {
	t.textOpen = false
	frame := j.frames[len(j.frames)-1]
	if len(frame) > tailFrameBytes || t.bytes+len(frame) > tailBytes || len(t.frames) == tailFrames {
		t.overflow = true
		t.frames = nil
		t.bytes = 0
		j.appendLocked("snapshot.invalidated", agent, "", map[string]string{"reason": "ring_truncated"})
		return false
	}
	t.frames = append(t.frames, frame)
	t.bytes += len(frame)
	return true
}

// Pi publishes a run's history entries only when the run settles, so the tail
// holds a whole run: eight frames and on average 8 KiB per tool call (13 KiB
// when every result reaches the 4 KiB live cap). Runs measured on a real host
// (2026-10-27) peaked at 55 tool calls, ~400 frames and ~450 KiB; these
// bounds cover about 125 average calls. The frame bound is the snapshot
// contract's live_tail maxItems. A conversation therefore holds at most 1 MiB
// of tail while it runs (frames shared with the event ring while it still
// holds them), and each workspace snapshot carries that much per running
// conversation. A longer run gives up the tail and resumes it at its next
// model turn.
const (
	tailFrames     = 1000
	tailBytes      = 1 << 20
	tailFrameBytes = 16 << 10
	deltaBytes     = 4096
)

func withPayloadText(frame json.RawMessage, text string) (json.RawMessage, bool) {
	decoder := json.NewDecoder(strings.NewReader(string(frame)))
	decoder.UseNumber()
	var event map[string]any
	if decoder.Decode(&event) != nil {
		return nil, false
	}
	payload, ok := event["payload"].(map[string]any)
	if !ok {
		return nil, false
	}
	payload["text"] = text
	b, err := json.Marshal(event)
	return b, err == nil
}
func (j *eventJournal) delta(agent, kind, text string, index int) {
	if text == "" || !utf8.ValidString(text) {
		return
	}
	j.mu.Lock()
	defer j.mu.Unlock()
	t := j.tail(agent)
	// A large native chunk is published as several bounded deltas.
	for text != "" && !t.overflow {
		piece := text
		if len(piece) > deltaBytes {
			cut := deltaBytes
			for !utf8.RuneStart(text[cut]) {
				cut--
			}
			piece = text[:cut]
		}
		text = text[len(piece):]
		if t.text != "" && (t.index != index || t.textKind != kind || len(t.text)+len(piece) > deltaBytes) {
			j.flushTextLocked(agent, t)
		}
		t.index, t.textKind, t.text = index, kind, t.text+piece
	}
	if t.overflow {
		t.text = ""
		return
	}
	if t.timer == nil {
		t.timer = time.AfterFunc(50*time.Millisecond, func() { j.mu.Lock(); defer j.mu.Unlock(); t.timer = nil; j.flushTextLocked(agent, t) })
	}
}

// Pi tool updates are cumulative snapshots, not incremental output. Keep only
// the newest update for each call in a snapshot tail; the event ring still
// publishes every update to connected subscribers.
func (j *eventJournal) toolUpdate(agent, callID string, payload any) {
	j.mu.Lock()
	defer j.mu.Unlock()
	t := j.tail(agent)
	j.flushTextLocked(agent, t)
	kept := t.frames[:0]
	t.bytes = 0
	for _, frame := range t.frames {
		var event struct {
			Kind    string `json:"kind"`
			Payload struct {
				ToolCallID string `json:"tool_call_id"`
			} `json:"payload"`
		}
		if json.Unmarshal(frame, &event) == nil && event.Kind == "tool.updated" && event.Payload.ToolCallID == callID {
			continue
		}
		kept = append(kept, frame)
		t.bytes += len(frame)
	}
	t.frames = kept
	t.textOpen = false
	j.appendTailLocked(agent, t, "tool.updated", payload)
}
func (j *eventJournal) progress(agent, kind string, payload any) {
	j.mu.Lock()
	defer j.mu.Unlock()
	t := j.tail(agent)
	j.flushTextLocked(agent, t)
	j.appendTailLocked(agent, t, kind, payload)
}

// Reset is used only at writer/turn boundaries. A timer from the old turn
// cannot resurrect its text: it finds an empty pending buffer under this lock.
// keepCommandOutputLocked drops the turn's provisional frames but keeps a
// running `!` command's output: the command is not part of Pi's turn, and
// only its own history entry (kind bash) supersedes that output. Pi's
// compaction markers stay too: Pi compacts after the answer it is saving,
// and the conversation says from them how that compaction ended.
func (t *turnTail) keepCommandOutputLocked() {
	kept := t.frames[:0]
	t.bytes = 0
	for _, frame := range t.frames {
		var event struct {
			Kind    string `json:"kind"`
			Payload struct {
				Marker string `json:"marker"`
			} `json:"payload"`
		}
		if json.Unmarshal(frame, &event) == nil && (event.Kind == "bash.output" || event.Kind == "pi.marker" && strings.HasPrefix(event.Payload.Marker, "compaction_")) {
			kept = append(kept, frame)
			t.bytes += len(frame)
		}
	}
	t.frames = kept
}

func (j *eventJournal) reset(agent, state string) {
	j.mu.Lock()
	defer j.mu.Unlock()
	t := j.tail(agent)
	if t.textKind == "bash.output" {
		j.flushTextLocked(agent, t)
	}
	t.text = ""
	t.keepCommandOutputLocked()
	t.overflow = false
	t.textOpen = false
	t.activity = state
	if t.timer != nil {
		t.timer.Stop()
		t.timer = nil
	}
}

// A verified silent turn has no assistant entry to retire its live tail.
// A reconnect must not resurrect the provisional work or usage warning.
func (j *eventJournal) settleTurn(agent string, settlement map[string]string) {
	if settlement["state"] == "no_reply" {
		j.reset(agent, "idle")
	}
	j.appendEvent("turn.settled", agent, settlement)
}

// turnStart begins a model turn. Pi saves each message as it ends but a run
// settles, and publishes its history entries, only after its last turn; a
// tail given up at its bound earlier in a long run resumes here, where a new
// assistant message starts from its beginning.
func (j *eventJournal) turnStart(agent string) {
	j.mu.Lock()
	defer j.mu.Unlock()
	t := j.tail(agent)
	j.flushTextLocked(agent, t)
	t.activity = "running"
	t.overflow = false
}
func (j *eventJournal) activity(agent, state string) {
	j.mu.Lock()
	defer j.mu.Unlock()
	t := j.tail(agent)
	j.flushTextLocked(agent, t)
	t.activity = state
}
func (j *eventJournal) nativeEntry(agent string, entry historyEntry) {
	j.mu.Lock()
	defer j.mu.Unlock()
	t := j.tail(agent)
	j.flushTextLocked(agent, t)
	j.noteNativeLocked(agent)
	j.appendLocked("history.entry", agent, entry.Key, nativeEntryPayload(entry))
	// Filtering below can remove the open text frame; never extend a frame
	// that is no longer the newest.
	t.textOpen = false
	// Pi does not give RPC deltas a persistent key. Assistant entries supersede
	// the provisional turn as a unit, never match on text or event arrival time.
	if entry.Kind == "assistant" {
		t.keepCommandOutputLocked()
		t.overflow = false
	} else if entry.Kind == "bash" {
		kept := t.frames[:0]
		t.bytes = 0
		for _, frame := range t.frames {
			var event struct {
				Kind string `json:"kind"`
			}
			if json.Unmarshal(frame, &event) == nil && event.Kind == "bash.output" {
				continue
			}
			kept = append(kept, frame)
			t.bytes += len(frame)
		}
		t.frames = kept
	} else if entry.Kind == "tool" && entry.ToolCallID != "" {
		kept := t.frames[:0]
		t.bytes = 0
		indexes := map[int]bool{}
		for _, frame := range t.frames {
			var event struct {
				Kind    string `json:"kind"`
				Payload struct {
					ToolCallID string `json:"tool_call_id"`
					Index      int    `json:"content_index"`
				} `json:"payload"`
			}
			if json.Unmarshal(frame, &event) == nil && event.Kind == "assistant.toolcall.end" && event.Payload.ToolCallID == entry.ToolCallID {
				indexes[event.Payload.Index] = true
			}
		}
		for _, frame := range t.frames {
			var event struct {
				Kind    string `json:"kind"`
				Payload struct {
					ToolCallID string `json:"tool_call_id"`
					Index      int    `json:"content_index"`
				} `json:"payload"`
			}
			if json.Unmarshal(frame, &event) == nil && (event.Payload.ToolCallID == entry.ToolCallID || (event.Kind == "assistant.toolcall.delta" && indexes[event.Payload.Index])) {
				continue
			}
			kept = append(kept, frame)
			t.bytes += len(frame)
		}
		t.frames = kept
	}
}
func (j *eventJournal) nativeGeneration() uint64 {
	j.mu.Lock()
	defer j.mu.Unlock()
	return j.nativeGen
}

func (j *eventJournal) turnView() (string, string, uint64, map[string]turnTail) {
	j.mu.Lock()
	defer j.mu.Unlock()
	views := make(map[string]turnTail, len(j.tails))
	for agent, t := range j.tails {
		j.flushTextLocked(agent, t)
		copyTail := *t
		copyTail.frames = append([]json.RawMessage(nil), t.frames...)
		views[agent] = copyTail
	}
	return j.cursor(j.seq), j.cursor(j.seq - uint64(len(j.frames))), j.nativeGen, views
}

func (j *eventJournal) parse(cursor string) (uint64, string) {
	parts := strings.Split(cursor, ":")
	if len(parts) != 3 || parts[0] != "ev1" || len(parts[2]) == 0 || len(parts[2]) > 20 || (len(parts[2]) > 1 && parts[2][0] == '0') {
		return 0, "invalid_request"
	}
	for _, ch := range parts[2] {
		if ch < '0' || ch > '9' {
			return 0, "invalid_request"
		}
	}
	if !regexp.MustCompile(`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`).MatchString(parts[1]) {
		return 0, "invalid_request"
	}
	// A syntactically valid foreign instance must not be treated as a gap.
	if _, err := strconv.ParseUint(parts[2], 10, 64); err != nil {
		return 0, "invalid_request"
	}
	if parts[1] != j.instance {
		return 0, "cursor_instance_mismatch"
	}
	seq, _ := strconv.ParseUint(parts[2], 10, 64)
	j.mu.Lock()
	defer j.mu.Unlock()
	if seq > j.seq {
		return 0, "invalid_request"
	}
	if seq < j.seq-uint64(len(j.frames)) {
		return 0, "cursor_expired"
	}
	return seq, ""
}

// eventHeartbeatInterval paces the stream's heartbeat event; the browser
// reopens a stream that stays silent for several of them.
var eventHeartbeatInterval = 20 * time.Second

func (j *eventJournal) stream(w http.ResponseWriter, r *http.Request, valid func() bool) {
	if r.URL.Path != "/api/v1/events" {
		snapshotError(w, 400, "invalid_request")
		return
	}
	j.serve(w, r, valid, nil, nil)
}

// serve streams the journal from the request's cursor. filter, when set,
// decides what of each frame this subscriber sees: it returns the frame to
// send, or nil to skip it (the cursor still advances past it). alive is
// asked at every heartbeat; the stream ends once it says no.
func (j *eventJournal) serve(w http.ResponseWriter, r *http.Request, valid func() bool, filter func([]byte) []byte, alive func() bool) {
	q := r.URL.Query()
	additions := q.Get("additions")
	queryOK := len(q) == 1 && q.Has("after") || len(q) == 2 && q.Has("after") && len(q["additions"]) == 1 && additions == "1"
	if r.Method != "GET" || r.Host != "unix" || r.ProtoMajor != 1 || r.ProtoMinor != 1 || r.ContentLength > 0 || len(r.TransferEncoding) > 0 || len(r.Header.Values("Last-Event-ID")) > 1 || len(q["after"]) != 1 || !queryOK {
		snapshotError(w, 400, "invalid_request")
		return
	}
	if !wantsWireAdditions(r) && additions != "1" {
		optIn := func(b []byte) []byte { return projectLegacyWire(b) }
		if filter == nil {
			filter = optIn
		} else {
			guestFilter := filter
			filter = func(b []byte) []byte {
				b = guestFilter(b)
				if b == nil {
					return nil
				}
				return optIn(b)
			}
		}
	}
	after := q.Get("after")
	if last := r.Header.Get("Last-Event-ID"); last != "" {
		after = last
	}
	if !valid() {
		snapshotError(w, 403, "cross_user_denied")
		return
	}
	seq, code := j.parse(after)
	if code != "" {
		status := 400
		if code == "cursor_expired" || code == "cursor_instance_mismatch" {
			status = 409
		}
		snapshotError(w, status, code)
		return
	}
	control := http.NewResponseController(w)
	if control.SetReadDeadline(time.Time{}) != nil || control.SetWriteDeadline(time.Now().Add(11*time.Minute)) != nil {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	flusher, ok := w.(http.Flusher)
	if !ok {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.WriteHeader(200)
	// Open the SSE connection now, not on the first 20s heartbeat. A header
	// flush alone is not enough: the live edge (Cloudflare) passes the head on
	// only with the first body bytes, and the browser gives up after 8s.
	if _, err := io.WriteString(w, ": open\n\n"); err != nil {
		return
	}
	flusher.Flush()
	deadline := time.Now().Add(10 * time.Minute)
	end := time.NewTimer(time.Until(deadline))
	defer end.Stop()
	heartbeat := time.NewTicker(eventHeartbeatInterval)
	defer heartbeat.Stop()
	// alive is asked at least once per heartbeat interval also while the
	// stream replays or the journal never goes quiet.
	checked := time.Now()
	for {
		if r.Context().Err() != nil || !time.Now().Before(deadline) {
			return
		}
		if alive != nil && time.Since(checked) >= eventHeartbeatInterval {
			if !alive() {
				return
			}
			checked = time.Now()
		}
		j.mu.Lock()
		oldest := j.seq - uint64(len(j.frames))
		if seq < oldest {
			j.mu.Unlock()
			return
		} // browser must resnapshot after disconnect
		var b []byte
		if seq < j.seq {
			b = j.frames[seq-oldest]
			seq++
		}
		changed := j.changed
		j.mu.Unlock()
		// A stream is ended before the change that ended it publishes its
		// own frames, so a frame read after the context ended must not be
		// written, even though the check at the top of the loop passed.
		if b != nil && r.Context().Err() != nil {
			return
		}
		if b != nil && filter != nil {
			if b = filter(b); b == nil {
				continue
			}
		}
		if b != nil {
			var event struct {
				Cursor string `json:"cursor"`
				Kind   string `json:"kind"`
			}
			_ = json.Unmarshal(b, &event)
			if _, err := io.WriteString(w, "id: "+event.Cursor+"\nevent: "+event.Kind+"\ndata: "+string(b)+"\n\n"); err != nil {
				return
			}
			flusher.Flush()
			continue
		}
		select {
		case <-changed:
		case <-heartbeat.C:
			if alive != nil {
				if !alive() {
					return
				}
				checked = time.Now()
			}
			// A named event the browser can see, outside the journal sequence
			// (no id, so the replay cursor stays put). A proxy whose upstream
			// vanished keeps the browser's stream open and silent; missing
			// heartbeats are how the page learns to reopen it.
			if _, err := io.WriteString(w, "event: heartbeat\ndata: {}\n\n"); err != nil {
				return
			}
			flusher.Flush()
		case <-end.C:
			return
		case <-r.Context().Done():
			return
		}
	}
}

func nativeEntryPayload(entry historyEntry) map[string]any {
	payload := map[string]any{"entry_key": entry.Key, "entry_kind": entry.Kind, "content": entry.Content}
	// The saved time travels with the entry, so a message shows the same
	// time and day when it arrives live as when its page is read.
	if entry.Timestamp != "" {
		payload["timestamp"] = entry.Timestamp
	}
	if entry.Skill != nil {
		payload["skill"] = entry.Skill
	}
	if entry.ReplyTo != nil {
		payload["reply_to"] = entry.ReplyTo
	}
	if entry.AgentMessage != nil {
		payload["agent_message"] = entry.AgentMessage
	}
	if entry.SentAgentMessage != nil {
		payload["sent_agent_message"] = entry.SentAgentMessage
	}
	if len(entry.SentAgentMessages) > 0 {
		payload["sent_agent_messages"] = entry.SentAgentMessages
	}
	if entry.ScheduledRun != nil {
		payload["scheduled_run"] = entry.ScheduledRun
	}
	if entry.ScheduleChange != nil {
		payload["schedule_change"] = entry.ScheduleChange
	}
	if entry.ParticipantMessage != nil {
		payload["participant_message"] = entry.ParticipantMessage
	}
	if entry.ConversationLine != nil {
		payload["conversation_line"] = entry.ConversationLine
	}
	if entry.Notice != nil {
		payload["notice"] = entry.Notice
	}
	if entry.Restart != nil {
		payload["restart"] = entry.Restart
	}
	if entry.WaitReminder != nil {
		payload["wait_reminder"] = entry.WaitReminder
	}
	if entry.ScheduledWake != nil {
		payload["scheduled_wake"] = entry.ScheduledWake
	}
	if entry.RunsMoved != nil {
		payload["runs_moved"] = entry.RunsMoved
	}
	if entry.UpgradeNotice != nil {
		payload["upgrade_notice"] = entry.UpgradeNotice
	}
	if len(entry.Blocks) > 0 {
		payload["blocks"] = entry.Blocks
	}
	if entry.ToolCallID != "" {
		payload["tool_call_id"] = entry.ToolCallID
	}
	if entry.FailureCause != nil {
		payload["failure_cause"] = entry.FailureCause
	}
	if len(entry.ToolOutcomes) > 0 {
		payload["tool_outcomes"] = entry.ToolOutcomes
	}
	if entry.IsError != nil {
		payload["is_error"] = *entry.IsError
	}
	if entry.StopReason != "" {
		payload["stop_reason"] = entry.StopReason
	}
	if entry.RefusedBy != "" {
		payload["refused_by"] = entry.RefusedBy
	}
	if entry.TurnFailure != "" {
		payload["turn_failure"] = entry.TurnFailure
	}
	if entry.AIRule != nil {
		payload["ai_rule"] = entry.AIRule
	}
	if entry.ProviderLimit != nil {
		payload["provider_limit"] = entry.ProviderLimit
	}
	if len(entry.ProviderLimitSupersedes) > 0 {
		payload["provider_limit_supersedes"] = entry.ProviderLimitSupersedes
	}
	if entry.Model != "" {
		payload["model"] = entry.Model
	}
	if entry.ModelProvider != "" {
		payload["model_provider"] = entry.ModelProvider
	}
	if entry.ContextTokens > 0 {
		payload["context_tokens"] = entry.ContextTokens
	}
	if entry.EntryType != "" {
		payload["entry_type"] = entry.EntryType
	}
	if entry.ExitCode != nil {
		payload["exit_code"] = *entry.ExitCode
	}
	if entry.Cancelled {
		payload["cancelled"] = true
	}
	if entry.OutputTruncated {
		payload["output_truncated"] = true
	}
	if entry.ExcludeFromContext {
		payload["exclude_from_context"] = true
	}
	if entry.TruncatedBlocks {
		payload["truncated_blocks"] = true
	}
	if entry.NativeRevision != "" {
		payload["native_revision"] = entry.NativeRevision
	}
	return payload
}
