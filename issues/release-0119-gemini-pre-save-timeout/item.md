---
created: 2026-12-14
updated: 2026-12-16
type: bug
status: cannot-reproduce
priority: high
provenance: other
provenance_detail: Observed in the synthetic release gate
source_ref: taskfleet:01m9tp99rpk6gg5x5ybmz5sj5q/gate3-gemini-pre-save-timeout
originating_run: 01m9tp99rpk6gg5x5ybmz5sj5q
originating_run_kind: spinoff
closed: 2026-12-16
---

# Chromium gate times out before opening the Gemini key dialog

## Description

Chromium did not resolve the Gemini add-key button in the third clean 0.1.19 gate on `f7596d30f`. The synthetic test `saving a Google key enables Gemini models` hit its 30-second test timeout at the first click on the `button` with test ID `ai-quick-gemini`. The retained call log shows only that it waited for the locator: it does not report a match, a disabled button, or an intercepted click. The test did not open the dialog or send a save, so this is not evidence that saving a Google key or enabling Gemini failed. The neighboring Google AI Ultra case passed on a different worker slot, as did the settings role cases. The gate kept `browser-ordinary.log` and `.json`, not the error context or a trace. Focused replay, load and worker-order checks did not reproduce the original failure.

## What the experiment established

- The AI section comes from the active settings route, not from the administrator response. Both the server AI settings and credentials reads must succeed and validate before an add-key offer appears. A stored Google key takes its place with a key row. The site region can hide the offer or place it in a closed group. The button can also be disabled when there is no CSRF binding. The fixture starts a new process, sessions and tenant homes for each case; the overlapping pass does not prove which state this test reached.
- In a synthetic browser case, leaving AI settings cancelled the pending reads. Returning rendered an enabled Gemini button after both real reads returned 200, in either completion order, with the separate role read held. Both fixture identities behaved this way. This does not explain an unsolicited departure from AI settings in the gate.
- Deliberately delaying only the synthetic Pi credentials helper past its deadline made the real daemon return 503. With the server AI read returning 200, the page stayed in AI settings with Retry and no Gemini button and produced the same locator-only timeout. Deliberately leaving AI settings during the read produced the same timeout with a different signature: another settings route and cancelled GETs. Both faults were induced; the original logs do not establish either cause.

## Next evidence

Keep the original gate result red. On the next authorized clean gate, use the `Gemini pre-save` line in `browser-ordinary.log` or `.json` if it fails at this step again. The test-only probe was verified with both intentional faults, stayed silent on success and records only route class, view booleans and status/completion of the two GETs. If the view stayed in AI settings and a GET failed, follow that read; if the route changed and reads were cancelled, follow navigation or identity teardown; if both GETs completed but no control appeared, distinguish retry, offer placement and credential presence. Fix the evidenced cause and require a clean gate before releasing. The diagnostic is not a product fix.

## Comments

### 2026-12-15T05:06:14Z · @conductor

The Gemini save case passed in all three subsequent v0.1.19 gate runs with a86534b1f included. The first two reports mark it expected; the final clean gate ran the case and passed. No pre-save failure diagnostic was emitted. This does not identify the original cause. Keep open for the next occurrence in a regular gate; inspect the route and GET outcomes before choosing a fix. No additional release run needed for this observation alone.
