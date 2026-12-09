# Result

The flash was a synthetic Pi abort misclassified as a failure, not a startup status. Fake Pi saved the abort text in native history but omitted it from `message_end`. The daemon classified that frame as `message_error`, which the live work rendered until the run ended. The sampler starts before the click and continues through settlement; a sampled Stop button can still be present after the abort was sent. Commit `44bc7119c` already corrected this fixture on `main` by including the abort text in the event.

The existing restored-conversation browser case still checks every sampled frame for notices and checks that the stop mark survives reload. It now also replays the conversation's lifecycle through `agent_end` and requires `message_aborted` without `message_error`, even if both events arrive within one frame.

## Verification

- The changed case passed all three repeats in host-backed Chromium with two workers and the focused runner's reply jitter. The changed spec passed Biome.
- An optional run with the old fixture payload was stopped while waiting for the shared browser lock; it did not provide new reproduction evidence.
- Self-review was proportionate: only the test changed; no product sessions, contract, daemon state, or authorization behavior changed. No live-server verification was needed for the test-only change.

## Decisions for later review

- Keep the existing rendering behavior and strengthen the test instead of hiding `message_error` in the UI or extending the fake abort delay. Genuine failures should remain visible, and the journal assertion distinguishes an abort from a failure without relying on frame timing.
