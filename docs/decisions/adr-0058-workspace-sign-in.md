# ADR 0058: Keep a workspace on one named AI sign-in

**Status: Proposed · 2026-12-28** · @subscription-per-workspace

A contractor uses the same model for a personal project and for a customer.
Changing the model default cannot distinguish the two bills. Worse, even a
correct first answer can be followed by a recap on the wrong account.

## Recommendation

Let the person add a second sign-in in **their existing Habitat account**.
Give the workspace a private setting, **Only use Studio**, where Studio names
one sign-in, not a model or a pool of credits. In that workspace even a
separately chosen model must use Studio. Elsewhere Studio is unavailable until
the person assigns it there too. No rotation on exhaustion, in either
direction. Without a binding or additional sign-ins, keep today's behaviour.

This controls requests Habitat launches, including delegated work. It helps
ordinary shell commands follow the choice too. It **does not isolate files or
programs running as the same Unix user**. Where a contract requires that even
an independent tool cannot read the other account's code or sign-ins, use two
Habitat accounts with distinct Unix users, private checkouts and only the
approved credentials in each, starting today. Check site keys and external
access separately. A customer should issue a seat to the contractor, not hand
over someone else's password. Neither arrangement establishes provider consent.

## What the setting binds

The daemon keeps an opaque, never reused ID, a label, the registry route
(including payment method and region), and the native account **and billing
workspace** identity where verifiable. A label is not proof of who pays. Show
the provider's identity alongside it; distinguish an operator-assigned key
from a verified subscription. Do not offer a guaranteed binding on a route
that cannot distinguish a replacement payer. Reconnecting the same principal
can repair a sign-in; a different principal needs a new ID. Reject duplicate
connections to the same entitlement. Keep credentials out of preferences,
repositories, prompts, launch arguments and Taskfleet records.

Store the ID with the person's workspace preferences, never in the checkout.
Resolve the target independently of model selection, including for explicit
models. Match linked worktrees by canonical Git common directory to the
owning discovered workspace, not a path prefix or the parent's cwd. Check
that the checkout still belongs to that workspace. On replacement, conflicting
roots or an unknown delegated target, stop for assignment. A separate clone
is a separate choice: in multi-sign-in mode require a choice (including
personal) for new or unclassified workspaces before any inference, even icons.
Show the existing assignments for confirmation when adding the second sign-in.
Apply the identity check on the personal side too: logging the customer into
what used to be the default must not make it available everywhere.

Bind each native session, schedule and run to the chosen identity and workspace
assignment revision before the first prompt. Record references with their
owners, not a second history. For existing unmarked sessions don't guess from
model names: in a newly bound workspace keep them readable and start fresh.
Serialize reassignment with launches: block new work, name and drain or stop
active turns, helpers, processes and descendant workers before committing the
change. Refuse the change if that cannot be established. Invalidate queued
starts, pause schedules and wakes, retire idle runtimes. Old histories remain
read-only; explicitly reapprove schedules with fresh sessions and no carried
memory. No cross-sign-in handoff of summaries, messages, workers or wakes.
Disconnect leaves a broken binding, not a return to the default.

## One path to a request

1. The daemon checks the workspace, recorded owner and revision. Resolve the
   concrete model as in [ADR 0046](adr-0046-model-choice-limits-features.md),
   but only within the allowed route. Check site policy, intended use and
   native sign-in. A profile can choose a model, never a payer. Check again at
   use, including live model changes, retries, continuation and automatic
   calls. Bind the actual credential and endpoint used, not just a successful
   status probe. For Pi, check the selected principal after any refresh and
   use that exact resolved credential for the request. Don't re-read a mutable
   default after approval. Reject credentials from alternate sources and routes that
   can silently change backend. A stale browser cannot override this.
2. Give each additional Pi sign-in a permanent private agent directory with
   its own native `auth.json`. Leave the original in place. Pass that directory
   as `PI_CODING_AGENT_DIR` so a nested stock Pi sees the same store. Teach the
   **pinned** launcher/runtime to take ordinary settings and skills from the
   common home and use the normal session location with an ownership check.
   Use Pi's explicit `ModelRuntime` credential input, including on reload.
   Keep trust, model overrides, extensions that can redirect requests, caches
   and bridge state separate or disabled until checked. Don't link trees,
   copy tokens or switch a global current login. Use one canonical native lock
   per store for login, status, refresh and logout; require safe persistence
   and cancellation before enabling concurrent consumers (see
   [ADR 0055](adr-0055-side-answer.md)).
3. For an eligible Claude connection, run the unmodified Claude Code login
   and every bridge/CLI invocation with the same permanent private
   `CLAUDE_CONFIG_DIR`. Claude settings, trust, MCP and transcripts move too;
   don't merge them. Keep the bridge session mapping with that identity. If
   another auth method can win or provider permission is unclear, decline
   this route. Never broker Claude tokens. For keys, require iron to select an
   exact owner, service and key slot or refuse; the existing person token can
   resolve to a site key and cannot implement that promise.
4. Extend Taskfleet's checked launch contract. Persist an opaque binding and
   revision alongside the resolver, inherit them on children, and revalidate
   them against the actual target on every launch, retry and resident round.
   The same-user resolver returns the checked model and private launch
   selection together; apply it to the actual process, including detached
   panes and structured workers, not to the shared tmux server. Require a
   capable launcher and verified harness, refuse conflicting profile options,
   a missing parent binding or a mismatched native resume. Don't infer this
   from the conversation's model or a shell variable alone.
5. Export matching native directories to child shells. For unselected tools
   give an empty private configuration rather than the personal default, clear
   alternate credentials and offer the same environment in a workspace shell.
   `codex` is not Pi's ChatGPT connection. Warn about independent installs,
   shell startup overrides and external commands; do not claim to control them.

On lost identity, expiry that cannot be refreshed, or a provider quota refusal,
stop. Name the sign-in and reason where the action was requested. Keep the
prompt, pause unattended work for explicit resume and skip optional helpers
with a reason. No fallback on these errors, including to a key. An explicitly
configured alternate model for other failures must pass the same checks on
the **same** sign-in. Show the sign-in on the conversation, schedule and worker
and retain it in outcomes. Scope usage queries and warnings to that ID; show
measurement time, reset and unknown when unavailable. Never promise a spending
cap if the provider can draw extra credits without returning an error.

## Delivery

1. **Prevent unwanted fallback now.** Let a workspace restrict managed work to
   an existing provider route. Apply it to chat, schedules, model changes,
   recaps, titles, icons, compaction and workers or refuse unsupported paths.
   Show blocked attempts. This already prevents a subscription-to-API retry;
   call it a route restriction, not identity verification. Prototype adding,
   assigning and recognizing a second sign-in with fictional accounts.
2. **First two sign-ins of one provider.** Start with Pi's ChatGPT route once
   provider eligibility and refresh safety are established. Ship the private
   stores, verified binding, checkout and session checks, shell defaults,
   per-sign-in usage, schedules and helpers together. Gate on the Taskfleet
   extension above for workers and their children. Until it lands, reject
   managed delegation in bound workspaces; never ship a worker that guesses.
3. **More routes, individually.** Add Claude only after confirming bridge and
   unattended-use terms and testing native account changes. Add exact key
   slots with the gateway and iron owners under a separate authority review.
   Keep unsupported plans out of the picker for bound work.

Before enabling a route, run two destinations with distinct synthetic account
markers. Check both directions through restart, simultaneous refresh, expiry,
reassignment, fallback, linked checkout, grandchild and resident resume. The
wrong destination must see **zero** requests, including metadata helpers. An
upgrade or downgrade unable to enforce a saved binding must refuse the start,
not load it as an ordinary workspace.
