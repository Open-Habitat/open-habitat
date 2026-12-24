## Diagnosis

**Browser witness race, not a demonstrated product regression.** The original test removed the synthetic footer rows on a timer, waited for the DOM count to reach zero, and called the trace's synchronous final sampler from Playwright. That count says nothing about whether the browser has run the resize observers for the new layout. The release-candidate attachment contains six equal baseline samples and only one sample after removal; it cannot establish that the last sample was painted.

The local phone replay deliberately took that synchronous sample immediately after removing the rows. It reproduced the held failure exactly: reply top 636 → 702 px, viewport bottom 678 → 744 px, scrollTop 0, unchanged header and transcript geometry, and 0 instead of 66 px retained. Sampling after the next rendering update of the **same removal**, with product code unchanged, showed reply top 636 px, viewport bottom 744 px, scrollTop 0 and 66 px retained. The uninstrumented old test also passed 20/20 locally; the forced ordering was needed to make it fail on demand.

## Change and proof

`web/tests/next-waiting-row.spec.ts` now removes the synthetic rows during one animation frame and takes the closing sample in a task posted from that frame, after layout and the resize observers. The DOM-count assertion remains, but no longer determines when to sample. No production code, numerical threshold, first-exchange control, or manual click changed. With spacer layout intact, the phone and desktop proofs showed 66 px retained and zero reply fall. Disabling the spacer's layout effect still produced the full 66 px fall on both widths. The click still removed both rows with no retained space.

The held red was Chromium `@settlement-frames an unregistered row closes (390)` at candidate `e226bbf29e8596c59816ef52d482d9754ce0c466`, repeat index 7, parallel index 2, seed `050945ef7018a724`, zero reply jitter. After rebase, Chromium passed 20/20 phone runs and 1/1 desktop run at `0ef2b4b117d0de92ce726e703afcb96ae462957f` with the same seed and jitter. Every protected run retained 66 px with zero fall; every negative control fell 66 px. TypeScript, targeted Biome and whitespace checks passed. Release-candidate re-verification of the changed witness is left to the release owner; no release or installation was touched.

## Decisions for later review

- Synchronize the synthetic removal and sample to the same rendering update. Keeping the timer and polling the row count cannot distinguish unpainted layout from a visible jump; waiting for the spacer or accepting a larger fall would conceal the regression this test guards against.
- Keep the production observer and the explicit-action handling unchanged. The forced replay matched the failed geometry before observer delivery and showed the expected correction after it. The original trace alone cannot say exactly where that run was in the browser's rendering cycle.
