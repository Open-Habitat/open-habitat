# Result

- `web/tests/microsoft-protected.spec.ts` now requires `microsoft-protected-agent` to be absent while the site rule is Off. It still checks the site-limit notice, the retained paused card, enabled Disconnect, and restoration of the action under Read.
- `web/tests/lab-microsoft-pin.spec.ts` now requires `integration-level-full` to be absent under a Read ceiling. It checks that `integration-level-read` is visible and not disabled, and retains the paused account, Remove, Off, and restoration checks.
- Locally on AMD64 Chromium, each old assertion failed because its locator matched no element. With the new assertions the two selected cases passed with one worker. An earlier combined attempt was interrupted by the outer timeout after queueing for the shared browser lock; the bounded retry completed both cases.

```sh
umask 077
OH_BROWSER_WORKERS=1 ./scripts/test-focused.sh --area browser \
  --spec microsoft-protected.spec.ts --spec lab-microsoft-pin.spec.ts \
  --tag 'site ceiling pauses a protected login without removing it|Microsoft Settings keeps a paused account and offers an explicit Read sign-in'
```

This is synthetic browser evidence, not a held-release rerun or a full gate. No production code changed. The issue stays unlaned in `testing` pending the held-release check.

## Decisions for later review

Assert zero matching elements rather than disabled or merely hidden controls: the site rule omits these controls from the rendered UI. In the lab case, wait for the permitted Read option before asserting Full is absent, so a menu that never opened cannot satisfy the test.
