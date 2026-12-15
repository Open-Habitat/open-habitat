---
created: 2026-12-15
updated: 2026-12-15
type: improvement
status: testing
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

## Result

The composer subscribes to its draft without passing the text through history. Rewind menus read only whether they can choose an entry; a successful rewind merges its text into the current draft even if the conversation was reopened while the request was pending. The live text tail is projected separately from settled history, while native edits, deletions and unread changes still update their rows.

Synthetic production Chromium at 1×, 43 keys 90 ms apart. A had all 40 replies and both cards. A was reopened before paging on both bundles to avoid the known paging race. The primary metric is key dispatch to the first animation frame observing the new textarea value; Event Timing is a separate presentation estimate. Each cell is p95 / max in ms.

| Profile | Value frame before | Value frame after | Presentation before | Presentation after |
|---|---:|---:|---:|---:|
| Short idle | 19 / 55 | 17 / 19 | 24 / 64 | 48 / 56 |
| Short streaming | 29 / 33 | 19 / 23 | 40 / 40 | 40 / 40 |
| Heavy idle | 62 / 126 | 18 / 19 | 96 / 128 | 40 / 48 |
| Heavy streaming | 131 / 134 | 21 / 38 | 136 / 160 | 56 / 64 |
| A idle | 51 / 58 | 19 / 21 | 56 / 64 | 24 / 24 |
| A streaming | 161 / 175 | 24 / 29 | 184 / 184 | 40 / 40 |
| B idle | 25 / 27 | 18 / 44 | 32 / 40 | 40 / 48 |
| B streaming | 33 / 48 | 25 / 30 | 40 / 56 | 40 / 40 |
| C idle | 35 / 55 | 18 / 41 | 56 / 64 | 40 / 48 |
| C streaming | 39 / 45 | 19 / 20 | 48 / 56 | 40 / 40 |

Alternating A trials, value frame p95 / max in ms:

| Trial | Streaming control | Streaming fixed | Idle control | Idle fixed |
|---:|---:|---:|---:|---:|
| 1 | 162 / 182 | 19 / 99 | 51 / 73 | 22 / 170 |
| 2 | 155 / 181 | 19 / 22 | 56 / 77 | 17 / 20 |
| 3 | 139 / 226 | 19 / 33 | 61 / 69 | 30 / 63 |

Separate render-counter runs across the same typing windows (including concurrent host updates):

| Profile | History entry before | After | Rewind menu before | After | Agent turn before | After |
|---|---:|---:|---:|---:|---:|---:|
| A idle | 2200 | 0 | 2050 | 0 | 0 | 0 |
| A streaming | 3060 | 0 | 2856 | 0 | 1134 | 72 |
| Heavy streaming | 3723 | 0 | 3723 | 0 | 1664 | 70 |

The frame target was met in every case. The streaming state still updates the running turn, and the transcript list still projects its ordering and unread markers. A real update to a tool already shown in native history can invalidate the saved projection; a text delta alone does not. When a draft first becomes nonempty (or becomes empty), the conversation still observes that fact for recap timing. Sidebar renders did not scale with the number of keys. A few isolated maximums were higher than the p95, and presentation while streaming can take longer than the frame in which the field value first changes.

Desktop and phone browser coverage: current rewind target and availability, latest draft and a deferred rewind across conversation switches, new/edited/removed history, live reply and focus, and unread returns. Focused web unit tests, typecheck and lint passed.
