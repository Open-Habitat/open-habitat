//go:build linux

package daemon

import (
	"context"
)

type lateHandoff struct {
	link           handoffLink
	pendingAnswers []handoffPendingAnswer
}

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
		c.lateHandoffs = map[string]*lateHandoff{}
	}
	if entry := c.lateHandoffs[link.To]; entry != nil {
		entry.link = link
	} else {
		c.lateHandoffs[link.To] = &lateHandoff{link: link}
	}
	c.mu.Unlock()
}

// holdLateAnswers keeps an answer that arrived while the opening check was
// still waiting with the remembered link, so proof arriving after the
// deadline carries it to the successor instead of the old agent.
func (c *ConversationController) holdLateAnswers(to string, answers []handoffPendingAnswer) bool {
	if to == "" || len(answers) == 0 {
		return false
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	entry := c.lateHandoffs[to]
	if entry == nil {
		return false
	}
	dest := c.sessions[to]
	if dest == nil || dest.dead || !liveChild(dest) {
		return false
	}
	entry.pendingAnswers = append(entry.pendingAnswers, answers...)
	return true
}

func (c *ConversationController) takeLateAnswers(to string) []handoffPendingAnswer {
	if to == "" {
		return nil
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	entry := c.lateHandoffs[to]
	if entry == nil {
		return nil
	}
	answers := entry.pendingAnswers
	entry.pendingAnswers = nil
	return answers
}

func (c *ConversationController) forgetLateHandoff(to string) *lateHandoff {
	if to == "" {
		return nil
	}
	c.mu.Lock()
	entry := c.lateHandoffs[to]
	delete(c.lateHandoffs, to)
	c.mu.Unlock()
	return entry
}

// recoverLateHandoff runs when the successor's history shows its opening
// after the opening check's deadline. The same recovery path finishes the
// link when the source is still idle and no new turn or work holds it.
func (c *ConversationController) recoverLateHandoff(to string) {
	c.mu.Lock()
	entry, ok := c.lateHandoffs[to]
	if !ok {
		c.mu.Unlock()
		return
	}
	link := entry.link
	c.mu.Unlock()
	c.recoverHandoff(context.Background(), link)
	state, err := loadVisibility(c.home)
	if err != nil {
		return
	}
	now := handoffAnnotation(state, link.From)
	stored, readErr := readHandoffOffers(state, link.From)
	if now.Archived || now.ContinuedTitle != "" {
		answers := c.takeLateAnswers(to)
		c.forgetLateHandoff(to)
		if len(answers) > 0 {
			c.flushHandoffAnswers(&handoffAttempt{pendingAnswers: answers}, link.To, link.From, true)
		}
		return
	}
	if !now.same(link) || archiveFact(state, nil, "pi:"+link.From) != "active" ||
		readErr != nil || stored.Offer == nil || stored.Offer.Key != link.Key {
		answers := c.takeLateAnswers(to)
		c.forgetLateHandoff(to)
		if len(answers) > 0 {
			c.flushHandoffAnswers(&handoffAttempt{pendingAnswers: answers}, link.From, "", true)
		}
	}
}

// flushLateAnswersOnExit returns answers parked on a late link to the source
// when the successor's Pi exits without proving the opening, so they are not
// left pending with no agent to receive them.
func (c *ConversationController) flushLateAnswersOnExit(to string) {
	c.recoverLateHandoff(to)
	c.mu.Lock()
	entry := c.lateHandoffs[to]
	if entry == nil {
		c.mu.Unlock()
		return
	}
	link := entry.link
	answers := entry.pendingAnswers
	entry.pendingAnswers = nil
	c.mu.Unlock()
	if len(answers) > 0 {
		c.flushHandoffAnswers(&handoffAttempt{pendingAnswers: answers}, link.From, "", true)
	}
}
