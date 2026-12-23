package sitekeys

import (
	"context"
	"errors"
	"github.com/open-habitat/open-habitat/internal/ironproxy"
	"github.com/open-habitat/open-habitat/internal/slackgrant"
	"net/url"
	"sync"
	"time"
)

func (a *Manager) SiteAPIs() ([]ironproxy.SiteAPI, error) {
	if a.iron == nil {
		return nil, ironproxy.ErrSiteAPIUnavailable
	}
	return a.iron.SiteAPIs()
}

func (a *Manager) SiteAPIProbe(d ironproxy.SiteAPIDraft, probe func(*url.URL, string, string) error) error {
	if !a.IronReady() {
		return ironproxy.ErrSiteAPIUnavailable
	}
	return a.iron.SiteAPIProbe(d, probe)
}

func (a *Manager) SaveSiteAPI(ctx context.Context, d ironproxy.SiteAPIDraft) (ironproxy.SiteAPI, error) {
	if a.iron == nil {
		return ironproxy.SiteAPI{}, ironproxy.ErrSiteAPIUnavailable
	}
	return a.iron.SaveSiteAPI(ctx, d)
}

func (a *Manager) DeleteSiteAPI(ctx context.Context, id, revision string) error {
	if a.iron == nil {
		return ironproxy.ErrSiteAPIUnavailable
	}
	return a.iron.DeleteSiteAPI(ctx, id, revision)
}

func (a *Manager) SiteAPIsFor(ctx context.Context, subject string) ([]ironproxy.SiteAPIForAgent, error) {
	if a.iron == nil {
		return []ironproxy.SiteAPIForAgent{}, nil
	}
	return a.iron.SiteAPIsFor(ctx, subject)
}

// IronReady reports whether an iron-proxy is running for this installation.
func (a *Manager) IronReady() bool { return a.iron != nil && a.iron.Ready() }

// IronMode says how a key is to be saved now. behind: an iron answers, so keys
// go behind it. down: iron has run on this installation (its state directory
// exists) but does not answer, so nothing is saved: giving the key itself to a
// person because iron happens to be restarting would undo what iron is for.
// Neither: there is no iron here, and keys are saved as they always were.
func (a *Manager) IronMode() (behind, down bool) {
	if a.iron == nil || !a.iron.Present() {
		return false, false
	}
	if a.iron.Ready() {
		return true, false
	}
	return false, true
}

// ApplyIron makes iron read the stored site key again, if one runs. A failure
// is logged: the state on disk is what a restarted iron starts from.
func (a *Manager) ApplyIron(ctx context.Context, reason string) {
	if !a.IronReady() {
		// Iron reads its own copies of the site key records, so a change made
		// while it is down still has to reach them for its next start.
		if a.iron != nil && a.iron.Present() && a.iron.Sync() != nil {
			a.log.Warn("iron_apply", "outcome", "degraded", "reason", reason)
		}
		return
	}
	if err := a.iron.Apply(context.WithoutCancel(ctx)); err != nil {
		a.log.Warn("iron_apply", "outcome", "degraded", "reason", reason)
	}
}

// Revoke removes subject's own keys and token from iron's state, as the
// person leaves.
func (a *Manager) Revoke(subject string) {
	if a.iron == nil {
		return
	}
	if err := a.iron.Revoke(context.Background(), subject); err != nil {
		a.log.Warn("iron_keys", "outcome", "degraded", "reason", "iron_revoke_failed", "subject", subject)
	}
}

// Suspend makes iron stop honouring subject's token while they are
// withdrawn; Resume undoes it. Where no iron has run there is nothing to
// do. Only an iron that cannot be reached is forgiven, as the record on disk
// is what its restart reads; any other failure, a record that could not be
// written included, leaves the token possibly honoured, which is why a
// withdrawal then reports itself uncertain.
func (a *Manager) Suspend(ctx context.Context, subject string) error {
	if a.iron == nil {
		return nil
	}
	return a.ironChange(a.iron.Suspend(context.WithoutCancel(ctx), subject), "iron_suspend_failed", subject)
}

// WasSuspended reports whether subject's iron hold was already suspended,
// before a withdrawal or removal suspends it: a later rollback resumes only
// what that attempt suspended, never a suspension someone else's revocation
// made. An unreadable record counts as suspended.
func (a *Manager) WasSuspended(subject string) bool {
	if a.iron == nil {
		return false
	}
	held, err := a.iron.Suspended(subject)
	return held || err != nil
}

func (a *Manager) Resume(ctx context.Context, subject string) error {
	if a.iron == nil {
		return nil
	}
	return a.ironChange(a.iron.Resume(context.WithoutCancel(ctx), subject), "iron_resume_failed", subject)
}

func (a *Manager) ironChange(err error, reason, subject string) error {
	if err == nil || errors.Is(err, ironproxy.ErrReload) && !a.iron.Ready() {
		return nil
	}
	a.log.Warn("iron_keys", "outcome", "degraded", "reason", reason, "subject", subject)
	return err
}

// RemoveOwn removes subject's own key of one service from iron's state.
func (a *Manager) RemoveOwn(subject string, svc ironproxy.Service) {
	if err := a.iron.RemoveOwn(context.Background(), subject, svc); err != nil {
		a.log.Warn("iron_keys", "outcome", "degraded", "reason", "iron_remove_failed", "service", svc.Name, "subject", subject)
	}
}

func (a *Manager) IronPresent() bool { return a.iron != nil && a.iron.Present() }

// ResumeAtSignIn rechecks admission under the same lock as withdrawal before
// resuming a suspended token. The admission decision belongs to the caller.
func (a *Manager) ResumeAtSignIn(ctx context.Context, who string, admission sync.Locker, denied func() bool) {
	if a.iron == nil {
		return
	}
	if held, err := a.iron.Suspended(who); err != nil || !held {
		return
	}
	admission.Lock()
	defer admission.Unlock()
	if !denied() {
		_ = a.Resume(ctx, who)
	}
}

// SuspendRevoked reconciles token holders against an authoritative admissions
// read, serialized with restore. It tries every holder even if one fails.
func (a *Manager) SuspendRevoked(ctx context.Context, admission sync.Locker, revoked func(context.Context, string) (bool, error)) error {
	holders, err := a.iron.Holders()
	if err != nil {
		return ErrSuspensionUncertain
	}
	admission.Lock()
	defer admission.Unlock()
	failed := false
	for _, who := range holders {
		revoke, err := revoked(ctx, who)
		if err != nil {
			failed = true
			continue
		}
		if revoke {
			failed = a.Suspend(ctx, who) != nil || failed
		}
	}
	if failed {
		return ErrSuspensionUncertain
	}
	return nil
}

// Slack has its own bind/cutoff protocol in ironproxy, not the site copy ledger.
func (a *Manager) SetSlack(ctx context.Context, who string, id slackgrant.Identity, key string, publish func(string) error) error {
	return a.iron.SetSlack(ctx, who, id, key, publish)
}
func (a *Manager) RemoveSlack(ctx context.Context, who, team string, clear func() error) error {
	return a.iron.RemoveSlack(ctx, who, team, clear)
}
func (a *Manager) SlackWorkspaces(who string) ([]ironproxy.SlackWorkspace, error) {
	if a.iron == nil {
		return []ironproxy.SlackWorkspace{}, nil
	}
	return a.iron.SlackWorkspaces(who)
}

func (a *Manager) SiteAPILimits() (ironproxy.SiteAPILimits, error) {
	if a.iron == nil {
		return ironproxy.SiteAPILimits{}, ironproxy.ErrSiteAPIUnavailable
	}
	return a.iron.SiteAPILimits()
}

func (a *Manager) SetSiteAPILimit(ctx context.Context, service, person string, limit *int64) error {
	if a.iron == nil {
		return ironproxy.ErrSiteAPIUnavailable
	}
	return a.iron.SetSiteAPILimit(ctx, service, person, limit)
}

func (a *Manager) SiteAPIUsage(now time.Time) (ironproxy.SiteAPIUsage, error) {
	if a.iron == nil {
		return ironproxy.SiteAPIUsage{}, ironproxy.ErrSiteAPIUnavailable
	}
	return a.iron.SiteAPIUsage(now)
}

func (a *Manager) SiteAPIsOf(subject string) ([]ironproxy.SiteAPIOwn, int, error) {
	if a.iron == nil {
		return []ironproxy.SiteAPIOwn{}, 0, nil
	}
	return a.iron.SiteAPIsOf(subject)
}
