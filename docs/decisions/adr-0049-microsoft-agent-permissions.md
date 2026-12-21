# ADR 0049: One Microsoft app per organisation, personal limits at the Graph call

**Status:** Accepted 2026-12-21, on the condition that agents cannot read the Microsoft credentials (the person's companion holds them outside the agent account); implementation must prove that before consolidating apps. **Date:** 2026-12-16. **Decider:** Jari Mustonen.
Implementation: `m365-agent-permissions`.

## Decision

A person can let their agent read mail, save a new workbook in SharePoint
and do nothing in Teams. Changing that choice needs neither an administrator
nor a new sign-in. **The person’s secrets companion holds the Microsoft login
and makes the calls.** The agent can request operations, never borrow the
login. Do not consolidate the apps on the old execution path, even temporarily.

This would change the Microsoft exception in [ADR 0044](adr-0044-keys-behind-one-iron-proxy.md)
and the folder pin’s credential owner (ADR 0048).
Keep the [linked-device boundary](adr-0043-linked-messaging-devices.md), not
the general proxy infrastructure retired with ADR 0042. Leave iron, other
providers and ordinary network access alone.

## One grant, two decisions

The operator configures one effective **confidential web client** per target
organisation. Keep the shared multi-tenant registration with an explicit list
of tenant GUIDs; a local single-tenant registration takes precedence for its
own tenant. Never combine grants or fall through on failure. The publisher’s
tenant is not implicitly allowed. Each target tenant’s administrator gives
[tenant-wide consent](https://learn.microsoft.com/en-us/entra/identity-platform/v2-admin-consent)
once for the released set. No app-only Graph permissions, user top-ups,
assignments or group-specific apps. The person signs in; Microsoft still
enforces their own access and tenant policy.

Request `openid profile offline_access` and Graph’s
[`.default`](https://learn.microsoft.com/en-us/entra/identity-platform/scopes-oidc).
The complete [delegated set](https://learn.microsoft.com/en-us/graph/permissions-reference)
for the proposed operations is:

- `User.Read` for account verification;
- `Files.ReadWrite.All` for document libraries and OneDrive, `Sites.Read.All`
  for [site discovery](https://learn.microsoft.com/en-us/graph/api/site-search?view=graph-rest-1.0).
  [File uploads](https://learn.microsoft.com/en-us/graph/api/driveitem-createuploadsession?view=graph-rest-1.0)
  do not justify retaining site-wide list writes (`Sites.ReadWrite.All`);
- `Mail.ReadWrite`, `Mail.Send`, `Calendars.ReadWrite`, `Contacts.ReadWrite`
  for the person’s mailbox, not shared mailbox grants;
- `Team.ReadBasic.All`, `Channel.ReadBasic.All`, `Chat.Read`,
  `ChannelMessage.Read.All`, `ChatMessage.Send`, `ChannelMessage.Send`.
  Channel message read alone rules out relying on user consent.

Ship only scopes needed by implemented features (the first test needs
`User.Read`, `Sites.Read.All` and `Files.Read.All` besides sign-in scopes;
replace file read with file write when uploads arrive). A new Graph scope
requires an updated manifest and renewed admin consent in each participating
tenant. A new bundle within the grant does not. In both cases new abilities
start off. Never infer consent from the redirect or installed app. Check the
actual MSAL result at sign-in and refresh; unavailable scopes disable the
corresponding operations. Report excess scopes to the operator, never route
new operations on their strength. Fail closed on unknown identity or grant.

Keep **Merkit** on the account card and **Nipuittain** in its dialog. Show
what Microsoft permits separately from what the agent may use, per connection.
Group switches under read, changes, and send/share. Require the corresponding
read switch for changes or sends; turning it off clears dependent choices.
Preserve explicit selections across upgrades for the same verified account;
never enable a new operation by silently enlarging an existing switch.

## The two routes into the companion

1. **Control:** only the authenticated gateway, directly over the existing
   kernel-peer-checked control socket. Settings in a trusted browser owns
   connect, disconnect, policy, pin selection and approvals. Check session,
   admission, origin, CSRF and ownership; derive the companion from the
   binding. Neither a home file, the daemon, an agent browser nor the local
   CLI can authorize a change. The root broker provisions identities and
   fences withdrawal and UID reuse; it never handles Microsoft credentials.
2. **Use:** the companion accepts only its recorded person’s kernel UID on
   the separate Unix use listener. Keep MCP discovery and the stdio relay as
   clients, not authorities. A shell, Pi, a scheduled job and a Taskfleet
   worker have exactly the same unguarded powers. Give them typed operations
   and opaque references, not an HTTP tunnel, arbitrary MCP method or a
   choice of executable, credentials, tenant authority or cache. A missing
   companion disables Microsoft, not login to Habitat.

Use [browser authorization code with PKCE](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-auth-code-flow),
an exact HTTPS gateway callback and no public-client, device-code or pasted
redirect path. An installation-wide grant should not be redeemable by any
program that knows the client ID. Bind expiring, single-use state to the
session, connection generation, target tenant and client; verify state before
handing the code directly to the companion. It holds the verifier and checks
nonce, issuer, audience and account. Keep callback data out of access logs,
referrers and the application page. Cancel pending flows on withdrawal.

The gateway holds the installation’s app certificate key, not user tokens.
For exchange and unattended refresh, a private Unix endpoint authenticates
the companion UID against the live binding and approved app configuration.
It constructs only a short-lived [client assertion](https://learn.microsoft.com/en-us/entra/identity-platform/certificate-credentials)
for that client and tenant token endpoint, never signs caller bytes. No
browser or person-UID route. This adds a gateway dependency at refresh and
operator certificate rotation, but avoids copying an installation key into
every companion. Overlap certificates during rotation; on failure pause.

Run a fixed, scrubbed [MSAL Node](https://learn.microsoft.com/en-us/entra/msal/javascript/node/configuration)
adapter in the companion. One private cache and one serialized writer per
connection, including silent refresh, status and transfers. Persist rotation
atomically before use; mark exchanges in progress durably and require fresh
sign-in after uncertain persistence or interaction required. Keep keys, cache,
policy and generations outside homes in companion-only state. Exclude secrets
from ordinary backups, dumps, logs, arguments, environment and diagnostics.
No credential import, export or second native MCP cache.

Recheck operator configuration at each exchange and dispatch. Use only the
target GUID authority and Graph resource: [refresh tokens](https://learn.microsoft.com/en-us/entra/identity-platform/refresh-tokens)
are not tenant-bound. Pin client, target tenant, MSAL home account and
tenant-local object ID verified against `/me`. Keep the address plus tenant
selector as a label. A guest without a mailbox retains files; probe mailbox
availability without returning mail, and distinguish transient failure from
absence. Removing a tenant stops work without deleting local files. Never
follow the identity to another tenant or silently rebind on app change.

## Authorize the effect, not the tool name

The companion constructs each request to `https://graph.microsoft.com/v1.0`
from a closed table of operation, method, path template, typed IDs, permitted
query and body fields, response projection, scopes, switches and approval.
Check all of them immediately before dispatch, including retries, subcalls and
pages. No raw targets, ambiguous encodings, method overrides, arbitrary OData
expansion, beta, [JSON batches](https://learn.microsoft.com/en-us/graph/json-batching)
(each inner request has its own effect), SharePoint REST or other audiences.
Unsupported operations stay unavailable, even if the native tool offers them.

| Request or effect | Required personal permission |
|---|---|
| `GET /me/messages` and mail attachments | Mail read. An attached cloud reference needs files read to follow; do not recursively expand other resource types. |
| `POST /me/messages` | Drafts: construct a new, unsent message from allowed fields. No general mailbox write, rules, arbitrary headers or updates by ID. |
| `POST /me/sendMail`, [draft send](https://learn.microsoft.com/en-us/graph/api/message-send?view=graph-rest-1.0), reply, reply-all, forward | Mail send and approval, including recipients and attachments. Never send a mutable draft by ID alone. |
| `GET /me/events`, `GET /me/contacts` | Separate calendar and contacts read; separate changes switches for writes. Only private appointments without attendees under ordinary calendar changes. |
| Meeting creation, updates, cancellations or responses that may notify | Calendar changes plus calendar invitations and approval, even with mail send off. [Attendees trigger mail](https://learn.microsoft.com/en-us/graph/api/user-post-events?view=graph-rest-1.0); an omitted attendee field does not prove an existing event is private. |
| `POST /search/query`, site and drive navigation, content and delta | Files read for file discovery with `driveItem` results only. Build one resource-specific search at a time; mail and Teams searches require their own read. |
| File creation and upload | Files write, not sharing. Deny moves and copies across audiences unless separately classified and approved. |
| `invite`, [createLink](https://learn.microsoft.com/en-us/graph/api/driveitem-createlink?view=graph-rest-1.0), permission changes | Separate sharing switch and approval for target, audience and role. Deliver a resulting sharing link to the person only. No implicit link redemption on read. |
| Chat/channel discovery and messages | Teams read; posting to an existing chat, channel or reply thread needs Teams send and approval. A linked file still needs files read. |
| Any deletion | Corresponding change permission and explicit approval. Draft creation alone never enables deletion. |

For guarded actions, the use route can at most propose. A worker gets a
refusal, not an approval channel. The owner must open the action in an
existing browser conversation and explicitly submit it through control.
Render the companion’s immutable preview in trusted UI, never agent-supplied
confirmation text. Bind one expiring approval to owner, session, conversation,
connection and policy generations, exact operation, destination, version,
body and frozen attachment bytes. Consume before one dispatch. If the gateway
cannot independently establish ownership, or a changing resource cannot be
bound at execution, refuse. Prefer sending a reviewed snapshot over a draft
ID. No automatic replay after a lost reply. Same-UID callers can imitate a
proposal, not the browser decision; process labels prove nothing.

Serialize policy changes with dispatch. Invalidate pending work, handles and
approvals, cancel streams and drain old work before acknowledging a reduction,
disconnect or withdrawal. Disconnect destroys local login state. A request
already accepted by Microsoft cannot be recalled; report uncertain outcomes.

## Files cross as bytes

The daemon opens local files under the person’s UID; the companion never
traverses a home. Stream bounded bytes and return verified receipts, not
[download redirects](https://learn.microsoft.com/en-us/graph/api/driveitem-get-content?view=graph-rest-1.0)
or upload session URLs. Both are capabilities. Keep them private even in
nested metadata, thumbnails, errors and logs by returning only typed fields.
Validate provider-issued HTTPS transfer destinations against approved storage
origins and public addresses at each hop; never forward Graph authorization.
Keep paging and delta links inside the companion, validating origin and route.
Bind opaque handles to account, generation, operation, item and expiry.
Recheck access per chunk and at commit. Abort on revocation; reconcile lost
final replies by read-back before retrying.

Keep the [folder pin’s journal, quota and conflict rules](../../internal/AGENTS.md). Move cloud calls,
remote pin binding and cursor custody to the companion. The daemon resumes
with the browser closed under the same checks; pinning needs files read and
write. Pause on loss of either, including during stop. Preserve pending edits;
no last privileged sync, automatic replacement or cloud deletion. A pin is
not a site restriction. Anything written to an already shared folder can be
seen by its readers even with sharing off.

## Cutover and limits

Inventory old connections, sync roots, outstanding edits and credentials by
app and tenant. Register a **new** client, never broaden an old public client.
Before switching, stop old MCP, sign-in, pin and rclone jobs and fence restart.
Recover unsynced work separately. Remove managed MSAL caches and keys, staging
copies and rclone grants. Have each administrator [revoke old admin and user
grants](https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/manage-application-permissions)
and disable old enterprise apps; retire shared registrations only after all
tenants migrate. Coordinate session revocation before reconnect where needed.
Verify old refresh fails and existing access and transfer capabilities have
expired or been invalidated. Until then report the exposure, including backup
copies, and do not claim a protected cutover. Failure leaves the route stopped.

Everyone signs in again. Offer previous choices capped by the old verified
grant for review, never trust home state as authorization. Start off until
confirmed; resume pins only after identity and destination reconfirmation.
No automatic fallback or parallel legacy writer. Update the operator guide,
setup wizard, CLI and agent instructions together with the switch.

This limits use of **this connection**, not the human, root, a compromised
trusted browser, gateway or companion (including its same-UID adapters).
It cannot erase downloaded data, detect secrets embedded in user content,
prevent disclosure through allowed operations or constrain independent logins,
other credentials or browser sessions available to the agent.

## Why not the alternatives?

- [Four apps](../operations.md#microsoft-account-levels) give real independent
  consent ceilings. They also require reconnects and cannot express arbitrary
  combinations. Per-user Entra grants would replace that cost with individual
  grant and revocation administration. Neither fits the chosen operating model.
- [Tool filtering](../../internal/daemon/integrations/microsoft_linux.go) and
  the [worker guard](../../internal/msmcp/mux_linux.go) help avoid mistakes.
  With the [native cache](../../runtime/profiles/integrations/microsoft-native.mjs)
  and key under the same UID, another program need not use either check.
- [Iron](../../internal/ironproxy/ironproxy_linux.go) substitutes a static key.
  Even a rotating header would not decide what an event body does or contain
  response capabilities. Moving all tokens to the gateway concentrates every
  person’s data there; the root broker needs no network authority. Reuse the
  [companion](../../internal/secrets/companion_linux.go) rather than add another
  service. Moving the native MCP server unchanged would still leave its
  tool implementations responsible for filtering every request and response.
- [Sites.Selected](https://learn.microsoft.com/en-us/graph/permissions-selected-overview)
  is a separate future deployment choice: grant individual sites and remove
  overlapping broad site and file scopes, then qualify discovery, direct IDs,
  search and Teams links. Adding it alongside broad grants does not narrow them.

## Slices to try after approval

Estimates in person-days, excluding time waiting for tenant administrators.
Keep partial builds opt-in on clean test tenants until migration is proven.

1. **8–15:** Sign in, turn files read on in Merkit/Nipuittain, list a test
   library, switch off and repeat from a shell. Prove denial across restart,
   two Unix users, cache rotation and disconnect. No home credentials.
2. **3–6:** Search and fetch a file; inspect nested responses and failed
   redirects for capability leaks. Cancel a download mid-stream.
3. **4–7:** Upload a new file without sharing. Test collisions, lost replies
   and revocation before the last chunk on both drive types.
4. **3–6 per service:** Add mail read and drafts, calendar, contacts and Teams
   reads independently. Test mixed searches, attachments and off-by-default
   upgrades with the same grant.
5. **5–9 for first send, 2–5 per further action family:** Approve one mail,
   then Teams posts, invitations, sharing and deletes. Try a worker, changed
   bytes, expired approval, duplicate submit and interrupted dispatch.
6. **5–9:** Resume a pin after reboot, then withdraw write mid-pass. Recover
   local edits without a second writer. Keep ADR 0048’s replacement proof.
7. **6–12:** Rehearse cutover and interrupted upgrade with two tenants,
   same address, mailbox-less guest, old grants and sync. Remove one tenant
   and prove the other still works. Only then retire the level selector.
