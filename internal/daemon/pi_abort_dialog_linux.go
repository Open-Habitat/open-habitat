//go:build linux

package daemon

// beginAbort shares native turn interruption between the two Stop routes.
// The caller holds c.mu; complete also runs under the lock. The RPC and its
// dialog writes must outlive the HTTP request and never hold the controller lock.
func (c *ConversationController) beginAbort(s *conversation, complete func(bool, error)) {
	ready := make(chan struct{}, 1)
	turn := s.turnGeneration
	s.aborting, s.abortDialogs = true, ready
	s.signalAbortDialogs()
	if c.journal != nil {
		c.journal.appendInvalidation("pi:" + s.id)
	}
	go func() {
		accepted, err := s.rpc.abortRun(piAbortDialogs{ready, func() []string { return c.takeAbortDialogs(s, turn) }})
		c.mu.Lock()
		defer c.mu.Unlock()
		s.aborting, s.abortDialogs = false, nil
		complete(accepted, err)
		if accepted {
			c.leaveQueuedLocked(s)
		}
		if c.journal != nil {
			c.journal.appendInvalidation("pi:" + s.id)
		}
		// Settlement can arrive before the abort receipt, while starting
		// another turn is still barred. Give held work another chance now.
		if s.settled && s.state == "idle" && !s.dead && !c.closed && c.sessions[s.id] == s {
			if len(s.held)+len(s.guestHeld) > 0 {
				go c.deliverHeld(s)
			} else {
				go c.deliverMemberLines(s)
			}
		}
	}()
}

// Coalesce wakeups; the abort waiter takes all current dialogs at once.
// Call under c.mu, including when a new question arrives during Stop.
func (s *conversation) signalAbortDialogs() {
	if s.abortDialogs != nil && s.questionID != "" {
		select {
		case s.abortDialogs <- struct{}{}:
		default:
		}
	}
}

func (c *ConversationController) takeAbortDialogs(s *conversation, turn uint64) []string {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.closed || c.sessions[s.id] != s || s.dead || s.abortDialogs == nil || s.turnGeneration != turn || s.state == "stopping" || s.state == "uncertain" || s.questionID == "" {
		return nil
	}
	// Spend the exact native IDs before writing. Stop sends only Pi's native
	// cancellation, never an answer, approval, or participant-supplied value.
	ids := []string{s.questionID}
	for _, q := range s.queuedQuestions {
		ids = append(ids, q.id)
	}
	for _, id := range ids {
		s.spentQuestions[id] = true
	}
	s.questionID, s.question, s.queuedQuestions = "", nil, nil
	if c.journal != nil {
		c.journal.appendInvalidation("pi:" + s.id)
	}
	return ids
}
