//go:build linux

package gateway

import (
	"context"
	"time"
)

// The first login of a person who did not sign in through GitHub (ADR 0041).
// The login that creates a GitHub person's account hands their daemon the
// sign-in's token, and with it the site's repository plan and AI key
// (onboarding_plan.go). A local person's login has no token: nothing goes
// through that handoff, which stays a GitHub person's only, and no default
// repository is imported, because the gateway checks a default with the
// person's GitHub token before it names it to their daemon. What is left of
// a first login is the site's keys, and each reaches the person's daemon by
// the route that already gives it to people who have joined.

// firstLoginWithoutToken does what the login that created target's account
// owes the person, once the broker has committed the binding: the site AI
// key and the record of this login, then the speech and search keys. The
// record says that no default was imported, so the person is never shown
// the site's defaults as their own.
//
// target must be the identity the broker answered for that binding, as for
// every give: the key is written to its socket and recorded under its
// subject, and nothing here can tell a socket that is another person's.
//
// Nothing here refuses the login. It waits for one daemon call, and before
// it for a key change in progress; the error is only a record that could
// not be kept, for the caller's log.
func (a *Auth) firstLoginWithoutToken(ctx context.Context, target Identity) error {
	var failed error
	// Without the administration record nothing is seeded or recorded, as
	// in a GitHub person's first login.
	if c, ok := a.onboardingView(); ok {
		receipt := onboardingReceipt{At: a.now().UTC().Format(time.RFC3339), Mode: c.Repositories.Mode, Defaults: []receiptDefault{}, AIKey: a.seedSiteKeyAtFirstLogin(ctx, target)}
		failed = a.recordReceipt(target.Subject, receipt)
	}
	a.giveSpeechKeyAtFirstLogin(target)
	a.giveSearchKeyAtFirstLogin(target)
	return failed
}

// seedSiteKeyAtFirstLogin writes the site AI key into the Pi of the person
// whose account this login created, while the site offers one, and answers
// in the receipt's words. The person's daemon decides under Pi's own lock
// and never writes over a credential of the person's own.
func (a *Auth) seedSiteKeyAtFirstLogin(ctx context.Context, target Identity) string {
	if a.siteKeySeed() == nil {
		return "not_offered"
	}
	outcome := "failed"
	if unlock, err := a.lockSiteKeyOps(ctx); err == nil {
		defer unlock()
		// The key and the offer as they are now: a key change that held
		// the lock has ended. A removal does not take the lock, so one that
		// lands during the daemon call leaves this copy behind, on record,
		// as it does for any give.
		k, m, err := a.storedSiteKey("")
		if err != nil || a.siteKeySeed() == nil {
			return "not_offered"
		}
		switch a.writeCopyLocked(ctx, target, k, m) {
		case "seeded", "replaced", "already_current":
			outcome = "seeded"
		case "kept":
			outcome = "already_present"
		case "unknown":
			// The daemon may have written; the copy is on record.
			outcome = "unknown"
		}
	}
	a.log.Info("site_ai_key_seed", "outcome", outcome)
	return outcome
}
