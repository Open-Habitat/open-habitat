---
created: 2026-12-15
updated: 2026-12-15
type: improvement
status: testing
priority: normal
provenance: chat
lane: composer-typing
lane_seq: 1
collision: [web/src/components/ServerBrowser.css, web/src/components/TerminalPanel.css]
preparation: ready
---

# Reduce style recalculation while typing during a streaming reply

## Description

In Chromium with synthetic profile A streaming at 1x, each textarea defaultValue change invalidated broad :has() rules in ServerBrowser.css and TerminalPanel.css even when neither matched. Removing both desktop rules in a disposable experiment reduced typical recalculation from 6725 to about 146 elements. Across three paired runs the median of key-to-value-frame p95 fell from 307 to 148 ms; dropping only one rule left most style work. This is not a production fix or evidence about a physical display. Next proposal: scope both selectors to named targets or explicit panel state, check the equivalent phone rule, repeat the full matrix and alternating A trials, and verify browser split, terminal maximize/restore and draft retention on phone and desktop. Do not bypass React input updates or freeze history. Separate React menu and live history costs remain.

## Result

Chromium 153.0.8010.12, 1×, 1440 × 900, 16 logical CPUs. Profile A streaming: 40 replies, 43 keys at 90 ms. Trials alternated control/fixed. Latencies are p95/max in ms; large recalculation = ≥1,000 elements. CPU idle is the trial mean.

| Trial | rAF ms | Event Timing ms | Large recalcs count/ms | All style ms | Max elements | CPU idle % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 control | 238/418 | 248/432 | 42/1245.0 | 1250.6 | 5396 | 84.0 |
| 1 fixed | 155/178 | 184/184 | 0/0 | 109.2 | 41 | 78.8 |
| 2 control | 276/293 | 296/304 | 42/1241.4 | 1247.0 | 5433 | 83.1 |
| 2 fixed | 153/219 | 160/232 | 0/0 | 119.6 | 44 | 83.2 |
| 3 control | 278/292 | 288/296 | 42/1266.9 | 1272.3 | 5469 | 84.2 |
| 3 fixed | 142/171 | 152/184 | 0/0 | 112.4 | 47 | 83.6 |
| Median control → fixed | 276/293 → 153/178 | 288/304 → 160/184 | 42/1245.0 → 0/0 | 1250.6 → 112.4 | 5433 → 44 | 84.0 → 83.2 |

Fixed matrix (10/10):

| Profile | rAF ms | Event Timing ms | All style ms | Large recalcs count/ms |
| --- | ---: | ---: | ---: | ---: |
| short-idle | 22/38 | 64/64 | 103.0 | 0/0.0 |
| short-streaming | 23/26 | 40/40 | 87.7 | 0/0.0 |
| heavy-idle | 63/75 | 80/96 | 111.3 | 0/0.0 |
| heavy-streaming | 148/161 | 168/208 | 112.8 | 0/0.0 |
| profile-a-idle | 90/270 | 96/272 | 113.4 | 0/0.0 |
| profile-a-streaming | 150/175 | 168/184 | 120.9 | 0/0.0 |
| profile-b-idle | 27/45 | 48/64 | 135.8 | 0/0.0 |
| profile-b-streaming | 32/36 | 48/48 | 87.2 | 0/0.0 |
| profile-c-idle | 38/49 | 40/56 | 135.0 | 0/0.0 |
| profile-c-streaming | 39/51 | 48/56 | 98.0 | 0/0.0 |
