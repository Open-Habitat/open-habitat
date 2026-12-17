package gateway

import (
	"context"
	"errors"
	"time"
)

const (
	admissionRecheckInterval = 24 * time.Hour
	admissionFencePoll       = time.Minute
	admissionCheckTimeout    = 5 * time.Second
	admissionRetryMin        = 5 * time.Minute
	admissionRetryMax        = time.Hour
)

type admissionSweep uint8

const (
	sweepComplete admissionSweep = iota
	sweepDegraded
	sweepDeferred
)

var errRecheckInterrupted = errors.New("session admission recheck interrupted")

// AdmissionRechecker refreshes an external source's observations in the
// broker for a stable, canonical subject. It must work without the person's
// login credential and report an unavailable or ambiguous answer as an error,
// never record it as a removal. The broker still makes the admission decision
// across all sources. A provider with no such capability leaves this unset;
// broker-owned admission can still be checked.
type AdmissionRechecker interface {
	RefreshAdmission(context.Context, string) error
}

// RunAdmissionRechecks runs one sweep at startup and then daily. A root
// maintenance fence defers the sweep rather than postponing it for a day.
// open is the composition root's read-only maintenance predicate.
func (a *Auth) RunAdmissionRechecks(ctx context.Context, open func() bool) {
	if a.rechecker == nil && a.signInSource() != SignInLocal {
		a.log.Info("session_admission_recheck", "outcome", "unsupported", "reason", "provider_has_no_background_source", "provider", a.signInSource())
	}
	ticker := time.NewTicker(admissionFencePoll)
	defer ticker.Stop()
	var due time.Time
	backoff := admissionRetryMin
	for ctx.Err() == nil {
		if now := time.Now(); !now.Before(due) && open() {
			switch a.recheckAdmission(ctx, open) {
			case sweepComplete:
				due, backoff = now.Add(admissionRecheckInterval), admissionRetryMin
			case sweepDegraded:
				// Retry missed answers promptly, but do not hammer a failed
				// broker or provider during a prolonged outage.
				due, backoff = time.Now().Add(backoff), min(backoff*2, admissionRetryMax)
			case sweepDeferred:
				// Maintenance or a failed deletion leaves the sweep due.
			}
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}

// Only a definite broker denial or a positively verified different binding
// ends a session. No ensure, provisioning, durable subject deny, or deletion of
// public links/shares: this is a check of browser sessions, not withdrawal.
func (a *Auth) recheckAdmission(ctx context.Context, open func() bool) admissionSweep {
	a.mu.Lock()
	active := make(map[string]map[string]session)
	now := a.now()
	for key, s := range a.sessions {
		id := s.identity.Subject
		if !now.Before(s.idle) || !now.Before(s.absolute) || a.deniedLocked(id) || !a.sessionHonouredLocked(s) {
			continue
		}
		if active[id] == nil {
			active[id] = make(map[string]session)
		}
		active[id][key] = s
	}
	a.mu.Unlock()

	var providerFailures, brokerFailures, unconfirmed, storeFailures, removed int
	for id, sessions := range active {
		if ctx.Err() != nil || !open() {
			return sweepDeferred
		}
		if a.rechecker != nil {
			check, cancel := context.WithTimeout(ctx, admissionCheckTimeout)
			err := a.rechecker.RefreshAdmission(check, id)
			cancel()
			if err != nil {
				// A failed refresh supplies no removal evidence. The broker
				// can still report a denial already recorded independently.
				providerFailures++
			}
		}
		// Serialize the definitive read and application with the gateway's
		// own admission edits, but never hold mu during a broker exchange.
		a.accessMu.Lock()
		if ctx.Err() != nil || !open() {
			a.accessMu.Unlock()
			return sweepDeferred
		}
		check, cancel := context.WithTimeout(ctx, admissionCheckTimeout)
		reply, err := a.broker.Exchange(check, BrokerRequest{Operation: "session_recheck", ID: id})
		cancel()
		binding, valid := brokerIdentity(id, reply)
		denied := errors.Is(err, BrokerDenied)
		switch {
		case denied || err == nil && valid:
			n, err := a.endRecheckedSessions(ctx, open, sessions, binding, denied)
			if errors.Is(err, errRecheckInterrupted) {
				a.accessMu.Unlock()
				return sweepDeferred
			}
			removed += n
			if err != nil {
				storeFailures++
			}
		case errors.Is(err, BrokerUnconfirmed):
			unconfirmed++
		default:
			brokerFailures++
		}
		a.accessMu.Unlock()
	}
	if providerFailures+brokerFailures+unconfirmed+storeFailures != 0 {
		a.log.Warn("session_admission_recheck", "outcome", "degraded", "provider_unavailable", providerFailures, "broker_unavailable", brokerFailures, "admission_unconfirmed", unconfirmed, "store_failures", storeFailures, "sessions_removed", removed)
	} else if removed != 0 {
		a.log.Info("session_admission_recheck", "outcome", "sessions_ended", "sessions_removed", removed)
	}
	// A deletion that did not persist is unfinished. Re-ask the broker at
	// the next poll rather than apply a stale denial after storage recovers.
	if storeFailures != 0 || ctx.Err() != nil || !open() {
		return sweepDeferred
	}
	if providerFailures+brokerFailures != 0 {
		return sweepDegraded
	}
	return sweepComplete
}

func (a *Auth) endRecheckedSessions(ctx context.Context, open func() bool, observed map[string]session, binding Identity, denied bool) (int, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if ctx.Err() != nil || !open() {
		return 0, errRecheckInterrupted
	}
	var keys []string
	for key, prior := range observed {
		// Do not apply a broker answer retroactively to a fresh sign-in
		// that proved its binding while the check was in flight. Idle
		// renewal of the same session is not a fresh sign-in.
		if current, ok := a.sessions[key]; ok && current.id == prior.id && current.identity == prior.identity && (denied || current.identity != binding) {
			keys = append(keys, key)
		}
	}
	if len(keys) == 0 {
		return 0, nil
	}
	if err := a.changedSessions(func(next map[string]session) {
		for _, key := range keys {
			delete(next, key)
		}
	}); err != nil {
		// Rename can have published the removals before a sync failure.
		removed := 0
		for _, key := range keys {
			if _, present := a.sessions[key]; !present {
				removed++
			}
		}
		return removed, err
	}
	return len(keys), nil
}
