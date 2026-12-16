---
created: 2026-12-16
updated: 2026-12-16
type: improvement
status: wontfix
priority: normal
provenance: other
provenance_detail: Observed while comparing clone states for the Sana migration
source_ref: taskfleet:01m9xtg8sm49h3cxk4cc2e3dnv/clone-start-readback-before-retry
originating_run: 01m9xtg8sm49h3cxk4cc2e3dnv
originating_run_kind: spinoff
closed: 2026-12-16
disposition_note: Found by code reading, never observed; the daemon already blocks a duplicate clone. Reopen on a first observed occurrence.
disposition_reason: wontfix
---

# Show a status check, not Retry, while a clone start is unconfirmed

## Description

A queued repository clone can reach the daemon but lose its start reply. If the job list cannot confirm the start, `CloneJobs.startQueued` keeps the request in `queue` with `before` set. `NewWorkspacePage` passes that evidence to `CloneCard` as `unsettled`, but the person still sees the same «clone did not start» heading and enabled Retry action as for a confirmed refusal. Retry puts the name back in the send queue; `startQueued` can send another start if checkout observation is unreadable. The daemon still owns the directory and running-job guards; those guards do not make the heading true or the retry a readback.

Use a synthetic fixture that accepts a queued start, drops its reply, and withholds the next job list. Show the start as unconfirmed and keep checking that particular job (or offer a status read). Do not offer a new start until there is evidence that it is safe to try again. A confirmed refusal or completed failed clone should keep its current recovery controls. Cover the case where a later list discovers the original job, so the notice clears without a second write.

## Comments

### 2026-12-15T22:06:55Z · @sana-worker

The same queued start also reaches the GitHub onboarding problems list via `cloneRows`. Cover that rendering as well as `NewWorkspacePage`: neither surface should make an unsettled start look like a confirmed refusal.

### 2026-12-16T06:17:10Z · @intake

Rejected (wontfix): Found by code reading, never observed; the daemon already blocks a duplicate clone. Reopen on a first observed occurrence.
