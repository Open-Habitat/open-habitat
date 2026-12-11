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

# Fifth part: opt-in cutover and the Settings move

Run 01m9h4kh1f1v87mg14d9y3ybkd landed remaining item 1 and the Settings half
of item 2. A person can now move one Microsoft connection at a time into
their companion, behind the experimental switch "Microsoft-yhteys
suojattuun säilöön" (`microsoft-protected`). Connections not moved are
unchanged and Settings labels them **not isolated**.

- **Held relay.** `open-habitat mcp-relay microsoft --account <name> --area
  <area> --held` dials only `/run/oh-egress/<person>/microsoft.sock`, derived
  from the kernel's view of the caller: the directory must be the
  companion's in the person's group (2750), the socket root's in that group
  (0660, one link) and the listener's peer root. Everything below the
  directory goes through its descriptor. It never falls back to the
  daemon's endpoint.
- **Broker `companion_use`.** The gateway asks it from the person's own
  session. Under a fresh authorize, the broker verifies the companion and
  requires the use template and a held connection. A held connection is a
  companion-owned directory named like a connection under
  `/var/lib/oh-secrets/<person>/microsoft/`, read by name only, below a
  root parent, without following links. The broker then stops a running
  companion service (it would never receive a socket started after it),
  starts the use socket behind its activation check and authorizes again.
  Every broker start does the same for each companion that holds a
  connection, so after a reboot nobody has to visit Settings.
- **Gateway `activate`**:
  `POST /api/v1/account/microsoft/companion/activate`, with the same
  admission, Origin, CSRF and binding checks. It answers with the
  companion's status.
- **Daemon `hold` / `unhold`** on `/api/v1/integrations/accounts`
  (Microsoft, address and organisation only). Hold first asks the companion,
  over the use socket as the person, to `initialize` the connection.
  Nothing changes unless it answers. Then the connection's area entries are
  rewritten under their names to the held relay, with no native
  configuration, and the legacy connection is removed as a removal does:
  sync stopped, rclone configuration, caches, key and pending/previous
  copies deleted, synced folders kept and reported. A repeat finishes an
  interrupted cutover. Legacy code owns entries only by their cache path,
  so it never rewrites held entries back. Unhold removes held entries. The
  list names held connections (`microsoft_held`). Hold is a `HoldEntry`
  operation so the synthetic host's stand-in implements it too.
- **Permission hook.** A held entry is not asked by Pi's hook. Its companion
  holds the exact call and asks in the browser (part 3).
- **Settings** (`web/src/components/MicrosoftProtected.tsx`). Legacy rows
  carry "Ei eristetty" and "Siirrä suojattuun säilöön". The move goes:
  intro (fresh sign-in, sync stops, kept folders not isolated, file tools
  unavailable, prior grant valid until revoked), then the companion's
  device code, then activate, then hold. A half-finished move shows "Siirto
  kesken" with "Viimeistele siirto". Removal is the companion's disconnect
  followed by unhold.

## What an operator installation must add

Nothing. No unit, socket, tmpfiles, group or ACL changes, and
`scripts/verify-release.sh` and the operator template are unchanged. The
use socket template from part 3 is what the broker now starts. An
installation without it has the move refused, and the connection stays
where it was. The operator guide describes the start, the boot restart, the
log events and what a moved connection leaves in the home.

## Checks

Focused Go `./internal/msmcp` (held relay against a socket fixture, nine
refusal cases, none of which falls back to the daemon's endpoint),
`./internal/provision` (request shape, authorization before and after,
start only with a recorded companion, guard event, boot restart only for a
holder, systemd sequence, holder check on names, links, files and owners),
`./internal/gateway` (activate: broker order, refusal reaches no
companion), `./internal/daemon/integrations` (refused probe changes
nothing, cutover keeps names and drops native configuration, retires
caches/conf/listings, keeps synced files, stops sync, unbinds the daemon,
repeat and unhold, exact requests), `./internal/secrets`. Node test of the
hook. Focused contracts. Focused web (all Vitest, Biome, types) with
`microsoftCompanion.test.ts`. Browser:
`microsoft-protected.spec.ts` (new: off by default, labelled, move with the
companion's code shown unchanged, activate before hold, isolated row,
legacy account gone, removal; declined sign-in cuts nothing over; daemon
refuses a connection the companion does not hold) and
`settings-experimental.spec.ts`, 2 workers, the new spec also
`--repeat-each 3`. The synthetic host gains a stand-in companion behind the
gateway (`BROWSER_HOST_MICROSOFT_COMPANION=1`).
`./scripts/test-secrets-companion-uids.sh`: the lab's held relay now dials
through the product's `DialHeld` as the person against a root-bound use
socket and is served by the companion UID. Another person's held relay
reaches nothing. As root, the holder check refuses a store the person owns.
A mutation expecting the companion as peer failed the run. Evidence:
`/var/tmp/agent-keep/secret-egress-microsoft-mcp/part5-companion-uids.log`
and `part5-mutation-peer.log`. Not exercised: real systemd start of the use
socket by the broker, the real native MCP and adapter under the companion
unit, provider sign-in, the CLI.

## Review

Critical rigor (root broker operation, gateway route, credential deletion,
approval boundary). Finder gpt-6-astra proposed two candidates, both
confirmed locally and by the verifier claude-fable-5-2, and both fixed:

- A cutover whose legacy removal failed let reconciliation restart the
  legacy rclone sync, and Settings showed the connection isolated with no way
  to finish it. Reconciliation now skips held connections, and Settings
  counts a move finished only once the legacy connection is gone. Regression
  test: `TestHalfFinishedHoldNeverSyncsTheLegacyStores`.
- Closing the sign-in dialog aborted its own cancel request. The cancel now
  uses its own signal.

No intake was needed.

# Sixth part: trusted CLI for the companion routes

Run 01m9h7q78cb0fzbx41fm537frd landed remaining item 1: the confirm-code
CLI of ADR 0042 for status, move and disconnect of a held connection,
behind the same experimental switch.

- **Gateway** (`internal/gateway/microsoft_cli_linux.go`,
  `contracts/v1/microsoft-cli.schema.json`). A client with no session and
  no Origin asks `POST /api/v1/cli/microsoft/begin` for one operation and
  gets a 256-bit transaction secret and an eight-character code (28-letter
  alphabet). Nothing runs until the person, in an admitted Settings session
  with Origin and CSRF, claims the code (`POST /api/v1/account/microsoft/cli`,
  which binds the transaction to that session and shows the operation) and
  confirms exactly what was shown. A mismatch ends the transaction unmade;
  a denial ends it. The confirmation runs status and disconnect (companion
  disconnect, then the daemon's unhold) once, or starts a move's fresh
  sign-in under a companion binding derived from the transaction, distinct
  from every Settings session's. The CLI's reads
  (`POST /api/v1/cli/microsoft/run`) return the outcome and the Microsoft
  code, and advance a move to the broker's `companion_use` and the daemon's
  hold, as Settings does. Every step asks the broker again and requires the
  claiming session to be alive, so logout, revocation or withdrawal stops
  the operation and ends its sign-in. Unconfirmed transactions live 5
  minutes, a move 20, a finished outcome 2; at most 64 exist; 10 wrong codes
  per person lock claims for 10 minutes. The session's end, a cancel or
  expiry stops a move between steps and ends its sign-in. Codes, secrets
  and cookies are never logged.
- **CLI**: `open-habitat agent microsoft-protected status|move|disconnect`
  (`--connection`, `--level`, `--origin`, `--output=jsonl`, `--dry-run`),
  origin by default from the public `/opt/open-habitat/site-origin.json`.
  The transaction stays in the process; SIGINT/SIGTERM cancel it (130/143).
  `--help` and the agent guide describe it.
- **Settings**: "Vahvista komentorivin pyyntö" in the protected-storage
  section opens the code dialog (`MicrosoftCliConfirm`).

## What an operator installation must add

Nothing. No unit, socket, broker, tmpfiles or package change.
`scripts/verify-release.sh` and the operator template are unchanged. A site
behind the opt-in Cloudflare Access ingress refuses the anonymous CLI
routes, like every other route without an Access assertion.

## Checks

Focused Go `./internal/gateway` (confirmed once, replay and reads run
nothing, expiry; begin refusals incl. Origin and the full table; claim only
by the session, CSRF/Origin, another session cannot claim or confirm; wrong
code limit across the person's sessions; mismatch and deny run nothing;
disconnect with unhold outcomes; withdrawn person; move: code to the CLI,
cutover order `authorize, authorize, companion_use, authorize` then hold,
transaction binding, no second cutover; logout, cancel, expiry and refused
activate end the sign-in and hold nothing), `./internal/cli` (arguments,
dry run, JSONL stream and text, denial/mismatch/unknown reason/unconfirmed,
cancel sends cancel; help parity tests), focused contracts (new schema,
four examples, six negative cases), focused web (Vitest incl.
`microsoftCli.test.ts`, Biome, types). Browser:
`microsoft-cli.spec.ts` (new: CLI move confirmed with a code typed in lower
case, axe on the dialog, claim runs nothing, Microsoft code only on the
CLI's reads, move done and held, spent code refused, row isolated, CLI
disconnect; wrong code, denial runs nothing, a browser Origin cannot begin)
three runs, with `microsoft-protected.spec.ts` and
`settings-experimental.spec.ts`, 2 workers. Evidence:
`/var/tmp/agent-keep/secret-egress-microsoft-mcp/part6-browser.log`.
No distinct-UID lab: no socket, companion, broker or UID boundary changed;
the gateway reaches the companion and daemon only through the existing
callers. Not exercised: a CLI on a real installation against the real
companion, provider sign-in.

## Review

Critical rigor (new gateway authorization mechanism, root broker step,
credential deletion). Finder gpt-6-astra proposed seven candidates; six were
confirmed locally and by the verifier claude-fable-5-2, and fixed:

- A cancel or expiry did not fence a move step already in flight, so a
  cancelled move could still cut over; a cancel just before the sign-in
  started could leave it running. Every step now requires the transaction
  to be running and unexpired, and a sign-in started meanwhile is ended.
- Logging out did not end a move's sign-in until the CLI read again. The
  session-end hook now ends the transactions the session confirmed, and a
  timer ends a move at its expiry.
- A cached Microsoft code could be returned after the session ended; it no
  longer is.
- A move whose sign-in vanished could cut over an earlier connection of the
  same name at another level; the confirmed level is now required.
- The Settings dialog showed only the address, not the organisation; it now
  shows both.
- The CLI called a vanished transaction "nothing ran", which a restart or an
  unobserved finish contradicts; it now says the outcome is unknown.

Regression tests cover the first, second and fourth. Dropped: the anonymous
begin can fill the 64-entry table (recorded below as a decision). No intake
was needed.

# Seventh part: rotation, file fetches and the agent skill

Run 01m9hadnr0cc7s8ptrc47ta1mj landed the remaining code items. Everything
stays behind the `microsoft-protected` experimental switch.

- **Uncertain rotation needs a fresh sign-in.** Before the slot starts a
  native process of a held connection, the companion writes the connection's
  `.rotation-unsynced` marker (the boot id) with a synced rename. The slot's
  new `Starting`/`Reaped` hooks bracket each child, and `Reaped` gets the
  exit state and whether the slot signalled the child. Outcomes:
  - Clean exit (the pinned server exits 0 at stdin EOF; checked against
    0.191.0): the files are synced and the marker goes.
  - Unsolicited SIGTERM (systemd stopping the service, which the companion
    outlives long enough to reap): the marker becomes `<boot> stopped` and
    the next start settles it.
  - Anything else (crash, the slot's own signals): the marker becomes
    `uncertain`.

  A marker that is uncertain, from an earlier boot, unreadable, or still
  bare at start or before a start makes the connection `signin_required`.
  The resolver and the slot refuse it until a fresh sign-in replaces the
  directory. The contract adds the state. Settings shows "Vaatii uuden
  kirjautumisen" with "Kirjaudu uudelleen": a fresh sign-in at the
  connection's level, then the idempotent activate and hold.
- **File fetches as bounded byte transfer.** A holder lists
  `download-bytes-to-file` again in mail, files and teams. Its schema is
  built from the native `download-bytes` (target, accept) plus
  `outputPath`. The held relay (person UID) takes `outputPath` out of the
  call and keeps it. The holder runs the native `download-bytes` with
  target and accept only, and refuses a call carrying anything else. The
  relay then writes the decoded bytes as the person: O_EXCL, no link
  followed, 0600, at most 32 MiB, parent must exist. It answers as the
  native tool would. Native errors pass unchanged, and a withdrawn call
  writes nothing. `upload-attachment-from-file` stays unoffered: no area
  offers it, and the native server enables it only with upload directories,
  which are never set. Uploads use upload sessions and base64 tools.
- **Agent skill.** The daemon's personal-data skill gets a section for each
  held connection whose legacy account is gone, built from its held
  entries. The section covers:
  - its areas;
  - draft versus send tools;
  - that every send, delete and share waits for the browser conversation;
  - the bounded fetch, and `get-download-url` for larger files;
  - that its files are not on the machine;
  - Teams caution;
  - re-sign-in under protected storage.

  It names no level: the grant is the companion's.
- Retained copies outside the daemon's stores (remaining item 5) are out of
  reach of the product, as before. The move dialog already says the earlier
  grant may stay valid until revoked. No code change.

## What an operator installation must add

Nothing. No unit, socket, broker, tmpfiles or package change.
`scripts/verify-release.sh` and the operator template are unchanged. The
operator guide now describes the marker (and that deleting it is not a way
to bring a connection back) and the relay-written file fetches.

## Checks

- Focused Go:
  - `./internal/msmcp`: holder transfer listing and refusals; no path or
    host-path tool reaches the native server; relay writes, refuses
    existing files, links, relative paths, a missing parent and over-bound
    content; damaged and withdrawn answers; hooks order and refusal.
  - `./internal/secrets`: clean, stopped, slot-signalled, crashed and
    companion-died cases; host down; unreadable marker; no boot id; fresh
    sign-in clears; abnormal exits; concurrent readers never see an
    incomplete marker.
  - `./internal/daemon/integrations`: the held skill, and its removal at
    unhold.
  - `./internal/gateway`, `./internal/cli`.
- Focused contracts, with a new example and a negative state.
- Focused web: Vitest, Biome, types.
- Browser: `microsoft-protected.spec.ts` (new case: an uncertain
  connection asks for a fresh sign-in and works again, axe on the dialog)
  and `microsoft-cli.spec.ts`, 2 workers. Evidence:
  `/var/tmp/agent-keep/secret-egress-microsoft-mcp/part7-browser.log`.
- `./scripts/test-secrets-companion-uids.sh` passed on the final code
  (held relay through `pipeHeld` as the person against the companion UID).
  Evidence: `/var/tmp/agent-keep/secret-egress-microsoft-mcp/part7-companion-uids.log`.

## Review

Critical rigor (secret custody, person-to-companion boundary).

- Finder gpt-6-astra raised three candidates, all confirmed and fixed:
  - reap and start cleared the marker after abnormal ends;
  - the marker was briefly empty while written;
  - withdrawn transfers kept their path.
- Verifier claude-fable-5-2 found no route for a host path or extra
  argument to the native server. On stale-token replay it showed two more
  paths, both fixed with tests:
  - the slot's own SIGTERM was read as a service stop;
  - a companion that died before reaping left a bare marker that the next
    start settled.

Dropped as rare, recorded under Remaining: the native file store swallows
cache-save errors. No intake.

## Remaining

Only live qualification remains, and it belongs to the maintainer. Residuals
are listed after the checklist.

### Live qualification checklist

Run on a test installation with an approved disposable Microsoft account,
the experimental switch on, and a second synthetic person for isolation
checks.

1. **Fresh sign-in and move.** In Settings, move a legacy connection.
   Expect:
   - the companion's device code;
   - `broker_companion_start` in the broker log;
   - `/run/oh-egress/<name>/microsoft.sock` as `root:<name>` `srw-rw----`;
   - the legacy cache, key and rclone configuration gone from the home.
2. **Native MCP under the companion unit.** In a restarted conversation,
   list mail and files through the held entries. Expect:
   - `ps` shows node running as `<name>-secrets` with HOME under
     `/var/lib/oh-secrets/<name>/microsoft/<connection>/`;
   - the person cannot read that directory.
3. **Guarded call approval.** Ask the agent to send a mail to yourself.
   Expect:
   - the conversation shows the exact call;
   - approve runs it once and deny runs nothing;
   - an approval after 5 minutes is reported expired;
   - from an SSH Pi (no browser) the send is refused.
4. **File fetch.** Have the agent fetch a mail attachment and a SharePoint
   file with `download-bytes-to-file` to
   `~/cloud/microsoft-fetched/<address>/`. Expect:
   - the files are owned by the person, mode 0600;
   - fetching the same path again is refused;
   - a file over 32 MiB is refused with the get-download-url hint;
   - nothing appears under the companion's state.
5. **Rotation and restart.**
   - `systemctl stop open-habitat-secrets@<name>.service` while a call
     runs, then use the connection again: it keeps working, and the marker
     is `<boot> stopped` before the restart and gone after it.
   - `kill -9` the companion's main process while a native child runs: the
     connection then shows "Vaatii uuden kirjautumisen". Sign in again from
     Settings: it works, with a new generation.
   - Reboot the host while a native child runs: the same.
   - After a clean idle stop (10 min), the connection stays ready.
6. **Switch and disconnect.** Two held connections in turn: the slot
   switches without overlap. Remove one from Settings and one with `agent
   microsoft-protected disconnect`: their entries are gone, the relay is
   refused, and the companion directory is deleted.
7. **Partial upgrade.** `host upgrade` from the previous release with one
   held connection: after the upgrade the use socket is started again at
   broker start without a Settings visit, and `host check` is clean.
8. **Skill text.** `~/.agents/skills/personal-data/SKILL.md` has the held
   connection's section with the right entry names. Proofread it before it
   reaches pilots.
9. **Isolation.** As the second person, dialing the first person's use
   socket and reading their companion state both fail.

When these pass, the switch can become a default (a separate decision).

### Residuals

- The pinned native file store logs and ignores a failed cache save
  (`failClosed = false`) and can still exit 0, so a rotated token lost to
  disk-full or EIO is invisible. Closing it needs a native patch (file
  storage failing closed).
- systemd's control-group SIGTERM reaching a child mid-refresh is treated
  as a service stop. `KillMode=mixed` on the companion unit would remove
  this, but it changes the broker's verified unit policy.
- A native message over 64 MiB (a `download-bytes` of a file over about
  48 MiB) still ends the native child. This predates this work and is also
  true of `download-bytes` in the daemon's files area.
- Part 3's notes still stand: by-reference tools can change between listing
  and decision; a person-UID relay may name any of the person's
  conversations.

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
- **The move is behind an experimental switch, per connection, and the
  label shows only with it.** The label distinguishes something only for a
  person who can isolate, and native MCP under the companion unit is not yet
  qualified. Alternative: the label for everyone. Rejected until the move is
  qualified.
- **The daemon verifies the companion over the use socket before it
  deletes anything.** It is the only check available to the person's UID,
  and it proves the very path agents will use. Alternative: trust the
  browser's sequence. Rejected because a stale page could otherwise
  delete a working legacy connection.
- **Hold reuses the legacy removal.** One tested path deletes caches, keys,
  pending/previous copies and rclone configuration, and keeps synced
  folders. Kept folders are reported as not isolated and no longer update.
- **Held entries keep the legacy names (`ms-*`).** Agents' tool names and
  conversations' habits stay the same, and the legacy code treats them as
  foreign, so a later legacy sign-in of the same address takes another
  prefix.
- **The broker stops a running companion service to start the use
  socket.** systemd hands a service only the sockets active when it starts.
  This briefly interrupts the person's linked messaging device, which the
  companion restarts on the next control connection. It happens only at the
  first move and at boot.
- **The broker decides "holds a connection" from names in the companion's
  state**, not from a ledger field. A ledger change touches every broker
  path, and the names are read as root without following links and without
  parsing anything the companion wrote. The worst a companion could do is
  start its own use socket.
- **A bare-address connection (no organisation) cannot be moved.** The
  companion names connections `<address>~<tenant>`. Such connections are
  rare and get their name at the next legacy sign-in.
- **The CLI is deferred** (Remaining 1), because it needs the confirm-code
  authorization, a new gateway mechanism.
- **The CLI reaches the gateway over the site's public HTTPS origin, with
  an anonymous begin.** The gateway has no listener a person's process can
  reach by peer UID, and ADR 0042 forbids relaying control through the
  daemon or the own-UID socket. A begin carries no authority, so it needs
  no identity; the person's confirmation in Settings supplies it.
  Alternative: a new gateway Unix socket with peer credentials. Rejected as
  a new listener and unit for no added authority, since the confirmation
  is needed anyway.
- **The confirmation runs status and disconnect at once, in the Settings
  request**, instead of on the CLI's next read, so they run under the full
  session checks. A move's later steps run on the CLI's reads, because they
  wait for the person at Microsoft.
- **Status also needs a code.** The ADR's no-approval exception covers a
  Settings session reading status; the CLI has no session, so its status
  read is confirmed like the mutations.
- **The confirmation lives as long as the claiming Settings session.**
  Logout, revocation or withdrawal stops a move between steps and ends its
  sign-in. Alternative: a fixed lifetime after confirmation; rejected
  because it would outlive the session that authorized it.
- **Limits**: unconfirmed 5 min, move 20 min (Microsoft's code lasts 15),
  finished outcome 2 min, 64 transactions, 10 wrong codes per person per
  10 min. An anonymous client can fill the table and make the CLI briefly
  unavailable for everyone; it gains nothing else, and per-address limits
  would see only the proxy's address. Settings is unaffected.
- **The code alphabet has no vowels, 0, O, 1 or I**, so it forms no words
  and is not easily confused with Microsoft's device code that follows.
- **The command is `agent microsoft-protected`**, beside the other personal
  commands agents use, although it talks to the gateway rather than the
  agent socket. Its origin comes from `--origin` or the published site
  file.
- **Rotation is judged by the process's end, not by reading the cache.**
  A clean exit means the native server saved what it rotated. A crash or a
  kill may have lost a token between Microsoft's answer and the cache write.
  Alternative: compare cache contents before and after. Rejected because
  the cache is encrypted by the native server and its refresh token is
  opaque to the companion.
- **An unsolicited SIGTERM is an ordinary stop.** systemd signals the whole
  service, and requiring a re-sign-in after every service stop while a call
  ran would be a regular cost. The slot's own SIGTERM does count as
  uncertain, because the slot knows it sent it. Alternative:
  `KillMode=mixed`. Deferred: it changes the broker's unit policy.
- **The transfer is translated in the holder, not by the relay calling
  `download-bytes`.** Area authority stays in the holder: mail and teams
  offer the transfer but not `download-bytes` itself. The relay only keeps
  the path and writes the bytes.
- **32 MiB per transfer.** The native answer is base64 in one message,
  bounded at 64 MiB in the slot. 32 MiB leaves room, and larger cloud files
  have `get-download-url`.
- **The held skill section names no level.** The grant is in the companion,
  and the daemon must not trust or copy it. Each area lists only what the
  grant allows.
- **Sign in again reuses the move's finish (activate and hold).** Both are
  idempotent for an already held connection, and they also finish a move
  that had stopped half way.
