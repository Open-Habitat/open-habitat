---
created: 2026-12-08
updated: 2026-12-24
type: bug
reporter: conductor
status: open
priority: high
provenance: chat
source_ref: chat:conductor-0812/new-conversation-start-state
lane: unlaned
related: ['@new-conversation-title-lingers']
preparation: pending
---

# Root cause: freshly started conversations show a grey ring and 'Uusi keskustelu' while the agent already works

## Description

Maintainer report 8.12., recurring across many versions: a conversation started from a workspace's front-page button (here a workspace's own start button that launches a secretary agent) sits in the rail with a grey status ring and the placeholder title 'Uusi keskustelu', although the agent is already running its turn (observed: run_active true, events streaming, continuation 'unproven', event_loss true). The maintainer wants a clear explanation of what the grey ring means in this state and why it persists, and a root-cause or architectural fix rather than another symptom patch. Related: new-conversation-title-lingers (title part, fix in progress), rail-settled-stays-running, rail-state-change-visual.

## Comments

### 2026-12-09T03:16:11Z · @jari

(via conductor) Correction from the maintainer 9.12.: the observed conversation was started from a workspace start-page goal button whose configuration gives the conversation its name (goal with name: <Name>, skill: <skill>, start: immediate, guide: none). The name therefore should be there from the first moment; it is not a matter of model title generation, and the new-conversation-title-lingers fix (excerpt of the first message) does not cover it. On the live install (v0.1.13) the daemon's conversation list already reported the configured name while the rail still showed 'Uusi keskustelu' with the grey ring. Second point: the grey ring stays far too long, not just briefly. The analysis did not reproduce a sustained grey ring; reproduce on this exact path and at realistic scale (hundreds of native sessions, several live conversations, real event volume).

### 2026-12-09T03:35:47Z · @agent

Scaled lab reproduced delayed rail activity but not sustained unknown or an unnamed rail on the ordinary path. The correction targets name publication and pre-history activity facts; see result.md for timing, scope and remaining uncertainty.

### 2026-12-09T04:05:09Z · @agent

Focused verification passed after narrowing the pre-history process observation to active turns; unsent drafts remain closable. The wider projection remains open for maintainer review; see result.md.

### 2026-12-24T03:20:31Z · @audit

d5974394c and b8e300f45 publish early activity and goal names while keeping unsent drafts closable. Watch only, per the December 10 decision. If the grey ring returns, capture the first divergent goal, history and rail facts before reconsidering the wider projection.

## Decisions

### 2026-12-10T17:29:13Z · @jari

(via conductor) Jari 10.12.2026: rare; keep watching. No foundational fix now; revisit if the grey spinner recurs.
