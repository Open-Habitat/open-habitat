---
created: 2026-12-14
updated: 2026-12-14
type: bug
status: fixed
priority: low
provenance: chat
source_ref: taskfleet:01m9sdv3b9wxqk4mttprzmvddb/report:conversation-header-wait-touches-explain
originating_run: 01m9sdv3b9wxqk4mttprzmvddb
originating_run_kind: spinoff
preparation: ready
lane: conversation-geometry
closed: 2026-12-14
---

# Waiting pill touches Explain in the desktop conversation header

## Description

On a desktop conversation with a long background-wait label, the waiting pill can sit directly above **Selitä** (Explain) with no visible space between the two controls. Their surfaces look joined even though the click targets do not overlap. This is a layout bug in the existing conversation header, not a behavior change for scheduled runs.

## Triage analysis

**Confirmed, low severity.** Reproduced in Chromium against the built app with synthetic data from the `process-tray.spec.ts` waiting-state fixture. Give the worker a long title such as “Synteettinen taustatyö: tarkista esimerkkiraportin kaikki pitkät otsikot” and a start time. At a 1,440 CSS px viewport with a 1,043 CSS px conversation header, the wait pill's bottom and Explain's top both sat 45 CSS px below the header top: **0 CSS px vertical gap**, with 40 CSS px of horizontal overlap in the fixture. A regular process wait reproduced the same geometry.

`BrowserConversation.tsx` supplies `ProcessWaitingChip` (`.ah-process-waiting`, a 32 px row button) as `AgentHeader`'s activity control. It is a direct child of `.ah-agent-topline` next to the top-row tools. Explain is a 26 px inline button inside `.ah-header-primary-actions` at the right of `.ah-head-read`. In the desktop rule in `web/src/components/components.css`, `.ah-agent-topline` is a wrapping flex container with `row-gap: 0`; `.ah-head-read` takes its own full-width line (`flex: 1 0 100%`). The pill fills the first line vertically and Explain fills the second, so their edges meet wherever their horizontal spans cross. Truncating the long label limits the pill's width, not its height or the gap.

- Desktop words at 760, 1,043 and 1,320 px column widths: 0 px vertical gap with horizontal overlap. Desktop icons at 520, 600 and 759 px: also 0 px vertical gap, but the pill and Explain were horizontally separated in this fixture. A viewport of 801 px with a 600 px column still used the desktop icon layout.
- At 519 px column width and below, Explain is in the menu instead of underneath the pill. At 800 and 390 px viewport widths the phone layout already has a 4 px flex-line gap and puts the wait pill on a separate full-width line. The phone wait row and any existing wrapping in very narrow desktop menu layouts are outside this fix.

**Smallest fix:** Under the desktop media rule, give `.ah-agent-header[data-header-actions] .ah-agent-topline` a `row-gap` of `var(--ah-s1)` (4 px), for both word and icon actions. Move that same 4 px from the header's block-end padding to the inter-row gap (`calc(var(--ah-topbar-pad-block) - var(--ah-s1))`, 13 → 9 px), scoped to the same direct-action header. Keep both declarations independent of status; a rule keyed to the presence of the wait pill would move the reading row when the wait ends. A temporary browser override produced a 4 px pill-to-Explain gap and kept the header height at 85 px and the reading row at the same offset across process wait, worker wait, idle after completion, and working, at all tested direct-action widths. No product files were changed.

**Regression check:** Extend the waiting-state browser fixture. At 1,043 CSS px column width, first assert horizontal overlap so the case exercises the reported geometry, then require `explain.top - pill.bottom >= 4` CSS px. Check the same vertical separation in icon mode (e.g. 600 px), and confirm the direct button is absent at 519 px and at the phone breakpoint. With the viewport and column fixed, remove the wait via the fixture refresh and assert that neither the Explain button's y-position nor the header's bottom moves (allow subpixel tolerance). This catches a fix that only adds spacing while the pill is visible.

## Resolution

### 2026-12-14T09:37:37Z · @issuectl

Host-backed synthetic Chromium, repeated three times: Explain had a 4 CSS px vertical gap and the header stayed 85 px high at 1,043 px and 600 px conversation columns. The word layout overlapped horizontally. Ending the wait preserved Explain’s vertical offset and header height. At 519 px and at the 390 px phone viewport the direct action was absent as expected.
