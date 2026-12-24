---
created: 2026-12-11
updated: 2026-12-24
type: feature
reporter: jari
status: open
priority: normal
provenance: chat
source_ref: chat:open-habitat-dev/2026-12-11/slack
preparation: pending
lane: slack
---

# Slack integration: the agent reads the person's Slack and posts in their name

## Description

A customer installation asked for a Slack integration. The organisation works in Slack the way others work in Teams, and its people expect their agent to reach it.

The most likely meaning, by analogy with `m365-teams-messages`: the agent can read the person's Slack channels and direct messages and, when the person asks in a conversation, post as them. Slack's user-token OAuth app would be the route, connected from Settings like the other integrations.

Open before scheduling:
- Read and post from the agent (above), or talk to the Habitat agent from inside Slack, or both.
- Whether the workspace allows a third-party Slack app, and who installs it (workspace admin approval).
- Where the user token is kept, which follows the credential-isolation decision that is open at the moment.

## Decisions

### 2026-12-11T09:14:51Z · @jari

11.12.: the agent reads the person's Slack (channels, DMs) and posts in their name when asked in a conversation, like m365-teams-messages. Not talking to the Habitat agent from inside Slack. Next action: investigation (Slack app type and scopes, workspace admin approval, token storage, tool surface by analogy with Teams), result in the issue; implementation needs its own agreement.

### 2026-12-12T09:12:01Z · @jari

(via conductor) 12.12.2026 triage: accepted for implementation; the first part (spike on the lab workspace) starts once the maintainer has changed the Slack workspace settings, so preparation stays pending until then.

### 2026-12-15T08:20:41Z · @maintainer

Start implementation now without waiting for the remaining live MCP spike. Use the verified Web API route where needed. First deliver operator configuration and connection/grant handling, then the read tools, guarded posting and settings experience. No real workspace changes or live posts.

### 2026-12-15T09:05:16Z · @maintainer

Do not extend the per-person secrets companion to Slack. Use the common iron-proxy and sentinel-token direction instead. Check the actual Microsoft OAuth path and qualify what the pinned proxy supports for the app secret and delegated user token separately. The earlier companion recommendation is declined. No plaintext fallback.

### 2026-12-15T15:22:01Z · @jari

15.12.2026 (via conductor): simpler credential route chosen. No OAuth authorization-code flow and no new gateway lifecycle for now. The person pastes the Slack app's User OAuth Token (shown on the app's OAuth & Permissions page after installing it to the workspace) into Habitat settings, like a model or search API key. Habitat stores it as a static iron-proxy key per person and workspace; the agent only gets a sentinel. Read-only user scopes (SlackReadScopes) only; no posting in this step. Removing the connection removes the key from Habitat; revoking at Slack is manual and the UI says so. The existing app-registration validation and manifest are reused. The OAuth flow can be added later if other users need one-click connect.

## Investigation

Result, recommendation, sources and a proposed cut into issues: [result.md](result.md).

## Backend handoff: validated app registrations, not yet enabled

- `internal/integrationapps/slack.go`: `ReadSlackApps` validates bytes supplied
  by the future credential holder, never reads a file, and rejects the whole
  map when any entry is invalid. Keys are Slack workspace IDs (`T…`, not
  Enterprise organization IDs). Each value has exactly `label`, `client_id`,
  `client_secret`, and `redirect_uri`. Client IDs cannot be reused across
  entries. `{}` configures no workspaces. `SlackReadScopes()` is the exact
  read-only user scope ceiling; `SlackApp.ClientSecret()` is for exchange
  code only. Neither `/opt/open-habitat/integrations.json` nor the operator
  browser form has a Slack field.
- `docs/slack-app-manifest.json` and the **Slack app manifest** section of
  `docs/operations.md`: vendor setup template for one internal app per
  workspace. It includes the MCP switch, disables token rotation and has
  only read user scopes. The proposed callback is static HTTPS on an
  installation-controlled origin, without query logging or forwarding.
  Nothing has been deployed or changed in Slack.

### Credential authority decision needed before production wiring

Do not put a shared app secret on the mapped daemon UID, even via
systemd credentials. `LoadCredential=` gives the unit's UID readable
plaintext, including to child processes in the unit; removing the environment
variable that points to the directory is not an isolation boundary. Putting
only the assigned workspace's app in each daemon limits what one UID receives
but still exposes that workspace's app secret to code run by any assigned
person, including agent tools. A `0600` file in the home has the same problem.
See [systemd.exec](https://www.freedesktop.org/software/systemd/man/latest/systemd.exec.html#Credentials).

Recommend evaluating an explicit Slack adapter in the existing isolated
`internal/secrets` companion (`systemd/open-habitat-secrets@.service`), not
adding Slack exchange authority to the gateway or distributing the secret to
mapped UIDs. Give each companion only the workspace registrations that the
operator assigned to that person. Keep authorization, exchange and revoke on
its gateway-authenticated control side; keep the secret and delegated token
inside the separate UID. Any later use socket should allow only typed,
workspace-bound operations and must never return credentials. This would
extend the companion beyond messaging and depart from the earlier plan for
home-stored OAuth tokens. It needs an explicit authority decision before
changing peer rules, service credentials, or contracts. If home-stored grants
are retained instead, decide separately which isolated component can exchange
and hand off a delegated user token without ever exposing the app secret.

### Next slice: synthetic grant lifecycle

Implement the grant core against injected registrations from `ReadSlackApps`
and a synthetic Slack HTTP transport, without a production loader or new
listener while the authority is undecided. No registration means no attempt.
Use a matched Slack authorize/exchange pair; for the Web API route, the
[standard v2 flow](https://docs.slack.dev/authentication/installing-with-oauth/)
uses `/oauth/v2/authorize` with `user_scope` and `/api/oauth.v2.access` with
the confidential client credential and exact redirect URI. Parse only the
`authed_user` grant, not any bot token. Keep the upstream origin fixed and
never follow redirects on a credential-bearing request. The prior MCP spike
verified API operations, not the browser OAuth round trip.

Bind one short-lived, single-use state to the initiating browser session,
its mapped person and selected configured workspace. Parse the pasted URL
against the exact HTTPS callback, including on an OAuth denial; refuse
ambiguous `code`/`state` parameters before any exchange. Read the observed
scopes from `auth.test`'s `x-oauth-scopes` header. Verify the workspace and Slack
user match across exchange and probe, retain the Slack user ID with the grant,
and do not replace it on reconnect with a different user. Refuse bot,
organization-wide, rotated grants and scopes outside `SlackReadScopes()`;
missing scopes must not imply read access. Retain the credential only after
all binding checks, and return no token or raw upstream response. Model
revoked/expired, authorization refusal, incomplete grant and transient
failure separately; disconnect must confirm `auth.revoke` (or an already
invalid grant) before forgetting the credential, with a retryable failure if
revocation is unconfirmed. Exercise these cases using synthetic Slack.

Once an authority is approved, inspect `internal/daemon/integrations/relay_linux.go`
and `handler_linux.go` before wiring the browser session lease. The shared
pasted-redirect path and `contracts/v1/integration-login.schema.json` currently
admit HTTP loopback only; do not broaden them for existing providers. Add a
Slack-specific HTTPS path with precise origin/path checks and generate any
contract changes from `contracts/v1`. Keep agent tools, posting/`chat:write`,
Settings and Explain cards for their respective slices.

## Comments

### 2026-12-15T08:48:26Z · @implementation

The in-memory `internal/slackgrant` core now exercises the standard v2 user-grant flow with validated registrations and a synthetic transport. Focused Go and race checks pass for both grant and registration packages. The synthetic journeys cover exact callback and session/person/workspace binding, state replay and expiry, token type and scope refusals, same-user reconnect, and lost or ambiguous revocation responses. The OpenAI review caught an ambiguous `invalid_auth` status; both probe and revoke now keep it separate from confirmed invalidation.

Once the authority is approved, supply this core with person-assigned registrations and a live authenticated browser-session lease. Keep the pasted HTTPS callback Slack-specific; the existing loopback relay is unchanged. The live OAuth round trip and production credential isolation were not tested. No loader, listener, storage, or UI was added.

### 2026-12-24T03:20:31Z · @audit

cf401ee3d and c84a58fd7 deliver pasted read-only Slack tokens through iron and Settings. Verify selected workspace reads and removal with consent. Guarded posting as the person remains outside the read-only slice; confirm its grant and confirmation flow before enabling writes.
