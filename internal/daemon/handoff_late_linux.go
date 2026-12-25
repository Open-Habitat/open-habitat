//go:build linux

package daemon

import (
	"context"
)

func (c *ConversationController) rememberLateHandoff(link handoffLink) {
	if link.To == "" || !handoffEnabled(c.home) {
		return
	}
	c.mu.Lock()
	if c.closed {
		c.mu.Unlock()
		return
	}
	if c.lateHandoffs == nil {
		c.lateHandoffs = map[string]handoffLink{}
	}
	c.lateHandoffs[link.To] = link
	c.mu.Unlock()
}

func (c *ConversationController) forgetLateHandoff(to string) {
	if to == "" {
		return
	}
	c.mu.Lock()
	delete(c.lateHandoffs, to)
	c.mu.Unlock()
}

// recoverLateHandoff runs when the successor's history shows its opening
// after the opening check's deadline. The same recovery path finishes the
// link when the source is still idle and no new turn or work holds it.
func (c *ConversationController) recoverLateHandoff(to string) {
	c.mu.Lock()
	link, ok := c.lateHandoffs[to]
	c.mu.Unlock()
	if !ok {
		return
	}
	c.recoverHandoff(context.Background(), link)
	state, err := loadVisibility(c.home)
	if err != nil {
		return
	}
	now := handoffAnnotation(state, link.From)
	stored, readErr := readHandoffOffers(state, link.From)
	if !now.same(link) || now.Archived || now.ContinuedTitle != "" || archiveFact(state, nil, "pi:"+link.From) != "active" ||
		readErr != nil || stored.Offer == nil || stored.Offer.Key != link.Key {
		c.forgetLateHandoff(to)
	}
}
