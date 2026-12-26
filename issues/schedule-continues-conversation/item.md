---
created: 2026-12-26
updated: 2026-12-26
type: feature
reporter: jari
status: open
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

## Working proposal, not decided

- A schedule can continue its previous run's conversation. The person asks the agent for it, as with the rest of a schedule, and the schedule's page shows it.
- The rule needs no choosing: the conversation is the schedule's latest one, if it is still open. Archiving it means "dealt with", and the next run starts a fresh one.
- The run comes in as a dated message marked as the schedule's. The agent updates what is still open instead of reporting it again.
- When the conversation has grown large, the schedule moves to a new one by itself at the start of a run, never in the middle, carrying the open matters and questions; the old one is archived with a link.

## Acceptance Criteria

- [ ] A prototype round shows the week with several missed days (done: `result.md`), and the maintainer has chosen a direction.
- [ ] The choice covers how it is set, which conversation is continued, a busy or archived conversation, and the growing context.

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
