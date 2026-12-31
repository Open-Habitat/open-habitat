//go:build linux

package daemon

import (
	"context"
	"fmt"
	"maps"
	"os"
	"slices"
	"strings"
	"time"
)

const workerAttentionHeader = "X-Open-Habitat-Worker-Attention"

// A projection, not a record of what a run or a conversation is doing. The
// next sample replaces it, and writes and handoff starts fence its publication.
type workerAttention struct {
	Key       string `json:"key"`
	Title     string `json:"title"`
	Kind      string `json:"kind"`
	Others    int    `json:"others"`
	ExpiresAt string `json:"expires_at,omitempty"`
	HandoffID string `json:"handoff_id,omitempty"`
}

type workerAttentionSample struct {
	observed workerAttention
	ready    workerAttention
}

type workerAttentionOwner struct {
	session nativeSession
	handle  *conversation
	rpc     *piRPC
	turn    uint64
	offer   handoffOffers
}

// Called under mu, before and after the native reads. In particular a queued
// write can precede both the turn-start event and the native user message.
func (c *ConversationController) workerAttentionIdle(id string, s *conversation) bool {
	if c.closed || c.archiving[id] || c.sessions[id] != s {
		return false
	}
	if s == nil {
		return true
	}
	if s.shownActive() || s.handoff != nil && s.handoff.starting || s.handoffTurnUnknown ||
		s.scheduledModel || s.recapOnly || s.handoffOpening || len(s.held)+len(s.guestHeld)+len(s.queueSteering)+len(s.queueFollowUp) > 0 {
		return false
	}
	return !pendingWorkerParentInput(s.unsent) && (!liveChild(s) || len(heldWork(s)) == 0)
}

func pendingWorkerParentInput(record *unsentRecord) bool {
	return record != nil && slices.ContainsFunc(record.Messages, func(m unsentMessage) bool {
		return !m.Taken && m.Problem == ""
	})
}

func (c *ConversationController) clearWorkerAttentionLocked(id string) {
	if v := c.workerAttention[id]; v != (workerAttentionSample{}) {
		delete(c.workerAttention, id)
		if v.ready.Key != "" && c.journal != nil {
			c.journal.appendInvalidation("pi:" + id)
		}
	}
}

func (c *ConversationController) workerAttentionViewLocked(id string) *workerAttention {
	v := c.workerAttention[id].ready
	if v.Key == "" || !c.workerAttentionIdle(id, c.sessions[id]) {
		return nil
	}
	return &v
}

// A live wait covers its operands whether or not its exit wakes the agent.
// A failed process-tree scan cannot prove that none of the other runs is covered.
func workerWaitCoverage(inv processInventory) (map[string]bool, bool) {
	if inv.Availability != "available" {
		return nil, false
	}
	covered := map[string]bool{}
	for _, id := range inv.ForegroundRunIDs {
		covered[id] = true
	}
	for _, p := range inv.Processes {
		switch p.Status {
		case "running", "terminating", "terminate_timeout":
			if !p.runIDsKnown {
				return nil, false
			}
			for _, id := range p.RunIDs {
				covered[id] = true
			}
		}
	}
	return covered, true
}

func workerQuestion(r nativeSpinoff, now, after time.Time) (time.Time, bool) {
	// Escalated questions already have their own person-facing row/card.
	if !askingParent(r) || r.OpenAsk.State != "open" || r.OpenAsk.AskID == 0 || r.Stalled || r.Supervisor.State == "dead" || r.Supervisor.State == "unknown" {
		return time.Time{}, false
	}
	asked := parseStamp(r.OpenAsk.AskedAt)
	if asked.IsZero() || !asked.After(after) || asked.After(now) {
		return time.Time{}, false
	}
	if r.OpenAsk.ExpiresAt == "" {
		return time.Time{}, true
	}
	expires := parseStamp(r.OpenAsk.ExpiresAt)
	return expires, expires.After(now)
}

func workerHandoffOutcome(r nativeSpinoff) string {
	if r.SuccessorRunID != "" || residentBetweenRounds(r) || askingParent(r) {
		return ""
	}
	switch {
	case r.Landed || r.Status == "done" || r.Status == "handed-over":
		return "finished"
	case r.Status == "failed" || r.Status == "cancelled" || r.Stalled || r.Attention:
		return "stopped"
	}
	return ""
}

func workerAttentionTitle(r nativeSpinoff) string {
	if resident := r.resident(); resident != nil && resident.Name != "" {
		return resident.Name
	}
	return prefixBytes(strings.TrimSpace(r.Title), 200)
}

// chooseWorkerAttention reports the most urgent reason, plus the number of
// other questions. Reasons are recomputed while the episode's sound key stays.
func chooseWorkerAttention(now, input time.Time, offer handoffOffers, runs []nativeSpinoff, covered map[string]bool, outcome func(nativeSpinoff) bool) workerAttention {
	var first nativeSpinoff
	var deadline time.Time
	questions := 0
	for _, r := range runs {
		if covered[r.ID] || residentBetweenRounds(r) {
			continue
		}
		if expires, ok := workerQuestion(r, now, input); ok {
			questions++
			earlier := !expires.IsZero() && (deadline.IsZero() || expires.Before(deadline))
			if first.ID == "" || earlier || expires.Equal(deadline) && r.ID < first.ID {
				first, deadline = r, expires
			}
		}
	}
	if questions > 0 {
		view := workerAttention{Key: fmt.Sprintf("%s:%d", first.ID, first.OpenAsk.AskID), Title: workerAttentionTitle(first), Kind: "question", Others: questions - 1}
		if !deadline.IsZero() {
			view.ExpiresAt = deadline.UTC().Format(time.RFC3339Nano)
		}
		if offer.Offer != nil {
			view.HandoffID = offer.Offer.Key
		}
		return view
	}
	// Never spend part of a question's deadline reading routine outcomes.
	if offer.Offer != nil {
		for _, r := range runs {
			if kind := workerHandoffOutcome(r); !covered[r.ID] && kind != "" && outcome(r) {
				return workerAttention{Key: r.ID + ":" + offer.Offer.Key, Title: workerAttentionTitle(r), Kind: kind, HandoffID: offer.Offer.Key}
			}
		}
	}
	return workerAttention{}
}

func (v workerAttentionSample) next(raw workerAttention, now time.Time) workerAttentionSample {
	if raw.Key == "" {
		return workerAttentionSample{}
	}
	deadline := parseStamp(raw.ExpiresAt)
	urgent := !deadline.IsZero() && deadline.Sub(now) <= 2*wakeCheckInterval
	// A brief inventory change in an idle Pi is not a request for the person.
	// Once raised, additional workers and an expired ask falling back to an
	// outcome update the reason but must not ring again.
	if v.ready.Key != "" && v.ready.HandoffID == raw.HandoffID {
		reason := raw
		reason.Key = v.ready.Key
		return workerAttentionSample{observed: raw, ready: reason}
	}
	if urgent || v.observed.Key == raw.Key && v.observed.HandoffID == raw.HandoffID {
		return workerAttentionSample{observed: raw, ready: raw}
	}
	return workerAttentionSample{observed: raw}
}

// observeWorkerAttention is driven by the existing per-daemon rest check. It
// never resumes a session and holds no lock while reading Pi or Taskfleet.
func (c *ConversationController) observeWorkerAttention(parent context.Context, now time.Time) {
	if c.home == "" {
		return
	}
	c.workerAttentionScan.Lock()
	defer c.workerAttentionScan.Unlock()
	ctx, cancel := context.WithTimeout(parent, 5*time.Second)
	defer cancel()
	results := map[string]bool{}
	defer func() {
		c.mu.Lock()
		defer c.mu.Unlock()
		for id, v := range c.workerAttention {
			if !results[id] {
				delete(c.workerAttention, id)
				if v.ready.Key != "" && c.journal != nil {
					c.journal.appendInvalidation("pi:" + id)
				}
			}
		}
	}()
	if taskfleetBinary(c.home) == "" {
		return
	}
	state, err := settledRead(c.home, loadVisibility)
	if err != nil {
		return
	}
	runs, warnings, ok := readTaskfleetRunList(ctx, c.home)
	owners, err := readRunOwners(c.home)
	if !ok || warnings || err != nil {
		return
	}
	applyKnownRunOwners(runs, owners)
	byOwner := groupAdoptableRuns(runs)
	if len(byOwner) == 0 {
		return
	}
	var sessions []nativeSession
	if c.facts != nil {
		sessions, err = c.facts.sessions.read(c.nativeCfg())
	} else {
		sessions, err = nativeSessions(c.nativeCfg())
	}
	if err != nil {
		return
	}
	candidates := make([]workerAttentionOwner, 0)
	var detached []nativeSession
	c.mu.Lock()
	for _, session := range sessions {
		id := session.id
		s := c.sessions[id]
		if len(byOwner[id]) == 0 || session.state != "readable" || archiveFact(state, nil, "pi:"+id) != "active" ||
			!c.workerAttentionIdle(id, s) || handoffAnnotation(state, id).To != "" || !handoffPersonal(c.home, id) {
			continue
		}
		o, err := readHandoffOffers(state, id)
		if err != nil {
			continue
		}
		if o.Offer != nil {
			if visible, reason := c.handoffViewLocked(state, id); visible == nil || reason != "visible" {
				continue
			}
		} else if !slices.ContainsFunc(byOwner[id], func(r nativeSpinoff) bool { return askingParent(r) && r.OpenAsk.State == "open" }) {
			continue
		}
		candidate := workerAttentionOwner{session: session, handle: s, offer: o}
		if s != nil {
			candidate.turn = s.turnGeneration
		}
		if s != nil && liveChild(s) {
			candidate.rpc = s.rpc
		} else {
			detached = append(detached, session)
		}
		candidates = append(candidates, candidate)
	}
	past := maps.Clone(c.workerAttention)
	c.mu.Unlock()
	var writers map[string]string
	if len(detached) > 0 {
		c.censusOwnPIDs(func(own map[int]bool) { writers = snapshotPiWriters(detached, c.cfg.UID, own) })
	}

	// Full Taskfleet reads are needed only for a settled candidate behind an
	// offer: the list doesn't say when the outcome happened. Bound those reads
	// and reuse immutable terminal timestamps while the same offer holds.
	fresh := map[string]time.Time{}
	budget := 12
	writerRechecks := 4
	for _, candidate := range candidates {
		if ctx.Err() != nil {
			break
		}
		session, id := candidate.session, candidate.session.id
		origin, err := peekBrowserOrigin(c.home, id)
		if err != nil || origin.Cwd != session.cwd {
			continue
		}
		var covered map[string]bool
		if candidate.rpc != nil {
			waitCtx, stop := context.WithTimeout(ctx, 600*time.Millisecond)
			covered, ok = workerWaitCoverage(candidate.rpc.readProcessInventory(waitCtx, false))
			stop()
			if !ok {
				continue
			}
		} else {
			writer := writers[session.path]
			if writer == "unknown" && writerRechecks > 0 {
				// The batch census can see a passing process's fd vanish.
				// Use the same pinned-writer proof as a native continuation
				// before taking that transient uncertainty for a live Pi.
				writerRechecks--
				writer = c.piWriter(session.path, session.cwd)
			}
			if writer != "not_observed" {
				continue
			}
			record, err := readUnsent(c.home, id)
			if err != nil && !os.IsNotExist(err) || pendingWorkerParentInput(record) {
				continue
			}
		}
		branch, ok := scanBranchFileContext(ctx, session.path, c.cfg.UID)
		if !ok {
			continue
		}
		input := time.UnixMilli(branch.lastInputAt)
		offer := candidate.offer
		if offer.Offer != nil && (offer.OfferedAt.IsZero() || input.After(offer.OfferedAt)) {
			continue
		}
		raw := chooseWorkerAttention(now, input, offer, byOwner[id], covered, func(r nativeSpinoff) bool {
			key := r.ID + ":" + r.Status
			stamp := c.workerAttentionEnded[key]
			if stamp.IsZero() {
				if budget == 0 {
					return false
				}
				budget--
				var reply struct {
					Schema int           `json:"schema_version"`
					Data   nativeSpinoff `json:"data"`
				}
				if !taskfleetRead(ctx, c.home, []string{"run", "show", r.ID, "--output", "json"}, &reply) || reply.Schema != 1 || reply.Data.ID != r.ID || workerHandoffOutcome(reply.Data) != workerHandoffOutcome(r) {
					return false
				}
				stamp = parseStamp(reply.Data.Manifest.UpdatedAt)
			}
			if r.Status != "pending" && r.Status != "running" {
				fresh[key] = stamp
			}
			return stamp.After(offer.OfferedAt)
		})
		c.mu.Lock()
		s := candidate.handle
		// Check both the turn generation and the offer after I/O. Never
		// republish an observation made before a concurrently admitted write.
		if raw.Key != "" && c.workerAttentionIdle(id, s) && (s == nil || s.turnGeneration == candidate.turn) && c.workerAttention[id] == past[id] {
			current, err := loadVisibility(c.home)
			currentOffer, offerErr := readHandoffOffers(current, id)
			currentOwners, ownersErr := readRunOwners(c.home)
			if err == nil && offerErr == nil && ownersErr == nil && maps.Equal(currentOwners.Runs, owners.Runs) &&
				archiveFact(current, nil, "pi:"+id) == "active" && handoffAnnotation(current, id).To == "" &&
				currentOffer.OfferedAt.Equal(offer.OfferedAt) && (currentOffer.Offer == nil) == (offer.Offer == nil) {
				if c.workerAttention == nil {
					c.workerAttention = map[string]workerAttentionSample{}
				}
				v := past[id].next(raw, now)
				c.workerAttention[id] = v
				results[id] = true
				if v.ready != past[id].ready && c.journal != nil {
					c.journal.appendInvalidation("pi:" + id)
				}
			}
		}
		c.mu.Unlock()
	}
	c.workerAttentionEnded = fresh
}

// FixtureObserveWorkerAttention steps the daemon's minute observation without
// changing its clock or the Taskfleet worker's real deadline.
func (c *ConversationController) FixtureObserveWorkerAttention(ctx context.Context) {
	if c.fixture {
		c.observeWorkerAttention(ctx, time.Now())
	}
}
