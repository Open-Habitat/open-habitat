---
created: 2026-12-14
updated: 2026-12-14
type: bug
status: fixed
priority: normal
provenance: chat
source_ref: chat:composer-typing-bursts
lane: composer-latency
lane_seq: 1
preparation: ready
closed: 2026-12-14
closed_by: taskfleet-worker
---

# Chrome: text appears in bursts after a two to three second delay while typing

## Description

A browser user reports ordinary typing into an already open conversation composer appears in bursts two to three seconds late in Chrome. Not yet reproduced. Distinguish sustained input latency from switching conversations, a dead field after idle, and network send latency. Check short and tool-heavy writable conversations, streaming and idle, and what is attributable to browser main-thread work.

## Decisions

### 2026-12-14T14:06:09Z · @maintainer

Reproduction and diagnosis first. Do not assume a cause or claim a production fix without evidence.

## Resolution

### 2026-12-14T14:49:16Z · @taskfleet-worker

Reproduced after the composer was open, without switching or navigating during the sample. `web/lab/measure-composer-typing.mjs` uses production builds against the loopback synthetic gateway and daemon, full headless Chromium 153.0.8010.12 at 1×, and fresh writable Pi fixtures. Each case typed 43 trusted keys at 90 ms intervals from outside the renderer without awaiting key acknowledgements between submissions. The heavy fixture has 150 turns with five tools each, with roughly 50 turns mounted in the measured window. The streaming cases sample a real UI stream from fake Pi, not a blocking page script. All characters arrived in order.

Chrome Event Timing, keydown to next presentation, p95 / max (ms):

| Build | Short idle | Short streaming | Heavy idle | Heavy streaming |
| --- | ---: | ---: | ---: | ---: |
| v0.1.18 (same test-only history fixture) | 40 / 48 | 40 / 48 | 2880 / 3064 | 2608 / 2784 |
| Main before fix (`2e9e79354`) | 40 / 48 | 40 / 48 | 2280 / 2456 | 1184 / 1360 |
| With fix | 48 / 56 | 40 / 48 | 136 / 224 | 208 / 272 |

A separate pre-fix main run reached 2656 ms idle and 2560 ms streaming, with 16 characters sharing a frame in each case. In the table's main runs, heavy idle/streaming event-queue p95 fell from 1199/441 ms to 35/69 ms; the largest same-frame group fell from 14/10 to 2/3. Longest renderer tasks fell from 1284/519 ms to 80/130 ms and the longest animation frames from 1658/986 ms to 185/281 ms. The rAF read of the textarea (a pre-paint cross-check, not the presentation timestamp) agreed about the seconds-long buildup: heavy maxima fell from 2449/1352 ms to 177/260 ms. Producer jitter was at most 2 ms in the comparison. The idle runs mounted about 2,900–3,300 feed nodes; streaming runs mounted the same 2,986 nodes across builds. These are sample timings, not browser-wide guarantees.

On the pre-fix build, the long frames contained repeated `oninput` work rather than a single slow send or switch. A source-mapped CPU profile showed React rendering historical stage controls and formatting their timestamps, plus forced layout in `composer/rowFit.ts` on ordinary input. Removing the per-key layout read alone did not stop the bursts. The fix also reuses the saved timeline while draft edits leave its history/live inputs unchanged; it still rebuilds on history, streaming, status, rewind or language changes as needed. No send, draft persistence, navigation, or model selection behavior is changed.

Production build and typecheck passed, along with 76 targeted web unit/component tests and 15 host-backed Chromium checks (composer geometry and focus, long streams, reply selection, turn stages, history paging, retained switch, and draft model choice). The focused browser checks do not constitute a full release gate.

Re-run against a synthetic lab started with `scripts/lab.sh`: `CHECK=1 node web/lab/measure-composer-typing.mjs <lab-origin> <ignored-output-directory>`. The optional `BLOCK_MS=2200` control verified the sampler independently: it measured a 2200 ms task, up to 2149 ms of key queueing, and 28 characters in one frame. It was not used for the product reproduction. This verifies a matching client-side failure and fix on synthetic data; it does not identify what ran on the reporter's device. If it persists after upgrading, the useful next evidence is a local Chrome performance recording during typing in an already open chat, summarized as key queue time, longest task/animation frame and its source, plus whether an agent was streaming and how much history was mounted. Keep any real recording local; only synthetic captures belong in the repository.
