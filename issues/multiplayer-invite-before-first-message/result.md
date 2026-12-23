# Result: an invitation opens before the first message

## What changed

- While nobody has written, the invitation, the participant's state and history, and the owner's shared facts answer for an empty conversation. The invited person can join, reload and wait, and the first message appears in the open page.
- "Nobody has written" needs evidence: no session file carries the conversation's id, and the running daemon has not seen one. A damaged history, or one the daemon saw and that is gone, is refused as before.
- The invitation checks the membership again after reading the conversation's name.

## Proof

- `internal/daemon/guest_routes_linux_test.go`, `TestInvitationWorksBeforeTheFirstMessage`: the invitation, joining, the empty reads, the first message, a damaged and a deleted history. An invited person who has not joined reads nothing but the invitation, and a stranger gets byte for byte the answer of a conversation that does not exist.
- `web/tests/multiplayer.spec.ts` makes the whole journey with two people and counts no failed owner reads.

## Independent review

One external model reviewed the authorization and disclosure part. Both findings held when checked:

1. A missing discovery result was taken as proof that nobody had written, so a damaged history could read as empty. Fixed, with a test.
2. Reads check the membership once and then read. The invitation now checks again. The participant's history read had the same short window before this change and still has it: a request already under way when somebody is removed may include a message written in that moment.

## Limits

If a history is deleted outside the product and the daemon then restarts, nothing shows that it ever existed, and a joined participant sees an empty conversation. Nothing is disclosed.

## Decisions for later review

1. **The invitation shows a name the owner has given, even before the first message.** That is the rule for conversations with messages too. An unnamed one stays unnamed.
2. **The history read's window was left as it is.** Closing it means preparing the whole page before a second check, for every participant read.
