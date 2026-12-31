---
created: 2026-12-31
updated: 2026-12-31
type: bug
reporter: jari
status: in-progress
priority: high
related: ['@handoff-asks-about-own-waits', '@worker-asks-parent']
preparation: ready
lane: unlaned
---

# Nobody is told when workers need an answer behind an unopened handoff

_Source: chat:2026-12-31/unopened-handoff-report_

## Description

Reported from a production deployment. A conversation that coordinated a release stopped its own waits and offered a handoff. The person did not open the card. Its workers finished, and the release worker kept asking a question that no conversation was there to answer. The planned overnight release did not happen, and nothing told the person.

What exists already does not cover this. Habitat reminds the agent once, at the end of a turn, of runs nobody waits for, but an offered handoff is the agent's last act and it may have stopped the waits on purpose. The card stays above the message field of a conversation the person has no reason to open. A worker's question ends in its own default when its deadline passes.

Since 0.5.0 (`handoff-asks-about-own-waits`) a conversation no longer has to stop plain waits before a handoff. That removes the usual cause but not the gap: agents still stop waits, waits end, Pi is stopped, and a declined reminder stands.

## Decision

The person is told; Habitat does not start a turn by itself. A turn would retire the card the person may still want, spend their allowance and act on work they were just asked about.

## Acceptance Criteria

- [ ] When a conversation has an unopened handoff and one of its runs asks a question, ends or stops working while no live wait covers it, the conversation goes to *Your turn* and its row says why in plain words (which worker, and that it asks or is done)
- [ ] The person gets one notification for it by the means they have already allowed, not one for each run or repeat; a worker's question says how long is left when it has a deadline
- [ ] The card itself names the same, so that the person who opens the conversation sees that starting the next one is what lets the work go on
- [ ] The same holds without a handoff when nobody waits for a run that asks a question
- [ ] Nothing is said while a live wait covers the run, for runs of helpers between rounds, for archived conversations, or when the state could not be read
- [ ] Starting the handoff, writing in the conversation, or the question being answered or expiring clears it
- [ ] The agent guide says that plain waits are left running when a handoff is offered

## Tests Run
