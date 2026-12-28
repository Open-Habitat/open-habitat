---
created: 2026-12-26
updated: 2026-12-28
type: feature
reporter: jari
status: in-progress
priority: normal
related: ['@scheduled-agent-runs', '@handoff-moves-open-questions']
preparation: ready
lane: schedule-continues
---

# A scheduled run can continue in the previous run's conversation

## Description

A person on a pilot installation has a daily assistant run: every morning it goes through mail and open matters and reports. After four days away there are four conversations in the rail. Each has its own report and its own questions, partly about the same matters, and answering one does not tell the others. The person asks that when the previous conversation is still open, the next run would continue in it.

The maintainer, 26.12.2026, asked to work out: how continuing in the same conversation works, how it is set, under which circumstances it happens, how the conversation is chosen, and what happens to the growing context. He raised two ideas without choosing: an assistant that is an endless loop and offers the Jatkumo card now and then, or one that carries out the Jatkumo by itself.

Today every run is a new conversation. That was chosen on 29.11.2026 (`scheduled-agent-runs`, `design.md`) for bounded context and cost, and it stays right for runs that stand alone. This issue adds a choice; it does not replace that default.

## Chosen direction

A schedule can opt into returning to its latest open private conversation.
Archiving it starts the next run fresh. In the same conversation, a dated run
start separates today's work from earlier runs. When context grows, condense
the older part into a note the person can correct; don't move the conversation.
The default still starts a fresh conversation each time. See
[ADR 0057](../../docs/decisions/adr-0057-scheduled-conversation-memory.md) for
the admission, run-boundary and memory decisions, and [result](result.md) for
the pinned-runtime evidence.

## Implementation plan

Keep continuation unavailable to real schedules until the final slice. The
first runtime slices can be checked with synthetic schedules and no real
subscriptions. Each line is a separate worker brief, not a reason to take on
its successor.

| Slice | Main files | Acceptance and dependencies |
| --- | --- | --- |
| A. Identify one run, including its retry | `internal/scheduleblock/`, `internal/daemon/{schedule_runs_linux,schedules_linux,schedule_history_linux,schedule_fallback_linux,process_interrupted_linux,pi_events_linux}.go` | Reserve an admission ID and persist native start/settle evidence in the existing run record; add a v1 read and an old-reader refusal fixture. Test yesterday's success, old open question and old quota error followed by no new reply, a retry, a later person turn, a rewind and restart at each write boundary. Old activity never settles or blocks fallback for the new attempt. Preserve the fresh-run default and previous fallback eligibility. |
| B. Qualify the pinned memory primitives | `internal/daemon/pi-device-test/schedule-memory.test.mjs`, `internal/daemon/pi-device-test/fixtures/schedule-memory*`, `internal/daemon/compaction_linux.go` and the existing Pi companion extension | Independent of A until integration. Prove an exact checkpoint cut/revision through the pinned writer, including when native preparation finds no cut, with rollback/readback on failure. Prove a recent whole batch plus a corrected note through another automatic cut, restart, and fallback model. The real-subscription transport check is [ready to run](claude-subscription-proof.md); a transport failure blocks release for that route, not the stubbed work. |
| C. Admit and restore | `internal/daemon/{schedule_runs_linux,scheduled_wake_linux,conversation_linux,conversation_handoff_linux,schedule_model_linux}.go` | After A. Race sends/visibility/handoff against claim using repeat tests with CPU throttling and reply jitter. Test busy wait and expiry, simultaneous due and Run now, archive/restore/deletion, sharing and committed or incomplete handoff. No schedule input or output in shared history, no lost held send, and the person's next turn uses their original model and thinking after success, abort and fallback. |
| D. Keep the note in place | `internal/daemon/{compaction_linux,history_linux,history_blocks_linux,process-extension.mjs}` and a scoped memory extension if needed | After B; can proceed with C if the daemon hook has a fixture caller and the workers do not share files. Clean results before measuring; retain exact recent speech and complete calls; check the 100k boundary and the smaller usable fallback window; prove 3-day shrink with reported reason, one cut or no-op for a fixed floor, provider failure, and a newer owner correction surviving reload. No new transcript store. Join it to admission only after C. |
| E. Expose the option and the note | `contracts/v1/agent-schedule.schema.json`, the v1 conversation/history schemas, `internal/daemon/schedules_linux.go`, the agent schedule CLI, `web/src/app/{SchedulesPage,ScheduleLines,HistoryView}.tsx`, `web/src/app/compactionView.ts`, text locales and the component catalog | Define wire shapes alongside A/B, generate bindings once agreed. UI can work in parallel on fixtures after the shapes settle; daemon wiring follows C/D. Opt in by command or on the schedule page; default unchanged. Group by conversation and link to exact runs, render note rows/sources and the shortened-tail reason, support revision-checked correction/removal, preserve drafts and search. Check all catalog languages, Explain cards, UI reference, browser specs and phone layout. |
| F. Qualify and enable | Native upgrade fixtures, schedule and memory browser specs, `docs/operations.md` | After A–E. Old readers cannot dispatch newly versioned records; no duplicate send after a restart or release switch. Repeat the busy/send races under load, run the focused specs and fast web checks, confirm the real Claude proof on the release pins, and verify a many-day synthetic absence. Enable only after the history and correction UI is present. |

## Acceptance Criteria

- [x] A prototype shows the missed days and the maintainer chooses Jatkaa and Tiivistyy.
- [x] ADR 0057 records targeting, busy/archive behavior, and the growing context; the offline runtime proofs and real-subscription recipe are ready.
- [x] A: Primary and retry boundaries survive restarts. Ordinary schedule records round-trip in v0.3.0's format; its reader refuses admissions.
- [x] B: The pinned Pi writes an exact cut even when `compact` finds none; a revision keeps the same cut and retained batches, and rejects a stale base in the fixture.
- [x] B: The corrected note survives model fallback, an automatic cut inside the turn, restart, and rebuilding Claude's offline mirror.
- [x] B: With the production companion on Pi 1.11.0, failed and torn saves leave the prior checkpoint authoritative and the next write readable, even during automatic compaction.
- [x] D (fixture): measure after cleanup, condense once at the working limit without splitting a tool batch, report a fixed floor or failed note, and reload the newer owner revision without reviving removed rows.
- [x] C: A continued occurrence waits behind admitted work, shares no private run with participants, and hands the conversation back with the owner's selection. Native replays and ordering tests cover sends, fallback, abort, rewind, writer exit, expiry and target changes; continuation remains off.
- [ ] Finish the remaining slices and qualify the real Claude transport before enabling. Managed compaction must use the guarded conversation launch and check that the next request still fits if a cut fails or is cancelled.

## Comments

### 2026-12-26T06:06:11Z · @conductor

After the cleanup probe: the bundled pi-claude-bridge, which the probe did not cover, compares Pi's history message by message with what it recorded and rebuilds the Claude session from Pi's history at the first difference (`syncSharedSession` in its `src/index.ts`, `compareHistory` in `src/session-sync.ts`). A replaced tool result should therefore reach Claude as the placeholder. This is read from the code, not run. The first implementation step tries it with a real subscription session, together with whether a reply still comes in time after such a rebuild.

## Decisions

### 2026-12-26T06:54:04Z · @jari

26.12.2026, round 1: direction 1, **Jatkaa**, is the best one for now and the base for going on. Next to riff on: how it works and behaves when the context is getting full.

### 2026-12-26T12:50:49Z · @jari

26.12.2026, round 2: direction 3, **Tiivistyy**, is probably the right one. It answers the need the request came from: one assistant conversation that is always the one going on. He asked what the limit is and how it is controlled.

### 2026-12-26T12:50:49Z · @conductor

Answer given 26.12.2026, for later review. The limit is checked at the start of a run: 100,000 tokens, or less when the schedule's next ordinary run would not fit the smaller window of its own model and its fallback. The last three days stay word for word. In the middle of a turn only Pi's own limit applies, when the window is really about to fill. No setting and no number for the person: what they control is what is remembered (the note's rows, *Korjaa*, *Poista*, their own rows carried on) and compacting at once with *Tiivistä nyt*; lasting rules belong in the schedule's prompt. Alternative: a setting for the limit or the days kept, if use shows a need.

### 2026-12-28 · Recent tool calls

Keep call/result pairs in the recent tail, with earlier results replaced by
placeholders. With calls retained, the round 2 estimates were every 2–3 heavy
mornings or 7 light ones. If the three-day tail cannot fit, shorten it by
whole turns and say so; never loop or quietly condense every morning. Omit
old pairs as a separate step if real use shows a need.
