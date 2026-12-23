# A sent message's status says what the send did

The row shows the send command's own receipt, and the sender's history never learns what the receiver did later. The status is now worded as something that happened: *Meni jonoon* / *Queued* and *Jäi odottamaan toimitusta* / *Held for delivery*. It stays true after the receiver has answered. Tests read the status from an attribute, not from the words.

## Proof

Every follow-up reproduces the fault, because the receipt never changes. The component test covers each receipt, and `agent-messages.spec.ts` covers the rows in the browser.

## Decisions for later review

- Changing the words is the smallest fix. A row that turns into "delivered" would need the daemon to tell the sender's history when the receiver took the message in; that is a new fact and was left out of the agreed row on purpose.
- *Meni jonoon* is the wording of the earlier agreed design for this state.
