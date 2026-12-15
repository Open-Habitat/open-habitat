---
created: 2026-12-15
updated: 2026-12-15
type: improvement
status: untriaged
priority: normal
provenance: synthetic-lab
source_ref: taskfleet:01m9wyxm7jjnyg22xp2vkvcs73/synthetic-lab:rewind-menu-context
originating_run: 01m9wyxm7jjnyg22xp2vkvcs73
originating_run_kind: spinoff
---

# Avoid rerendering historical rewind menus on composer edits

## Description

In Chromium's synthetic profile A at idle, typing into an already open conversation rerendered `RewindMenu` 1,968 times while the saved timeline did not rebuild. `web/src/app/rewindView.tsx` provides a fresh context value and the historical message menus in `web/src/app/HistoryView.tsx` consume it. In a disposable isolation experiment, keeping that value unchanged reduced the count to 41 and the median from input to first React commit from 23 ms to 5 ms. This is separate from the CSS style recalculation during typing.

Keep historical menu consumers stable when only the composer draft changes. Do not freeze the menu state or callbacks: verify rewind still uses the current target, action availability and latest draft. Compare with the synthetic composer typing meter; live-row reuse is a separate optimization.
