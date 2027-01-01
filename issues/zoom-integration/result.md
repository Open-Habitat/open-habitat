# Zoom meetings: start with one Zoom account per site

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

Research only. Test concurrent retries and crashes before and after each write. With real test accounts verify private PKCE setup and paste, member/admin restrictions and external refusal, rotation and revocation, actual host/passcode policies, list visibility after a lost reply, one delivered invitation with a working link, and approved deletion. No app, account or meeting created; feature acceptance remains open.
