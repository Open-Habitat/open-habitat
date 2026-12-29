# Result

The red `site-text` browser case was a fixture-setup defect in the test, not a
product defect and not a race between workers or cases.

## Cause and evidence

The saved trace shows `/fixture/pi-state?value=missing` completing before Bob
signed in, while both of Bob's `/api/v1/onboarding/pi/status` reads returned
`{"pi":{"state":"usable"}}` and no `/fixture/scenario` request was made. The
synthetic host's status callback returns `usable` in the default `ready`
scenario and reads the `pi-state` file only in `pi-onboarding`
(`test/browser-host/main.go`). The gateway and daemon ask for the current
status on every read; no product code kept an older answer.

The old case could pass transiently because the AI step is rendered while that
fresh status read is in flight or aborted, even when the eventual answer is
`usable`. It never established a missing Pi account.

## Fix

`web/tests/site-text.spec.ts` now selects `pi-onboarding` before Alice signs
in, keeps `pi-state` `usable` for her publication work, sets it `missing`
before Bob signs in, and restores `missing` and `ready` in `finally`. The
scenario switch advances the fixture clock by one hour, so it must precede the
administrator's sign-in; setting it only before Bob expired Alice's recent
admin confirmation and later publishes were refused for reauthentication.

## Verification

- `./scripts/test-focused.sh --area browser --spec site-text.spec.ts` passed
  with the focused runner's 60 ms reply jitter.
- The same spec passed 3 repeats under `OH_CPU_THROTTLE=4`,
  `OH_REPLY_DELAY_MS=250`, `OH_TIMEOUT_SCALE=4` with one worker. Under the same
  load the old spec passed only through the transient AI step, not because
  `pi-state` had an effect.
- `./scripts/test-web-fast.sh` passed (Biome, TypeScript, 361 Vitest files /
  3209 tests).
- The full ordinary browser suite was not rerun here; the conductor runs it
  after the round.

## Changelog

None for people; only a browser test fixture selection changed.
