# Can earlier tool output be left out of a continued conversation?

Probe against the pinned Pi 1.11.0 (`runtime/core/package.json`, same pin as
`internal/daemon/pi-device-test`). No real provider was called and no real
session was read. The runnable probe is
[`cleanup-probe.mjs`](cleanup-probe.mjs); it builds the synthetic session and
runs every case below against loopback strict stubs.

**Answer: yes, with the persistent `context_edit` session entry.** At the start
of a run, replace each earlier run's `toolResult` content with a short
placeholder. Pi drops the old output from the model request, every provider
shape tested still accepts the conversation, the history on disk and in the
browser stays complete, and the agent can read the original again. The
`context` event alone is not enough, because Pi's context count and compaction
ignore it. A custom compaction works but costs more machinery and loses the
original message roles.

## How it was measured

The synthetic session is a bicycle workshop's three daily runs in one
conversation:

- 3 scheduled-run messages, 1 person message, 3 assistant reports and 3
  assistant replies — the speech is 731 characters in total.
- 6 assistant tool-call turns (2 per run) and 12 `heavy` tool results of 45,000
  characters each. Before day 4 the session has 29 entries, 137,489 estimated
  context tokens, and the first provider request is 137,466 tokens (550 KB).
- Day 4 adds 3 more `heavy` results in 3 model calls, so its own growth is
  ~34,000 tokens; comparisons below use the **first day-4 request**, while the
  day-4 run is still continuing.

Each candidate was run with three strict stubbed provider APIs:

- OpenAI Chat Completions: every `tool_calls` id must have a matching `tool`
  result before the next message, with no orphans.
- Anthropic Messages: every `tool_use` must have its `tool_result` in the next
  user message, no orphan results, and every historical `thinking` block must
  keep its original signature.
- OpenAI Responses: every `function_call` must have its output, no orphan
  outputs, and every `reasoning` item must keep its encrypted content.
- The Claude and GPT fixtures were transformed from the same night's session to
  carry 10 signed thinking blocks / 10 reasoning items.

Run it with:

```sh
bash scripts/prepare-pi-test-deps.sh   # if the pinned Pi bundle is not installed
node issues/schedule-continues-conversation/cleanup-probe.mjs /var/tmp/agent-scratch/cleanup-probe
```

It writes all measurements to `<dir>/results/probe-results.json`.

## Measurements

First day-4 request, tokens (and whether the strict provider accepted it):

| Case | Completions | Anthropic | Responses | Old output in request |
| --- | ---: | ---: | ---: | --- |
| No cleanup | 137,466 | 137,776 | 138,024 | all 12 results |
| `context_edit` replace tool result | 1,500 | 1,810 | 2,058 | 0 |
| `context_edit` omit tool result (`null`) | 1,305 | 1,612 | 1,863 | 0 |
| `context_edit` omit call+result pair | 707 | 850 | 970 | 0 |
| `context` event replace | 1,395 | 1,705 | 1,953 | 0 |
| `context` event omit | 1,305 | 1,612 | 1,863 | 0 |
| Custom compaction (retain none) | 718 | 735 | 720 | 0 |

Every accepted row passed the strict validator. The day-4 calls also kept an
identical prefix call to call (`prefix=111`): the cleanup is fixed before the
run, new tool results only append. The synthetic usage counts show 35,786 /
1,900 / 2,148 tokens after day 4's own three heavy results, not because old
output stayed.

## Candidate 1: persistent `context_edit`

What was done: at `session_start`, the extension called
`ctx.sessionManager.appendContextEdit(entry.id, replacement)` for all 12 old
tool-result entries (skipping entries already edited). Its replacement is a
short text block; a variant passed `null` to omit the result entirely, and
another also omitted the assistant tool-call entry of each pair (18 edits).
The same worked from `before_agent_start`, but `session_start` is better for
the displayed count (below).

- **Provider acceptance:** all three APIs and all three edit shapes passed.
  Omitting only the `toolResult` is accepted because Pi's
  `transformMessages()` inserts a synthetic `No result provided` tool result
  for the still-present tool call before the request is sent. Replacement keeps
  the tool call and result explicitly paired and preserves historical thinking
  and reasoning blocks; pair omission removes those tool-call turns' thinking
  too (Anthropic thinking blocks 10 -> 4, GPT reasoning items 10 -> 4) and
  would also drop any text written alongside a tool call. **Replacement is the
  safer default.**
- **Restart:** the edits live in the JSONL and survive a fresh Pi process.
  With the extension removed on the next start, the old 12 outputs stayed out;
  the day-4 outputs remained until cleanup ran again. Starting with cleanup
  again added only the 3 new edits (15 total) and the next request was 1,759
  tokens with no old or day-4 output.
- **Later compaction:** after cleanup, Pi's default compaction sent summary
  requests of 914 and 1,349 tokens and contained none of the old output
  (`oldOccurrences=0`), versus 6,839 tokens with all 12 old outputs for the
  `context` event below. The edits remain before the compaction entry; the
  compiled projection does not re-introduce them.
- **Branch:** edits are branch-relative. Navigating to the day-3 report before
  the edits restored the full 137,466-token request. Navigating to the day-4
  message after the edits kept the 1,500-token request (and day 5 stayed at
  1,500). "Survives a branch" is therefore true for branches made after
  cleanup; rewinding before the cleanup brings the old output back, as the
  original history is still there.
- **Model change:** Claude -> GPT Completions and GPT Responses -> Claude both
  passed strict validation with 0 old output; Pi's `transformMessages()` drops
  other-model thinking/signed blocks while keeping the paired tool calls and
  placeholders. With the same model, all 10 Claude signatures / 10 GPT
  reasoning items were preserved unchanged.
- **Context count:** after a `session_start` edit, Pi's
  `get_session_stats.contextUsage` reports the edited estimate: 949 tokens
  (replacement) or 697 (omit) before day 4, instead of 137,489. The first
  actual request is 1,500 tokens, so the count is an estimate, not exact. The
  browser's `contextUsage.ts` deliberately treats any `context_edit` as
  invalidating prior usage and shows "edited"/unknown until the next reply;
  after day 4's reply it shows the new reply's `context_tokens`. Editing in
  `before_agent_start` leaves Pi's count at 137,489 until the run starts.
- **Browser history:** the raw target entries are untouched, so all 12 old tool
  results and their full content remain in history. Each `context_edit` is also
  a history entry, which the browser draws as an empty marker row ("The context
  was edited" / "Kontekstia muokattiin"): 12 markers (18 for pair omission).
  This is probably the only visible cost in the browser and could later be
  collapsed or hidden in product code; it does not affect history completeness.
- **Re-reading the output:** all 12 heavy outputs remain byte-for-byte in the
  session JSONL in every scenario. The agent can read the raw file or use
  `open-habitat agent history list --conversation pi:<id>` and
  `agent history-block show`. A replacement placeholder can carry the entry id
  (the probe's does) to make that lookup direct.
- **Implementation cost:** `appendContextEdit()` exists on the actual
  `SessionManager` in Pi 1.11.0 (the probe logged
  `typeof sm.appendContextEdit === "function"`), but it is **not** in the
  `ReadonlySessionManager` type exposed on `ctx.sessionManager`; an extension
  must reach the runtime method or Pi/RPC needs a public way to append it. The
  public boundary hooks (`turn_end`, `agent_before_settle`) can append
  `context_edit` entries but only after a turn, so they cannot clean a
  previously stopped session before its first model call. Calling `appendContextEdit`
  during `session_start` does not call Pi's internal `_refreshFinalizedContext`,
  but the next request rebuilds from the edited projection; the probe saw no
  stale request. This is a pin-specific type/contract gap to keep in mind.

## Candidate 2: extension `context` event filtering

What was done: the extension recorded a start timestamp at `session_start` and
returned a filtered `messages` list from the `context` event, replacing or
removing `toolResult` messages older than that timestamp on each model call.

- **Works per call:** all three APIs and both replace/omit passed strict
  validation; the first day-4 request was 1,395 / 1,705 / 1,953 tokens; the
  prefix stayed stable across day-4 calls (`111`). It survives restart only
  because the extension runs again (the cutoff is process state, and on the
  next start it filters all earlier output, including the previous day's).
  Branching while the extension is active still filters (a branch before the
  cutoff still had 0 old output), and model switches worked.
- **But Pi's canonical projection is unfiltered.** Before day 4 Pi's
  `get_session_stats.contextUsage` and the browser both still show 137,489
  tokens (the old count), although the actual request is 1.4k. With a 100,000
  window, this trips automatic compaction before the run: Pi sent two summary
  requests of 4,682 and 2,406 tokens carrying all 12 old outputs
  (`oldOccurrences=8` and `4`), wrote a compaction entry, and only then ran day
  4. A later manual compaction was worse: its summary request was 6,839 tokens
  with all 12 old outputs. The `context` event does not apply to compaction's
  own summarization call, and the summary it writes can put old output back
  into the conversation. This fails the cost and later-compaction requirements
  unless auto-compaction is disabled or a custom compaction hook is also added.
- **No browser markers and no disk writes** are its advantage; history is
  untouched, and the raw file remains readable. But the context ring is
  misleading until the next reply, and the filter is only as good as the
  extension being present on every start.

## Candidate 3: compaction with our own cut and summary

What was done: at the start of the continued run, RPC `compact` ran before the
prompt. The extension's `session_before_compact` hook returned a custom summary
built from the branch's speech text (person/schedule messages, assistant
reports) and no tool output, with `firstKeptEntryId: null` (self-retaining;
Pi stores the compaction's own id). No provider call was made for the summary;
the RPC call completed in 3–11 ms across cases.

- **Works:** first day-4 request was 718 / 735 / 720 tokens, all three strict
  providers accepted, prefix stayed stable. The summary preserved all 731
  characters of speech and no tool calls/results or thinking blocks.
- **Restart/later compaction/branch/model change:** the compaction entry is
  persisted, so a plain restart kept days 1–3 out (day 5 request had 0 old
  occurrences, though day 4's own outputs were then present until the next
  morning's compaction). Running compaction again in the same run produced a
  second compaction and a 1,627-character summary chaining the previous
  summary, with no provider calls and no old output. Branching before the
  compaction entry restored the full 137,466-token context; branching at the
  day-4 message after it kept the 718-token context. Switching to another model
  after compaction passed cleanly (summary is plain text).
- **Costs:** all earlier messages become one user-role compaction summary, so
  the original roles and message boundaries are gone; assistant reports now
  read as text inside a user message. Questions, person messages and custom
  messages have to be extracted correctly by our own summary builder, and the
  builder must carry/update the previous summary on every later compaction.
  `firstKeptEntryId: null` works at runtime but `CompactionResult` types it as
  a `string`. It needs a live Pi and an extra `compact` RPC (or extension
  `ctx.compact`) before the prompt; it is not automatic. Browser history keeps
  the raw messages and adds one compaction marker ("The conversation was
  summarised") with the summary text, which is cleaner than 12 edit markers
  but still a new row. Pi and the browser report context size unknown (`null` /
  "after") until the next reply.
- It is a workable fallback if a public RPC/extension surface is required and
  losing message roles is acceptable, but it is not the smallest change.

## Recommended smallest way

1. In Habitat's existing Pi extension, at the start of a continued scheduled
   run on a stopped-and-restarted session, scan the active branch for
   `toolResult` entries from before this run and append a `context_edit`
   replacing each result's content with a short placeholder (for example
   `[earlier tool output omitted; entry <id> remains in history]`). Skip
   targets that already have a `context_edit` on the branch, so restarts and
   several runs are idempotent.
2. Do it before the first model call (`session_start` is preferable to
   `before_agent_start` because Pi's displayed estimate updates immediately).
   Use `ctx.sessionManager.appendContextEdit` for the pinned Pi 1.11.0; record
   that this method is present at runtime but missing from the read-only type,
   or add a small public Pi/RPC path before relying on it long-term.
3. Do not change `toolResult` into `null` unless the few hundred extra tokens
   matter; replacement keeps the assistant call/result pair, thinking blocks
   and reasoning items explicit and gives the model a readable note instead of
   Pi's synthetic "No result provided" error. Do not omit whole tool-call
   assistant messages unless losing any text and reasoning alongside those
   calls is acceptable.
4. Keep the original history and block reader untouched. If the 12+ marker
   rows in the browser are noisy, hide or group `context_edit` markers in the
   browser presentation later; the data needed for reading the original output
   is already there.

## What stays unproven

- No real provider was called. Strict loopback stubs checked pairing,
  signatures and reasoning items structurally, but not real Anthropic/OpenAI
  signature validation, rate limits, prompt-cache billing or real
  `claude-bridge` / `openai-codex` subscription transports (the probe used
  direct `anthropic-messages`, `openai-responses` and `openai-completions`
  fixture providers).
- Cache behavior was measured as byte-identical request prefixes, not as
  provider cache hit rates.
- Real LLM compaction summary quality with placeholders was not checked; the
  default-compaction stub only let us see which text reached the summarization
  request.
- The synthetic session has text tool results only (no images, documents,
  custom messages or external history formats); context edits replace whole
  tool-result content, so image-bearing results would be omitted too and would
  need the raw-history read path if the agent needs them.
- The browser marker rendering and counts come from the history projection and
  `HistoryView` code paths, not a browser run.
- Long multi-week growth, the proposed 100k/half-window switch and
  Habitat daemon integration (waking Pi, running RPC `compact` if chosen and
  then sending the run prompt) were not exercised.
- Whether Pi will keep `ctx.sessionManager.appendContextEdit` callable/stable
  beyond pinned 1.11.0 is unproven; it is the one API-shape risk in the
  recommended path.
