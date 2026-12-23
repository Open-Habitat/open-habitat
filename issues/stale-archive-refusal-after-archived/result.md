# The archive refusal goes when it is no longer true

The notice remembers what the refused change asked for. When the host's snapshot shows the conversation in that state, whoever changed it, the notice closes. A refusal whose conversation is unchanged stays until the person closes it or leaves the view, as before.

## Proof

A new case in `archive-uncertain-refusal.spec.ts` refuses the archive because of a handoff, checks that the notice stays while the conversation is active, archives the conversation from outside the page, and expects the notice to go. It failed before the change. The other archive cases in that file and `archive-immediate.spec.ts` pass.

## Decisions for later review

- The notice just closes. The alternative was to turn it into "archived" with an undo, but the person did not archive the conversation with that press, and the archive list shows it.
