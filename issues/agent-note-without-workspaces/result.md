# Result

Explicitly starting the preferences conversation now observes eligible workspaces and reuses one, or creates the ordinary local `personal` directory through the existing workspace API with `git: false` and no remote. It does not create anything merely because the account is empty. The creation reply contains only an ID, so opening the conversation refreshes workspace discovery as the existing directory-creation surface does.

Starts are single-flight. Identity generation and route guards stop later writes/navigation after the originating view changes. Requests have finite deadlines; workspace, conversation and send failures are visible. Authentication loss returns to the existing sign-in recovery. Back is disabled during a start rather than appearing to cancel an operation that still sends.

An uncertain native creation is never replaced automatically, including after an ordinary catalog refresh clears the shared creation marker. A lost send reply retains the conversation and command ID, checks the existing receipt endpoint and reopens that conversation without resending. Only recovery identifiers, never the generated instruction or conversation content, enter the identity-scoped per-tab marker.

## Verification

- `./scripts/test-focused.sh --area web`: passed, 286 files / 2,465 tests. Starter regressions cover eligible reuse, explicit local creation, duplicate clicks, failures/retry, identity/route changes, authentication loss, lost send recovery, and catalog reconciliation after an uncertain creation.
- `./scripts/test-focused.sh --area browser --spec agent-instructions.spec.ts --spec local-sign-in.spec.ts --spec github-card.spec.ts --tag '@first-login|@agent-instructions'`: eight cases passed in each of three consecutive runs (two workers, focused reply jitter).
- Fresh local-sign-in browser case has no workspaces and no connected native GitHub account. A refused workspace attempt creates no conversation; retry plus double-click creates one local workspace and one conversation. Back/Start remain disabled while the attempt is held. Preferences remain unwritten.
- The existing-workspace settings and onboarding journeys also pass.
- The existing synthetic `keep-workspaces` seam now follows the fixture's first identity instead of assuming its GitHub-mode username; no production host behavior changed.

## First-run root-route follow-up

A new host-backed case reproduced a remaining defect in the browser code from
`015cdb4ab920`: local passkey setup returns to `/`, Pi starts missing, the
synthetic device sign-in finishes, and the person presses Start on the final
onboarding step without visiting Settings. The first authenticated snapshot
both starts the deferred request and replaces `/` with `/workspaces`. That
replacement invalidates the starter's route guard while it reads workspaces,
so it returns without creating or opening a conversation. The earlier cases
entered onboarding at `/workspaces`, or visited Settings after preconfiguring
Pi, and did not exercise this redirect.

The handoff now waits for the canonical `/workspaces` route before consuming
the request. Identity generation checks, actual navigation cancellation and
creation recovery remain unchanged. The new cases exercise both home URLs
through passkey creation and missing-to-usable Pi onboarding. A refused
workspace creation shows the existing actionable notice; retry through
Settings then creates exactly one workspace and conversation.

Verification: focused web checks passed (286 files / 2,465 tests); the focused
`local-sign-in.spec.ts` and `agent-instructions.spec.ts` selection
(`@first-login|@agent-instructions`) passed all 10 cases in three consecutive
runs with two workers and reply jitter. The root journey failed before the
four-line production fix and passed afterward. This establishes a synthetic
first-run cause, not proof of what happened on any particular installation;
no real accounts, credentials or installation data were inspected.

## Defensive review and limits

Independent `gpt-6-astra` review confirmed three defects in the initial patch: lost-send retry duplication, Back not cancelling an outstanding start, and swallowed authentication loss. All were fixed. Its follow-up found that ordinary catalog reconciliation could still permit a replacement after a lost creation reply; the note-specific unresolved marker now survives that reconciliation, with a regression reproducing it. The preferred other-provider review backend failed to start, so it supplied no review evidence.

A lost creation reply without a recoverable session ID remains deliberately unresolved: inspect the workspace's conversations rather than blindly creating another. The browser has no existing idempotent creation API with which to prove which conversation that reply belonged to. No new backend API, authorization rule or authority was introduced.

These are host-backed synthetic browser checks, not live-provider, separate-UID or deployment evidence. The full integrated gate remains the parent session's responsibility.
