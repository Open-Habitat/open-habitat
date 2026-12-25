---
created: 2026-12-25
updated: 2026-12-25
type: bug
status: testing
priority: high
lane: unlaned
preparation: ready
provenance: lab-test
source_ref: taskfleet:01mapcpxwx8e24w7cz52whw9h0/stop-returned-answer-loses-question
---

# An answer returned by Stop loses its question, and Stop is lost with a message on its way

Found in a trial of the release candidate `7e6047f2e` on an installed server upgraded from v0.1.26 (25.12.2026).

### An answer that Stop returns no longer says which question it answers

- **Steps:** two open questions; the agent works; pick *Musta* for one; press Stop; send the text from the field.
- **Expected:** the answer stays tied to its question.
- **Observed:** the field has only "Musta", the agent receives only "Musta" and asks "Tarkoitatko portin väriä vai postilaatikon väriä?". Both questions stay open.
- From a **new tab** the undelivered message keeps the link, though its card does not show it.
- **Repro:** 2 of 2 sent from the same tab; the link was also missing from the field in a third. Age unknown. .

- **Stop is lost if the tab closes while a sent message is still on its way.** The turn goes on and the messages stay queued (7 of 7). In two of these, a message sent 0.2–0.7 s earlier was found nowhere: ordinary sends do not outlive the tab. Without a send in flight, Stop held every time with a real press. .

- **Stop refused once** when it reached the server together with a queued message (409 `control_uncertain`); the turn went on and a second press worked. 1 case; not repeated in 11 tries. I did not see what the page said.

## Next action

An answer that Stop returns keeps its question, visibly, when it is sent again. Stop holds although a message is still on its way when the tab closes.

## Acceptance Criteria

- [ ] Each finding above is reproduced and fixed, with a test that fails without the fix, or the result says why it stays.
