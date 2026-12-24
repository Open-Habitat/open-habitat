# Result

The reading-position code now measures the rendered loss around a following reader. It no longer needs notification from the waiting offer or a branch for an empty work strip. In the error handoff, the stable reply's surrounding transcript shrinks when the extra strip leaves; the net lost space is kept until the next content or reader action. This does not change the provider failure or its message.

## Proof and limits

`web/tests/next-waiting-row.spec.ts` checks consecutive Chromium frames at 1440 and 390 CSS pixels; the error can lift the bubble first and hide a fall in a before-and-after check. The trace witnesses the extra strip below the error, then records 49 px of retained space and no downward frame at either width. The waiting offer, direct answer, queue and wake also show no downward frame. A fitting first answer needs no spacer and an older message stays still in a scrolled-up view. The artificial closure loses 66 px at both widths: it holds with the rule and falls the full 66 px with the spacer disabled.

The focused Chromium run passed 19 reading-position cases, including the shared reader at both widths. Biome, TypeScript and the web unit and component suite passed. Independent Astra review found two release issues (native input can resize before `input`, and new reply text need not resize). Both were fixed with focused regression tests in `web/src/app/readingLayoutSpace.test.tsx`. Browser evidence is synthetic; it does not exercise a live provider or mobile Safari.

## Decisions for later review

- **Use measured viewport and transcript geometry, not provider-error or footer state.** An error-specific fix would leave the next disappearing row uncovered. One budget also handles several closures in a single frame without counting any part twice.
- **Put part of the same budget before a surviving reply only when its measured lead-in shrank.** A tail-only spacer would steady the sent bubble but would lift the unchanged reply. Temporary replacement of an absent reply still uses the existing stream-rebuild guard.
- **Release on content and reader intent, not a settlement timer.** A short timeout would merely postpone the fall. Draft growth can consume retained tail space without moving the text; a deliberate draft shrink does not create more space.
