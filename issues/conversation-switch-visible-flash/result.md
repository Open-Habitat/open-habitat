# Investigation: conversation switch flash

**Status: open.** Synthetic switches reproduce a visible loading interval and separately a change in the space below the transcript. The recording did not show the product, so neither effect can be identified as the reported flash. No product behavior changed.

## What the browser showed

Sampled `requestAnimationFrame` in headless Chromium at 1440 × 900 against the production web build and synthetic host. To repeat, use the desktop and controlled return journeys in `web/tests/conversation-return.spec.ts`: scroll up in the long fixture, open the short fixture from the switcher, then use the switcher’s previous-conversation shortcut. Sample from before the first selection until the saved row is visible again. Record the destination header, transcript visibility, first visible native row and its offset, stream rectangle, and the composer or footer geometry. Counts below are frame opportunities, not a pixel recording or performance target.

| Switch | Intermediate geometry and content |
| --- | --- |
| Long read-only history → first in-tab open of short read-only history | The destination first showed its header and loading line with no transcript. Two sampled frames later the short transcript was visible. The 32 px background-work strip then appeared below it, shrinking the stream from 751 to 719 px and moving the first visible message up 32 px. A separate run also showed the strip appearing during this switch. |
| Short read-only history → return to the retained long history | The destination header and a loading line were present without transcript rows for 8 and 11 sampled frames (about 133 and 200 ms in two runs). The first visible transcript frame in both runs restored the same native row at −42 px relative to the stream top, matching the place left by the reader. The stream was temporarily 32 px taller while its background-work strip was absent. |
| Read-only history → retained writable conversation | In a separate round trip, the destination's composer input was already present at its final 44 px height while the stream was loading (four sampled frames, about 100 ms). The first visible history frame already showed the saved row at +45 px. The composer stack subsequently shrank from 131 to 96 px, returning 35 px to the stream without moving that row. |

In these samples the old header and old transcript could both remain visible briefly after the URL changed. No sampled frame paired the destination header with the source transcript, and none showed the long history first at the tail and then jumping to the saved row. The existing staged-history case in `web/tests/conversation-return.spec.ts` also checks that intermediate history pages are not painted at their tails.

## Why the effects are distinct

- `HistoryView` and `BrowserConversation` key their view subtrees by conversation. `useTranscriptOpening` deliberately presents the destination shell before mounting a retained transcript, so an expensive history render cannot block the visible destination and its editor (`d89f13a4a`). `useOpeningPosition` separately hides rows during history positioning. Removing either delay to eliminate a loading frame would undo a tested behavior.
- The 32 px change came from the read-only view's background-work strip mounting after the shell, not from history being positioned. The strip depends on data that arrives independently. Reserving its space only while reads are pending could introduce a shift on conversations with no strip; reserving it permanently would leave an empty gap. The writable view already reserves a worker row during the initial spinoff read, but the composer-stack measurement above establishes the movement, not the identity of the disappearing child.
- The file picker is a separate interaction. With `web/tests/lab-composer-lists-in-field.spec.ts`, opening `@` grew the in-field list to 320 px (stream 684 → 356 px). `PreviewPane` deliberately waits for a selection to rest before reading its file; in this fixture the first diff arrived about 183 ms after the list reached full height without moving it. The sampled file/folder selection changes also left that list at 320 px. This does not rule out picker movement for other content. The chat measurements were taken without an open picker, and the picker report has its own issue.

**Next observation needed:** which part flashes, which conversation types are switched between, and whether the destination has already been opened in the tab. That separates loading, footer movement and other mechanisms without changing the existing switch trade-off on a guess.

**Checks:** `./scripts/test-focused.sh --area web` passed. The focused browser run for `conversation-return.spec.ts`, `lab-composer-lists-in-field.spec.ts` and `lab-retained-switch.spec.ts` passed 19 cases; the opt-in benchmark was skipped. The temporary frame probes were removed.
