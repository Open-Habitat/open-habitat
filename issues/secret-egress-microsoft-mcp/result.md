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

## Remaining

1. **Use socket unit and broker.** Add `open-habitat-secrets-use@.socket`
   (ListenStream `/run/oh-egress/%i/microsoft.sock`, SocketUser
   `%i-secrets`, SocketGroup `%i`, SocketMode 0660, FileDescriptorName
   `microsoft`, Service `open-habitat-secrets@%i.service`,
   Requires/After/PartOf the control socket, RemoveOnStop). Systemd binds
   it, so the use path also starts the companion after boot. This touches
   `scripts/verify-release.sh`, the host's unit lists (prepare, apply,
   upgrade stop lists), the broker's `companionUnitPolicy`,
   start/stop/withdrawal, and the broker's use-directory checks, which
   today require the directory to be empty (`observeUseDir`), including
   `StartCompanion` on an already active socket. Operators would add the
   new unit file with the release; enable it only with the cutover.
   The relay then dials the companion for a migrated connection, checking
   that the listener's peer is root (systemd-bound) and the path and
   directory are the companion's.
2. **Resolver from companion state**: pins, per-connection caches, scope
   ceilings and the operator's app/tenant config, read from protected
   configuration rather than Pi's home. Fence and stop on switch or
   disconnect, inside `Pause`.
3. **Gateway and browser.** Add gateway endpoints for list and decide
   (origin, session, CSRF, companion derived from the session's binding,
   conversation access checked by the gateway). Show the call in the
   conversation's existing permission question. Notes from review: decide
   by ID only (the digest excludes the ID, so identical calls share one);
   show the raw parameter bytes, since nested duplicate keys are carried
   verbatim; by-reference tools (send-draft, forward, share, delete) can be
   changed between listing and decision by unguarded draft edits, which
   predates this work; a person-UID relay may name any of the person's
   conversations. File-bearing calls get bounded byte transfer.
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
