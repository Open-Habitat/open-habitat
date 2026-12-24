# Read-only history observes the rows before opening

Already fixed on main by `cfc729c48`. The fixture exposed a real ordering gap: the deferred rows could be opened in a layout effect while the previous resize callback still used the placeholder entries. The browser could paint the opened history before the passive effect installed the matching callback. That was a window for a reader to see a shift, even though the original failing unit run did not show a permanent loss in a browser.

The landed fix binds the resize observer and reader-input handlers in a layout effect for the same entries, before opening can reveal those rows. The unit test samples the observer during the opening layout effect, not after React may flush passive effects. It verifies the 60 px correction and checks that a newer scroll is not overwritten. The landed `native-history.spec.ts` also checks an actual browser resize: it proves the row initially moves, then requires the observer to restore its position.

## Proof and limits

The full `useReadingPosition.test.tsx` passed ten focused runs. In a disposable copy with the subscription restored to the passive effect, the opening-commit assertion reported `false` where it requires `true`. This closure changes no test or product code; the original failure was not reproduced in a live conversation and this is not a new clean-gate run.

## Decisions for later review

Keep the product subscription in the opening commit and test that order. Waiting for the observer in the fixture would remove the race from the unit test while leaving the first painted frame unprotected.
