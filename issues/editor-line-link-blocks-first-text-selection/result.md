# Result

A single-line link in the built-in editor scrolls to the line and places the caret at its start. The existing active-line tint identifies the target without selecting the text. Links spanning multiple lines still select the range; the focus rules and drag-and-drop handlers did not change.

## Verification

- Before the fix, the extended preview-first regression failed in headless Chromium and WebKit at both 1366 px and 390 px: after the first drag it still read the entire multi-sentence line as the selection, not `äne`.
- After the fix, the two viewport cases and the two range/link-routing cases passed three times each in headless Chromium and WebKit (24 passes with focused reply jitter). The regression follows both single-line links, checks that the target is visible and marked, drags within a word without a clearing click, and checks the exact selection after mouseup and an unchanged buffer for both the multi-sentence and wrapped lines. It also checks word double-click, Shift-arrow growth and shrinkage, and the ordinary click-to-source path.
- All 36 cases in `web/tests/browser-editor.spec.ts` passed in Chromium. The fast web checks passed (lint, typecheck, and 2,620 unit/component tests).

These are synthetic host-backed browser checks, not a live-host or physical touch-device test. The regression verifies the line-link route, not that it was the route in the original report. Moving an intentionally selected block by drag-and-drop was not separately exercised.
