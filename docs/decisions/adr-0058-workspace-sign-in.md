# ADR 0058: Keep a workspace on one named AI sign-in

**Status: Accepted in scope · 2026-12-29** · @subscription-per-workspace

A contractor uses the same model for their own project and for a customer.
Changing the default model cannot distinguish the two bills. Even a correct
first answer can be followed by a recap on the wrong account.

## Decision

Let one person connect several sign-ins in their existing Habitat account.
Assign a workspace from **Settings → AI → Subscriptions**: each subscription
lists its workspaces next to the others. The name beside the message field
identifies the selection; put usage behind the name where room is short.
A name identifies a choice, not a model or a pool of credits. Habitat must
never move work between sign-ins on its own, in either direction. No fallback
on expiry, a changed identity or exhausted allowance, not even to a site key.
Keep today's experience for accounts that have not opted into bindings.

This is mistake prevention for Habitat-managed launches, not isolation
between programs or files of the same Unix user. Use distinct Unix accounts,
private checkouts and only approved credentials where the customer requires
that isolation; check site keys and external access separately. Neither
arrangement establishes provider permission. Use a seat issued to the actual
person, not somebody else's login.

## What the boundary means

The person's daemon owns the binding; the gateway continues to authenticate
the browser and select the Unix user. An opaque, never reused subscription
ID names one verified provider principal **and paying workspace**, not an
email, label, model, OAuth flow ID or unverified account claim. Reconnect can
repair only that same pair; a different pair needs a new connection. Refuse
routes on which the client cannot determine or enforce the payer. Keep
credentials out of preferences, repositories, prompts, launch arguments and
Taskfleet records. Report unavailable usage as unknown, not as zero; the
figure is not a spending cap.

Resolve the assignment independently of the model, before reading context for
an outgoing request. Verify the actual checkout; a separate clone never
inherits by remote URL. Until explicitly assigned, a workspace in opted-in
mode cannot send anything, including helpers. Linked worktrees must either
resolve unambiguously by verified Git common directory or be refused. Pay
particular attention to the former default account: replacing its native login
must not silently relabel personal work as customer work.

Record the workspace, payer and assignment revision with every managed
conversation, job or run before it can send context. At actual dispatch,
including after refresh, use that exact verified credential and endpoint.
Model changes, retries, restored jobs, helpers and old clients cannot override
it. Histories without provenance or from a previous assignment stay readable
but cannot send or seed a new conversation. Reassignment fences launches,
invalidates queued work and drains or stops prior consumers before committing;
if that cannot be established, refuse. Disconnect leaves a broken binding,
not an unbound workspace. A repair does not send the draft or resume work.

## Starting point and delivery proposals

On the baseline for this decision, Pi 1.11.0 uses the normal agent auth store
and the daemon's conversation, helper, schedule and worker paths make model
choices separately. Existing usage and native login paths are not named-payer
routing. The side-answer repair is separate work: its conversation-owned Pi
and canonical sign-in storage do not make side answers binding-aware.

Start with **ChatGPT through pinned Pi**, if the provider permits this use and
the identity and refresh checks pass on a real login. Ship interactive bound
conversations first, refusing every other managed sender until it proves the
same boundary. Keep one canonical refresh writer and lock per sign-in, with
no credential copies or global active-account switch. Preserve ordinary Pi
resources only where they cannot change the approved request or supply
unbound private context. Do not rely on shell environment inheritance as
proof. Later slices can add usage and helpers, schedules, and then workers.
Taskfleet launch, resume and delegation need a separate contract with its
maintainers. Claude and exact key-slot routing are not accepted designs here.

The delivery issues hold the proposed wire details and tests. The experiment
starts off; turning it off or running incapable software against a saved
binding must not restore default routing. No slice is entitled to enable a
route merely because another one passed its tests.
