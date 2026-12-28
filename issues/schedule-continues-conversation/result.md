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

The [subscription recipe](claude-subscription-proof.md) is prepared, **not
run**. The first implementation worker will still need to qualify correction
and recovery against the release pins. The plan and dependencies are in
[item.md](item.md).

## Changelog

No entry for this decision-and-test change. For the later implementation:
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
