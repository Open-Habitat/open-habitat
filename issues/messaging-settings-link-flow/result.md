# Messaging Settings — preserved, not merged

## Finish-run handoff

The Settings commit was applied to current main in the worker branch; the other ten commits were already present as patch-equivalent commits. The worker stopped at the outstanding logout invalidation decision: the gateway and companion do not currently share an ordering guarantee for session invalidation and link installation. A reply-authorization check is not a commit fence. Keep providers disabled and resolve that guarantee before landing. The revocation, fresh metadata, QR lifetime and Explain-mode work remains open. Focused checks, visual verification and independent re-review were not rerun in this worker.

Added the fixture-only Settings tiles and dialog with local QR rendering, expiry and replacement, direct-chat selection, disabled group rows and confirmed disconnect. Ordinary status does not return pairing material. The fake Signal adapter runs as a child of the synthetic companion host; browser traffic still crosses the real gateway's session and CSRF checks. There is no live provider, panel or approval UI. No production or test-server rollout was attempted.

## Review and remaining work

Critical-rigor review because pairing crosses a session boundary and chat selection grants read/send authority. The finder and refutation pass found no pairing disclosure in the changed routes. Applied bounded requests, dismissible failed cancellation, a reply cap sized for escaped metadata, exact-stage cancellation on replacement, and an atomic Settings revision so an older selection cannot undo a saved revocation. These fixes still need targeted regression cases for the new failure paths.

Before landing, keep revocation reachable when status is temporarily unavailable; the current initial read can hide a connected tile. Fetch fresh chat metadata when opening the selection dialog. Tie the visual QR countdown to the server's remaining lifetime rather than the browser wall clock. Recheck the ordering of an in-flight link request with session termination; the browser test establishes sequential logout, not that ordering. Keep this work on the owning issue rather than filing against production: no provider is enabled. Finish Explain-mode cards and their visual checks.

## Decisions for later review

- Discover visible apps from companion status instead of adding a browser flag. This keeps disabled runtimes hidden, but a rollout needs to distinguish an app disabled by design from one that requires operator action, and a failed read must not be interpreted as either.
- Give Signal a second-screen instruction. No qualified WhatsApp phone-number pairing protocol exists in this slice; do not show a phone-number action until the adapter exposes it.
- Rotate the existing Settings generation on a successful selection instead of adding a second revision field. Chat IDs stay stable within the device; old selection forms must reread the saved policy.

Focused contracts and gateway checks passed. Go secrets checks passed again after hardening. The earlier web suite passed (2,504 tests) and the fake-adapter browser spec passed three repeats before the last hardening changes. Logs for the final reruns and both review calls are in `/var/tmp/agent-keep/messaging-settings-link-flow/`.
