# Result

No product change: in none of the four did the person lose something they are meant to see.

- **Wake chip.** The chip names wakes still to come. It leaves when a snapshot says the wake was delivered, early in the turn it began. The same spec passes with this order on `8801e5d82`, so the message-keeping work did not change it; the old test, which started measuring at an uncontrolled moment, also failed there once. The test now keeps that snapshot from the page until the frame probe runs, sees the chip leave while the turn is held, and goes on through settlement. Every geometry assertion stands and now covers both movements.
- **GitHub repair.** With an expired sign-in, New workspace still opens on cloning with the reconnect action in sight. Without a connection it opens on the folder form, and the action is where the person chooses to clone. The test goes both ways, from the page and from the rail.
- **Closed public link.** The refusal's wording changed on purpose. The test checks the 404 and that nothing of the view is shown, not the sentence.
- **Lost acknowledgement.** A daemon that stops in order now leaves word that Pi's history had the command, so the next one answers `accepted` where it used to answer 404. The page still settles the send and shows the message once, without a warning. The test expects the new answer.

## Proof

Chromium, without reply jitter, as in the whole suite, 8 repeats with 3 workers: 56 of 56. Before the change the reload case failed 6 of 6. The whole of `next-waiting-row`, `github-connection-warning`, `scheduled-wake`, `github-card` and `view-links` passed once. The whole suites had already run on `1eaf9782c`, so their failure list is the search for other stale expectations; the separate demo suite passed 8 of 8.

## Limits

The wake cases passed locally before the change too: the release machine's steady failure was not reproduced as such, only its race. After a daemon crash the receipt may be answered either way, depending on whether the kept message had been settled; the browser test covers the planned stop only.

## Decisions for later review

- Hold the snapshot in the browser rather than drop the chip from the test. Dropping it would lose the only check that its departure moves nothing.
- Check the closed link by status and absent content rather than by the new sentence, because wording is not tested.
