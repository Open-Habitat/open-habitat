---
created: 2026-12-27
updated: 2026-12-27
type: bug
reporter: jari
status: testing
priority: normal
---

# A wake due at the press refuses a handoff without a visible reason

## Description

On a pilot installation (v0.1.26, 27.12.2026) the person pressed *Continue in a new conversation* and the card only flickered for a moment and came back, twice. The daemon answered 409 to both presses. The conversation had a wake of its own set for the same minute: due, not yet fired, so `wakesCanFollow` refused the switch with `handoff_wake_pending`. The person saw no reason, or not long enough to notice it, and took the feature for broken.

Two things:

- A wake that has come due in an idle conversation while its handoff card stands should not block the switch for longer than it takes to deliver or move it. See why it had not fired within nine seconds (it was still pending two minutes later, when the next turn ran), and whether a due, unattempted wake can move to the successor like a future one.
- A refused press must say why in the card and stay readable: what stands in the way and what the person can do.

## Next action

Reproduce with a wake due within the same minute as the press, on main (the refusal text's life was changed after v0.1.26), then repair both.

## Acceptance Criteria

- [x] Pressing the card in the minute a wake is due continues in the new conversation, and the wake is delivered once, there or before the switch.
- [x] Any refusal is shown in the card with its reason until the person acts.
