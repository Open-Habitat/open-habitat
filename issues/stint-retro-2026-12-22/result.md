# Session 21.–22.12.2026 (overnight)

## Shipped

- **v0.1.23** published and installed on both pilot installations (every Taskfleet home activated, host checks 27/27, SharePoint write check passed on the customer pilot). Contents: Taskfleet 0.32.0 bundled, Claude Opus/Sonnet 5.6 on subscription sign-in, provider logo without the extra model symbol, published site guidance for terminal Pi and Taskfleet workers, site API keys (experimental), the Microsoft 365 adapter qualification, two reading-position fixes. Released with one disclosed browser-test exception (`release-rename-settled-reply-mark`, fixed on main after the candidate).
- It took three release drivers: three gate rounds each found one real defect (read-only history paint order, a gate storage fixture, a missing Settings search entry), the next gate found an open-conversation reading-place loss, and the upgrade rehearsal then twice failed to seed its starting state until the installer's fixture was fixed. All were fixed forward; no gate exception beyond the one above.
- **Taskfleet 0.33.0 and 0.34.0** released: a create-time expected launch tuple, then a versioned manual-Pi browser-consumer contract (positive readiness, checkout binding, read-only operation lookup, typed recovery). Main pins 0.34.0 (`taskfleet-0340-pin`); the unpublished 0.33.0 pin was superseded.
- **Owner-only harness conversation trial** (`harness-owner-actions`): behind its experimental card, gated on an installer-provided policy, qualified end to end in a disposable environment and provisioned for one account on the test installation. Not for production: participant withdrawal, a real browser-to-Pi permission prompt and a real provider sign-in remain unproven.
- Investigations: `iron-migration-key-copy-owner` closed after an installed upgrade proof; `m365-connect-not-taken-into-use` was a stale adapter on the test installation; `snappy-actions-research` finished and ADR 0048 retired into documentation; worktree cleanup designed.

## Prototype rounds awaiting choices

Line comments, integrations round 3, status marks for waiting on something else, rule-based worktree cleanup, shared-output follow-ups, chat-only subscription limits, Microsoft 365 stored state, side question, immediate rename, participant screenshot review; and the 14.12 empty-editor round, which never received a choice.

## Held or waiting

- `release-withdrawal-status` is implemented but held off main: the published guide would require a release-status branch that does not exist yet. It needs the maintainer's seed and publisher approval.
- `m365-agent-permissions`: a bounded Graph reader landed unwired; the Settings authority (ordinary owner session vs. trusted-browser proof) is the maintainer's decision.
- `site-api-keys`: per-person counting needs an approved iron-side counts-only collector.

## Lessons

- A bulk change of `preparation` on prototype issues does not mean each needs a round: seven of them were already decided and shipped. Audit before staffing.
- Freezing a release while main keeps moving works if unrelated landings stay local and fixes are cherry-picked onto the frozen candidate; give the driver exact SHAs.
- Asking a worker to walk the whole consumer path and list every gap paid off: the second Taskfleet contract needed no follow-up release.
