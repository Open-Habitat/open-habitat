# Archive helper preflight: measurements and change

## Measurements

One Chromium worker through the synthetic HTTPS gateway and daemon, with three native Pi histories. The Taskfleet shim answered version/list plus per-run show; its completed fixture contained 81 scoped, completed runs with no retained work. Both it and the empty inventory returned `available` and no rows before and after. Each cell reports median [min–max], ms. Cold is the first probe GET on each of three fresh browser/host pairs after login (not a dropped filesystem cache); warm is the next five GETs on each. Temporary timing headers measured native discovery and each Taskfleet subprocess plus decode. `Show Σ` sums call durations even when calls overlap. `Host` is elapsed spinoff handler time after native discovery and before encoding. `GET` is browser fetch start to parsed body, including scheduling, gateway and any injected delay, not click-to-paint or pure network RTT.

| Build / stress | Inventory | Read | Native | Version | List | Show Σ | Host | GET |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Before / no jitter | Empty | Cold | 0.4 [0.4–0.4] | 1.5 [1.5–2.4] | 3.9 [2.9–4.3] | 0 | 6.2 [4.7–6.6] | 11.1 [9.3–122.3] |
| Before / no jitter | Empty | Warm | 0.4 [0.2–0.6] | 2.2 [1.0–2.4] | 3.2 [3.0–4.2] | 0 | 5.5 [4.4–6.9] | 10.3 [7.9–250.1] |
| Before / no jitter | Completed | Cold | 0.5 [0.3–0.6] | 2.3 [1.6–2.8] | 4.6 [3.8–4.7] | 269.6 [263.3–298.2] | 279.7 [273.2–309.1] | 406.8 [313.7–436.1] |
| Before / no jitter | Completed | Warm | 0.4 [0.2–0.5] | 2.2 [0.9–2.5] | 3.9 [1.7–5.5] | 280.6 [173.6–308.8] | 288.3 [179.4–318.5] | 303.2 [182.7–336.7] |
| After / no jitter | Empty | Cold | 0.3 [0.3–0.4] | 2.3 [1.7–2.4] | 3.5 [2.9–4.0] | 0 | 5.6 [5.4–6.7] | 47.6 [10.6–48.3] |
| After / no jitter | Empty | Warm | 0.4 [0.2–0.5] | 2.2 [1.3–2.6] | 4.0 [3.0–4.4] | 0 | 6.4 [4.8–7.0] | 11.4 [8.2–246.5] |
| After / no jitter | Completed | Cold | 0.4 [0.4–0.4] | 2.4 [1.6–2.6] | 4.5 [2.6–5.1] | 291.8 [271.2–292.9] | 170.0 [158.4–171.5] | 286.3 [277.9–382.4] |
| After / no jitter | Completed | Warm | 0.3 [0.2–0.4] | 2.1 [1.1–3.5] | 3.8 [2.8–4.9] | 268.7 [214.1–284.4] | 158.8 [130.3–171.1] | 165.7 [134.6–220.9] |
| Before / loaded | Empty | Cold | 0.5 [0.3–0.5] | 2.2 [1.3–2.4] | 4.1 [3.9–4.1] | 0 | 6.7 [5.5–6.9] | 134.1 [132.1–135.1] |
| Before / loaded | Empty | Warm | 0.4 [0.2–1.1] | 2.2 [1.2–2.5] | 3.9 [1.9–4.7] | 0 | 6.3 [3.2–7.7] | 503.0 [145.4–1825.5] |
| Before / loaded | Completed | Cold | 0.2 [0.2–0.2] | 1.3 [1.2–1.7] | 3.1 [2.6–4.5] | 197.4 [172.4–213.4] | 205.4 [179.2–221.6] | 370.4 [304.8–386.6] |
| Before / loaded | Completed | Warm | 0.2 [0.2–0.4] | 1.2 [1.1–1.9] | 3.0 [2.0–7.1] | 186.1 [165.6–216.5] | 192.8 [170.7–222.0] | 442.5 [351.4–1675.9] |
| After / loaded | Empty | Cold | 0.2 [0.2–0.2] | 1.2 [1.2–1.3] | 3.0 [2.3–7.7] | 0 | 4.4 [3.8–9.1] | 135.0 [130.7–139.8] |
| After / loaded | Empty | Warm | 0.2 [0.2–5.5] | 1.3 [1.1–3.7] | 2.2 [1.9–4.4] | 0 | 3.8 [3.3–6.1] | 427.7 [95.6–1584.2] |
| After / loaded | Completed | Cold | 0.4 [0.2–0.5] | 2.3 [1.3–2.3] | 3.9 [2.9–5.3] | 279.5 [248.4–280.2] | 164.5 [156.3–167.1] | 292.8 [290.8–303.6] |
| After / loaded | Completed | Warm | 0.4 [0.2–0.6] | 2.3 [1.1–2.5] | 4.3 [2.2–6.7] | 253.1 [182.8–314.4] | 156.8 [111.2–178.3] | 504.7 [286.3–1799.2] |

Loaded: `OH_CPU_THROTTLE=4 OH_REPLY_DELAY_MS=250 OH_REPLY_SEED=archive-preflight OH_BROWSER_WORKERS=1`. This throttles Chromium, not the daemon. The handler's warm median with completed runs fell from 288 to 159 ms without jitter, and from 193 to 157 ms loaded. The loaded warm browser median did not improve; browser scheduling and injected reply delay vary substantially. There is no demonstrated gain for an empty inventory and no pilot or deployment timing claim. This measures the preflight GET, not the archive POST or subsequent snapshot. Raw logs and disposable probe: `/var/tmp/agent-keep/archive-preflight-faster/`.

## Decisions for later review

- Keep fresh native parent validation and Taskfleet version, list and per-run retained-work proof. A completed status in the list does not prove that the branch or worktree is gone. Neither snapshot counts nor disk paths alone can replace that evidence.
- Shorten the critical path by overlapping at most one adjacent eligible detail read and skipping presentation enrichment of completed rows that will not be emitted. Consume observations in list order and do not read past the row limit. The command count, read-only authority, per-command/total deadlines and warning rules are unchanged. Faster completion can give the same deadline more observations; failed observations still mark the response partial. The alternative of broader parallelism would increase subprocess and memory pressure; one companion read was enough for the measured case.
- Keep the same HTTP response, live profile enrichment, branch drill-down, confirmation rules and scheduled-wake handling. A separate narrow response could skip profile enrichment for archive but would add a wire variant and would not remove the required completed-run shows measured here. No stale cache or visible UI change. Focused code review checks ordered consumption, scope/row caps, cancellation and retention; no session, contract, persistent daemon state or authorization boundary changed.

## Verification

The three named archive specs passed on three seeds, then passed again after rebasing over the worker-discard change. The scheduled-wake archive/Undo case passed before the rebase. Focused race-enabled daemon tests for spinoff facts and attribution passed on the rebased branch, as did contract validation. No live pilot verification was performed.
