---
created: 2026-12-25
updated: 2026-12-25
type: bug
status: testing
priority: normal
lane: unlaned
preparation: ready
provenance: lab-test
source_ref: taskfleet:01mapcpxwx8e24w7cz52whw9h0/trial-0127-small-findings
---

# Small findings from the v0.1.27 trial

Found in a trial of the release candidate `7e6047f2e` on an installed server upgraded from v0.1.26 (25.12.2026).

- **The recap contradicts the page:** *Aiempi vastaus ei sisältänyt pyydettyä kysymystä*, directly under that open question. Once, on v0.1.26. .

- **After an upgrade, *Kirjoita, niin agentti herää*** is shown for a broken wait, although Habitat wakes the agent when the worker ends (2 of 2). In one conversation the card returned after a wake as *Agentti lepää … odotus katkesi* while the header said *Odottaa: Kesto*, and the wake was called *Viestisi*. .

- **An agent stopped a person's server because of the upgrade notice and said nothing.** The page shows only *1 työkalu*. Once.

- **A reminder due during the notice** was woken together with it, and the reply spoke only of the upgrade, not of the reminder. Once.

- **The preview in the workspace editor does not resolve `../` links and images**; the read-only viewer does, for the same file. Probably old. .

- **Tool refusal invents a recommendation:** the agent sent `recommended: null`, was refused, and sent `0`. Once.

- **Wording:** *siirsi työntekijät Siirtyvä* for one worker, elsewhere *worker*. The browser's rail button says *agentti ei käytä* while its panel says *Agentti ohjaa*.

## Next action

Sort these: fix what is small and clear, say of the rest why it can wait.

## Acceptance Criteria

- [ ] Each finding above is reproduced and fixed, with a test that fails without the fix, or the result says why it stays.
