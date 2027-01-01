# Result: take back a message Habitat still holds

From the sending conversation (or as the owner outside a conversation), run `open-habitat agent message withdraw --conversation pi:UUID --message-id UUID --json`, using the receiver and the ID returned by `message create`. `withdrawn` means Habitat will never send it. `handed_off` means the irreversible handoff has already been claimed. If Pi's queue or native history confirms progress, the reply distinguishes `queued` from `started`.

The sender's existing sent card shows **Withdrawn** without a link to a message that does not exist. The receiver no longer lists it as waiting. Retrying the withdrawal is safe, and retrying the original send with its original key does not resend it.

## Proof

The synthetic receiver test withdraws a message after a failed start, denies another conversation's request, and restarts across the gap between recording the withdrawal and removing the old queue record. A subsequent prompt delivers only the person's own message. The concurrent test runs two withdrawals against the held-delivery claim, checks the same outcome after reopening state, and exercises the native queue and history answers. A browser component check covers the matching sent card and its link. Repeated Go race runs passed.

Astra found three problems in the first version. Tests now cover retaining the handoff after event-only settlement, retiring it after exact native proof, and owner withdrawal with an unrelated subscription sign-in. Independent receipt files remove the account-wide lifetime ceiling on sending.

## Decisions for later review

- The parent narrowed withdrawal to the point before Habitat hands the message to Pi. This keeps the existing bridge and the native queue's order intact. The durable decision contains the sender, recipient and message identity and a digest, not a second copy of the message. Native history remains the proof that a turn started.
- The command uses the receiving conversation and message ID together. Inside a conversation it uses the verified sending launch context, and outside one the person's own Unix agent socket. There is no new browser control; if one is needed, put it on the sending conversation's existing sent-message row while Habitat still holds the message.
- Keep each withdrawn receipt independently. Retire a handoff receipt only once native history has the exact agent-message ID, not on a queue event alone. A history of withdrawals does not consume an account-wide budget for future sends.

## Limits

Withdrawing from Pi's own queue would require a targeted native operation that removes one exact message atomically against dequeue, without clearing or reordering unrelated prompts. This change does not add that operation. A crash between Habitat's persisted handoff claim and the native write can leave the result `handed_off` with no known receiver state; it does not pretend the other conversation started. Browser clients that do not opt in to the new snapshot fact continue to work without the new status.
