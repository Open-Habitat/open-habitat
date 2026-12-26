# Result: prototype round 1

Waiting for the maintainer's choice. The round is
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
