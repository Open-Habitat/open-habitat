---
created: 2026-12-13
updated: 2026-12-18
type: feature
reporter: jari
status: testing
priority: normal
provenance: chat
source_ref: chat:conductor-1213/adopt-runs-row
lane: worker-adoption
preparation: ready
---

# Adopt another conversation's runs into the bottom row

## Description

Jari (13.12.2026): when a conversation takes over runs that another conversation launched (a conductor continuing from a handoff, adopting runs by full id), those runs should show properly in the bottom row (the worker/spinoff pills row) of the conversation that now owns them.

Today the row is driven by Taskfleet's creator-session attribution, so adopted runs stay under the launching conversation and `taskfleet run list --creator-session current` is empty in the adopting one. Waiting on and answering the runs works by run id, so the adopting conversation is functionally in charge but cannot see them.

Wanted: an explicit adoption that moves (or additionally links) a run to the current conversation so the row shows it, and the old conversation stops claiming it. Likely needs a Taskfleet command or field (adopted-by session) plus the Habitat row reading it. Open: should the launching conversation keep showing it greyed out; what happens if both conversations wait on the same run (double answer to an ask).

## Decisions

### 2026-12-14T09:13:17Z · @maintainer

Plan only. Describe attribution, handover, visibility and pending questions before any implementation.

### 2026-12-14T11:57:09Z · @maintainer

Implement the selected Suoraan / Jatkumo (round 2, variant 3) as a default-off per-account experiment. The agent offers a prepared continuation at a natural boundary; the person starts it with one click. Continue in the same workspace with a fresh context. Keep the open panel, prior views and file offers grouped by origin, draft unsent and predecessor history accessible. Transfer active work and one-shot wakes safely before archive; never kill or replay a bound process. This replaces the original planning-only scope, not the policy against building general live-to-live Taskfleet ownership. Verify agent initiative separately from button behavior.

## Agent Runs

### 2026-12-14T12:47:26Z · @worker

The default-off Conversation handoff (Jatkumo) experiment has a working personal-chat path. A newly launched Pi receives `internal/daemon/handoff-context.md` when enabled. The current agent can post an idempotent `open-habitat agent handoff create --current --title … --preview … --text-file FILE|- --idempotency-key UUID --json` offer; it does not start Pi. The owner can inspect or dismiss it, or start a fresh turn in the same workspace and model. The opening is native previous-agent context, not a person-authored instruction. A confirmed opening archives the source and keeps reciprocal links; an uncertain opening is not replayed. Prior assets stay grouped by their original conversation, and draft text remains unsent.

Host-backed Chromium passed 10 handoff/settings journeys, including desktop/mobile, a retained desktop iframe, asset origins after reload and across a chain, start failure and retry, competing clicks, stale and disabled offers, an interrupted switch, and a wake due during the switch (once, in the successor at the original scheduled time). The synthetic launcher used the production CLI parser and per-user agent handler with a fixture socket; no model was called. Focused Go race, contract/generated and full web checks passed.

Keep this issue open. For an initiative trial, enable the experiment, open a new Sol conversation and give it a two-phase task with a natural pause without naming handoff. Observe whether it offers on its own; test the click separately. Active Taskfleet workers, resident helpers, bound processes and ambiguous work are deferred, not adopted or stopped. The successor does not establish a new Taskfleet wait. A wake whose prior delivery is uncertain stays with the original conversation.
