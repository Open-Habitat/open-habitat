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

## Remaining (second half)

1. Companion hosts the native Microsoft MCP child and the mux under its UID,
   on a peer-checked use socket in `/run/oh-egress/<person>/` admitting only
   the recorded person UID, with the resolver from companion state and
   operator config (pins, per-connection caches, scope ceilings, stop/reap on
   switch). Relays select connection and area only. This adds a socket and
   service sandbox change, so it also updates the unit templates,
   `scripts/verify-release.sh` and the operator template.
2. The relay hello carries the conversation as a routing value. The companion
   wires `Options.Approve` to the ledger with it.
3. Gateway control: the companion lists pending calls and accepts decisions
   only on the gateway-only control socket. The gateway endpoint checks
   origin, session and CSRF, derives the companion from the binding, and
   checks conversation access itself. The browser shows the companion's
   immutable call details in the conversation's existing permission question
   and sends the decision through the gateway. File-bearing calls get bounded
   byte transfer through the person side.
4. Device-code sign-in, status and disconnect in the companion through
   Settings and the trusted CLI. Durable native rotation, with re-sign-in on
   uncertain rotation. Disconnect and switch call `Fence` and stop children.
5. Per-connection cutover with fresh sign-in. No legacy grant or key import.
   Old writers, rclone sync and children stop for a migrated connection.
   Obsolete managed copies are removed. Retained native, sync or backup
   copies and every not-yet-migrated connection are labelled **not isolated**
   in Settings and the CLI.
6. Qualification: native MCP with distinct UIDs, account switch,
   rotation/restart/crash, browser approval and denial, expired/replayed
   approvals, refused direct guarded calls, partial upgrade/disconnect, and
   one fresh provider sign-in on an approved disposable account.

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
