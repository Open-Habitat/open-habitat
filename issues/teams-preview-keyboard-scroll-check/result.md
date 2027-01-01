# Teams preview and the Server silence check

## Teams preview: product bug

The failing zh-TW trace starts the second Home → End at the bottom of the focused preview. The keys were about 9 ms apart. Immediately after End the preview was still at the bottom; it then moved to the top and stayed there. End can see the old bottom while Chromium has yet to move on Home, so it leaves the pending Home scroll alone. A quick reversal on the same focused element can do this without a test-only API.

The preview now handles unmodified Home and End as immediate jumps, scoped to the scrollable reading region. A repeated End uses the same destination. The regression checks both widths from the actual bottom, records Home's position at keyup without waiting between the keys, and still checks the final sentence and decision buttons. The published `v0.6.0` did not contain the Teams text preview, so there is no extra changelog line.

## Server silence: test clock

A delayed 503 from the previous step cannot overtake the recovery reading in the same poller: there is one request in flight, an aborted or superseded request cannot publish, and the test observes a recovered `ok` before selecting silence. The saved failure shows that the contact time moved, but has no network trace identifying the later reply. The original symptom did not recur in 40 instrumented repeats at 2× Chromium CPU throttling. Of 40 further repeats at 4× with the original reply seed, 34 passed and six timed out before reaching silence.

The lab advances only the browser clock, not the gateway clock. The silence step now skips missed polls instead of replaying them against a real-time gateway. In four instrumented runs per method, the old step sent four polls before the assertion each time; the new step sent one. A 429 is a reply and correctly ends silence, but the saved failure does not establish that status. The test still advances 20 seconds, expects `silent` and the retained reading, and now also checks that the last contact did not change. No production Server behavior changed.

## Verification

- Before the Teams fix, the original focused check failed once in 40 runs of zh-CN and zh-TW at 2× Chromium CPU throttling and up to 45 ms reply jitter (seed `2462`).
- After the fixes, the strengthened zh-TW case and the lab silence case each passed 40/40 with that load, four workers and no retries. Neither test received a longer timeout.
- All eight permission cases, two ordinary Server response cases (including 429 ending silence), and all three lab Server cases passed. Type checking, changed-file Biome checks and the generated UI reference check passed.
- These were focused Chromium checks against the production bundle and synthetic hosts, not a whole gate or an installed-site check.
