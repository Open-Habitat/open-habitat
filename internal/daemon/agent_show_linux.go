//go:build linux

package daemon

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"regexp"
	"strings"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/agentblock"
	"github.com/open-habitat/open-habitat/internal/scheduleblock"
	"github.com/open-habitat/open-habitat/internal/transport"
)

const AgentShowPath = "/agent/v1/show"
const agentShowFeature = "agent-show"
const showFresh = 30 * time.Second
const showReportFresh = 5 * time.Second
const showTabLimit = 32

var showTicket = regexp.MustCompile(`^[0-9a-f]{32}$`)
var showItem = regexp.MustCompile(`^[fv][a-z2-7]{26}$`)

func ValidShowItem(target, item string) bool {
	if target == "share-output" {
		return showItem.MatchString(item)
	}
	return item == ""
}

type showCapabilities struct {
	Tasks       json.RawMessage `json:"tasks"`
	ShareOutput json.RawMessage `json:"share_output"`
}

func (c showCapabilities) valid() bool {
	return (c.Tasks == nil || string(c.Tasks) == "true") && (c.ShareOutput == nil || string(c.ShareOutput) == "true")
}

func (c showCapabilities) allows(target string) bool {
	switch target {
	case "send-attachment":
		return c.Tasks != nil
	case "share-output":
		return c.ShareOutput != nil
	default:
		return true
	}
}

type showOffer struct {
	ID     string `json:"id"`
	Target string `json:"target"`
	Prompt string `json:"prompt"`
	ItemID string `json:"item_id,omitempty"`
}

func ValidShowTarget(target string) bool {
	switch target {
	case "server-browser", "server-browser-button", "attach-file", "model-picker", "send-attachment", "share-output":
		return true
	}
	return false
}

type showTab struct {
	conversation string
	seen, used   time.Time
	capabilities showCapabilities
	offer        *showOffer
	until        time.Time
}

type showTabs struct {
	mu      sync.Mutex
	entries map[string]showTab
}

func (s *showTabs) report(conversation, tab string, now time.Time, idle time.Duration, capabilities showCapabilities) *showOffer {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.entries == nil {
		s.entries = map[string]showTab{}
	}
	old, known := s.entries[tab]
	if !known && len(s.entries) >= showTabLimit {
		oldest := ""
		for id, e := range s.entries {
			if oldest == "" || e.seen.Before(s.entries[oldest].seen) {
				oldest = id
			}
		}
		delete(s.entries, oldest)
	}
	s.entries[tab] = showTab{conversation: conversation, seen: now, used: now.Add(-idle), capabilities: capabilities}
	if old.conversation == conversation && now.Before(old.until) && idle < showFresh && old.offer != nil && capabilities.allows(old.offer.Target) {
		return old.offer
	}
	return nil
}

func (s *showTabs) deliver(conversation string, now time.Time, offer showOffer) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	chosen := ""
	for id, e := range s.entries {
		if e.conversation != conversation || now.Sub(e.seen) >= showReportFresh || now.Sub(e.used) >= showFresh || !e.capabilities.allows(offer.Target) {
			continue
		}
		if chosen == "" || e.used.After(s.entries[chosen].used) || (e.used.Equal(s.entries[chosen].used) && id < chosen) {
			chosen = id
		}
	}
	if chosen == "" {
		return false
	}
	e := s.entries[chosen]
	if e.offer != nil && now.Before(e.until) {
		return false // Do not replace an offer already queued for this window.
	}
	e.offer, e.until = &offer, now.Add(showReportFresh)
	s.entries[chosen] = e
	return true
}

func decodeShow(w http.ResponseWriter, r *http.Request, out any, limit int64) bool {
	if r.Header.Get("Content-Type") != "application/json" || len(r.Header.Values("Content-Type")) != 1 || r.ContentLength <= 0 || r.ContentLength > limit || len(r.TransferEncoding) != 0 {
		return false
	}
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, limit))
	dec.DisallowUnknownFields()
	return dec.Decode(out) == nil && dec.Decode(new(any)) == io.EOF
}

func (c *ConversationController) agentShow(w http.ResponseWriter, r *http.Request) {
	q, bad := parseAgentConversation(r)
	var body struct {
		Target string          `json:"target"`
		Ticket string          `json:"ticket"`
		ItemID json.RawMessage `json:"item_id"`
	}
	var item string
	if bad || !q.current || !decodeShow(w, r, &body, 512) || !ValidShowTarget(body.Target) || !showTicket.MatchString(body.Ticket) ||
		(body.ItemID != nil && (body.Target != "share-output" || json.Unmarshal(body.ItemID, &item) != nil)) || !ValidShowItem(body.Target, item) {
		snapshotError(w, 400, "invalid_arguments")
		return
	}
	if !experimentOn(c.home, agentShowFeature) {
		snapshotError(w, 409, "experiment_off")
		return
	}
	id := strings.TrimPrefix(q.id, "pi:")
	c.mu.Lock()
	s := c.sessions[id]
	var p *piRPC
	if !c.staleLaunchLocked(q) && s != nil && s.runActive && !s.aborting && s.state != "stopping" {
		p = s.rpc
	}
	c.mu.Unlock()
	pid := transport.AgentPeerPID(r)
	if p == nil || pid == 0 {
		snapshotError(w, 409, "owner_turn_required")
		return
	}
	key, ok := uuid()
	if !ok {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
	defer cancel()
	var result struct{ Prompt, Reason string }
	err := p.processRequest(ctx, map[string]any{"op": "show_offer", "session_id": id, "generation": p.processGeneration, "id": key, "target": body.Target, "ticket": body.Ticket, "pid": pid, "item_id": item}, &result)
	if err != nil {
		snapshotError(w, 503, "show_outcome_unknown") // The native write may have happened. Do not retry.
		return
	}
	if !entryIDPattern.MatchString(result.Prompt) {
		switch result.Reason {
		case "owner_turn_required", "show_already_offered", "show_output_not_found":
			snapshotError(w, 409, result.Reason)
		default:
			snapshotError(w, 503, "show_outcome_unknown")
		}
		return
	}
	offer := showOffer{ID: key, Target: body.Target, Prompt: result.Prompt, ItemID: item}
	// Pi's acknowledgement alone is not evidence that a button survived the
	// write. Do not send a live event for an unverified native record.
	source, err := c.noticeSource(id)
	confirmed := false
	if err == nil && source != nil {
		err = walkNativeTail(source.path, c.cfg.UID, id, source.cwd, func(e nativeEntry) {
			if n := nativeShow(e); n != nil && *n == offer {
				confirmed = true
			}
		})
	}
	if err != nil || !confirmed {
		snapshotError(w, 503, "show_outcome_unknown")
		return
	}
	c.mu.Lock()
	current := !c.staleLaunchLocked(q) && c.sessions[id] == s && s.rpc == p
	c.mu.Unlock()
	delivery := "button_only"
	if current && c.showTabs.deliver(id, time.Now(), offer) {
		delivery = "active_window"
	}
	if c.journal != nil {
		c.journal.appendInvalidation(q.id)
	}
	historyJSON(w, map[string]any{"schema_version": 1, "offer_id": key, "target": offer.Target, "delivery": delivery})
}

func (c *ConversationController) showPresence(w http.ResponseWriter, r *http.Request, id string) {
	var body struct {
		Tab  string `json:"tab"`
		Idle *int64 `json:"idle_ms"`
		showCapabilities
	}
	if !decodeShow(w, r, &body, 512) || !activeDeviceTab.MatchString(body.Tab) || body.Idle == nil || *body.Idle < 0 || *body.Idle > showFresh.Milliseconds() || !body.valid() {
		snapshotError(w, 400, "invalid_request")
		return
	}
	if !experimentOn(c.home, agentShowFeature) {
		snapshotError(w, 404, "resource_not_found")
		return
	}
	offer := c.showTabs.report(id, body.Tab, time.Now(), time.Duration(*body.Idle)*time.Millisecond, body.showCapabilities)
	historyJSON(w, map[string]any{"schema_version": 1, "offer": offer})
}

// Read only offers for the browser's loaded prompts, from Pi's active
// branch. Pagination of the ordinary transcript therefore also brings old
// offers back, without changing that transcript's v1 wire shape.
func (c *ConversationController) showHistory(w http.ResponseWriter, r *http.Request, id string) {
	if !experimentOn(c.home, agentShowFeature) {
		snapshotError(w, 404, "resource_not_found")
		return
	}
	var body struct {
		Prompts []string `json:"prompts"`
		showCapabilities
	}
	if !decodeShow(w, r, &body, 18<<10) || len(body.Prompts) == 0 || len(body.Prompts) > 128 || !body.valid() {
		snapshotError(w, 400, "invalid_request")
		return
	}
	wanted := make(map[string]bool, len(body.Prompts))
	for _, key := range body.Prompts {
		if !entryIDPattern.MatchString(key) || wanted[key] {
			snapshotError(w, 400, "invalid_request")
			return
		}
		wanted[key] = true
	}
	source, err := c.noticeSource(id)
	if err != nil {
		snapshotError(w, 503, "native_source_unavailable")
		return
	}
	offers := []showOffer{}
	if source != nil {
		err := walkNativeTail(source.path, c.cfg.UID, id, source.cwd, func(e nativeEntry) {
			if offer := nativeShow(e); offer != nil && wanted[offer.Prompt] && body.allows(offer.Target) {
				delete(wanted, offer.Prompt)
				offers = append(offers, *offer)
			}
		})
		if err != nil {
			snapshotError(w, 503, "native_source_unavailable")
			return
		}
	}
	historyJSON(w, map[string]any{"schema_version": 1, "offers": offers})
}

func nativeShow(e nativeEntry) *showOffer {
	var v struct {
		CustomType string    `json:"customType"`
		Data       showOffer `json:"data"`
	}
	if e.Type != "custom" || json.Unmarshal(e.Raw, &v) != nil || v.CustomType != "oh-agent-show" || !activeDeviceTab.MatchString(v.Data.ID) || !entryIDPattern.MatchString(v.Data.Prompt) || !ValidShowTarget(v.Data.Target) || !ValidShowItem(v.Data.Target, v.Data.ItemID) {
		return nil
	}
	return &v.Data
}

// Only a batch made entirely of admitted owner sends receives a one-shot
// lease. A held person message joined to an agent message is not enough.
func showOwnerPrompt(s *conversation, ids []string) bool {
	if s.unsent == nil || len(ids) == 0 {
		return false
	}
	for _, id := range ids {
		found := false
		for _, m := range s.unsent.Messages {
			if m.ID == id {
				// These two sources also use native prompt RPC. A scheduled
				// prompt looks like a plain send in the pending queue.
				_, _, agent := agentblock.Parse(m.Text)
				_, _, schedule := scheduleblock.Parse(m.Text)
				found = m.Kind == "send" && m.Delivery == "" && m.Guest == nil && !agent && !schedule
				break
			}
		}
		if !found {
			return false
		}
	}
	return true
}

func (p *piRPC) stageShowPrompt(session, message, rpcID string, deadline time.Time) func() {
	expires := time.Now().Add(2 * time.Second)
	return p.stagePromptLease(map[string]any{"op": "show_stage", "session_id": session, "generation": p.processGeneration,
		"rpc_id": rpcID, "digest": fmt.Sprintf("%x", sha256.Sum256([]byte(message))), "expires_ms": expires.UnixMilli()}, "show_clear", rpcID, deadline, expires)
}

func (p *piRPC) stagePromptLease(request map[string]any, clearOp, rpcID string, deadline, expires time.Time) func() {
	stage, cancel := context.WithTimeout(context.Background(), min(time.Until(deadline), 350*time.Millisecond))
	var result struct{ Staged bool }
	err := p.processRequest(stage, request, &result)
	cancel()
	if err == nil && !result.Staged {
		return func() {}
	}
	return func() {
		if !time.Now().Before(expires) {
			return
		}
		ctx, cancel := context.WithTimeout(context.Background(), min(time.Until(expires), 350*time.Millisecond))
		defer cancel()
		var clear struct{ Cleared bool }
		if p.processRequest(ctx, map[string]any{"op": clearOp, "rpc_id": rpcID}, &clear) != nil || !clear.Cleared {
			time.Sleep(time.Until(expires))
		}
	}
}
