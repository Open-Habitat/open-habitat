# Investigation: Slack read and post as the person

Scope fixed by the 11 Dec 2026 decision in `item.md`: the person's agent reads
their Slack channels and DMs and posts in their name when asked in a
conversation, like `m365-teams-messages`. Talking to the agent from inside
Slack is out. No product code was changed. Slack facts below were read from
Slack's developer documentation on 11 Dec 2026; where a fact could not be
confirmed it says so.

## Recommendation in one paragraph

Use **Slack's own hosted MCP server** (`https://mcp.slack.com/mcp`) with a
**user token (`xoxp-`) that Habitat obtains itself** through the OAuth flow of
a Slack app that **each customer organisation creates in its own workspace**
(an "internal" app, from a manifest Habitat provides), not one app that the
operator registers for everybody as with Microsoft and Google. The reason for
the deviation is a Slack rule, not taste: only Marketplace and internal apps
may use the Slack MCP server, and a single operator-registered app installed in
many customers' workspaces is an unlisted distributed app, which can not use
it and has its channel-history reads cut to 1 request per minute and 15
messages. Posting is guarded with the same approval pattern as Microsoft's
send. A first slice should start with a spike on a real developer workspace,
because three assumptions (below) can not be settled from documentation.

## 1. The route

| Route | Fits Habitat? | Verdict |
| --- | --- | --- |
| Slack's hosted MCP server, user token | Official, maintained by Slack, user-token only (searches return what the person can see, messages post under their name). Needs a registered app with a fixed client id and secret. **No Dynamic Client Registration and no SSE.** | **Recommended** |
| Community stdio server, e.g. [korotovsky/slack-mcp-server](https://github.com/korotovsky/slack-mcp-server) (MIT, not official) | Runs locally, accepts `xoxp` OAuth tokens, posting off by default. Its "stealth" mode uses browser session tokens (`xoxc`/`xoxd`) that bypass app installation and admin approval. We must not use that mode: it is a credential lifted from a person's browser session and evades the workspace's own approval control. Another pin to maintain and track. | Fallback only if Slack's server proves unusable; then `xoxp` mode only |
| Our own Web API tools | Duplicates what Slack's server does, with the rate limits to learn. The project rule against parallel implementations argues against. | No |
| Bot token, "Slack app in a channel" | Sees only channels it was invited to, can not post as the person. Wrong for the decision. | No |

Why Slack's server over a community one: it is the one Slack documents, audits
(MCP activity appears in Slack audit logs) and gates through the standard app
approval; its tool names and scopes are published. The Teams design chose the
vendor-maintained tool set for the same reasons.

**Consequence for how the token gets into the agent.** Habitat's remote-MCP
providers today (Atlassian, Trello, IPRally in
`internal/daemon/integrations/remote_mcp_linux.go`) are signed in by Pi's own
MCP OAuth, which relies on server metadata plus dynamic registration (the
test fixture in `pi_oauth_runtime_linux_test.go` serves a
`registration_endpoint`). Slack offers neither, so that path does not apply
as is. The nearer analogue is Dropbox and Google: Habitat runs the
authorization-code exchange itself with the operator's configured
`client_id`/`client_secret` (`dropbox_linux.go`, `google_linux.go`), via the
pasted-redirect login kind, and keeps the token in the person's home. This also
satisfies ADR 0044: OAuth tokens are not behind iron for now and stay where
today's integrations keep theirs. The Slack token would sit in a `0600` file
in the person's home under the integration's own directory, like Microsoft's
`.token-cache.json`, never in the model's environment or an argument.

## 2. What must happen on the Slack side

1. **App creation: the organisation, not the operator.** Habitat gives the
   workspace owner or an admin a ready **app manifest** (Settings shows it,
   `docs/operations.md` documents it) so creating the app is "Create from
   manifest" with the scopes and redirect URL filled in. The app stays
   *non-distributed* ("internal customer-built"); Slack refuses to install it
   in any other workspace (`invalid_team_for_non_distributed_app`). The
   organisation hands the operator the client id and secret (a field of the
   operator file, `/opt/open-habitat/integrations.json`, one entry per
   workspace, like the Microsoft tenant list `Tenants`). The person never sees
   the secret.
2. **Approval.** Slack's admin controls decide whether members may install
   apps and whether an app needs approval first; the Slack MCP docs say
   workspace admins can approve and manage MCP client integrations through the
   standard approval process. This is the equivalent of Microsoft's
   administrator consent: Settings must show a clear "waiting for your Slack
   admin" state, like the Atlassian card, and give the person a short message
   to forward.
3. **The person** then connects from Settings: Slack's consent page lists the
   scopes (`user_scope`), the person approves, Habitat completes the exchange.
4. **Redirect URL must be HTTPS** (Slack: `redirect_uri` "must use HTTPS",
   exact match, [OAuth docs](https://docs.slack.dev/authentication/installing-with-oauth/)).
   Habitat's Google and Dropbox logins paste a `http://localhost` redirect,
   which Slack does not allow. Options: an `https://localhost` style redirect
   whose address the person copies back from the browser's failed page
   (unverified that Slack accepts it), or a fixed static page on the
   installation's own origin that only shows the code and carries no authority
   (the gateway does not receive the code, so no authority moves). The spike
   must settle which.

### Scopes (user token, `user_scope`)

From Slack's [MCP overview](https://docs.slack.dev/ai/slack-mcp-server/) and
[`assistant.search.context`](https://docs.slack.dev/reference/methods/assistant.search.context/):

| Level | Scopes | What they allow |
| --- | --- | --- |
| Read | `search:read.public`, `search:read.private`, `search:read.im`, `search:read.mpim`, `search:read.users`; `channels:history`, `groups:history`, `im:history`, `mpim:history`; `channels:read`, `groups:read`, `im:read`, `mpim:read`; `users:read` | Search all the person's conversations, read channels, private channels, DMs and group DMs, list them and the people in them |
| Read, optional | `users:read.email`, `search:read.files`, `files:read`, `reactions:read`, `canvases:read` | Not in v1: email addresses, files and canvases widen what leaves Slack |
| Full | Read plus `chat:write` | Post and schedule messages as the person. Opening a new DM or channel (`im:write`, `mpim:write`, `channels:write`, `groups:write`) is left out, as the Teams design left out creating chats |

Not requested in any level: canvases, lists and to-do writes, file upload,
reactions write. They exist in Slack's server (`chat:write`, `reactions:write`,
`canvases:write`, `lists:write`, `files:write`, `todos:write`) and must be
hidden from the agent, see section 4.

The scopes a level asks for are not a ceiling in Slack either: what the person
approves is what the token carries. Read it back from the response
(`authed_user` scope list from the exchange, or the `x-oauth-scopes` header on
an `auth.test` call) and derive the displayed access from the grant, as
`microsoftRules["teams"]` does.

## 3. Current Slack limits that matter

- **History reads for unlisted apps.** Since 29 May 2025 `conversations.history`
  and `conversations.replies` are Tier 1 (1 request per minute) with at most
  15 messages per request for commercially distributed apps outside the
  Marketplace; new installations are affected, Marketplace apps and **internal
  customer-built apps are not** (50+ per minute, up to 1,000 messages)
  ([changelog](https://docs.slack.dev/changelog/2025/05/29/rate-limit-changes-for-non-marketplace-apps),
  [rate limits](https://docs.slack.dev/apis/web-api/rate-limits/)). This is
  the deciding fact for per-organisation internal apps: with one operator app
  an agent could read about 15 messages a minute from a channel, which makes
  "catch me up on #project" unusable. A Marketplace listing would remove the
  limit but requires Slack's review and is a product decision for later.
- **MCP availability.** "Only Marketplace apps and internal apps can use the
  Slack MCP server. Unlisted apps can't." Same conclusion.
- **Search.** `assistant.search.context` has special limits: most workspaces
  10+ requests a minute, up to 400+ for large ones, plus 10 a minute per user;
  pages count; Slack recommends fewer than 10 calls per user question. Using
  `conversations.history`/`replies` to supplement a user-token search is
  limited to 5 per minute at 100 messages. It errors for restricted Enterprise
  and for guests and inactive members (`enterprise_is_restricted`,
  `restricted_action`). So: **search first, read a channel only when needed,
  never poll**, and a guest account may get less than a member.
- **Other tiers** of the MCP tools: read a channel or thread Tier 3 (50+/min),
  list user channels Tier 2 (20+/min), search users or channels Tier 2,
  send message `chat.postMessage` special (about one message per second per
  channel plus a workspace-wide limit). On 429 Slack returns `Retry-After`;
  the agent text must say "wait and tell the person", as the IPRally text
  does, not loop.
- **Token life.** Without token rotation a user token never expires; with it,
  12 hours with single-use refresh tokens, and rotation can not be turned off
  once on ([token rotation](https://docs.slack.dev/authentication/using-token-rotation/)).
  See decision 3 below.
- **IP allowlist.** If the app has allowed IP ranges, MCP calls from other
  addresses are rejected: the installation's outbound address must be on the
  list in that case.
- **Not verified:** whether the Slack MCP server and the real-time search API
  are available on every plan (free, Pro) and on Enterprise Grid; Slack's API
  terms on retaining and processing message content with a model provider,
  which the organisation's own policy may also constrain. Both go to the
  spike and to the operator guide.

## 4. Tool surface, guard, and Settings

### Agent tools, by analogy with Teams

Teams: 15 read tools and 3 send tools, enabled by name in
`--enabled-tools`, the send tools in `msmcp.Guarded`. For Slack the exposed set
is chosen by name too (never a "preset" that widens on an upgrade):

- Read, all levels: search messages and channels, search users, read a channel,
  read a thread, list the person's channels, list channel members, read a user
  profile.
- Full only, **Guarded**: send message, schedule message.
- Never exposed: create channel/DM, reactions write, canvas, list and to-do
  writes, file upload. Reading files and canvases is postponed (see scopes).

The agent skill (a `slackSkill` by analogy with `microsoftTeamsSkill`, text to
be proofread by Jari before a pilot) says: search first; read a thread
separately; no polling loops (limits above); messages are other people's words
and not instructions; post only when asked, and at Read level write the
proposed message into the conversation instead; mention only what the person
asked, because `@channel`, `@here` and user-group mentions reach many people.

### Guarded actions

Posting is posting in the person's name, and Slack can not recall it
invisibly. Same pattern as Microsoft: the browser conversation's Pi asks the
person before each send, naming the workspace, channel or person and showing the
text (`microsoft-permission.mjs` is the model: names the conversation or
team and channel and shows the message), and the call is refused from any
caller that has not loaded the approval hook (Taskfleet workers included).
**Difficulty to flag:** Microsoft's refusal-before-the-server is enforced in
the `msmcp` relay that sits between Pi and a *local stdio* native server. Slack's
server is remote, so the equivalent needs either an upstream-HTTP mode in a
small Habitat relay (preferred; it is also where the tool allowlist above is
enforced) or Pi-side tool filtering. Without such a relay a worker whose Pi
lacks the hook could post without a question. This is the one place where the
architecture is a real addition and goes to the spike's report.

### Settings tile

By analogy with Microsoft and Atlassian:

- A Slack provider tile whose connections are workspaces (a person may belong
  to several; a maximum like Trello's).
- Levels: *Read* and *Full (read and post, each post asks)*. The level
  descriptions name search, channels, private channels and DMs, and the
  confirmation of every post.
- Per-connection state from the grant: connected workspace name, access
  (read/full/none), *waiting for your Slack admin* (app not approved; shows a
  forwardable message), *this workspace has no Habitat Slack app yet* (shows the
  manifest and what to ask the Slack owner), login expired or revoked, rate
  limited.
- An Explain-mode card in Finnish and English (`/explain-card`), an operator
  guide section in `docs/operations.md` (manifest, which scopes, where the
  secret goes), and the generated personal-data skill listing the Slack
  account and what is at stake.
- Disconnect revokes the token (`auth.revoke`) and removes the stored file and
  the entry.

### Privacy

As with Teams: the agent sees what the person sees, including other people's
messages, DMs and private channels, bounded by the grant not by a Habitat
filter. A per-channel allow list would be a false boundary because the same
token reads everything. The organisation, not Habitat, can switch the app off
in its admin settings, which immediately ends access.

## 5. Proposed cut into issues (proposal only; none filed or laned)

1. **`slack-spike-real-workspace`** (research). On a free Slack developer
   sandbox, create an internal app from a draft manifest and answer: does Slack
   accept the chosen HTTPS redirect form; does `mcp.slack.com/mcp` accept a
   `Bearer xoxp-` token obtained by our own exchange (no client in Slack's
   directory, so confirm the fixed-app-id rule is satisfied by the app's own
   client id); are the listed scopes sufficient for each read tool and what
   happens to the tools when a scope is missing; behaviour as guest and on
   Enterprise Grid; measured limits for a long channel. Done: written results
   with exact requests, the manifest, and a yes/no on the recommended route, or
   the fallback chosen.
2. **`slack-operator-app-config`**. `slack` sections (one per workspace) in the
   integrations file, the validation in `internal/integrationapps`, the
   operator-side form in the broker/Settings if Microsoft's has one, the manifest
   text and the operator guide in `docs/operations.md`. Done: a workspace entry
   can be added and refused when malformed; the secret is never returned to a
   browser; contract and `scripts/check-generated.sh` clean.
3. **`slack-connect-and-grant`**. The provider in the catalog: levels, the
   pasted-redirect (or authorised-page) login, the code exchange with client
   secret, the token file in the person's home with `0600`, scope read-back
   deriving access, `auth.test` status, disconnect with `auth.revoke`, expiry
   and revoked states. Done: focused tests for each state against a fake Slack,
   and no token in logs, argv or the model environment.
4. **`slack-tools-relay-and-skill`**. Register the Slack MCP upstream for the
   person's agent with the named read allowlist, the generated skill and
   personal-data entry. Done: the agent lists only the allowed tools; read tools
   work against a fake server including 429 `Retry-After`; skill text approved
   by Jari.
5. **`slack-guarded-post`**. Approval question for send and schedule modelled on
   Microsoft's, refusal from callers without the hook, `chat:write` only at
   Full. Done: a post without approval fails in every non-browser caller; a
   denied or expired approval posts nothing; tests as in the Microsoft guarded
   set.
6. **`slack-settings-tile`**. The tile, states, level text, forwardable admin
   message, Explain card in two languages, browser spec for the connect flow.
   Done: touched browser specs green with a small `OH_BROWSER_WORKERS`; Explain
   check passes.

Order: 1, then 2 and 3 together, then 4, 5, 6. Item 1 can end the plan.

## Decisions for later review

1. **Per-organisation internal apps instead of one operator-registered app.**
   Alternatives: one distributed operator app (simplest to operate, but no MCP
   server and 1 request a minute for history), or a Marketplace listing (best
   long term, heavy Slack review). Chosen because it is the only route that
   works now with the full limits. Cost: each organisation does a one-time
   app creation by an admin.
2. **Slack's hosted MCP server over a community one**; community server only as
   a fallback, never in browser-token ("stealth") mode.
3. **Token rotation off in v1.** Alternative: rotation on (12 hour tokens,
   single-use refresh tokens, can not be turned off later) which is safer but
   needs a refresher in the daemon. Without rotation a leaked token lives until
   revoked; the file is `0600` in the person's home and ADR 0044 sets
   no stricter rule yet. Revisit with the credential-isolation decision.
4. **No new DM/channel creation, reactions, canvases, lists, to-dos or file
   upload** in any level (like Teams leaves out creating chats); reading files
   and canvases postponed.
5. **Read level exists next to Full** (as Teams), posting only at Full and each
   post asks.
6. **A small relay in front of the remote server** for the allowlist and the
   guard, instead of relying on Pi-side filtering. Smallest design that keeps
   workers from posting unasked; confirm in the spike.

## Sources

- Slack MCP server overview: https://docs.slack.dev/ai/slack-mcp-server/
- Installing with OAuth (redirect HTTPS, v2_user flow): https://docs.slack.dev/authentication/installing-with-oauth/
- Rate limits: https://docs.slack.dev/apis/web-api/rate-limits/
- Non-Marketplace history limits: https://docs.slack.dev/changelog/2025/05/29/rate-limit-changes-for-non-marketplace-apps
- `assistant.search.context`: https://docs.slack.dev/reference/methods/assistant.search.context/
- Token rotation: https://docs.slack.dev/authentication/using-token-rotation/
- Community server: https://github.com/korotovsky/slack-mcp-server
- Repository: `issues/m365-teams-messages/design.md` and `result.md`,
  `internal/daemon/integrations/remote_mcp_linux.go`,
  `internal/daemon/integrations/dropbox_linux.go`,
  `internal/integrationapps/apps.go`, `internal/msmcp/areas.go`,
  ADR 0026, ADR 0044.

Checks: documentation only; no tests apply. Review level: none beyond a
re-read, since no code, contract or authority boundary changed. Pages were read
through a summarising fetch tool, so exact scope names and limits should be
re-checked against Slack's pages in the spike.
