# Zoom meetings: start with one Zoom account per site

## Maintainer’s pilot

1. In Zoom App Marketplace, make a **private, user-managed General App**. On the app’s **App Credentials** page enable **Use Public Client OAuth** and register `http://127.0.0.1/callback` on the **public** client. Choose exactly the six user-level scopes in the table below, not the `:admin` variants. Use Zoom’s Local Test flow for a member of the owning Zoom account.
2. In Habitat’s server settings under **Server integrations › Zoom**, paste the **public client ID** (not the general app’s confidential ID or secret). Root can also use `open-habitat admin integrations set --provider zoom --client-id PUBLIC_CLIENT_ID --json`. A site with no configured ID does not offer a personal Zoom connection.
3. **First live check: can you copy the returned address?** In **Settings › Data for agents**, connect Zoom, allow it, and try copying the entire returned address (including the query) from the browser even if the loopback navigation shows a connection error. Paste it only into the still-open Habitat dialog. Report the browser and whether copying worked, not the address or code. Zoom documents a local listener for this return; the paste workflow was tested only with a stand-in.
4. Check the card and reopen the conversation if it does not yet list the tool. Ask the agent to create a one-off meeting. Compare its guest link, ID, passcode and invitation with Zoom’s portal; verify the link can join as a guest. Reissue the exact request with its key and verify the same ID and no extra meeting. List and show it, refuse a deletion once, then approve it and confirm the meeting is gone. Check again after access expiry, renew as the same user, then disconnect and verify Zoom revocation. Test an unapproved or outside member separately before inviting a wider pilot.

## First slice

Habitat owns the pasted PKCE attempt and the private Zoom adapter in the person’s daemon. The Settings listing is local; **Check** is the explicit request to Zoom. Deletion uses the existing browser permission question and is refused without an asking conversation. Disconnect removes the local grant even if provider revocation fails and tells the person when it could not confirm revocation. Removing the site app hides Zoom and stops the tools without revoking anyone’s existing Zoom access.

Creation records a pending receipt before sending, then stores only the meeting ID and binding digest, not credentials or invitation content. A lost or ambiguous reply is never replayed; a known refusal can be tried again explicitly with the original key and input. Only guest details leave the adapter. There is no calendar invitation, automatic reconciliation of unknown creates, meeting join, or public distribution in this slice.

### Verification

- The Go Zoom stand-in exercises the leased paste and wrong-account renewal, local listing and explicit Check, rotating refresh (including a lost response), guest-only results, host-only reads and deletes, paged listing, and disconnect even when revocation fails. It compares simultaneous creates, replay after reopening the adapter, an explicit retry of a known rate limit, and no retry of an uncertain create. Focused package and race tests passed.
- The relay and permission-hook tests distinguish a browser conversation from a worker, and exercise an affirmative, negative and unavailable permission reply. The configuration, generated contracts, TypeScript and catalog checks passed. Astra reviewed the credential and write paths; its four findings were addressed and checked locally.
- The focused Chromium test exercises the shared open, paste, check and disconnect controls with synthetic sign-in replies, including the warning when Zoom does not confirm revocation. The connected card was captured and inspected at 390 and 900 CSS pixels, in light and dark. It fit at both widths and the card’s accessibility checks passed.

### Card expiry line alignment

- The shared account card's sign-in line now sits in the identity column, with its left edge on the account address and the card's right padding. Zoom, IPRally, Atlassian and Trello all render this line through the same component, so they share the fix.
- Extended `web/tests/zoom-connect.spec.ts` to measure the sign-in line's left edge against the account address at 390, 900 and 1280 px, beside the existing overflow and accessibility checks. The focused Chromium test passed, as did the web typecheck.
- After-change captures were written outside git to the task's evidence directory as `after-card-390-{light,dark}.png`, `after-card-900-{light,dark}.png` and `after-card-1280-{light,dark}.png`.
- Limits: the browser case uses the synthetic host and intercepted Zoom routes; it is not live-provider or distinct-UID evidence. Other providers share the component but were not separately captured. No changelog line was added, following the task brief.

### Research behind the pilot

**Recommendation (1 January 2027):** pilot a private, user-managed General App. Hosts sign in separately but must belong to the same Zoom account. Guests need no Habitat connection.

## Who can connect?

- **Site app.** [Zoom’s app types](https://developers.zoom.us/docs/build-flow/before-you-build/) distinguish who authorises (user or admin) from who can install. Use individual grants, not an admin grant covering other hosts. [Internal distribution](https://developers.zoom.us/docs/distribute/app-submission/submit-apps-review/) needs no standard Marketplace review. Membership of the Habitat site alone gives no access.
- **Shared General App.** No outside installation of that private app. Even [external beta testing](https://developers.zoom.us/docs/distribute/sharing-private-and-beta-apps/) needs Zoom approval and security evidence; normally four weeks for new installs, up to 100 user-level additions, existing installs continue. For ongoing external use, a named operator must take a listed or unlisted app through [review](https://developers.zoom.us/docs/distribute/app-review-process/). [Unlisted still needs review](https://developers.zoom.us/blueprints/migrate-bot-to-rtms/). Outside organisations can instead register their own internal apps.
- **[Server-to-Server OAuth](https://developers.zoom.us/docs/integrations/oauth/)** uses the owning account’s ID, client ID and secret to mint hourly tokens without a refresh token or individual consent. Internal only. Giving that authority to each person’s daemon would let one person act for others; don’t offer it.

## Smallest useful provider

1. **Once:** a Zoom developer with the account’s permission creates the private app, enables *Use Public Client OAuth*, registers `http://127.0.0.1/callback` on the public client, selects the scopes below and gives Habitat only the **public** client ID. Enable one experimental `zoom` entry, one meetings grant, `oauth_paste` + `mcp_relay` per the [design](../integrations-unification/design.md). Use the shared card, local status, explicit Check and a personal-data index line with its own guide.
2. **Person:** Settings → Integrations → Zoom → Connect, authorise at Zoom, paste the returned address into Settings. Use the leased attempt in `internal/daemon/integrations/relay_linux.go`: validate redirect and single-use state, redeem with S256 PKCE and check the grant. [Zoom documents](https://developers.zoom.us/docs/integrations/PKCE/) numeric loopback with a listener, **not** copying from a failed navigation: prove paste first. No gateway callback or site secret. Pin the Zoom user ID on connect and renewal. The local Zoom MCP tool alone stores and refreshes tokens in the person’s home: lock and atomically replace both on use (access one hour, latest refresh token 90 days). On rejection require sign-in; on disconnect try `/oauth/revoke`, report failure and remove locally regardless.
3. **Calls:** wrap [Meetings](https://developers.zoom.us/docs/api/meetings/) and [Users](https://developers.zoom.us/docs/api/users/) REST v2 in a local adapter. Use [granular scopes](https://developers.zoom.us/docs/integrations/oauth-scopes-granular/), never the `:admin` variants.

| Action | Request | Scope |
|---|---|---|
| Identify / Check | `GET /users/me` | `user:read:user` |
| Create | `POST /users/me/meetings` | `meeting:write:meeting` |
| List, follow page tokens | `GET /users/me/meetings` | `meeting:read:list_meetings` |
| Show | `GET /meetings/{id}` | `meeting:read:meeting` |
| Fetch text, not send | `GET /meetings/{id}/invitation` | `meeting:read:invitation` |
| Delete | `DELETE /meetings/{id}` | `meeting:delete:meeting` |

Filter by `host_id`; verify ownership before showing details, fetching text or deleting. Start with one-off type 2, explicit time zone and duration, no PMI, delegates or invitees. Reads and private creation need no question. Guard deletion and sending invitations in the browser; refuse guarded calls without a person present. Generalise the `internal/msmcp/areas.go` guard list by provider: it covers cancellation but **not** `create-calendar-event`. The warning in `internal/daemon/integrations/skill_linux.go` is guidance, not enforcement.

## One request, at most one attempt per uncertain write

Put the recipe in the Zoom guide, not every calendar connector. Have it call one resumable operation through the relay, initially with a writable Microsoft calendar. Guard this combined call: confirm host, calendar, time and recipients before acting. Create Zoom first; put `join_url` in location and repeat it with ID and passcode in the body. Never expose `start_url`. Stop if required join details are missing. Only the calendar sends.

- Zoom documents no create idempotency key. Before dispatch, durably reserve a stable request ID from the originating request, not the model’s tool call. Lock per person and ID; bind both accounts and a digest of normalised inputs, reject changed inputs. Record each step as pending **before** sending, then save its returned ID. Disable implicit POST retries. Keep these minimal receipts across restarts, not tokens or invitation text. Replay completed steps by ID.
- After a lost Zoom response, list and inspect candidates. Time and title are not proof; ask the person to identify the meeting if its ID is unknown. Even an empty list cannot prove failure. Never auto-create again. A crash before dispatch can therefore leave work unfinished.
- Resume only the calendar step if Zoom succeeded. Use the same [Graph `transactionId`](https://learn.microsoft.com/en-us/graph/api/resources/event?view=graph-rest-1.0) to suppress duplicate creates. Verify the pinned MCP tool forwards it; otherwise keep uncertain sends pending for reconciliation. Never resend blindly or silently delete the meeting. This guarantee covers the same request with intact receipts, not an unrelated new prompt.

## Limits and proof still needed

[Basic](https://www.zoom.com/en/products/virtual-meetings/features/free-video-conferencing/) is free (40 minutes, 100 participants); longer meetings need a paid host. No separate REST or review fee confirmed. [Account limits](https://developers.zoom.us/docs/api/rate-limits/) for Free are 4/s and 6,000/day Light (create, show, invitation, delete), 2/s and 2,000/day Medium (list). Respect 429s. [Since 21 December 2026](https://developers.zoom.us/changelog/meetings/december-16-2026/), create/update together allow 100 free or 300 paid requests per host per 24 hours, superseding older 100-only wording.

No real Zoom app, account or meeting was used during implementation. Live provider and browser compatibility remains a pilot check. The separate calendar slice still needs its own crash/retry tests and one delivered invitation with a working link.
