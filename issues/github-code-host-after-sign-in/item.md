---
created: 2026-12-05
updated: 2026-12-24
type: feature
status: done
priority: normal
provenance: other
provenance_detail: Maintainer product decision
source_ref: maintainer:local-sign-in/github-code-host-after-setup
lane: unlaned
preparation: ready
closed: 2026-12-24
closed_by: audit
---

# Connect GitHub as a code host after local sign-in

## Description

A person who skipped GitHub during server setup must be able to connect it later from Settings → Code hosts, without changing how they sign in to Habitat or reinstalling the service. Keep initial setup optional and guide the person from Connect GitHub through any prerequisites to choosing a repository for a workspace. Disconnecting the code-host connection must not affect Habitat sign-in. Existing GitHub sign-in sites keep working as before. This is separate from OIDC sign-in and from hiding the broken legacy reconnect button. The maintainer accepted the December 9 native live check as sufficient for this slice. The implementation and provider-free connector tests are still required.

## Proposed design

[Production proposal](proposal.md) recommends daemon-owned GitHub CLI authorization
for local users, leaving Habitat login and existing GitHub-sign-in sites unchanged.
The decision below approves the native direction for preparation; implementation
awaits the maintainer’s go. The next action is to implement the first slice
below; preparation remains pending. The [live native CLI check](live-acceptance.md)
verified login, private repository access and local disconnect against GitHub.
The maintainer accepted this check as sufficient live evidence; Habitat connector tests are separate.

The first slice began with a [prototype round](result.md) of the user-facing
flow: three directions (today's production, a Habitat dialog that leads to
Uusi työtila, and everything inside the Code hosts card), host facts, and
questions awaiting the maintainer's evaluation before implementation follows
the chosen direction.

## Decisions

### 2026-12-06T16:17:52Z · @jari

(via conductor) Use the user's native GitHub sign-in from their own Unix account, independently of Habitat sign-in. GitHub and its organization/repository policies decide what that authorization permits. Habitat must not impose a separate repository allowlist, duplicate GitHub's authorization model, or require a GitHub App solely to restrict access to selected repositories. The repository picker selects what to work on, not what the GitHub authorization permits. Proceed with the native `gh` direction for preparation. Next: verify the supported runtime's connect, list, clone and disconnect path and that the credential stays within the owning Unix account. This is a direction decision, not a decision on all implementation details.

### 2026-12-09T03:41:01Z · @jari

(via conductor) Jari 9.12.: live acceptance is sufficient; basic behaviour of a standard tool such as gh (for example GitHub refusing a repository the account cannot see) is taken as given and not tested. Next action approved: the first slice, starting with a prototype round of the user-facing flow (Settings › Code hosts, connecting with the device code, choosing a repository, cloning into a workspace, disconnecting); implementation follows the chosen direction.

### 2026-12-09T04:03:29Z · @jari

(via conductor) Jari 9.12., prototype round 1: direction 1 Ikkuna (Habitat dialog). Success does not jump to the new-workspace page; the person returns to the connected card, and repositories are chosen through the normal new-workspace flow. Consent text as short as possible; the round's text is good. No more prototype rounds: gh is always installed with Habitat (a missing gh is not a designed state); a service not answering is a generic error; unlikely internal states (a missing Git credential helper, the gh account changed in a terminal mid-flow, a partial disconnect) get a plain generic error and are otherwise left to the person and their agent. Next action: implement the first slice.

### 2026-12-09T05:11:45Z · @worker

Part 2 is scoped to local passkey sessions; the parent confirmed that Disconnect must use a fresh, session-bound passkey assertion for that action. The repository picker and HTTPS clone remain Part 3; see the requirements in result.md.

## Implementation checklist

Preparation only. First slice: one `github.com` account, from Settings → Code hosts
through repository selection and HTTPS clone to an open workspace, then local
Disconnect. GitHub and its organization/repository policies decide access; the
picker selects work, not permissions. No Habitat allowlist, GitHub App, OAuth
callback, credential store or refresh service. Publishing, workflow elevation,
Git identity changes and default imports stay out of the local slice.

- [ ] **Route to the existing Unix owner.** Reuse the browser-session, CSRF and
  mapped-daemon checks in `internal/gateway/integrations_linux.go`, then the session-owned
  `attempt`/`LoginView` lifecycle in `internal/daemon/integrations/relay_linux.go`.
  The daemon runs pinned `gh` under `User=%i`/`UMask=0077`; the browser cannot
  select a UID, home or daemon. Relay only the recognized verification URL and
  one-time code to the owning session, never credentials or raw CLI output.
  Leave `internal/gateway/auth.go`'s GitHub sign-in routes, broker admission,
  `gateway.sign_in`, local passkeys and legacy GitHub handoff unchanged.
- [ ] **Observe native state.** In `internal/nativegh/native.go`, keep the
  legacy broker-subject match and add a separate local code-host path. Confirm
  a sole existing login explicitly using `/user`; refuse ambiguous or unknown
  state without overwriting it. Otherwise use the headless HTTPS device flow
  from [runtime verification](runtime-verification.md). Explain the broad
  `repo`, `read:org`, `gist` baseline and same-UID use before consent. Check
  canonical private home/config paths, UID, modes and ACLs; exclude ambient
  token/config overrides, URL rewrites and competing helpers. Surface missing
  `gh`/Git, private writable storage or GitHub HTTPS access without sending the
  user back to server setup. Observe account, storage, API and helper readiness
  separately; offer Repair for partial setup.
- [ ] **Wire the picker and clone together.** Start in `contracts/v1/` (snapshot,
  integration attempt and repository/clone shapes) and regenerate both clients.
  Replace the local suppression in `internal/daemon/snapshot_linux.go` and the
  `githubSignIn` presentation gate in `web/src/app/CodeHostSettings.tsx` with
  separate local code-host readiness and actions. Hand off to `NewWorkspacePage.tsx`.
  Use the existing catalog/lookup and `CloneJobs.resolveGitHub` paths in
  `internal/daemon/github_repos_linux.go` and `github_jobs_linux.go`; bind the
  selection and job to the observed numeric GitHub ID and native state generation,
  then recheck before cloning a credential-free HTTPS URL with the native helper.
  Reject stale selections after account changes; leave `github_publish_linux.go`
  GitHub-subject-only. Update Finnish/English copy, Explain cards and the narrow
  local code-host rule in `internal/AGENTS.md` with the implementation.
- [ ] **Disconnect locally.** Require confirmation and a fresh, session-bound
  assertion for this action (reuse `internal/gateway/passkey.go`). Serialize
  against Connect and clone holds, as in the Gitea/GitLab adapters. On the pinned
  package use targeted plain logout, not the unsupported `--no-revoke` flag.
  Preserve unrelated Git settings; remove or restore only connector-owned helper
  values, including any reset/Gist entries. Recheck native auth and helper state;
  uncertain cleanup is Partial. Keep checkouts and Habitat sessions. GitHub-side
  revocation is separate.

### Provider-free checks

Extend the existing nativegh, gateway forge-route, daemon repo/clone and
`NewWorkspacePage` fixtures. Cover two sessions/UIDs, wrong-owner and guest/agent
refusals, cancellation/expiry/restart, existing and ambiguous logins, account
changes between list and clone, clone holds, partial helper/cleanup, and
unchanged local sessions and legacy GitHub sign-in. Assert no token or raw CLI
output in UI, events or logs. Use the pinned binaries with a loopback-only device,
API and private Git fixture to check list/lookup, helper-only clone, storage
isolation and local logout without deleting the checkout. The recorded loopback
pass qualified native commands only, not the Habitat connector.

### Live native acceptance — accepted

The maintainer accepted the [December 9 native CLI check](live-acceptance.md)
as sufficient for the first slice without repeating it on the live service.
It is not a Habitat connector test. Verify the browser and daemon flow with
provider-free tests before landing the complete connector.

## Comments

### 2026-12-09T04:09:37Z · @implementation-worker

Same-UID terminal mutations are handled best effort: refuse ambiguity at preflight, abort detectable changes, and do not roll back an unowned login. The packaged CLI does not offer an atomic preflight-state comparison. The unfinished implementation checkpoint and remaining checks are recorded in result.md.

### 2026-12-09T05:45:44Z · @worker

Part 3 uses the existing New Workspace picker and a transfer-only Git helper. Native account changes invalidate the selection; no persistent Git helper is installed.

### 2026-12-09T06:06:57Z · @verification-worker

Part 3 verification: the whole daemon package passed with the race detector in 865.544 seconds, resolving the earlier 650-second cutoff without a verdict. The focused web checks also passed (2,470 tests). The reviewed implementation and browser fixtures are unchanged; the prior focused browser, nativegh, gateway and contract results still apply.

## Resolution

### 2026-12-24T03:20:30Z · @audit

78bfc959e and 3782917db connect and disconnect native GitHub after local passkey sign-in and bind repository selection to HTTPS clone. 4c53b4136 records full daemon verification.
