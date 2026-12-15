---
created: 2026-12-15
updated: 2026-12-15
type: improvement
status: open
priority: normal
provenance: synthetic-lab
source_ref: taskfleet:01m9wyxm7jjnyg22xp2vkvcs73/synthetic-lab:rewind-menu-context
originating_run: 01m9wyxm7jjnyg22xp2vkvcs73
originating_run_kind: spinoff
lane: composer-typing-react
lane_seq: 1
collision: [web/src/app/HistoryView.tsx, web/src/app/rewindView.tsx, web/src/app/BrowserConversation.tsx]
preparation: ready
---

# Typing in the composer must not rerender history

## Description

After the CSS scoping (`composer-typing-style-recalculation`), synthetic Chromium still shows key-to-value-frame p95/max of 150/175 ms in profile A streaming, 148/161 ms in heavy streaming and 90/270 ms in profile A idle, while short profiles stay near 22 ms. Style recalculation is no longer the cost; React work on every keystroke is. Jari (15.12.2026) wants typing latency in a different order of magnitude, not a further percentage.

Measured contributors: in profile A at idle, typing rerendered `RewindMenu` 1,968 times because `web/src/app/rewindView.tsx` provides a fresh context value that the historical message menus in `web/src/app/HistoryView.tsx` consume; keeping it stable cut renders to 41 and input-to-first-commit from 23 ms to 5 ms. `BrowserConversation.tsx` also ties history rows to the live tail. In disposable isolation experiments, CSS scoping plus a stable rewind context gave 109/114 ms in A streaming, and additionally reusing non-live rows gave 25/31 ms.

Goal: a composer keystroke rerenders only the composer and what genuinely depends on the draft. Historical rows, their menus and the sidebar must not rerender because the draft changed, and a streaming tail must not force historical rows to rerender. Target in the synthetic meter: p95 at or below about 50 ms (a few frames) in every profile, idle and streaming, including A and heavy.

Constraints: do not freeze menu state, callbacks or row content by identity; rewind must still use the current target, action availability and the latest draft, and edited, deleted or newly arrived messages must still render. Do not bypass React's input updates or delay keystrokes.
