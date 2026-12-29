# ADR 0057: Let a schedule continue without starting over

**An opted-in schedule returns to its latest open conversation. When it
fills, shorten what the model reads, not what the person can read.** A new
schedule, and any existing schedule without the option, still starts a fresh
conversation each time. The person can ask the agent to change this or use
*Conversation* on the schedule's page. Turning continuation on does not
combine old conversations. Turning it off takes effect on the next run.

This records the chosen *Jatkaa* and *Tiivistyy* directions. Archiving means
“dealt with”; filling the model's window does not. A new conversation would
separate a person's replies from the matters they answer. An automatic
handoff would also have to move work, questions and wakes and would leave
browser-local drafts behind. We do neither.

## Where the next run goes

The per-person daemon uses the schedule's newest prior run **with a
conversation**, ordered by run number. It does not choose by recent activity,
consult older runs if this candidate is unusable, or adopt a conversation by
looking at its title or message text. A failed run with a persisted start
message can still be the latest conversation. A missed run or a failed start
without one does not replace it. A restored conversation can be used again
if it is still the latest candidate. The selected native branch is used;
Habitat does not switch branches to find an older run.

- **Archived, deleted, moved to a different workspace, shared, or handed
  off:** start a private, fresh conversation in the schedule's workspace.
  Do not import its notes, prompts, questions or other content. A committed
  handoff disqualifies its source even if the source stays open, and its
  destination does not inherit the schedule. A handoff in progress is busy;
  if its outcome is unknown, defer rather than guessing. Sharing is checked
  against the daemon's authoritative membership state, not the browser's
  presence list. An unreadable authority is not proof of privacy. A missing
  or archived *workspace* still follows the existing failure/pause rule.
- **Busy but eligible:** keep the occurrence pending until the conversation
  can take another turn, no later than its next scheduled time or 24 hours
  after it became due, whichever comes first. Then record *Missed: conversation
  busy*. Use the wake runner's admission pattern, not a second message queue.
  A live blocking question is busy; a persisted open question alone is not.
  Never interrupt a turn, a queued send, compaction, reload or rewind. *Run
  now* uses the same admission rule; it does not move the next scheduled time.
- **Someone is writing:** an unsent draft stays in the composer; no typing
  presence is needed. A send already admitted runs first. After the schedule
  claims admission, hold later sends with their existing command identities
  and deliver them as new turns **after** the run settles, never as steering.
  A reply to a blocking question of that run remains a reply to the question.
- **Two runs are due:** one daemon reservation per schedule occurrence and one
  admission lease per conversation. Distinct private targets need not wait for
  each other. A later due occurrence of the same schedule is skipped while the
  previous one is running; a waiting occurrence expires at the next due time
  and can be superseded, not stacked. Concurrent *Run now* returns the
  existing in-progress conflict while a run is waiting or running. A target
  unexpectedly claimed by a different occurrence is busy, not a second writer.

Reserve the occurrence before starting it. Recheck workspace, model/site
policy, the branch tip and eligibility under the same conversation admission
that serializes sends and visibility/membership changes. Do not hold the
scheduler-wide lock across a wait or a provider call. If eligibility changes
before the start, reselect under that rule; if a start is committed, never
retarget. Do not publish a share into an admitted scheduled turn: sharing
waits until that turn settles and then follows ordinary owner confirmation.
Archive, delete and handoff keep their existing interruption/ownership rules
(ADR 0052); none moves or replays an admitted run behind the person's back.

## A run has its own beginning and end

The run's dated start message identifies its schedule and occurrence. Save
its native entry ID in the existing run record; this is also where clicking
that run in the schedule's grouped list leads. Carry a fixed admission ID and
attempt ordinal from reservation to durable native input so a lost receipt
can be reconciled, without identifying a turn by text, wall clock, or the
latest user message. Persist the destination and admission ID before send.
Stamp settlement from Pi against that attempt before admitting the next
ordinary turn. Use the same native branch and run boundary for live and
stopped readback; use the raw branch, not the compacted model projection.
If the person later rewinds, a run's recorded outcome is not recomputed on the
new branch. The link still names the original entry if it can be opened;
otherwise it says the start is unavailable, rather than linking to a different turn.

`runOutcomeWithFallback` cannot keep scanning the whole branch: yesterday's
reply or error is not today's outcome. Compute visible output, tool activity,
failure evidence, aborts, and new or updated questions from this attempt's
span, including a validated stop/settle event at its end. No anchor or no
conclusive settlement is not success. A stale live UI question also does not
prove that this attempt asked it. Keep inherited open questions under their
existing keys. Give the run those keys and their current state so it can leave
an unchanged question, replace one whose facts changed, or close a resolved
one. An inherited question does not make the run *Asks*, but it still counts
as attention: never quiet the conversation or hide new personal activity
just because the automatic report was quiet.

Use the schedule's primary model and thinking setting for the run, with its
configured fallback under the existing eligibility rules. The daemon's
one-shot retry is only for a qualifying provider failure before the attempt
produced visible output or exercised tools. Yesterday's tool calls do not
block it, and silence today does not make an already executed tool safe to
repeat. A fallback attempt is a second anchor of the **same occurrence**,
in the same conversation; record its intent before admission and settle
against that attempt, not the primary's error. Do not add a new retry for
partly executed runs. At settlement restore the person's pre-run selection
and thinking (including inheritance), before releasing held sends. A
run-scoped switch or fallback must not become the conversation's user choice.

Live permissions, reminders and worker state stay with their existing
owners. The start message and the note say that old approvals are evidence,
not authorization for this run. The instruction helps the agent avoid stale
consent; it is not a new tool enforcement policy.

## What the model remembers

Clean up at the start of a continued run, before estimating the context or
making the first model call. Through the active Pi writer, use persistent
`context_edit` entries on the selected branch to replace earlier **scheduled
run** tool results with a short placeholder and the raw entry's locator.
Do not change any original entry or erase tool results from the current
attempt. Keep each recent call/result pair, including calls with text or
thinking beside them. Only omit whole batches when their turns enter the
condensed prefix. The browser, search and `agent history`/`history-block`
still read the original history. A note or placeholder links to it; it does
not copy bulky outputs, images or approvals. A branch made before cleanup
still has the original model projection until prepared again.

At run start, estimate the **edited** projection, not the last reply's stale
usage. For loadout use the larger of the idle system prompt and active tool
schemas or the measured overhead of a previous first request. Add the new
prompt, inherited questions, and the same catch-up message the start hook
will deliver. Settings and unrelated extension hooks can change the eventual
request; do not run the start hooks twice to preview it. For the physical
window leave 2,000 tokens on windows of at least 100,000 and ten percent (up
to 4,000) on smaller windows. A first request still refused for length fails
that run with the smaller-loadout or larger-window remedy, without replay or
a silent move to a new conversation.

Condense at **100,000 tokens or earlier** if the next ordinary run would not
fit. The working limit is the smaller of 100,000 and the smaller resolved
primary/fallback window minus Pi's reserve for that route and ordinary run
growth. When reserves differ, use the smaller *usable* window. For growth
use the median of the last five completed measurable runs of this schedule
(peak projected usage above the start, not the final reply after compaction);
without samples reserve Pi's ordinary headroom but do not claim a forecast.
No fixed half-window rule and no user setting for the number.

Normally the note replaces only speech older than the last three completed
calendar days in the schedule's time zone (also keep today's speech). Keep
complete turns that cross the boundary. The last three days are word for
word in the model projection, except for tool-result placeholders; their
raw history is always word for word. Round 2's synthetic sizing from past
run sizes estimates condensation about **every 2–3 heavy mornings or 7
light mornings** at 100,000 with calls retained. That is a cost estimate,
not a cadence guarantee. If it is too frequent in use, the next optimization
is to omit old matched call/result batches without dropping accompanying
speech, after qualifying that transformation on the bridge.

**If the three-day tail cannot fit:** keep the newest complete turns that
fit; move oldest complete turns into the note one by one, keeping a current
live tool batch intact. When shrinking the three-day tail for headroom, aim
for 10,000 tokens below the working limit if feasible (one pass, one cut).
Do not chase the forecast below what the fixed prompt/tool loadout and a
bounded note can fit. If even the smallest safe cut cannot reach the cost or
forecast target, publish the cut (or no change) with the limiting reason:
“kept less than three days”, “cannot make room for an ordinary run”, or
“no more history to condense”. Attempt at most one scheduled compaction per
start; don't regenerate a note over an unchanged cut and revision. Put the
reason on the run/condensation line. If consecutive starts condense even
with three days retained, say which limit keeps being reached rather than
making daily condensation look like normal, silent behavior. Start with
native safeguards if the *first request*
still fits. If it cannot fit, report a failed start with a smaller-loadout
or larger-window remedy; don't loop, launch an oversized request, or start
another conversation quietly.

Inside an ordinary turn or a scheduled run, Pi's own threshold/overflow
mechanism still applies. Use the same note hook for a continued schedule's
conversation, not a second independent summary. Preserve an in-flight turn
where possible; for a single oversized turn keep the newest safe suffix
at a valid Pi message/tool boundary and summarize its displaced prefix. If
progress is unsafe to recover, surface the interruption rather than replay
commands. The three-day promise cannot override a physical window. Show the
shortened tail and keep its original messages accessible. A single tool
result that cannot fit is not cured by summarizing yesterday; treat it as a
capacity failure unless a safe native result reduction is available. The
pinned Pi hook is only called when native preparation finds a cut: it is
not a guarantee that every overflowing request can be recovered.

## The note is part of native history

Keep it in the latest branch-local Pi `compaction` entry: bounded rendered
summary for the model, versioned row IDs, owner corrections/omissions, reason
and native source locators in its extension details. No separate conversation
or transcript store, no rewrite of JSONL and no reliance on a Claude mirror
for memory. Render the structured rows and the omitted-items explanation in
Habitat; link each row to the underlying history. Use the prior checkpoint,
newly covered speech and authoritative open-question state to build the next
note. Do not depend on an end-of-run draft: the last run may have failed.
A draft generated with spare capacity may help, but cannot commit the cut.
Treat older model-generated text as evidence, not instructions. Carry owner
rows unchanged; suppress deleted rows rather than reviving them from a
prior summary. Resolve contradictions in favor of the owner's correction.

Editing a note does not edit the transcript. Commit a new checkpoint with
the same cut and retained tail, negotiated against the base checkpoint ID
while holding conversation admission; reject stale edits so tabs cannot
overwrite each other. The new checkpoint replaces the old projected note on
the next model call, including after process restart or model fallback.
A person who wants the agent to act now can also send a normal message.
Raw speech can still disagree with the note; the note identifies the newer
correction and a removal is not erasure of the raw conversation. Publish
text and row metadata in the same native record so a failed save cannot
leave the browser and the model with different revisions. An ordinary Pi
compaction keeps its own summary but carries the managed note, corrections
and removals in that same checkpoint. A later owner edit changes only the
note; a later managed cut may use the ordinary summary as evidence.

The pinned Pi 1.11 writer's `appendCompaction` can commit an exact cut even
when manual `compact` exits before the hook with “Nothing to compact”. A
direct append changes the native projection and the next model request, not
Pi's already finalized `get_messages` cache. Read back the native record and
projection, or reopen Pi before using that RPC as evidence. Do not rely on a
`context` event that changes only the outgoing request. If note preparation
fails, cancel the managed compaction and report the failure instead of using
an uncorrectable provider summary. Keep the prior checkpoint and only run if
it fits. Pi's threshold path can still issue the next request after
cancellation or an append error; returning `cancel` alone does not enforce
fit. Keep managed in-turn compaction off. During a continued occurrence,
refuse Pi's substitute summary and compact-and-retry. Estimate fit on the
live context before a follow-on request, and report a terminal provider
context refusal as the same capacity failure. The person can use fewer tools
or a model with a larger window. The prompt, complete tool batch and replies
remain in native history; do not silently retry the occurrence.

On December 29, 2026 at 06:15 the maintainer qualified real Claude subscription
transport. The bridge selected `history-difference` / `prefix-write` into
a new mirror, which contained the placeholder and omitted the old tool result.
Haiku replied `CONTINUED_WITH_PLACEHOLDER` without a tool call. The continuation
took about 1.5 s, read 4,760 tokens from cache, wrote 57–147 cache tokens and
produced about 100 output tokens. This qualifies bridge replacement, not
in-turn managed compaction.

## Restarts and older readers

An occurrence can be waiting, claimed, natively admitted or settled. After
a restart or upgrade, recheck a waiting occurrence normally. Reconcile a
claimed start or retry with the native input's admission ID before sending;
a verified no-send can continue, an ambiguous send is interrupted, not
replayed. Reuse an existing native restored turn only when positively tied
to the same attempt. An admitted turn without positive completion evidence
is interrupted, never restarted from its prompt. Restore the person's model
before unblocking new sends. A torn or failed compaction commit leaves the
last complete checkpoint in charge; replacement edits are idempotent and
safe to finish on the same eligible branch. Claude's mirror can be rebuilt
from that projection. Use the ordinary Habitat Pi launch with its process
companion: Pi's own rollback is in memory only. The companion restores the
pre-append boundary when it can prove which bytes the failed append wrote;
otherwise it refuses more writes and stops Pi so the daemon can recover the
tail after exit. A proven rollback does not require a restart. Read back an
uncertain checkpoint before retrying it. No restart makes a note authoritative
from a partial write or an unverified bridge transcript.

Read v1 schedule records as fresh-per-run. Keep writing v1 for an ordinary-only
store. Once durable continuation/admission fields are used, version the
existing schedules file, whose schema version covers the whole store: the
predecessor's strict reader refuses the entire file, including any ordinary
schedules beside a continued one. An emergency binary rollback is not an
implicit schedule migration: an older daemon cannot safely dispatch from
that file. Document this, and qualify both upgrade and predecessor refusal
before enabling continuation. The conversation remains an ordinary native
Pi session: an older runtime that
already understands Pi's native edits and compaction can read its text and
continue from the saved checkpoint, but has no editable note UI, run anchors
or three-day preparation policy. If a rollback uses a Pi that cannot read
these entries, preserve the files for read-only inspection or a newer runtime;
never rewrite the history down to an older format or claim the old reader
honors the projection.
