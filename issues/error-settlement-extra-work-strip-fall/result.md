# Result

The reading-position code now measures the rendered loss around a following reader. It no longer needs notification from the waiting offer or a branch for an empty work strip. In the error handoff, the stable reply's surrounding transcript shrinks when the extra strip leaves; the net lost space is kept until the next content or reader action. This does not change the provider failure or its message.

## Proof and limits

`web/tests/next-waiting-row.spec.ts` records the sent bubble on every Chromium frame through the failed handoff at 1440 and 390 CSS pixels. It checks consecutive frames, because the failure message can first lift the bubble and hide the later fall in a before-and-after check. The same spec exercises the other settlements, a previously unknown row, a fitting first answer and a reader away from latest.

Independent Astra review found two release issues (native input can resize before `input`, and new reply text need not resize). Both were fixed with focused regression tests in `web/src/app/readingLayoutSpace.test.tsx`. Browser evidence is synthetic; it does not exercise a live provider or mobile Safari.

## Decisions for later review

- **Use measured viewport and transcript geometry, not provider-error or footer state.** An error-specific fix would leave the next disappearing row uncovered. One budget also handles several closures in a single frame without counting any part twice.
- **Put part of the same budget before a surviving reply only when its measured lead-in shrank.** A tail-only spacer would steady the sent bubble but would lift the unchanged reply. Temporary replacement of an absent reply still uses the existing stream-rebuild guard.
- **Release on content and reader intent, not a settlement timer.** A short timeout would merely postpone the fall. Draft growth can consume retained tail space without moving the text; a deliberate draft shrink does not create more space.
