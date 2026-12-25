---
created: 2026-12-25
updated: 2026-12-25
type: bug
status: testing
priority: high
lane: unlaned
preparation: ready
provenance: lab-test
source_ref: taskfleet:01mapcpxwx8e24w7cz52whw9h0/archived-share-stays-with-others
---

# An archived shared conversation stays in the others' lists

Found in a trial of the release candidate `7e6047f2e` on an installed server upgraded from v0.1.26 (25.12.2026).

### Archiving a shared conversation leaves a dead entry with the others (new flow)

- **Steps:** share with another person (joined) and an invited person (invited), archive, agree.
- **Expected:** it leaves their *Jaettu kanssasi*, and an invited person's invitation goes away.
- **Observed:** another person still has it as joined and an invited person still has *Kutsu*. Opening it says *Keskustelu ei ole saatavilla*. Access did end. The rows carry only the owner's name, so dead and live ones look the same.
- **Repro:** 2 of 2 conversations, both people; the first was still there an hour later and over an upgrade. .
- I did not check whether removing a person without archiving does the same.

- **The archive question calls a waiting helper *keskellä kierrosta*** when only a worker it started is running. The helper was in fact left alone. Twice, same helper.

- **A helper's own background process keeps running after archiving**, and nothing mentions it. Once.

## Next action

After an archive the conversation leaves the others' list and an invitation goes away. The archive question says what is true of a helper that waits, and of a helper's own background process.

## Acceptance Criteria

- [ ] Each finding above is reproduced and fixed, with a test that fails without the fix, or the result says why it stays.
