# Result

The first page shows the shared-output action only after the person has received an output. It still notices a share that arrives while onboarding is open. A conversation invitation remains a separate action and does not imply there are shared outputs.

## Proof and limits

Before the fix, the empty first page rendered the shared-output callout in all tested layouts. The browser regression checks an empty first page, a share arriving while the recipient is still in onboarding, opening one shared output, and opening the list with more than one. The invitation browser test covers onboarding without an output. Six Chromium cases passed in total, covering Finnish and English at 1440 and 390 CSS pixels for outputs and both widths for invitations. The fixtures use synthetic people and shares; no live installation was touched.

## Decisions for later review

- Omit the callout when nothing has been received rather than adding an empty-state explanation to onboarding. Keep the existing share refresh so the first real share can appear without a reload.
