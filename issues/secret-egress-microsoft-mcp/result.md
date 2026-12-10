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

## Remaining

1. ~~Use socket unit and broker~~ (third part), except: the broker starting
   the use socket for a cut-over connection (stop the service if it runs,
   start the use socket, then let the control socket start it), and the
   relay dialing the companion for a migrated connection, checking that the
   listener's peer is root and the path and directory are the companion's.
   Both come with the cutover.
2. **Resolver from companion state**: pins, per-connection caches, scope
   ceilings and the operator's app/tenant config, read from protected
   configuration rather than Pi's home. Fence and stop on switch or
   disconnect, inside `Pause`.
3. ~~Gateway and browser~~ (third part), except: for a migrated connection
   the Pi permission hook must not ask as well (one approval, through the
   gateway); a Playwright spec once the synthetic host can stand a fake
   companion behind the gateway; file-bearing calls get bounded byte
   transfer. Review notes still standing: by-reference tools (send-draft,
   forward, share, delete) can be changed between listing and decision by
   unguarded draft edits, which predates this work; a person-UID relay may
   name any of the person's conversations; the held question names the
   action by its tool, since describing it would need reads the companion
   does not make.
4. Device-code sign-in, status and disconnect in the companion (Settings,
   trusted CLI); durable rotation, with re-sign-in when rotation is
   uncertain.
5. Per-connection cutover with fresh sign-in, stopping old writers and
   rclone sync, removing obsolete copies, and **not isolated** labels for
   retained copies and unmigrated connections.
6. Qualification with native MCP, systemd units and one fresh provider
   sign-in on an approved disposable account.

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
