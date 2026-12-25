---
created: 2026-12-25
updated: 2026-12-25
type: bug
status: in-progress
priority: high
lane: unlaned
preparation: ready
provenance: lab-test
source_ref: taskfleet:01mapcpxwx8e24w7cz52whw9h0/answer-during-continuation
---

# An answer given during a continuation does not reach the new agent

Found in a trial of the release candidate `7e6047f2e` on an installed server upgraded from v0.1.26 (25.12.2026).

### An answer given in the old conversation during a continuation does not reach the new agent

The changelog says it reaches the new agent once.
- **Slow start** (new Pi held for 60 s, answered after 12 s): the old agent took the answer. The new one says the question is still open and waits for it, but shows no question. Both conversations stay open, and a line at the top of each says so. 1 of 1. .
- **Ordinary start** (answered about a second after agreeing): the continuation was refused, *Ehdotus ei ole enää ajantasainen*. The background server and a running job **had already been stopped**. The message names them. 1 of 1. .
- The answer itself was delivered once in both.

- **A new continuation card shows the previous one's error** (*Ehdotus ei ole enää ajantasainen. Jatka tässä.*) under working buttons. Once. .

- **The new conversation could not confirm its state** after a continuation: *Keskustelun tilaa ei voitu vahvistaa*, and sending was refused for over a minute until *Yritä uudelleen*. The text stayed in the field. 1 of the first 5 completed continuations. .

## Next action

An answer given in the old conversation during a continuation reaches the new agent once, or the person sees where it went. Nothing is stopped before it is certain that the continuation can go on.

## Acceptance Criteria

- [ ] Each finding above is reproduced and fixed, with a test that fails without the fix, or the result says why it stays.
