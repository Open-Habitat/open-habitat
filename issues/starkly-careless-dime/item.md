---
created: 2026-12-25
updated: 2026-12-25
type: bug
status: untriaged
priority: normal
provenance: other
source_ref: taskfleet:01mapgypnzhs5w4v5vfrfpj698/finding:view-away-notice-engines
originating_run: 01mapgypnzhs5w4v5vfrfpj698
originating_run_kind: spinoff
---

# Firefox and WebKit give no notice when a view navigates itself away

## Description

A view whose page navigates itself to an address the app does not allow should be replaced by the notice *Näkymä yritti avata toisen sivun* with a button that reopens it. In Chromium it is. In Firefox and WebKit it is not: the browser refuses the navigation, the app gets no `load` event for the refused document, so its challenge is never sent and the person is left with whatever the browser leaves in the frame and no way back except closing and reopening the view.

Reproduce with a synthetic view on the browser host (`web/playwright.engines.config.ts`): open the view in the panel and run `location.href = "https://foreign.example/away"` in it. After 8 s `view-blocked` is present in Chromium and absent in Firefox and WebKit. The same happened before `view-taken-away-by-frame-check`.

`web/tests/view-frames.spec.ts` asserts the notice in Chromium only.
