# GitHub after local sign-in: production proposal

Status: native GitHub sign-in direction accepted; see the decision in `item.md`. GitHub sets repository permissions, with no separate Habitat allowlist. Runtime verification and implementation details remain open.
Prepared 2026-12-05 against repository commit `503698550` and the official sources
below. No credentials were inspected, created or changed; no prototype was built.

## Recommendation

Add **Connect GitHub** to Settings → Code hosts on local-sign-in installations.
Have the person's daemon run **GitHub CLI's own browser/device authorization**,
with HTTPS Git access. `gh` owns authorization and credential persistence;
Habitat relays the consent URL and one-time code, then observes the result.
Do not add a Habitat OAuth application, gateway callback, credential store or
refresh service. The person continues signing in to Habitat exactly as before.

This is the smallest native end-to-end route. GitHub CLI's baseline authorization is broader than cloning a selected repository; that is expected. The picker chooses what to work on, not what the GitHub authorization permits.
A selected-repository GitHub App would offer finer permissions [O4], but adds
app installation and credential lifecycle work absent from this slice. A PAT
form like Gitea/GitLab avoids a site OAuth app too, but adds manual secret
creation/pasting and fine-grained PAT compatibility work; gh's own manual warns
about resource-specific behavior and recommends environment injection for that
case [O1]. Neither alternative is part of this proposal.

## Why a button alone cannot fix this

The existing paths establish both the reusable pieces and the boundary change:

| Evidence in this checkout | Consequence |
| --- | --- |
| `internal/gateway/auth.go`, `routes` and the local-source registration guard | Local sites deliberately have no `/auth/github/start` or callback. Do not send Connect there or change `gateway.sign_in`. |
| `internal/nativegh/native.go`, `New`, `identity`, `Disconnect` | A local subject produces `noGitHub`; current ownership means GitHub numeric ID equals Habitat's broker subject. It cannot represent a separate code-host account. |
| `internal/daemon/snapshot_linux.go`, local-subject branch; `web/src/app/CodeHostSettings.tsx`, `githubSignIn` | Both observation and presentation currently suppress the local person's GitHub connection. |
| `internal/daemon/github_repos_linux.go`, `boundGitHubUser`; `github_jobs_linux.go`, `resolveGitHub` | Listing and cloning compare `/user.id` with the broker subject independently. Updating status alone still leaves repositories unusable. |
| `internal/daemon/integrations/gitea_linux.go` and `gitlab_linux.go`, connect/check/repair/disconnect and repository handlers | Code-host accounts already belong to native tools, not Habitat login. API readiness and Git-helper readiness can fail separately; replacement/disconnect cannot race clone holds. |
| `internal/daemon/integrations/relay_linux.go`, `attempt` and `LoginView` | Existing session-owned attempts already relay authorization URLs/device codes without relaying credentials. Reuse this lifecycle rather than expose arbitrary CLI output. |
| `internal/daemon/github_publish_linux.go` | Publishing also assumes the broker subject is GitHub. It must remain explicitly unavailable for local users in the first slice, not accidentally become enabled by a green connection badge. |

## Authorization and authority

For a **local** person, the sole active native `github.com` login is the code-host
account; it is not a new Habitat identity. The authenticated gateway routes to
the already-bound daemon. Only that daemon authorizes the attempt and runs `gh`
as its own UID. No browser field can select a UID, home, subject or daemon.
The gateway and provisioning broker gain no GitHub authority.

Introduce an explicit code-host identity policy for local users rather than
removing the legacy subject comparisons everywhere. Derive account observation
from native gh state plus GitHub `/user`; do not maintain a second connection
registry. Display the account before repository selection. Bind each repository
operation/clone job to the observed numeric GitHub ID and native-state generation;
reobserve before acting and refuse a changed account. Native account switching
outside Habitat remains possible, but must invalidate old selections/jobs rather
than redirect them to another account. Reject ambiguous/multiple-account state
in this first slice; never overwrite it to make Connect succeed.

If gh already has one usable login, show **Use existing GitHub connection** with
its verified account, rather than automatically replacing it or starting OAuth.
A failed identity probe is unknown, not permission to overwrite. Native state is
the continuing authority; this confirmation is not a new persistent account link.

**Existing GitHub-sign-in sites retain their current identity-bound handoff,
reconnect, workflow-permission and login behavior.** No migration or automatic
conversion to the new flow. `internal/AGENTS.md` currently forbids adopting a
local person's gh login; approval must explicitly authorize the narrow local
code-host exception and update that rule with the implementation. Login,
admission, passkeys, site defaults and recovery stay outside it.

## Permissions and prerequisites

**Minimum for this chosen native flow:** request gh's baseline `repo`, `read:org`
and `gist`, with no additional scopes. The documented native refresh flow does
not allow removing this baseline [O2]; current upstream authorization code
requests it [O3]. `repo` is broad read/write access, not read-only cloning or
access limited to the workspace the person picks [O4]. `gist` is gh overhead,
not a Habitat requirement. Say this before consent, including that agents using
this Unix account can exercise the grant. Repository selection narrows what is
cloned, not what the credential authorizes.

Use non-interactive web authorization with HTTPS, not the interactive Git-helper
prompt that can add scopes [O3]. Do not request `workflow`, SSH-key management,
repository deletion or organisation administration. Workflow editing is not
part of this first slice; existing grants may already be broader, so show
observed scopes rather than claiming they were reduced. Missing scope headers
mean unknown permissions, not read-only access. Branch protection and repository
rights still decide actual writes.

**Person:** already signed in to Habitat; a GitHub account with verified email
[O5] and access to the wanted repository; ability to finish GitHub authentication/2FA and any required
organisation SAML session. GitHub documents active SAML-session requirements
[O5]. Do not generically instruct people to request OAuth-app approval from an
organisation owner: GitHub CLI is a privileged GitHub-owned app exempt from the
ordinary OAuth-app restriction [O6]. A denied repository is not proof of missing
membership or of a broken Habitat login.

**Operator:** a supported runtime with `gh` and `git`, writable private native
configuration for the mapped user, a qualified credential-storage path, and
outbound HTTPS to GitHub's authorization/API/Git services. `gh` is already in
`runtime/core/ubuntu-packages.json` (its recorded baseline is 2.45.0, not today's
upstream CLI). No OAuth client ID/secret, callback DNS,
GitHub App installation, sign-in-source change or reinstallation is required.
Missing tools/storage/network should identify the prerequisite and who can fix
it; never redirect to server setup. gh can fall back from keyring to plaintext
storage [O1], so qualification must prove safe ownership/modes and report the
actual storage state, not promise that every server has a working keyring.

## Guided path and disconnect

1. **Code hosts → GitHub → Connect.** Explain native access and permissions,
   check prerequisites and existing state, then start one session-owned attempt.
2. **Authorize on GitHub.** Show only the recognized HTTPS verification address
   and one-time code. The person completes consent in their own browser; Habitat
   neither asks for a password nor receives a pasted token. Cancellation, expiry
   and daemon restart end the attempt; a new attempt must not consume old consent.
3. **Verify connection.** Observe the native account, credential storage, API
   access and Git helper separately. Account mismatch, ambiguous state or unknown
   CLI output fails closed. Partial helper setup offers Repair, not Connected.
4. **Choose a repository.** Open the existing new-workspace picker, list/lookup
   with this account, select one repository and use the existing clone job.
   Show unavailable/retry guidance for access or network errors, including the
   case where consent succeeded but the desired repository is not visible.
5. **Open workspace.** Files and native Git are usable. Commit identity remains
   a separate concern: do not infer an email or rewrite global Git identity from
   the Habitat account. Browser publish and automatic default imports are deferred.

**Disconnect is local removal, not Habitat logout or remote grant revocation.**
Require explicit confirmation and fresh Habitat authentication using the existing
local passkey assertion machinery with a disconnect-specific purpose, not GitHub
sign-in. Freshness is a gateway assertion, never a browser-supplied boolean;
this adds no credential authority to the gateway. Remove only the confirmed native
account and owned helper configuration; refuse while a Habitat clone holds it.
Clones, files, conversations, passkeys and Habitat sessions remain. Native gh
and Git in this Unix account lose this credential too; other helpers, SSH keys
or already-running processes may still have access. Offer GitHub-side grant
revocation as a separate user action with its potentially wider effect.

Do not copy the existing logout command blindly: current upstream gh documents
remote revocation by default and `--no-revoke` for local-only removal [O7], while
`nativegh.cleanup` here invokes logout without that flag. Qualify the actual
supported runtime versions and select/test the local-only behavior; do not
assume current online flags exist in the installed Ubuntu package. Uncertain
cleanup is Partial, never a successful disconnect. Reconnecting later does not
change Habitat identity.

## Smallest rollout and proof

Deliver one complete slice after approval: **local sign-in → native Connect →
list/lookup → clone → workspace → local Disconnect → Habitat still signed in**,
for one account on github.com. No Enterprise hosts, multi-account switching UI,
PAT entry, workflow elevation, publishing, site-default imports or login migration.

Start wire work in `contracts/v1/`: represent local code-host readiness and
attempt results independently of sign-in source, reuse integration attempt
shapes where they fit, regenerate both clients, then wire the Code hosts card
and picker. Update Finnish/English copy and Explain cards in the same slice.
Keep legacy GitHub identity policy covered by regression tests. Rollback removes
the new UI/routes without deleting native credentials or workspaces; local
Habitat login remains usable throughout.

Before release, prove with synthetic users and the qualified native gh version:

- local login/session/broker identity unchanged across connect, cancellation,
  expiry, disconnect and reconnect; legacy GitHub sign-in/handoff still works;
- one user's attempt/code/results cannot be read, finished or cancelled by
  another user/session; guest and agent routes cannot acquire browser ownership;
- existing/ambiguous native accounts survive refusals; account switching between
  list and clone is rejected; concurrent connect/disconnect and clone holds agree;
- cancellation or restart around native persistence reobserves state, never
  blindly repeats authorization or deletes unrelated credentials;
- private-repository listing and HTTPS clone work; access denial, missing helper,
  revoked grant, rate limit, locked keyring and network failure are distinguished;
- disconnect leaves files and Habitat access intact and makes the removed
  credential unavailable to the helper, without remote revocation;
- no token or raw secret-bearing subprocess output reaches UI, events or logs.

The supported gh package also needs lifecycle qualification, not only a mocked
CLI transcript. Current documentation describes gh-owned expiring credentials
[O2], and GitHub announces expiring-only user tokens for newly registered apps
from January 5, 2027 [O8]. Leave any refresh lifecycle inside gh; the existing
Habitat-app handoff's non-expiring-token rule is not a reason to build a new
Habitat refresher. Qualify what the shipped version supports before enabling
this connector. This preparation performed source/document checks only, not a
live authorization, clone, disconnect or browser acceptance test.

## Official sources

Checked 2026-12-05. These are moving upstream documents, not claims about the
version installed on a particular Habitat server.

- [O1] GitHub CLI, auth login: `https://cli.github.com/manual/gh_auth_login`
- [O2] GitHub CLI, auth refresh: `https://cli.github.com/manual/gh_auth_refresh`
- [O3] GitHub CLI source, baseline scopes and interactive extra-scope path:
  `https://github.com/cli/cli/blob/trunk/internal/authflow/flow.go` and
  `https://github.com/cli/cli/blob/trunk/pkg/cmd/auth/shared/login_flow.go`
- [O4] GitHub, OAuth scopes and app comparison:
  `https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/scopes-for-oauth-apps`
  and `https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/differences-between-github-apps-and-oauth-apps`
- [O5] GitHub, authorizing OAuth apps (user-side SAML requirements):
  `https://docs.github.com/en/apps/oauth-apps/using-oauth-apps/authorizing-oauth-apps`
- [O6] GitHub, privileged OAuth apps:
  `https://docs.github.com/en/apps/oauth-apps/using-oauth-apps/privileged-oauth-apps`
- [O7] GitHub CLI, auth logout: `https://cli.github.com/manual/gh_auth_logout`
- [O8] GitHub, OAuth authorization flows and expiring tokens:
  `https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps`
