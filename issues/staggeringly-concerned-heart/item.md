---
created: 2026-12-13
updated: 2026-12-24
type: feature
status: testing
priority: normal
provenance: chat
source_ref: chat:conductor-1213/agent-set-title-2
originating_run: 01m9q21bnwe4pf8j3ew29xwdyg
originating_run_kind: technical-decision
lane: agent-titles
lane_seq: 2
preparation: ready
---

# Tell agents to title their own conversation (environment guide and agent skill)

## Description

Implements ADR 0047 (docs/decisions/adr-0047-agent-sets-own-title.md), part 2: tell the agent to title itself.

Add to `internal/daemon/host-context.md` (the environment guide) and `internal/cli/agent/SKILL.md`: once the first request is understood, usually with the first reply, run `agent title set --current`; a few words in the person's language; retitle only when the conversation has clearly moved on; on `title_given` leave it. Scheduled runs and workers need not. Replace the `title create` and "may make model calls" text in the skill. Check on the real models how often an agent titles unprompted and tune the wording from that.

## Decisions

### 2026-12-14T09:22:17Z · @maintainer

Implement ADR 0047 as a per-person, default-off experiment. When on, agent naming replaces the generator and button. When off, retain existing behaviour. Defer permanent removal until graduation; never overwrite a personal title.

## Comments

### 2026-12-14T09:49:36Z · @implementation

The opt-in launch prompt and agent skill now teach a short first-reply title, topic-shift retitling, title_given, and the explicit personal rename path. Synthetic tests checked prompt selection and native command behavior. An already-running agent gets the prompt after stop/resume. Still open: measure unprompted naming and wording on real conversation models with the switch enabled; no real providers or accounts were used in implementation.

### 2026-12-24T03:20:30Z · @audit

8d4499737 and f0f82d4fa ship agent-title-context.md and the agent skill without an opt-in gate. Check unprompted first-reply naming on real models and whether the wording needs adjustment.
