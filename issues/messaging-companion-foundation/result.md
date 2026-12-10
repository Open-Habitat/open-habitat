# Linked messaging companion boundary — integrated with a fake adapter

ADR 0043 and the Settings, Signal and WhatsApp issues record both parent decisions: the recorded person UID can send to selected chats without a gateway permit or permission prompt, and the trusted app children share the existing companion UID. Neither decision permits moving device credentials into the agent account.

## What exists now

- **Policy core** (`internal/secrets/messaging_linux.go`): staged links, generation/account binding, selected-chat handles, bounded external text, one dispatch without retry, transient-outage fencing and same-account recovery, restore without grants, and a Settings view with opaque per-device chat ids under a generation. A stale generation is refused, never applied to a replacement device.
- **Supervisor** (`messaging_child_linux.go`, `messaging_host_linux.go`): each enabled app's fixed adapter runs as a child under the companion UID, in its own process group with a death signal, a scrubbed environment and a private 0700 directory below `/var/lib/oh-secrets/<person>/messaging/<app>/`. A link attempt runs in `stage-*`; on a verified link the stage child is reaped, the directory is renamed to `live`, and the long-lived session must report the same account before the link installs. Cancel, a new code, logout, expiry or a late/mismatched answer discards the staged state. A pipe protocol with bounded frames and strict decoding is the only adapter interface; a violation ends the child. Send results bypass the event queue so a send holding the slot lock never waits behind an incoming message. A crash fences use, restarts with bounded backoff and requires a fresh `ready` (same account, current peers); provider timestamps decide backlog, so text sent before a pick or reconnect is dropped. A send in flight when a child dies is `delivery_unknown` and is never replayed. Disconnect and terminal loss stop the child and delete native state; companion shutdown stops children and keeps it; restart restores the device with no picks.
- **Use listener lifecycle**: the companion creates `/run/oh-egress/<person>/messaging.sock` (companion:person 0660) in the broker's 02750 use directory and serves the typed use plane to the person's kernel UID only. Provisioning activation accepts exactly that companion-owned socket and retirement removes it; any other entry still blocks. The service unit gains `ReadWritePaths=-/run/oh-egress/%i` (without it `ProtectSystem=strict` would keep the socket from being created); `verify-release.sh` and a new negative packaging case pin it.
- **Gateway Settings control** (`internal/gateway/messaging_linux.go`, contract `messaging-settings.schema.json`): `POST /api/v1/account/messaging/<signal|whatsapp>/<status|link|cancel|select|disconnect>` with the same session, origin, CSRF and before/after broker admission checks as the companion status route. The companion receives a per-session binding (a hash of the session id), never the cookie; pairing material is returned only to the initiating session, only while linking, `no-store`. A stale selection answers 409 `messaging_refused`. Logout tells the companion to end that session's attempt.
- **Agent tools** (`internal/msgmcp`, `open-habitat mcp-relay messaging --app <app>` through the existing relay binary): an MCP stdio server run as the person with `list_chats`, `read_chat` and `send_message`, each one typed use request after checking the socket and its kernel peer are the companion's UID. Read text is labelled external data; a send that may have reached the companion reports `delivery_unknown`, one that cannot have reports `not_sent`.

No app is enabled in a release: `messagingRuntimes` is empty, so Settings answers `runtime_unavailable` and the use plane lists nothing. Nothing is user-visible yet.

## Operator installation

A deployment that installs units itself must install the updated `open-habitat-secrets@.service` (the new `ReadWritePaths=-/run/oh-egress/%i`) and restart running companions; `docs/operations.md` says so. No new unit, socket unit, account, group, package or network access.

## Checks

- Focused Go (race): `internal/secrets`, `internal/gateway`, `internal/provision`, `internal/msgmcp`; `--area contracts`; Project View; main and relay command packages build.
- Distinct-UID lab (`scripts/test-secrets-companion-uids.sh`, now also running `TestMessagingDistinctUIDs`): the production companion `Run` with a fake adapter child as the companion UID; the gateway UID's typed control client links (pairing only to its session), selects; the person's MCP tools list and send through the real use socket; another person and the gateway cannot connect to the use socket or send; the person cannot reach control or the companion's messaging state; a killed companion takes its child; restart restores the device without grants; disconnect deletes native state. The provisioning root test covers the use socket's acceptance, a foreign-owned socket's refusal and retirement. Log: `/var/tmp/agent-keep/messaging-companion-foundation/integration/lab-2.log`.
- Release archive built locally, `verify-release.sh` and `test-package-socket.sh` passed.
- No live verification: no provider, route or user-visible surface is enabled.

## Remaining work

- Pi entry registration (filed as `messaging-pi-entry`): the daemon catalog does not yet write `mcp-relay messaging` entries into the person's Pi configuration. It needs a way to know an app is enabled (the daemon cannot read control), and should arrive with the first qualified adapter or the Settings flow.
- Former picks as inactive suggestions after relink (ADR 0043) are not kept; relink starts empty.
- The Settings UI itself is `messaging-settings-link-flow`.

## Decisions for later review

- Keep policy and content in memory instead of writing a new state format. Restart restores the linked device but no selections or authority. A real provider rollout must qualify state recovery separately.
- Refuse a contended send rather than queue it, so dispatch cannot outlive the response window behind a backlog.
- Keep selected labels stable rather than letting an external metadata update rewrite what the agent sees. Handles, never labels, route the send.
- Preserve still-eligible picks and unexpired text through a transient outage; fence use while paused, allow narrowing but not widening, and require renewed account/peer proof before resuming.
- Discard native state on terminal loss (relink or conflicting session) as well as on Disconnect, rather than keeping a logged-out store; relinking creates fresh state. Alternative: keep state for a conflicting WhatsApp session. Chosen because a stopped competing session gives no safe resume path and fail-closed is simpler.
- Backlog is decided by the provider's message timestamp (to the end of its millisecond), not arrival time. A sender with a slow clock can have fresh text dropped; the alternative (arrival time) would admit backlog delivered after reconnect, which ADR 0043 forbids.
- Settings chat ids are an HMAC-like hash of the peer under a per-device secret rather than a stored random id, so they need no state and are unrelated across devices.
- The session binding is a hash of the gateway's session id rather than a fresh random value per attempt, so logout can name it without new gateway state.
- The agent tools go straight from the relay to the companion use socket rather than through the daemon; the daemon adds no authority there and the kernel peer check is the boundary.
- The use listener is created even when no app is enabled, so the installed lifecycle is exercised now; it serves empty lists.

## Review

Critical-rigor independent review (one finder model, one refutation model) of the integration diff. All five candidates were confirmed locally and survived refutation, and all are fixed with regression tests: an uncommitted link could survive a companion restart as an installed device (new links now install into `pending` and move to `live` only after acceptance); cancel or timeout could race the first `ready` (install, rename and publication are now serialized with them); ending a session from another session left its attempt live (every session removal now reaches the companion); terminal loss before a restored device's first `ready` was ignored; and a constructor refusal could leave restored adapters running. The distinct-UID lab passed again after the fixes (`/var/tmp/agent-keep/messaging-companion-foundation/integration/lab-6-rebased.log`).
