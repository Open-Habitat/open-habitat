# Send flicker investigation

The host-backed synthetic browser lab reproduced the flicker at 1440 px and 390 px. The probe records insertions and removals, visibility sampled each animation frame, and Chromium layout-shift entries (including entries discounted because of recent input). It sends three messages in quick succession during cold startup and also sends follow-ups during streamed turns. The host adds 0–250 ms of seeded API jitter; Chromium throttles network delivery separately.

In the first cold-start capture, the Stop control and the title's Rename button disappeared and reappeared together four times at desktop width and seven times at phone width, all after the third send and before Pi began the turn. At phone width these changes coincided with 14 layout-shift entries that were not attributed to recent input. The first failing regression run on the old code found repeat removals at both widths. The scroll-to-latest button did not participate. Waiting bubbles and the queue did change as messages moved into the native turn, but that cannot explain the cold-start oscillation, which happens before those messages are delivered.

Pending send events invalidate conversation status while a read catches up. The title used action availability to choose between the button and plain text, and the composer used the presence of a Stop callback to decide whether to render Stop at all. The fix keeps both eligible controls in place, with no click or Stop keyboard action during the recheck. Confirmed status still decides when the actions are available and when Stop no longer applies.

On the fixed build, none of the six repeated cold-start cases removed either control or produced a layout-shift entry without recent input. All 18 repeated lab cases passed, as did the seven existing conversation naming/first-message cases (including accessibility) and the focused web checks. This is synthetic lab evidence, not live verification. Review: focused self-review of control mounting, click and Escape handling, and shell Stop precedence; no session, contract, daemon, or authorization boundary changed.

Raw synthetic mutation/visibility/shift traces and check logs: `/var/tmp/agent-keep/send-message-flicker/`. The retained `web/tests/lab-send-flicker.spec.ts` also attaches a trace per case.

## Decisions for later review

- Keep the controls visible and unavailable during a status recheck rather than delaying status invalidation, keeping actions enabled against stale facts, or reserving blank space. This keeps the location of each control stable without changing the existing write guards. An available local shell Stop still takes precedence over an unavailable agent Stop.
- Assert no removal during known cold startup, not zero layout shift on all sends: a queue that legitimately drains or a streamed answer that grows can move content.
