---
created: 2026-12-25
updated: 2026-12-25
type: bug
status: testing
priority: normal
lane: unlaned
preparation: ready
provenance: lab-test
source_ref: taskfleet:01mapcpxwx8e24w7cz52whw9h0/refused-turn-reads-as-stopped
---

# A turn refused by the site's rule check looks as if the person stopped it

Found in a trial of the release candidate `7e6047f2e` on an installed server upgraded from v0.1.26 (25.12.2026).

### A turn that was not run looks like the person stopped it, and stands under *Käynnissä*

- **Observed:** four conversations started at once on a busy guest. One got *Habitat could not check this site's rules, so this turn was not run. Ask your administrator.*, in English under *Laajennuksen viesti*, then *Keskeytit 14.19*. The row stood in *Käynnissä*, where nobody would look for it.
- **Cause:** the check failed; I did not find out how (it has a 20 s limit). The code is the same in v0.1.26. **Repro:** once in roughly 150 conversations. .

## Next action

A turn that the site's rule check did not let run says so in the person's language, does not blame the person, and stands where the person looks.

## Acceptance Criteria

- [ ] Each finding above is reproduced and fixed, with a test that fails without the fix, or the result says why it stays.
