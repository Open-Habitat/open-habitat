//go:build linux

package daemon

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"os"
	"time"
)

// Only the owner request handler may construct this scope. The session check
// must be current, not a boolean captured when the request was first admitted.
// A participant must never be given a scope in the owner's daemon.
type taskfleetOwnerScope struct {
	controller *ConversationController
	current    func(context.Context) bool
	policy     func() (taskfleetOwnerPolicy, error)
}

func (s taskfleetOwnerScope) launchPermitted(r taskfleetOwnerRoute) bool {
	if s.policy == nil {
		return false
	}
	p, err := s.policy()
	return err == nil && p.permitsStoredCreate(r)
}

func (s taskfleetOwnerScope) open(ctx context.Context, r taskfleetOwnerRoute) (*os.File, error) {
	if s.controller == nil || s.current == nil || ctx.Err() != nil || !s.current(ctx) {
		return nil, errTaskfleetOwnerUnavailable
	}
	if problem := s.controller.subscriptionWorkspaceFeature(r.Workspace); problem != "" {
		return nil, workspaceSubscriptionRefusal(problem)
	}
	ws, err := r.reopen(s.controller)
	if err == nil && (ctx.Err() != nil || !s.current(ctx)) {
		ws.Close()
		return nil, errTaskfleetOwnerUnavailable
	}
	return ws, err
}

// withRoute is an exclusive slot even across daemon restart. It does not
// admit a queued write after the current command completes.
func (s taskfleetOwnerScope) withRoute(ctx context.Context, id string, create bool, fn func(*os.File, *taskfleetOwnerRoute) error) error {
	if s.controller == nil || s.current == nil || ctx.Err() != nil || !s.current(ctx) || !taskfleetOwnerRouteID.MatchString(id) {
		return errTaskfleetOwnerUnavailable
	}
	c := s.controller
	d, err := taskfleetOwnerRouteDir(c.home, c.cfg.UID, create)
	if err != nil {
		return errTaskfleetOwnerUnavailable
	}
	defer d.Close()
	lock, err := lockTaskfleetOwnerRoute(d, id, c.cfg.UID, create)
	if err != nil {
		if errors.Is(err, errTaskfleetOwnerBusy) {
			return err
		}
		return errTaskfleetOwnerUnavailable
	}
	defer lock.Close()
	route, err := readTaskfleetOwnerRoute(d, id, c.cfg.QualifiedSubject(), c.cfg.UID)
	if err != nil && !(create && errors.Is(err, os.ErrNotExist)) {
		return errTaskfleetOwnerUnavailable
	}
	return fn(d, route)
}

func newTaskfleetOwnerKey() string {
	var b [16]byte
	_, _ = rand.Read(b[:]) // Go's crypto/rand terminates on entropy failure.
	return "tfpi_" + hex.EncodeToString(b[:])
}

func (s taskfleetOwnerScope) reserve(ctx context.Context, id, workspace string, p taskfleetOwnerPolicy, cli taskfleetOwnerCLI) (*taskfleetOwnerRoute, error) {
	c := s.controller
	ws, path, err := c.taskfleetOwnerWorkspace(workspace)
	if err != nil {
		return nil, errTaskfleetOwnerUnavailable
	}
	defer ws.Close()
	checkout, err := taskfleetOwnerCheckoutAt(ws, path)
	if err != nil {
		return nil, err
	}
	if ctx.Err() != nil || !s.current(ctx) {
		return nil, errTaskfleetOwnerUnavailable
	}
	launch, err := p.expectedLaunch(c.home, c.cfg.UID)
	if err != nil {
		return nil, err
	}
	route := &taskfleetOwnerRoute{
		Schema: 1, ID: id, Subject: c.cfg.QualifiedSubject(), UID: c.cfg.UID,
		Workspace: workspace, Checkout: checkout,
		Create: taskfleetOwnerCreate{Key: newTaskfleetOwnerKey(), Title: taskfleetOwnerCreateTitle, Launch: *launch},
	}
	if s.recheck(ctx, *route) != nil {
		return nil, errTaskfleetOwnerUnavailable
	}
	preview, err := runTaskfleetOwnerPreview(ctx, cli.guard, cli.home, cli.uid, p.Profile)
	if err != nil || !preview.matchesExpectedLaunch(launch) || !taskfleetOwnerV2(preview.ConversationVersion) ||
		preview.piSettingsProbeStatus(c.home, uint32(c.cfg.UID)) != "present" || s.recheck(ctx, *route) != nil {
		return nil, errTaskfleetOwnerUnavailable
	}
	return route, nil
}

func (p taskfleetOwnerPolicy) permitsStoredCreate(r taskfleetOwnerRoute) bool {
	a := r.Create.Launch
	return p.Profile == a.Profile && p.Provider == a.Provider && p.Model == a.Model &&
		p.ExecutablePath == a.ExecutablePath && p.ExecutableSHA256 == a.ExecutableSHA256
}

// start keeps a reservation even if the request is cancelled, publication is
// ambiguous, or the owner never becomes available. A replay uses the same
// key, checkout and tuple, never a new preview or a silently refreshed input.
func (s taskfleetOwnerScope) start(ctx context.Context, id, workspace string, p taskfleetOwnerPolicy, cli taskfleetOwnerCLI) error {
	if s.controller == nil {
		return errTaskfleetOwnerUnavailable
	}
	release, err := s.controller.reserveSubscriptionHelper(workspace)
	if err != nil {
		return err
	}
	defer release()
	return s.withRoute(ctx, id, true, func(d *os.File, r *taskfleetOwnerRoute) error {
		if r == nil {
			var err error
			r, err = s.reserve(ctx, id, workspace, p, cli)
			if err != nil {
				return err
			}
			if err := saveTaskfleetOwnerRoute(d, *r, true); err != nil {
				return errTaskfleetOwnerUnavailable
			}
		}
		if r.Workspace != workspace || !p.permitsStoredCreate(*r) || !s.launchPermitted(*r) || d.Sync() != nil {
			return errTaskfleetOwnerUnavailable
		}
		ws, err := s.open(ctx, *r)
		if err != nil {
			return err
		}
		defer ws.Close()
		if r.Run == "" {
			if r.CreateBlocked {
				return s.recheck(ctx, *r)
			}
			if !s.launchPermitted(*r) {
				return errTaskfleetOwnerUnavailable
			}
			run, err := cli.create(ctx, ws, *r)
			if err != nil {
				var reserved taskfleetOwnerReserved
				if errors.As(err, &reserved) {
					r.Reserved = reserved.Run
				} else if err != taskfleetOwnerRefusal("idempotency_key_conflict") {
					return err
				}
				r.CreateBlocked = true
				if saveTaskfleetOwnerRoute(d, *r, false) != nil {
					return errTaskfleetOwnerUnavailable
				}
				return s.recheck(ctx, *r)
			}
			// Publication already occurred. Retain the binding even if the
			// browser disconnected while the guarded command was returning.
			r.Run = run
			if err := saveTaskfleetOwnerRoute(d, *r, false); err != nil {
				return errTaskfleetOwnerUnavailable
			}
		}
		return s.recheck(ctx, *r)
	})
}

func (s taskfleetOwnerScope) recheck(ctx context.Context, r taskfleetOwnerRoute) error {
	ws, err := s.open(ctx, r)
	if ws != nil {
		ws.Close()
	}
	return err
}

// Calls are finite so every poll and reconnect crosses the owner/workspace
// fence again. A published run without a private ready snapshot remains bound.
func (s taskfleetOwnerScope) awaitTaskfleetOwner(ctx context.Context, id string, cli taskfleetOwnerCLI) error {
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	for {
		ready := false
		err := s.withRoute(ctx, id, false, func(_ *os.File, r *taskfleetOwnerRoute) error {
			if r.Run == "" || s.recheck(ctx, *r) != nil {
				return errTaskfleetOwnerUnavailable
			}
			view, err := cli.show(ctx, *r)
			if err != nil {
				return err
			}
			if view.Caps.Startup.Phase == "refused" || view.Caps.Startup.Phase == "retired" {
				return errTaskfleetOwnerUnavailable
			}
			if view.inputReady() {
				if err := s.recheck(ctx, *r); err != nil {
					return err
				}
				window, err := cli.snapshot(ctx, *r)
				if err != nil {
					return err
				}
				ready = window.boundTo(view.Caps.Target) && *window.Proof.Ready && window.readable() && window.Status == view.Status
				return s.recheck(ctx, *r)
			}
			return nil
		})
		if err != nil {
			return err
		}
		if ready {
			return nil
		}
		select {
		case <-ctx.Done():
			return errTaskfleetOwnerUnavailable
		case <-time.After(250 * time.Millisecond):
		}
	}
}
