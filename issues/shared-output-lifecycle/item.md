---
created: 2026-12-17
updated: 2026-12-26
type: feature
status: testing
priority: normal
provenance: chat
source_ref: taskfleet:01ma20evdv8s14k6ftkg70y7j3/follow-up:shared-output-lifecycle
originating_run: 01ma20evdv8s14k6ftkg70y7j3
originating_run_kind: spinoff
lane: shared-output-proto
preparation: ready
---

# Show withdrawn outputs and carry a share to a new version

## Description

The first @share-within-server slice removes withdrawn shares from the recipient’s active list and rejects their next read, but the disappearance is unexplained. Add dismissible recipient rows for withdrawn or ended shares, and end grants when the native export is deleted as well as when its address is deleted. Give owners Share with the same people (prefill only), Update share (move grants and end the old ones in one step), and a prefill from the conversation’s people. Do not equate conversation membership with a grant or carry a response across copies.

## Decisions

### 2026-12-21T20:38:04Z · @jari

Jari 21.12.2026: not decided whether to build this. Next action is a prototype round only (the four shared-output follow-ups together in one round); implementation waits for Jari's choice after seeing it.

### 2026-12-23T19:15:36Z · @conductor

Jari 23.12.2026: consider making a share dynamic instead of a frozen copy: the share follows the output and the agent updates it, so the recipient always sees the latest version. This reverses the frozen-copy rule of share-within-server for named shares; prototype it before deciding (what the recipient sees when it changes, whether the owner approves each update, what happens to public links).

### 2026-12-23T19:34:43Z · @jari

(via conductor) Jari 23.12.2026 on round 2026-12-23-elava-jako-1: direction 2, Voit palata. A new version reaches the named recipients at once and the owner can go back. This lets the owner's agent change content that recipients already see, so ADR 0032 is amended. Conductor follows the round's recommendations for the rest, for later review: going back pauses updates until the owner resumes; recipients do not see earlier versions; public links stay frozen, with one press to move them; existing shares do not start following by themselves. Next action: implement as a default-off experiment.

### 2026-12-26T05:32:54Z · @jari

26.12.2026: a view's public link stays open when its conversation is archived. Archiving tidies the person's own list; the link was given to people outside and closes only with its own control or its own expiry. This is how it works today, so nothing is to be built.

## Comments

### 2026-12-21T21:19:34Z · @agent

Prototype round 1 is ready for Jari's choice: design-system/prototypes/rounds/2026-12-21-jaon-jatko-1/ (NOTES.md), covering the four shared-output follow-ups in one story. Recommendation: direction 2 (Tuotoksen yllä); build this one first, with Update share as its core. Questions and checks are in result.md.

### 2026-12-23T19:31:40Z · @agent

Prototype round 2 (dynamic share) is ready for Jari's choice: design-system/prototypes/rounds/2026-12-23-elava-jako-1/ (NOTES.md). Axis: how much the owner controls each update. Directions: 1 Seuraa aina (new versions go out at once), 2 Voit palata (they go out by themselves, the owner's card says so and can go back), 3 Agentti ehdottaa (the owner presses Julkaise). Recommendation: 2, with public links staying frozen. Questions for Jari: which direction; may the agent change what named recipients already see without the owner's press (needs an ADR 0032 amendment for 1 and 2); does going back pause updates; do recipients see earlier versions; do public links stay frozen. Details and recommendations in result.md.
