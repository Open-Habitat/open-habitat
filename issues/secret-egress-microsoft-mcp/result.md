# First half: exact-call approval for guarded Microsoft calls

The whole part is larger than one run. This half lands the approval core
that the cutover depends on and changes nothing for existing connections.

`msmcp.Ledger` holds each guarded call (send, delete, share) exactly as the
slot would send it: account, generation (a hash of the binding key), the
conversation, area, tool and the re-encoded parameter bytes, bound by a
length-prefixed digest. A call is asked once and decided at most once. The
first decision removes it, so a replayed approval names nothing. An approval
must repeat the digest, generation and conversation it was shown with, or the
call ends unmade. Denial, expiry, the relay withdrawing or closing, and
`Fence` on switch or disconnect all end the wait with the call unmade.
Pending calls are bounded and over-limit calls are refused, not queued.

`msmcp.Options.Approve` is the seam a holder outside the person's UID will
use. When it is set, it is the only authority for guarded calls and the
relay's parent counts for nothing. The approved bytes are the bytes
submitted, and the call runs only if the account still has the approved
binding key. When it is nil, the daemon's existing `Asks` judge is
unchanged. Nothing in production sets `Approve` yet: existing connections
still ask through the conversation's permission hook, and their credentials
stay in the person's account, not isolated.

No unit, socket, listener, contract, Settings or CLI change. An operator
installation adds nothing for this half. `scripts/verify-release.sh` and the
operator template are unchanged.

## Checks

Focused `./internal/msmcp` (race detector, three passes). Ledger unit tests
cover exact-once approval, identical calls asked separately, denial, expiry
(including approval after expiry before the waiter's timer), cancellation,
mismatched digest/generation/conversation, digest field binding, fence
isolation per account and bounds. Mux tests using the fake native server
cover: an approved call runs once with the shown parameters; denied,
mismatched and expired calls never reach the native server, even when the
`Asks` judge would accept the relay; a generation change during the wait
refuses a matching approval; fence; withdrawal and relay close remove the
question. No native MCP, distinct UIDs, browser or provider sign-in were
exercised in this half; those belong to the remaining half.

## Review

Critical review of the authorization boundary: one independent finder
(another provider's model), then findings assessment. Both candidates were
confirmed in local code and fixed. First, the slot rewrote a progress token
at dispatch, so the bytes sent differed from the approved bytes. Approved
calls now carry no `_meta`, and a test compares the native server's received
parameters byte for byte. Second, a binding change between the key check and
immediate dispatch could reach the old child. Production does not set
`Approve`, so this cannot happen yet. The holder contract (change bindings
only inside `Pause`) is now documented on `Options.Approve` and
`Ledger.Fence`, and listed below. No verifier call was made because local
evidence settled both findings. No intake was needed.

# Second part: the companion holds guarded calls

Run 01m9gnmp6rxgrkzf1p36vybmg3 landed the companion side of the use path
and of approval. Existing connections are unchanged: they still run in the
person's daemon and ask through the conversation's permission hook, not
isolated.

- The relay hello carries `conversation`, read from
  `OPEN_HABITAT_CONVERSATION_ID`, as a routing value. The daemon ignores it;
  a holder asks there, and a relay naming none has its guarded calls
  refused.
- `msmcp.Server.ServeHolder` serves the slot on a holder's listener,
  admitting only the person's kernel UID (never the holder's own); it
  refuses a configuration without `Approve` or with `Asks`. Guarded
  parameters are bounded as re-encoded (`MaxApprovalParams`), so every
  pending call stays listable.
- The companion owns a `Ledger` and a slot. Its gateway-only control
  socket gains `GET /v1/microsoft/pending` and `POST /v1/microsoft/decide`;
  `secrets.ReadMicrosoftPending` and `secrets.DecideMicrosoft` are the
  gateway's clients for them (no gateway endpoint calls them yet).
- `Activated` accepts an optional second systemd fd named `microsoft`,
  validated as `/run/oh-egress/<person>/microsoft.sock` (socket 0660 and
  directory 2750, both companion:person). No shipped unit passes it, and
  the resolver holds no connection, so nothing is served in production.

**Operator installations add nothing for this part.** Units, tmpfiles,
`scripts/verify-release.sh` and the operator template are unchanged.

## Checks

Focused `./internal/msmcp` and `./internal/secrets`.
`./scripts/test-secrets-companion-uids.sh` (networkless container with
synthetic distinct UIDs) now runs the production companion with both
sockets and a synthetic connection whose fake native server runs as the
companion. Another person cannot connect to the use socket. Root is closed
unread. The person's relay asks, and only the gateway's decisions over
control decide: an approved call runs once as the companion UID; denial,
approval naming another conversation, a replay, and a relay without a
conversation make nothing. The person cannot list or decide. A mutation
admitting root failed the run as expected. No native Microsoft MCP,
systemd, browser or provider sign-in was exercised.

## Review

Critical rigor (authorization boundary). Finder gpt-6-astra found one real
defect: re-encoding escapes HTML characters, so one large guarded call could
make the whole pending listing exceed its bound. Fixed with
`MaxApprovalParams` and a regression test. The verifier, claude-fable-5-2,
got one false-negative question: can a person-UID process make a held call
run without a matching gateway decision, run other bytes, or run twice? It
found no path. Its notes for the gateway part are listed under remaining
item 3 below.

# Third part: use socket unit and the browser approval

Run 01m9gq77d4jrfnbd7cjcgmahgn landed remaining items 1 (unit and broker)
and 3 (gateway and browser) as far as they go without a connection in the
companion. Existing connections are unchanged and still not isolated.

- `systemd/open-habitat-secrets-use@.socket` has the shape planned below,
  plus the same root `ExecStartPre` as the control socket, so nothing binds
  the use path without the activation check, and **without `SocketUser` and
  `SocketGroup`**: the socket is root's, in the person's group from the
  setgid directory (see Review). `host apply`/`upgrade`
  install it (predecessor-optional policy), upgrade stops it with the
  companion, and `scripts/verify-release.sh` pins it exactly, with six
  negative package cases.
- The broker verifies the installed use socket's effective properties in
  `companionUnitPolicy` (an absent template reads as a predecessor and
  passes), stops it first and in its own call on withdrawal and revocation,
  and requires it inactive. The use directory now admits exactly one entry,
  `microsoft.sock` as systemd binds it (socket 0660 root:person, one
  link; the companion's `ValidateUseListener` expects the same); retirement unlinks such a socket that RemoveOnStop missed, and any
  other entry still blocks it. **The broker does not start the use socket**
  (the conductor's decision): it starts at the cutover, before the service,
  because a running companion does not receive a socket started after it.
- Gateway: `POST /api/v1/account/microsoft/approvals` and
  `.../approvals/decide` (`contracts/v1/microsoft-approvals.schema.json`).
  Admitted session, app Origin, CSRF, broker binding checked (before and
  after the listing), companion derived from the session alone. Parameters
  travel as the companion's exact bytes in a string.
- Browser: while a Microsoft tool runs in the open conversation, the page
  reads the listing and shows the call naming this conversation in the
  existing permission question, technical call open. The decision repeats
  id, digest, generation and conversation; each id is answered once from
  the page; expired, refused and uncertain answers say so. The first read
  waits one interval and a refused listing ends the looking, so nothing
  polls in production, where nothing is held.

## What an operator installation must add

For a release with this part, an installation that runs `host apply` or
`host upgrade` adds nothing by hand: the new template is installed and
verified. An installation that installs units itself adds exactly:

1. `systemd/open-habitat-secrets-use@.socket` from the release, unchanged,
   to `/etc/systemd/system/`, with no drop-in, then `systemctl
   daemon-reload`.
2. Nothing else: no enable, no start, no tmpfiles, group or ACL change.

To exercise the unit on a test installation by hand (qualification only):
`systemctl stop open-habitat-secrets@<name>.service`, then `systemctl start
open-habitat-secrets-use@<name>.socket`; check `ls -l
/run/oh-egress/<name>/` shows `microsoft.sock` `root:<name>`
`srw-rw----`, that the companion starts when the gateway next reads status,
and that `host check` stays clean. Stopping the control socket stops it.

## Checks

Focused Go `./internal/provision`, `./internal/gateway`, `./internal/host`;
`./scripts/test-secrets-companion-uids.sh` (networkless container, distinct
UIDs) including a root case where a bound use socket is accepted by
activation and reconciliation and removed by retirement, and a
world-writable, companion-owned or wrong-group socket, a second entry, a
regular file or a symlink named like it are refused and left in place; focused contracts;
focused web (all Vitest, Biome, types) with a hook test; a packaged
`linux-amd64` release verified and `scripts/test-package-socket.sh` passing
with the new negative cases. Not exercised: real systemd binding
of the use socket, the browser question in Playwright (the synthetic host
has no fake companion behind the gateway), native MCP, provider sign-in.

## Review

Critical rigor (root broker, gateway decision route). Finder gpt-6-astra
found two liveness defects in the browser hook, both confirmed and fixed
with tests: a refused listing stopped discovery for good (now it retries
and gives up only after five refusals in a row), and an uncertain decision
hid a call that was still pending (now a fresh listing that still holds the
id reopens the question for another explicit answer, never resent). The
verifier, claude-fable-5-2, was asked one false-negative question about the
boundary. It found no path to a decision except the person's own session,
and no foreign-entry deletion in the broker code, but showed that systemd's
`SocketUser`/`SocketGroup` chown, run by PID 1 on the path after binding,
follows a link the use directory's owner (the companion) could rename into
place. `ProtectSystem=strict` keeps the companion's `/run` read-only, so it
was not reachable as shipped, but a companion-created socket would open
it. The unit now sets no owner; nothing chowns the path. Left as is, both
root-only: a hand-edited fragment changing only unread settings, or a
started-then-deleted unit reading as not found. No intake was needed.

# Fourth part: sign-in, status and disconnect in the companion

Run 01m9h1tcar4dwwn92b8w8hf8ds landed remaining item 4 and the resolver of
item 2 as far as they go without the cutover. Existing connections are
unchanged: they still run in the person's daemon, not isolated, and nothing
yet points a relay at the companion.

- **Sign-in in the companion.** `secrets` runs Microsoft's device-code flow
  under the companion's UID, for a connection named as the daemon names it
  (`<address>~<tenant GUID>`) at a level. The application comes from root's
  `/opt/open-habitat/integrations.json` (`integrationapps.MicrosoftOperator.Cell`,
  pinned by a daemon test to the daemon's own table), never from the
  person's home. Graph's `/me` must name the connection's address; the
  installed `microsoft-native` adapter gets the refresh token on stdin and
  writes a fresh MSAL cache into a staging directory of the companion's
  state, and `--list-accounts` must show exactly the pinned home account.
  No legacy cache, key or token is ever read.
- **Store.** `/var/lib/oh-secrets/<person>/microsoft/<name>/` (0700, files
  0600, the companion sets its own 0077 umask) holds the native files and
  `connection.json` (level, application, granted `--allowed-scopes`, home
  pin, a random generation per sign-in). A connection appears by one
  rename or exchange of a synced staging directory, with the slot's
  connection calls failed, the child reaped (`Pause`) and the ledger fenced,
  and the store is synced before the predecessor is deleted. Leftover
  staging is swept at start. At most 64 connections.
- **Resolver from companion state.** Bindings are built from that state and
  root's file at every call: a withdrawn application or tool stops the
  connection. The generation is in the binding key, so an approval shown
  before a re-sign-in names nothing after it. The child's HOME is the
  connection directory.
- **Host-path tools refused by a holder.** `download-bytes-to-file` and
  `upload-attachment-from-file` are neither enabled nor offered nor run by a
  holder (`msmcp.HostPathTools`), because under the companion a path names
  its own cache. The daemon keeps them. The holder enables the daemon's
  area-reachable tools less these (pinned by a daemon test).
- **Control and gateway.** Companion control gains
  `/v1/microsoft/connections/{status,signin,cancel,disconnect,session-end}`;
  the gateway exposes `POST /api/v1/account/microsoft/companion/<status|signin|cancel|disconnect>`
  (`contracts/v1/microsoft-companion.schema.json`) with the same admission,
  Origin, CSRF and broker-binding checks as the other companion routes. The
  attempt is reserved before Microsoft is asked; the code goes only to the
  session that began it, with its remaining lifetime; another session sees
  `busy`. Cancel, the session's end (the gateway sends it first, on its own
  deadline) and disconnect end an attempt in any state, and publication
  checks ownership under the same lock, so nothing publishes after they
  return. Replies carry names, levels and closed states only.

## What an operator installation must add

Nothing. No unit, socket, tmpfiles, group, ACL or package change;
`scripts/verify-release.sh` and the operator template are unchanged. The
companion's existing unit already allows outbound HTTPS and reads
`/opt/open-habitat/integrations.json` (0644) and the pinned tools (0755,
root's), which `host apply` installs.

## Checks

Focused Go `./internal/secrets`, `./internal/gateway`, `./internal/msmcp`,
`./internal/integrationapps`, `./internal/daemon/integrations`; focused
contracts; focused web (Vitest, Biome, types). Sign-in unit tests use a
synthetic Entra and fake native tools: a held connection with the grant in
no file, other-session refusal, account mismatch, declined and missing
level, disconnect and sweep, reservation during the device-code request,
cancel/session-end/disconnect while the cache is written (a mutation
removing the ownership check fails it), the connection bound and the
root-owned tool rule. `./scripts/test-secrets-companion-uids.sh`
(networkless container, distinct UIDs) adds a held-connection case: the
person and another person are refused on control; the gateway signs in over
control against a loopback synthetic Entra; the companion's files are its
own, private and hold no part of the grant; the person cannot read the
cache; the person's relay calls the signed-in connection and the native
server runs as the companion UID; the gateway disconnects it and the relay
is then refused. Evidence:
`/var/tmp/agent-keep/secret-egress-microsoft-mcp/part4-companion-uids.log`.
Not exercised: the real native MCP and adapter under the companion (node
under `ProtectHome`, HOME in the state directory), systemd, Playwright,
provider sign-in.

## Review

Critical rigor (authorization boundary, secret custody). Finder gpt-6-astra
found four real defects, all confirmed locally and fixed with tests: the
attempt was not reserved during the device-code request; a completing
attempt survived cancel and logout; renames were not synced; the store could
exceed the reply's bound. The verifier, claude-fable-5-2, asked whether a
person-UID process can publish, replace or remove a connection, obtain a
code, token, cache or key, or run a call under another generation, found no
path, and raised three secondary issues, all fixed: the tool pin lacked the
daemon's root-owned chain, the change path chose "nothing to drain" by
timing, and a long call could hold a disconnect past its timeout (now the
connection's calls are failed with `Release` before `Pause`). No intake was
needed.

## Remaining

1. **Cutover, per connection, opt-in** (was items 1 and 5): Settings offers
   "move to protected storage" for a daemon connection; it signs in to the
   companion (this part), then the broker starts the use socket (stop the
   service if it runs, start the socket, let control start it), the daemon
   rewrites the connection's Pi entries to a relay that dials the companion
   (checking a root peer and the companion's path and directory), stops
   its rclone sync and writers for it, and removes its cache, key and
   pending/previous copies; retained copies and unmigrated connections are
   labelled **not isolated**. The Pi permission hook must not ask as well
   for a migrated connection. Never an automatic fallback after cutover.
2. **Settings UI and trusted CLI** for the companion routes (the CLI needs
   the confirm-code flow of ADR 0042), and a Playwright spec once the
   synthetic host can stand a fake companion behind the gateway.
3. **Uncertain rotation**: the native child rotates the refresh token in the
   companion's cache; detecting a cache MSAL can no longer use (status
   showing "sign in again") is not built.
4. **File-bearing calls** through bounded byte transfer on the person side,
   replacing the host-path tools a holder refuses. Review notes from part 3
   still stand (by-reference tools, a relay naming any of the person's
   conversations, the question naming the tool).
5. Qualification with the real native MCP and adapter under the companion
   unit, systemd, and one fresh provider sign-in on an approved disposable
   account.

## Decisions for later review

- **Split.** The first half is the approval core, not the companion-hosted
  child. The cutover is gated on approval, and the ledger can be fully
  qualified without new listeners. Alternative: host the mux in the companion
  first. Rejected because without sign-in and approval it would serve nothing
  and would add a socket before it has a use.
- **The ledger lives in `msmcp`**, beside the slot it gates, not in
  `secrets`. It holds call parameters, never a credential. The companion will
  own the instance.
- **A mismatched approval cancels the call** instead of leaving it pending.
  What the person saw is not what would run, so they are asked again. A
  denial needs only the ID, because refusing is always safe.
- **Generation is a hash of the binding key**, so the gateway and browser
  never see native paths or environment.
- **Defaults**: 5-minute expiry and at most 8 pending calls per holder. Calls
  over the limit are refused immediately.
- **Second part stops before the use socket unit.** The unit needs a
  root-side broker change, because use directories must be empty today. That
  root code deserves its own run, and shipping a socket before any
  connection can use it gains nothing. Alternative: land the unit now,
  enabled but serving nothing. Rejected because of the risk to production
  upgrades with no benefit to users.
- **No "not isolated" label yet.** Until some connection can be isolated,
  every credential is in the person's account, so a label would distinguish
  nothing. It comes with the cutover, where it does distinguish.
- **The companion lists every pending call, and the gateway filters.** The
  companion has no session and cannot judge conversation access, so it
  returns everything and the gateway decides which calls a session may see.
- **The pending list carries the full parameters**, bounded at 4 MiB per
  call as re-encoded, because the person must see the exact call. Larger
  calls are refused with a message suggesting a OneDrive reference instead.
- **The use socket is not started by the broker yet** (decided by the
  conductor). Alternative: start it with the control socket now. Rejected
  because nothing is held, and a use listener refused on a real host would
  take the companion's control and status down with it.
- **The use socket has its own root `ExecStartPre`**, the same activation
  check as the control socket. It costs one check per start and keeps the
  rule that nothing binds a companion path without it.
- **The held question shows the tool name and the raw parameters**, with
  the technical call open, instead of the hook's descriptive Finnish action.
  The hook's wording comes from reads through the person's own relay, which
  a person-UID process could make say anything; the approval must rest on
  what the companion holds.
- **Gateway listing returns all of the person's held calls; the browser
  shows the open conversation's.** Every conversation of the person is
  theirs, so the session's own companion is the access check.
- **Decisions answer 200 with an outcome** (decided, refused, expired); only
  an unknown delivery is 503, so the page can tell "not made" from "unknown".
- **The browser looks only while a Microsoft tool runs, after one interval,
  and stops on a refused listing**, so the route adds no load or log noise
  before the cutover.
- **The use socket is root's, not the companion's** (a change from the
  planned shape, after review). The companion receives the descriptor and
  needs no ownership of the path; root ownership removes systemd's chown in
  a companion-owned directory. Alternative: a root-owned use directory.
  Rejected because it changes ADR 0042's directory ownership.
- **Part 4 stops before the cutover.** Sign-in, store, resolver and control
  are qualified on their own; the cutover touches the daemon's Pi entries,
  rclone, the broker and the browser and needs its own run. Until then a
  companion connection is reachable only by a relay naming it, which no Pi
  entry does. No Settings UI and no CHANGELOG entry, since nothing changes
  for a person yet.
- **The companion connection keeps the daemon's name**
  (`<address>~<tenant>`), so the cutover maps one to the other, and the
  signed-in address must equal the name's. Alternative: pin the daemon
  connection's homeAccountId; rejected for now because that pin is in the
  person's own files, which the companion must not trust.
- **The companion reads root's integrations file itself** rather than
  receiving the application over control: ADR 0042 names protected operator
  configuration, and the gateway would add nothing but a second copy.
- **A holder refuses host-path tools outright** rather than mapping paths:
  files will travel as bytes (remaining item 4).
- **A sign-in in progress shows "starting"** to its session while Microsoft
  is asked for the code (added to the contract), so the reservation is
  visible and another session sees busy.
- **Disconnect fails the connection's in-flight calls** (unknown outcome,
  never retried) instead of draining them, so an agent cannot hold a
  disconnect off with a long call.
