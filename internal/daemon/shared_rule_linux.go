//go:build linux

package daemon

import (
	"errors"
	"os"
	"slices"
	"time"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/diagnostic"
	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/internal/siterules/installed"
)

// The site's shared_conversations rule (ADR 0050) at the owner's daemon. The
// gateway refuses participants first; here the same rule limits what the
// membership record gives, without changing the record: "talk" reads every role
// as a participant's, "off" admits nobody but the owner. The owner's own turns,
// their answer to a waiting request and removing people go on.

func (read siteRulesReader) sharedMode() siterules.SharedMode {
	if read == nil {
		read = installed.Read
	}
	facts, err := read()
	if errors.Is(err, core.ErrOperatorFileMissing) {
		return siterules.SharedFull
	}
	return siterules.SharedConversationsMode(facts, err)
}

func (c *ConversationController) sharedMode() siterules.SharedMode {
	if c.siteRules == nil && c.fixture {
		return siterules.SharedFull
	}
	return c.siteRules.sharedMode()
}

// effectiveRole is what a recorded role gives now.
func (c *ConversationController) effectiveRole(role string) string {
	return roleUnder(c.sharedMode(), role)
}

func roleUnder(mode siterules.SharedMode, role string) string {
	if role == roleFullRights && mode != siterules.SharedFull {
		return roleParticipant
	}
	return role
}

// guestsPaused: participants' accepted messages wait for the rule.
func (c *ConversationController) guestsPaused() bool {
	return c.sharedMode() == siterules.SharedOff
}

const guestParkCheck = 5 * time.Second

// parkGuestsLocked takes participants' accepted messages out of the shared
// order, so that the owner's own do not wait behind them, and puts them back
// when the rule allows. Like the queue itself they live in this daemon only.
// Caller holds c.mu.
func (c *ConversationController) parkGuestsLocked(s *conversation) {
	id := s.id
	waiting := len(c.guestParked[id]) > 0
	if c.guestParked == nil {
		c.guestParked = map[string][]guestHeld{}
	}
	s.guestHeld = slices.DeleteFunc(s.guestHeld, func(h guestHeld) bool {
		if h.kind != "participant" || h.delivering {
			return false
		}
		h.waited = true
		c.guestParked[id] = append(c.guestParked[id], h)
		return true
	})
	if c.journal != nil {
		c.journal.appendInvalidation("pi:" + id)
	}
	if !waiting && len(c.guestParked[id]) > 0 {
		go c.resumeGuests(id)
	}
}

// resumeGuests delivers a conversation's parked messages once the rule allows.
// Membership is checked again, as for a new message.
func (c *ConversationController) resumeGuests(id string) {
	tick := time.NewTicker(guestParkCheck)
	defer tick.Stop()
	for range tick.C {
		if c.resumeParked(id) {
			return
		}
	}
}

func (c *ConversationController) resumeParked(id string) bool {
	c.mu.Lock()
	if c.closed {
		c.mu.Unlock()
		return true
	}
	if c.guestsPaused() && len(c.guestParked[id]) > 0 {
		c.mu.Unlock()
		return false
	}
	parked := c.guestParked[id]
	delete(c.guestParked, id)
	c.mu.Unlock()
	for i, item := range parked {
		if _, code := c.enqueueGuest(id, item); code != "" {
			if code != "resource_not_found" && code != "read_only_history" || c.guestsPaused() {
				// Pi is stopping, the queue is full or the rule is back: the
				// rest wait on. Only a person or a conversation that is gone
				// loses a message.
				c.mu.Lock()
				c.guestParked[id] = append(parked[i:], c.guestParked[id]...)
				c.mu.Unlock()
				return false
			}
			diagnostic.New(os.Stderr, "daemon").Info("participant_message", "outcome", "dropped", "reason", code, "agent_id", "pi:"+id)
		}
	}
	return true
}
