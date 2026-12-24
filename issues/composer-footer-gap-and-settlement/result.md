# Composer footer geometry

## First-exchange settlement: test fixture

The frozen candidate failed 10 of 20 runs at 390 px, each reporting exactly 6.75 px. The same failure reproduced locally with the original fixture. The generated title arrived just after the offer closed and wrapped to two lines. The header title grew from 32 to 38.75 px; the stream top moved from 77 to 83.75 px and the bubble moved from 112 to 118.75 px. The bubble stayed 35 px below the stream top, with zero scroll and zero retained or transient space. At 1440 px the title stayed on one line and neither top moved. This was header reflow, not a reading-position failure inside the transcript.

Name the still-empty conversation with a short title before sending in this fixture. Keep the original absolute 2 px limit and explicitly check that the stream top stays fixed while the offer disappears and its lower edge expands. The test still checks automatic and clicked removal of the injected rows separately, including the negative control without compensation.

## Attachment during queued work: product

The release browser run observed a 54 px gap above the queue after an attachment was added at each of four widths. With a paused upload at 390 px, the local unpatched browser reproduced the same gap between the work strip and queue (58 px against a 9 px spacing token). The pending chip is already in the stack when upload completion writes its reference into the draft. That write closes the waiting offer after the original input event has expired, so the geometry hook used to retain the departing offer's space as though it had closed on its own.

Mark the draft edit immediately before applying the saved reference. The geometry hook treats that commit like a native input edit; it still measures dimensions and keeps space for independent automatic closures. The unit test goes red by retaining 48 px, then checks that the fixed edit retains none and a later automatic closure still retains exactly its lost space. In Chromium, saving the pending attachment returned 45 px of stream height at 1440/1024 and 49 px at 800/390, kept the chip's height unchanged, and left the gap at 9 px at all four widths.

The next step in the same spec exposed another delayed explicit action: restoring the queue put its text into the draft and showed a receipt, but left 68–70 px above that receipt. The host can report the queue change before the browser gets the Restore acknowledgement. The acknowledgement now releases any space already held and marks its own layout pass as an explicit action. Do not apply this to Stop, where the conversation can still need to preserve the reader's place as the turn settles.

## Verification

Both first-exchange/injected-row Chromium cases passed after the fixture change: the first bubble did not move, no reading space was held, and the stream grew down by 45 px at 1440 and 49 px at 390. In the automatic negative control, disabling the spacer made the answer fall all 66 px at both widths. The final rebased run passed all six selected Chromium cases, including all four composer-stack widths with delayed attachment and queue-restore acknowledgements. The fast web checks passed, including typecheck and all 2,858 unit and component tests. Browser evidence is from a synthetic host; the independent rerun on the frozen release candidate's test VM is still needed for the fix.

```sh
OH_BROWSER_WORKERS=1 OH_REPLY_DELAY_MS=0 scripts/test-focused.sh --area browser \
  --spec lab-composer-stack-gaps.spec.ts --spec next-waiting-row.spec.ts \
  --tag 'an unregistered row closes|composer stack gaps'
```

## Decisions for later review

- Keep the existing 9 px gap token and 2 px movement limit. Stabilize the settlement fixture's title rather than subtracting header motion from the movement threshold or changing the phone's intentional two-line titles.
- Keep an unsolicited footer closure separate from an edit to the draft, even when the edit waits for an upload to finish. Do not extend input intent from the picker click through the upload: other footer changes can happen independently while the upload is in flight.
