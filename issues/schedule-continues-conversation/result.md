# Result: decision and offline proof

[ADR 0057](../../docs/decisions/adr-0057-scheduled-conversation-memory.md) records
Jatkaa and Tiivistyy. Keep call/result pairs in the recent tail, replace
prior results with placeholders, and condense older complete turns in place.
Round 2 estimated every 2–3 heavy mornings or 7 light ones with calls kept.
If even three days cannot fit, keep fewer complete turns and explain it on the
run, not in a silently recurring compaction loop. Omission of old pairs is a
later optimization if needed. No product behavior changed.

## What the proof established

```sh
bash scripts/prepare-pi-test-deps.sh
node --test internal/daemon/pi-device-test/schedule-memory.test.mjs
```

- **Pi 1.11.0 / Claude bridge 0.13.3 (release patches applied).** Pi loads a
  synthetic native session. The actual bundled comparison reuses an
  unchanged mirror, sees the edit at the old tool result, backs up to the
  last safe cut before its call, and builds a new mirror with the matching
  call/result IDs and the placeholder. The untouched report and original
  Pi tool result survive. This test ends at the transcript the SDK would
  resume; it does not simulate Claude Code accepting it.
- **Automatic compaction with a note.** With a small fixture window and a
  loopback Completions stub, the first request sees the old note and exact
  recent speech. A live tool result crosses Pi's threshold. Pi runs the
  extension-provided cut after the tool executes and before the next request,
  still inside the same scheduled turn. The second request has one note,
  the current prompt and the intact live tool pair. The expanded prefix is
  still on disk, and the checkpoint reloads without the fixture hook.
- **Limit:** three days verbatim in the model window cannot be unconditional.
  The proof shows the nearest behavior: a shorter model tail under window
  pressure while original history remains available. It does not prove a
  production note generator, editing API, or a recovery cut for a single
  oversized tool result. Pi's default compaction can run if an extension
  handler throws; report and cancel explicitly on the managed path instead.

The maintainer ran the [subscription recipe](claude-subscription-proof.md)
on December 29, 2026 at 06:15 against a real Claude subscription. All checks
passed: the bridge chose `history-difference` / `prefix-write` and made a
new mirror with the placeholder but not the old tool result. Haiku replied
`CONTINUED_WITH_PLACEHOLDER` without a tool call. The continuation took about
1.5 s, read 4,760 cached tokens, wrote 57–147 cache tokens and produced about
100 output tokens. This qualifies the transport and mirror replacement, not
in-turn managed compaction.

## Slice B: exact checkpoint and correction on the release pins

**No behavior is enabled.** This slice adds executable qualification, not a
production command, note schema or schedule store. `runtime/` is unchanged.

- The pinned Pi 1.11.0 RPC returns `Nothing to compact` before its manual hook
  when native preparation finds no cut. A fixture command on the same live Pi
  calls `ctx.sessionManager.appendCompaction(summary, cutID, tokensBefore,
  details, true)`, which is available on the runtime manager but not on the
  extension's read-only type. Two one-record appends publish the initial note
  and its correction at the same native cut; the fixture rejects a stale
  base ID and checks that the projected tail is identical. Pi's next request
  uses the correction without a restart. `get_messages` immediately after the
  direct append still showed the old cached finalized messages in the probe;
  use the native record and projection for readback, not that RPC. A new Pi
  starts from the corrected projection.
- The reopened Pi switches to a second loopback model. An automatic threshold
  cut happens after tool execution and before the next request, with no
  summary-provider call. It carries the owner correction and preserves the
  current tool batch byte-for-byte; the old report and original tool result
  remain in raw history. The actual Claude bridge comparison and transcript
  writer are exercised on the two reopened projections, before and after the
  automatic cut. The fixture runs Pi's `convertToLlm` first, as required at
  the provider boundary. The bridge replaces the superseded note and later
  drops the newly condensed speech without losing the live call/result pair.
  This is offline transcript evidence, not Claude Code accepting the resume.
- The original fault probe omitted Habitat's process companion and reproduced
  an upstream problem, not an unguarded write in an ordinary Habitat
  conversation. With the production companion loaded on Pi 1.11.0, a
  direct `appendCompaction` that throws before or during a write leaves the
  file byte-for-byte unchanged and the live leaf at the prior checkpoint.
  The same writer can then save a revision at that leaf, readable after
  reopening. Read back an uncertain receipt before retrying. These checks
  do not prove power-loss durability.
- **The existing guard also protects automatic compaction inside a turn.**
  After either append fault, Pi reports compaction failure and still makes
  its next request on the prior checkpoint. The failed note is absent,
  every history line parses, and the reply from that same turn survives
  reopening. Ordinary user, assistant and tool result appends also recover
  on the same writer after real kernel `ENOSPC` on a private 1 MiB tmpfs.
  The separately tested unproven-tail path refuses writes and stops Pi.
  A cancelled or failed cut does not gate the next model request; check
  actual fit and interrupt if unsafe. No Pi patch or automatic replay is
  needed for this qualification.
- **Upgrade/downgrade:** `TestScheduleV030OrdinaryRunRoundTrip` installs the
  actual v0.3.0 store files, runs a due catch-up and a manual dispatch against
  a deterministic starter, and compares all three emitted files byte for byte
  to v0.3.0's output. This includes the fallback and thinking sidecars and a
  historical fallback. The old strict reader accepts those same bytes. To
  regenerate, copy `schedule_v030_linux_test.go` and the fixture directory's
  `record_linux_test.go` into `internal/daemon/` in a disposable archive of
  tag `v0.3.0` and run `go test ./internal/daemon -run '^TestRecordScheduleV030$'`.
  The existing native schedule tests cover actual fresh-conversation startup;
  this fixture tests schedule dispatch, settlement and the stored format.

D can use the exact writer and native readback behind conversation admission,
with the process companion loaded before the write. F still owns the
real-subscription transport check and the enablement gate.

Checks: eight pinned Pi cases, repeated with reply jitter; the v0.3.0 replay
on both trees and under Go's race detector on the current tree; focused Go
schedule and compaction tests; `scripts/test-web-fast.sh` (3,170 tests); and
21 focused browser cases in `scheduled-runs` and `schedule-fallback`. An
extra 4× CPU / 200 ms jitter browser run passed 15 of 21; six hit their
unchanged 30-second test timeout. The ordinary focused rerun passed all 21;
this slice changes no browser or dispatch code and makes no browser race
claim.

## Slice A: what the next slice can rely on

An ordinary run still creates its own conversation and uses the existing
settlement path. No setting, route or scheduler can opt in yet. The dormant
path reserves one ID in the run record; the primary and its one permitted
fallback have separate attempt numbers. `dispatchScheduleAttempt` takes an
already-reserved conversation. It writes the destination and dispatch intent
before calling the generation-bound Pi companion. Pi writes the identity on
the native user entry before provider I/O and appends the settlement with that
entry's ID before announcing idle. A lost receipt isn't permission to resend.

Readback uses raw ancestry between those two entries, not the latest reply,
the model's compacted context, or a stale live question. A persisted old
question keeps the conversation out of Quiet without making the new run
*Asks*. The native start gives the model current question keys as context;
quieting checks again after saving the result. A later person turn or rewind
can prevent quieting and fallback without replacing a proven outcome. The
record holds the original locators across a rewind. An un-dispatched claim
is still safe to recheck; a dispatched attempt without positive settlement
is interrupted, never replayed. Slice C still owns target eligibility,
rechecking and expiring claims, holding ordinary sends, and restoring model
and thinking before handing the conversation back.

The Go tests cover the write boundaries for both attempts, including a torn
settlement, with a new controller on each read. The pinned-Pi loopback test
kills Pi with the provider held, after the reply write, and after the
settlement write. Reopening does not make an already written input eligible
for another send. The native fallback test retries in a branch that already
contains earlier output and a quota error. A live blocking question keeps the
native turn open; it does not supply a terminal outcome on its own.

The v0.3.0 replay fixture also passes on A: the new scheduler dispatches and
settles both due and manual runs and produces the tagged writer's exact v1
bytes. The actual tagged reader accepts those bytes and refuses a generated
v2 store. To repeat the check, copy the files from
`internal/daemon/testdata/schedule-v030/after/` into a synthetic home's
`.local/state/open-habitat/` (private directory and files). Generate the v2 home with
`OH_SCHEDULE_COMPAT_V2=<fresh-home> go test ./internal/daemon -run '^TestScheduleAdmissionRestarts$'`.
Copy `internal/daemon/testdata/schedule-v030/read_admission_linux_test.go` into
`internal/daemon/` in an export of tag `v0.3.0`. In that export, run
`TestScheduleAdmissionV030Reader` with `OH_SCHEDULE_COMPAT_HOME` set to each
synthetic home and `OH_SCHEDULE_COMPAT_MODE` set to `read` and `refuse`
respectively. The version is store-wide, as clarified in ADR 0057; tonight's
ordinary-only store remains v1.

Checks: 20 race-detector repetitions of the Go write-boundary matrix and 10
pinned-Pi restart repetitions on one loaded CPU; the tagged reader/writer;
the focused Go and Pi suites; `scripts/test-web-fast.sh`; and all 28 focused
browser cases with seeded reply jitter. At 4× browser CPU throttle and
250 ms reply jitter, six cases hit their unchanged 30-second budget. B also
observed six 30-second timeouts without the A changes. This is not a browser
race fix.

## Slice C: admission and handing the conversation back

Continuation still has **no public setting, schema or request**. Only a fixture
can select it. A continued occurrence reserves its ID in the existing v2
store before looking for a writer. A busy target keeps that one reservation
until the next due time or 24 hours, whichever comes first. The ordinary-only
store still uses the tagged v0.3.0 bytes. A missed or unstarted attempt does
not replace the latest started conversation.

The lease covers preparation, start, retry and hand-back. It is checked
against native ownership, workspace, archive, handoff and membership in the
same admission that receives people’s sends. A person already admitted goes
first. Later Send, Steer and Follow-up commands wait with their existing IDs
and use the ordinary durable unsent path; a blocking question’s answer stays
on its separate path. A reaped writer releases its own lease. No composer or
draft feature changed.

On Pi 1.11, temporarily calling its setter is not enough: Pi writes the live
thinking level at prompt start and otherwise resumes the model named by the
last physical reply. The companion saves the owner’s effective selection
before borrowing it, suppresses the schedule’s selection writes, and restores
before Pi announces settlement or starts deferred work. Assistant records
keep the model that actually produced each reply. A crash before restoration
is repaired before RPC input on the next managed launch; a rewind does not
reinstate a snapshot over later ordinary input or a later owner choice.
If the owner's model is no longer available, startup reports
`schedule_owner_model_unavailable` and names the saved choice without sending
any held words. The unfinished selection stays native until the route returns
or the owner makes an explicit choice.

**D integration:** replace the no-op `prepareContinuedSchedule` in
`internal/daemon/schedule_continue_linux.go`. It receives the leased writer,
resolved route and exact prompt before `dispatchScheduleAttempt` on a reused
conversation. A note error cannot be treated as permission to dispatch. The
adapter must carry D’s typed result and keep its failure/usage evidence; before
supporting a provider fallback during preparation, distinguish it from a
retry of a natively admitted start. The latter requires the existing start
and settle anchors. Neither operation may replay a lost native send receipt.

**E contract handoff:** use an optional schedule `conversation_mode` of
`fresh` (also the absent default) or `continue`. Keep waiting distinct from
native running in the run projection and surface a skipped `conversation_busy`
reason. Group by `agent_id` and link to the native attempt’s `start_entry_key`;
a missing start stays unavailable, not linked to another turn. Use a separate
active-run model fact (provider, model, thinking), not `startup_choice`, for
the live badge: last history reply alone cannot name the route about to answer.
Keep owner model choice separate so a later person choice wins after the run.
For `schedule_owner_model_unavailable`, show which model is unavailable (the
owner choice on the failed startup), and show the held words as not sent. Use
the conversation's own model picker: an explicit selection retires the leftover
scope before sending, not a separate recovery dialog or an automatic fallback.
The share confirmation must say that earlier scheduled reports become visible
and the next run moves to a private conversation. An owner-confirmed invitation
can publish only after admission ends; it shares settled history as before.
Keep the continuation selector a pure schedule decision: reservation calls it
under the schedule store lock.

**F qualification:** exercise real opt-in and draft preservation only after
E is wired. Repeat the busy/send and invite/claim orderings under load; qualify
an upgrade and old-reader refusal with a waiting occurrence and a retry. The
managed fit-after-cut and real Claude transport conditions below still gate
enablement.

Checks: the native owner-model fixture covers success, fallback, abort, loss
of the writer before restoration, an unavailable owner model, a later choice
after rewind, and starting fresh rather than importing a shared conversation.
Claim races exercise sends, sharing, archive, handoff, compaction and rewind.
Queue clearing during settlement also leaves the lease in place. The ordering matrix passed
five times under Go’s race detector on a contended CPU with 250 ms seeded
provider jitter, and three more times after the final review fixes. An
ordinary native start, send, settle, wake and restart
produce byte-identical JSONL with the embedded scope present, missing or
replaced by a module that throws on import. The ordinary v0.3.0 store replay,
focused Go regressions, 39 pinned Pi cases, 67 browser cases at standard
budgets and `scripts/test-web-fast.sh` (3,170 tests) passed. Under 4× browser
CPU throttle with 200 ms jitter, 12 of 15 passed; all three runs of the held
history spec reached its unchanged 5-second first-render budget. Pre-C main
reproduced the same failure on the same assertion in all three repetitions.

## Slice D: the guarded native checkpoint

Nothing is enabled. `internal/daemon/schedule-memory.mjs` runs in the pinned
Pi fixture with the actual companion writer and a loopback completion. No
ordinary `compact`, overflow, scheduler, runtime or wire behavior changes.

**For C / integration:** wire `prepareScheduleMemory` through the
`prepareContinuedSchedule` lease hook before `dispatchScheduleAttempt`, not
through the `schedule_attempt` dispatch itself. Keep the existing guarded
Pi writer, and resolve the two routes and Pi reserve per route under the
same policy that admits the attempt. Supply branch-selected start/settle IDs
of earlier attempts (exclude this occurrence), the last completed measurable
peak-minus-start observations in chronological order, authoritative question
keys/text/sources, and the upcoming prompt, system text and active tool
loadout including any preflight additions. No growth sample means no forecast.
When no cut is made or a note fails, only proceed on `mayStart`; when even the
loadout will not fit, report the smaller-loadout/larger-window remedy. Keep
`limit.kind`/`limit.route` as well as `reason` and `shortTail` so a repeatedly
hit limit is visible. The caller must enforce a single preparation per
attempt, recheck admission after a completion, and reconcile a lost write
receipt on disk before sending, never regenerating the same cut. A published
`occurrence` prevents a second cut on the fallback. Native append/readback
exceptions are not permission to send; reopen or reconcile before writing.

The parent chose one isolated, tools-off completion on **the attempt's
resolved route** (primary or configured fallback), not a new model or
provider. It uses that route's normal credentials, price/quota, and at most
2,048 output tokens; there is no note retry. A provider failure leaves the
prior checkpoint in charge. The returned private provider error is for the
run's existing fallback classifier only; qualifying failures may transfer the
attempt to the configured fallback before any prompt, never print or persist
the raw error. Keep any billed usage on the run even if a note wasn't saved.

**For E:** the latest native `compaction` record carries the rendered note
and `details.kind = oh-schedule-memory`, `schema_version = 1`, revision,
rows, question state, removal IDs, limit and reason. Row sources are raw,
branch-local Pi entry IDs; use the existing history locator rather than
linking to the model projection. Each model and its native `usage` are on
the checkpoint that incurred the call (`details.writer` and `usage`);
a revision carries no new usage. Under owner admission,
`reviseScheduleMemory(ctx, baseCheckpointId, changes)` replaces or removes
rows at the same native cut, rejects a stale base, and leaves original
speech and tools intact. No history display or edit endpoint is provided
in this slice.

**Enablement:** the writer qualification landed, but the idle implementation
still cannot be used as an in-turn hook. `managedScheduleAutoCompactionEnabled`
is fixed to `false` and there is no managed native compaction handler.
Before registering one, qualify the fit check at the *next request* after a
cancelled or failed native cut, and a live oversized batch. Returning `cancel`
alone is not that check. The real Claude transport remains unqualified.

Checks: 21 pinned Pi cases, three repetitions on one CPU with 200 ms reply
jitter; 19 focused Go compaction, fallback and v0.3.0 replay tests under
`-race`; 21 focused schedule/fallback browser cases; fast web checks (3,170
tests). The broader daemon package run reached the local command cap;
the focused Go repeat passed after rebasing. No browser race fix is claimed.

## Slice E: guarded runtime preparation (first part)

Still dormant. Only the fixture continuation selector can reach this path.
`prepareContinuedSchedule` now uses the same generation-bound companion and
leased native writer as the scheduled prompt. Its durable preparation intent
is separate from native dispatch. An uncertain reply fences the writer; a
complete native checkpoint can explain what was saved, but never authorizes
another note call or another send. A preparation interrupted before dispatch
is not replayed. A failed note leaves the prior checkpoint authoritative and
only allows the run to start if the conservative fit check passes. The note's
outcome, checkpoint, shortened-tail flag, limiting route and billed usage
stay distinct from the run's outcome. A native fallback checks fit but makes
no second note. A note-provider failure does not consume or trigger the
ordinary provider fallback; qualifying failures of an admitted run still use
its existing fallback rules.

The parent chose an estimate, not a Pi preview API: the larger of idle
system/tools and a measured prior first-request overhead, plus the prompt,
inherited questions and the catch-up that will actually be delivered. The
physical fit check allows 2,000 tokens of margin at windows of 100,000 or more,
and ten percent up to 4,000 below that. Native settlement records a growth
sample only when it has usable provider input/output observations; the daemon
uses the last five completed measurable runs of that schedule, including
runs in a different conversation. No sample means no forecast. A stubbed first
provider request refused for length fails with the smaller-loadout/larger-window
remedy and does not compact and replay. No managed in-turn hook is enabled.

## Slice E: continuation choice, run starts and the memory note

The Settings experiment, **Continuing schedules**, is withheld in the shared
release catalog. A saved or hand-edited choice cannot turn it on until F opens
the mask. A legacy reader still gets the old run projection, and a store with
only fresh schedules keeps v1. Turning off effective continuation leaves the
choice saved, settles an unstarted reservation as skipped and never interrupts
an admitted turn. The run lists acknowledge the reservation separately from
native activity and link to that run's first proven entry. Note failures and
capacity warnings do not stand in for the answer's outcome.

The owner can open the latest managed note at its history mark, go to the
original messages, correct a row or remove it. Only a readback from the same
native branch confirms a correction. While a scheduled attempt works, its
actual model and thinking appear in the model disclosure; the owner's model
stays separate. If the owner model is unavailable after a restart, the normal
picker offers a replacement and Retry sends held words only after the native
owner scope has been retired on that route.

The parent confirmed the existing sharing boundary: do not convert an
ordinary conversation to Multiplayer. The warning is part of the existing
owner invitation, shown with a synthetic Multiplayer binding in the lab.
Publication still waits for admission, and the next scheduled run does not
enter the shared history. No additional sharing entitlement is introduced.

### Try the withheld UI in the synthetic lab

```sh
BROWSER_HOST_SCHEDULE_CONTINUATION=1 scripts/lab.sh start
```

Open **Schedules → Pyöräpajan aamukatsaus**. Its three grouped run rows open
their starts; a fourth occurrence missed the deadline. The seeded conversation
contains the shortened-tail note and can exercise the correction and invitation
screens. Only the lab uses a synthetic note writer; the pinned-Pi checks use
the production companion and native readback. The lab switch is not installed.

### Proof

- The v0.3.0 store replay, withheld gate and reserved-run stop, and pinned-Pi
  correction/readback, stale base, owner recovery and scoped-model checks pass.
  The focused pinned-Pi checks passed three repetitions under Go's race detector
  with two-CPU affinity and seeded 200 ms reply jitter.
- `schedule-continuation.spec.ts`: all four cases pass at 1440 and 390 CSS pixels.
  Two more passes at 2× browser CPU throttle with 200 ms seeded reply jitter
  passed at the unchanged budgets. The cases cover the saved choice, grouping,
  native run and source locators, correction, removal, draft and warning.
  The synthetic lab shows those six moments at both widths. The older
  `scheduled-runs` and `schedule-fallback` specs passed all 21 cases.
- Focused CLI and gateway checks, 393 focused web tests, type checking,
  generated UI reference and contract validation pass. The full suites were
  left to the conductor as requested.

F still owns the subscription proof, managed compaction at the next-request
boundary, and the product switch.

### Final polish and review

Checked the six synthetic scenes on desktop and phone after rebasing. The
choice question sits below its rule; the note icon aligns with the title;
source, correction and removal controls share a height; and the correction
uses the standard field and focus ring. The shortened-tail explanation uses a
readable model name, or does not name the model if only an identifier is known.

Astra found two defects. The replacement model could inherit the old thinking
after a restart, so startup now records the chosen level before retiring the
borrowed scope. The native test checks the entry before that marker, not what
a subsequent prompt persists. After an unconfirmed correction, a fresh read
of the same checkpoint can now unlock editing without replaying the write.
The browser test aborts the first submission, observes the unchanged note and
preserved correction, and checks that only a new press resubmits it. Both
assertions failed without their fixes. An immutable patch follow-up found no
further actionable defect. On the rebased tree the continuation spec passed at
both widths, then twice more at 2× CPU throttle with seeded reply jitter. The
ordinary schedule and fallback browser specs passed all 21 cases. The native
schedule checks passed under the race detector, with three more passes of
note correction, owner replacement, fallback and overflow on two CPUs with
seeded reply jitter. The focused CLI, gateway and generated contract checks
passed, as did the UI reference, catalog, type and fast web checks (3,188
tests). The product gate remains withheld until F.

### Original brief for the remaining E work

Implement the contract and UI together, using the chosen Jatkaa and Tiivistyy
moments and the A/C/D handoffs above.

- **Choice and run list.** Start in `contracts/v1/agent-schedule.schema.json`
  and generate both bindings. Expose optional `conversation_mode` on browser
  and agent create/update (`fresh` or absent keeps today's bytes; `continue`
  uses the v2 store). Use the same gate for API, CLI affordance, Settings and
  runtime admission. I recommend the existing masked Settings experiment,
  off by default, offered only after F qualifies it; keep the gate unavailable
  before then, even if a preference is edited directly. Snapshot it before
  entering the schedule store lock (the reservation selector stays pure),
  and recheck before executing waiting or preparing work. Preserve stored
  preferences on switch-off, and define the safe stop for already reserved
  work without interrupting an admitted turn. No changed answers for a legacy
  page with the gate off. In `SchedulesPage` group **continued** runs by
  `agent_id`, distinguish waiting from a native running attempt, show
  `conversation_busy` and the fit remedy, and use the exact start locator
  (`start_entry_key`); don't link a run with no anchor to the latest message.
- **Conversation facts.** Project the scoped model from the lease (provider,
  model, thinking, including fallback), separate from `startup_choice`, and
  use it for the running model badge. In the existing owner model picker and
  unsent message path, name `schedule_owner_model_unavailable` and leave
  held words visibly unsent. Add the warning before confirming sharing:
  earlier reports become visible; the next run opens privately elsewhere.
- **Note and history.** Project only typed native checkpoint details into the
  existing history/compaction row. `scheduleAttempt.Memory` supplies the run
  warning separately, including when a note failed but the run succeeded.
  Present the latest branch-local note, its raw history source links, a
  shortened-tail explanation and correction/removal, using the existing
  history-locator path. Add a generation-bound write operation using
  `reviseScheduleMemory(ctx, baseCheckpointId, changes)` in the guarded live
  writer under owner conversation admission. A stale base reloads without
  overwriting. Read back the committed native checkpoint; never make a
  second store, edit raw speech, or treat a failed receipt as a save. Do not
  register managed in-turn compaction here; F still needs the actual next
  request and subscription proof.
- **Proof.** Fixtures should cover exact run starts, waits and misses,
  note sources and concurrent-tab revisions, draft/search and sharing, and
  phone layout. Use the existing component catalog and Explain rules, all
  catalog locales, UI reference check, fast web and the affected browser
  specs. This is the user-facing half; do not mark the issue testing until
  it is implemented.

## Slice F: opening the opt-in

**Continuing schedules** is available but off by default. Turning it on
allows the person to choose **Continue in the same conversation** for a
particular schedule. New schedules still start fresh. Sharing or archiving a
conversation leaves its history in place; the next occurrence starts privately
elsewhere. Turning off the experiment preserves the schedule's choice and
does not interrupt an admitted occurrence. The synthetic browser lab uses the
real switch now: start it with `BROWSER_HOST_SCHEDULE_CONTINUATION=1`, turn on
Continuing schedules in Settings, and open the bicycle workshop example.

Managed compaction **during a run** remains off. Old, settled history can
be condensed by the idle writer before the next occurrence. During a run,
Pi's threshold compaction does not substitute its own summary. After a
cancelled cut, a fitting tool batch can still reach the next request intact;
an oversized batch stops with the instruction to use fewer tools or a model
with a larger window. An explicit provider context refusal has the same
remedy and does not trigger a replay. The original conversation still has
the prompt, call, result and any intervening replies; a person can resume on
a route with room. This is safe enough to open the experiment without the
managed in-turn writer.

The synthetic week advances the scheduler one calendar day at a time, with
real native Pi turns and a loopback provider. Seven daily occurrences settle
once with distinct anchors in one conversation. The note is made under window
pressure, and a later request uses the person's correction. After archiving,
day eight starts in a new private conversation without the earlier reports
or the correction. Rechecking that due time does not dispatch anything again.

The existing v0.3.0 fixture upgrades from an ordinary v1 store. Its actual
old reader still reads and round-trips the v1 bytes. It refuses to dispatch
from either of the v2 snapshots (waiting occurrence or a reserved fallback
with a durable primary outcome) and leaves them byte-for-byte unchanged. An
older binary cannot run a converted store; it is not a downgrade path.

Astra's independent review found a correction could stop reaching the model
if an ordinary owner turn or **Compact now** replaced the managed checkpoint.
The guarded append now carries the note, exact corrections and removals beside
the ordinary summary. The native API check reads that checkpoint and verifies
both texts in the next request; the pinned writer also exercises a subsequent
edit and managed condensation. The review found no other actionable candidate
in lost or duplicated runs or history projection.

The focused browser checks exercise the real Settings switch, the saved
per-schedule choice, a tab draft carried from one run's entry to another,
the exact history starts, note correction and sharing warning. The standard
pass passed 31 cases across continuation, ordinary runs, fallback and
Settings; the four continuation cases passed three more times at 2× browser
CPU throttle with seeded reply jitter up to 200 ms. The native busy/send,
invitation/claim, waiting expiry, archive and restart checks passed five
race-detector repetitions on two CPUs. The pinned native week, fit/overflow,
note and fallback checks passed two race-detector repetitions with the same
jitter, and all 25 pinned memory tests passed. `scripts/test-web-fast.sh`
passed all 3,209 cases; the UI reference, generated contracts and catalog
checks passed, with no untranslated or stale entries in the additional
language catalogs.

## Changelog

“Schedules can continue in the same open conversation. When it grows long,
older history becomes a note you can read and correct.”

# Prototype round 2: a full conversation

The chosen direction was **Tiivistyy**. The round is
`design-system/prototypes/rounds/2026-12-26-ajastus-jatkaa-2/`; its `NOTES.md`
(in Finnish) has the rules, the numbers, the steps of both rounds in one list
and how to open each moment.

**Axis:** what happens to the conversation when it fills.

1. **Vaihtuu**: the morning's run goes on in a new conversation, unasked.
2. **Ehdottaa**: the agent proposes it on two mornings with the list of what
   would come along; unanswered, it changes by itself on the third.
3. **Tiivistyy** (recommended): the conversation stays, and its older mornings
   become a note that can be read and corrected.

## Findings that shape the choice

- A full conversation in the middle of the person's work or of a run needs
  compaction in place in every direction. Directions 1 and 2 are therefore a
  second mechanism on top of 3.
- Without tool output, what fills a conversation is mostly the tool calls, not
  what was said (34 scheduled runs, sizes only). The limit comes after about
  10 light or 6 heavy mornings; with old calls left out too, about 30 and 18.
  In direction 3, which keeps three days, 7 and 2-3, or 28 and 15.
- The limit of 100,000 stays, for price. Half the window goes: in a small
  window it is less than an empty conversation. Instead the next run must fit,
  measured from the smaller of the schedule's model and its fallback.
- The context ring shows about 10 % when the limit is reached in a large
  window, so it warns nobody.
- Untested: that our own note also applies to Pi's automatic compaction in the
  middle of a run. The probe only ran a requested one.

## For the maintainer to decide

1. The direction.
2. Whether old runs' tool calls may be left out of the agent's memory too, not
   only their output. Recommended.
3. Whether the note is first for schedules only. Recommended.

Direction 3 makes round 1's second question below unnecessary: Habitat would
not start a handoff by itself.

# Round 1 (chosen: Jatkaa, 26.12.2026)

The round is
`design-system/prototypes/rounds/2026-12-26-ajastus-jatkaa-1/`; its `NOTES.md`
(in Finnish) has the rules, the costs, the code findings and the steps.

**Axis:** what stays the same from one morning to the next.

1. **Jatkaa** (recommended): the open conversation. Runs continue in the
   schedule's latest conversation while it is open; archiving means dealt with.
   It moves to a new one by itself when it has grown long.
2. **Siirtyy**: the open matters. Every run is a new conversation that takes
   over the open questions and a note, and archives the previous one.
3. **Pysyvä**: the place. One conversation without end, its older part
   compacted, with a place of its own in the rail.

## Findings that shape the choice

- Almost all of a run's context is tool output. A typical daily run ends at
  about 215,000 tokens, of which 3,000–8,000 is what was said. Carrying one
  such run nearly doubles the price of the next.
- Jatkaa therefore needs earlier runs' tool output left out of the model's
  context. Pi has a native `context_edit` entry, but whether an extension can
  use it for this is untested. Without it an ordinary run passes the proposed
  limit (100,000 tokens or half the window) every morning, and Jatkaa behaves
  like Siirtyy.
- `runOutcomeWithFallback` reads the whole branch. In a continued conversation
  yesterday's reply or open question would settle today's run wrongly.

## For the maintainer to decide

1. The direction.
2. Whether Habitat may do the handoff by itself for a schedule set to continue.
   `internal/daemon/handoff-context.md` says that only the person can start it.
3. Whether earlier runs' tool output may be left out of the agent's memory.
4. Whether Habitat may offer this once when three unread runs are open.

The default for a new schedule stays a new conversation.
