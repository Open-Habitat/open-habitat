package sitekeys

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"slices"
	"sync"
)

// ModelCopyPath is the daemon's SiteKeyPath. The gateway never proxies
// it from a browser.
const ModelCopyPath = "/internal/v1/pi/site-key"

var (
	ErrChanged = &Error{"site_key_changed"}
	ErrBusy    = &Error{"site_key_busy"}
)

// Check states are the daemon's word, or unknown when it did not answer.
var siteKeyChecks = []string{"absent", "current", "earlier", "own", "unknown"}

// Give outcomes are the daemon's word under Pi's lock; not_reached when
// nothing was sent, unknown when the daemon did not answer and the write
// may or may not have happened.
var siteKeyGiven = []string{"seeded", "replaced", "already_current", "kept"}

type siteKeyDaemonRequest struct {
	SchemaVersion int      `json:"schema_version"`
	Action        string   `json:"action"`
	Provider      string   `json:"provider"`
	Salt          string   `json:"salt"`
	Current       string   `json:"current,omitempty"`
	Key           string   `json:"key,omitempty"`
	Earlier       []string `json:"earlier"`
}

// ErrNotSent: nothing reached the daemon, so nothing was written.
var ErrNotSent = errors.New("site key request not sent")

// askDaemon sends one site key request to target's own daemon and returns
// its one word. ErrNotSent means no request left the gateway.
func (a *Manager) askDaemon(ctx context.Context, target Person, req siteKeyDaemonRequest) (string, error) {
	body, err := json.Marshal(req)
	if err != nil {
		return "", ErrNotSent
	}
	b, err := target.post(ctx, ModelCopyPath, body)
	if err != nil {
		return "", err
	}
	var reply struct {
		SchemaVersion int    `json:"schema_version"`
		State         string `json:"state"`
		Outcome       string `json:"outcome"`
	}
	dec := json.NewDecoder(bytes.NewReader(b))
	dec.DisallowUnknownFields()
	if dec.Decode(&reply) != nil || dec.Decode(new(any)) != io.EOF || reply.SchemaVersion != 1 {
		return "", errors.New("site key reply invalid")
	}
	if (req.Action == "check" || req.Action == "mark") && reply.Outcome == "" && slices.Contains(siteKeyChecks[:4], reply.State) {
		return reply.State, nil
	}
	if req.Action == "seed" && reply.State == "" && slices.Contains(siteKeyGiven, reply.Outcome) {
		return reply.Outcome, nil
	}
	return "", errors.New("site key reply invalid")
}

// storedSiteKey is the stored key and what a daemon compares it with, or
// ErrUnavailable. caller "" is root.
func (a *Manager) storedSiteKey(guard Guard) (siteKeyRecord, siteKeyMaterial, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if err := guard(); err != nil {
		return siteKeyRecord{}, siteKeyMaterial{}, err
	}
	if a.siteKey == nil {
		return siteKeyRecord{}, siteKeyMaterial{}, ErrUnavailable
	}
	return *a.siteKey, a.siteKeyMaterialLocked(*a.siteKey), nil
}

// checkSiteKeyFor asks the person's daemon what their Pi holds for the
// site key's provider. It writes nothing anywhere.
func (a *Manager) CheckModelFor(ctx context.Context, caller, subject string, guard Guard, route Route) (string, error) {
	k, m, err := a.storedSiteKey(guard)
	if err != nil {
		return "", err
	}
	target, definite, err := route(ctx, subject)
	if err != nil {
		if definite {
			return "", err
		}
		return "unknown", nil
	}
	_, m, err = a.keyForPerson(ctx, target.Subject, k, m, false)
	if err != nil {
		return "", err
	}
	state, err := a.askDaemon(ctx, target, siteKeyDaemonRequest{SchemaVersion: 1, Action: "check", Provider: k.Provider, Salt: m.Salt, Current: m.Current, Earlier: m.Earlier})
	if err != nil {
		state = "unknown"
	}
	a.log.Info("site_ai_key_check", "outcome", state, "actor", actorFor(caller), "subject", subject)
	return state, nil
}

// giveSiteKeyTo writes the stored key into the person's Pi through their
// daemon. expect, when given, is the key the administrator reviewed; a key
// changed meanwhile is refused. Call without the ops lock held.
func (a *Manager) GiveModelTo(ctx context.Context, caller, subject string, guard Guard, route Route, expect *ModelView) (string, error) {
	unlock, err := lockOps(ctx, a.modelOps)
	if err != nil {
		return "", err
	}
	defer unlock()
	k, m, err := a.storedSiteKey(guard)
	if err != nil {
		return "", err
	}
	if expect != nil && (expect.Provider != k.Provider || expect.Suffix != k.Key[len(k.Key)-4:] || expect.SetAt != k.SetAt) {
		return "", ErrChanged
	}
	target, definite, err := route(ctx, subject)
	if err != nil {
		if definite {
			return "", err
		}
		return "not_reached", nil
	}
	return a.giveLocked(ctx, caller, target, k, m), nil
}

// giveLocked is one write and its record, under the ops lock.
func (a *Manager) giveLocked(ctx context.Context, caller string, target Person, k siteKeyRecord, m siteKeyMaterial) string {
	outcome := a.writeCopyLocked(ctx, target, k, m)
	a.log.Info("site_ai_key_give", "outcome", outcome, "actor", actorFor(caller), "subject", target.Subject, "user", target.Username)
	return outcome
}

// writeCopyLocked asks target's daemon to write the key and records the
// copy, under the ops lock. Its caller logs the outcome.
func (a *Manager) writeCopyLocked(ctx context.Context, target Person, k siteKeyRecord, m siteKeyMaterial) string {
	key, m, err := a.keyForPerson(ctx, target.Subject, k, m, true)
	if err != nil {
		return "not_reached"
	}
	outcome, err := a.askDaemon(ctx, target, siteKeyDaemonRequest{SchemaVersion: 1, Action: "seed", Provider: k.Provider, Salt: m.Salt, Key: key, Earlier: m.Earlier})
	switch {
	case errors.Is(err, ErrNotSent):
		outcome = "not_reached"
	default:
		if err != nil {
			// The daemon may have written before it failed to answer, and
			// nothing is retried. The copy is recorded as given, so a later
			// key still reaches it; a give that finds the person's own
			// credential removes the record again.
			outcome = "unknown"
		}
		a.mu.Lock()
		e := a.recordCopyLocked(target.Subject, k, outcome != "kept")
		a.mu.Unlock()
		if e != nil {
			a.log.Warn("site_ai_key_copies", "outcome", "degraded", "reason", "record_failed", "subject", target.Subject)
		}
	}
	return outcome
}

type Rotation struct {
	Subject string `json:"subject"`
	Outcome string `json:"outcome"`
}

// replaceCopies gives the stored key to every person whose recorded copy is
// of an earlier key of the same provider, so nobody is left on an old site
// key. It runs once per change of key; a person it could not reach stays on
// the record as holding the earlier key, and the administrator can give
// them the new one. Call with the ops lock held.
func (a *Manager) replaceCopies(ctx context.Context, caller string, guard Guard, route Route) []Rotation {
	k, m, err := a.storedSiteKey(guard)
	if err != nil {
		return nil
	}
	a.mu.Lock()
	holders := a.staleHoldersLocked()
	a.mu.Unlock()
	if len(holders) == 0 {
		return nil
	}
	results := make([]Rotation, len(holders))
	var wg sync.WaitGroup
	slots := make(chan struct{}, 4)
	for i, subject := range holders {
		wg.Add(1)
		go func() {
			defer wg.Done()
			slots <- struct{}{}
			defer func() { <-slots }()
			results[i] = Rotation{Subject: subject, Outcome: "not_reached"}
			if target, _, err := route(ctx, subject); err == nil {
				results[i].Outcome = a.giveLocked(ctx, caller, target, k, m)
			}
		}()
	}
	wg.Wait()
	return results
}

// SeedBoundModel seeds a newly bound daemon without a GitHub handoff. The
// route comes from the binding operation itself, not another broker lookup.
func (a *Manager) SeedBoundModel(ctx context.Context, target Person, guard Guard, offered func() bool) string {
	if !offered() {
		return "not_offered"
	}
	outcome := "failed"
	if unlock, err := lockOps(ctx, a.modelOps); err == nil {
		defer unlock()
		// A rotation that held the lock has ended. A deletion can still run
		// during the daemon call; a copy already sent stays on the record.
		k, m, err := a.storedSiteKey(guard)
		if err != nil || !offered() {
			return "not_offered"
		}
		switch a.writeCopyLocked(ctx, target, k, m) {
		case "seeded", "replaced", "already_current":
			outcome = "seeded"
		case "kept":
			outcome = "already_present"
		case "unknown":
			outcome = "unknown"
		}
	}
	a.log.Info("site_ai_key_seed", "outcome", outcome)
	return outcome
}

// RotateModel serializes a set and its redistribution against explicit gives.
// The preflight provider probe runs before this; commit repeats authorization
// before writing. A committed rotation outlives the initiating browser.
func (a *Manager) RotateModel(ctx context.Context, caller string, guard Guard, route Route, commit func() error) ([]Rotation, error) {
	unlock, err := lockOps(ctx, a.modelOps)
	if err != nil {
		return nil, err
	}
	defer unlock()
	if err := commit(); err != nil {
		return nil, err
	}
	ctx = context.WithoutCancel(ctx)
	a.ApplyIron(ctx, "site_ai_key_set")
	return a.replaceCopies(ctx, caller, guard, route), nil
}

// MarkModelCopies asks the daemon of each person with a recorded copy to mark
// it as the site's. No key is sent: the daemon compares fingerprints, as in a
// check, and changes nothing but the mark.
func (a *Manager) MarkModelCopies(ctx context.Context, guard Guard, route Route) (answered, missed int) {
	k, m, err := a.storedSiteKey(guard)
	if err != nil {
		return 0, 0
	}
	holders := a.CopyHolders()
	results := make([]bool, len(holders))
	var wg sync.WaitGroup
	slots := make(chan struct{}, 4)
	for i, subject := range holders {
		wg.Add(1)
		go func() {
			defer wg.Done()
			slots <- struct{}{}
			defer func() { <-slots }()
			target, _, err := route(ctx, subject)
			if err != nil {
				return
			}
			_, m, err := a.keyForPerson(ctx, subject, k, m, false)
			if err != nil {
				return
			}
			_, err = a.askDaemon(ctx, target, siteKeyDaemonRequest{SchemaVersion: 1, Action: "mark", Provider: k.Provider, Salt: m.Salt, Current: m.Current, Earlier: m.Earlier})
			results[i] = err == nil
		}()
	}
	wg.Wait()
	for _, ok := range results {
		if ok {
			answered++
		} else {
			missed++
		}
	}
	return answered, missed
}
