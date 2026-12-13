# Result

Test-only fix. The gate observed the browser DELETE response but Chromium's `Network.getResponseBody` failed when Playwright read it after the click. As in `gate-iprally-attempt-observation`, Playwright adds its navigation hint to protocol errors from the response-body callback; the hint does not establish that the gate navigated. The cancel handler sends the DELETE, refreshes the GitHub account state and closes the dialog in place. A focused diagnostic run observed zero main-frame navigations after the deliberate reload and through cancellation. This does not establish why Chromium lost that particular gate response body.

The spec now reads the owned GitHub attempt through an authenticated GET before reloading. After the recovered dialog is cancelled, it checks that the browser's DELETE sent that exact attempt ID and got HTTP 200. The daemon waits for the native GitHub attempt to finish stopping before it returns success. A separate authenticated GET then verifies that the same attempt is `failed` with `failure: cancelled`, without reading the browser's DELETE body. The spec still checks that the dialog closes and GitHub remains disconnected. No product behavior changed.

## Verification

With `TMPDIR` set to a unique task directory under `/var/tmp/agent-scratch`:

```sh
umask 077
npm ci --prefix web
npm ci --prefix internal/daemon/pi-device-test --ignore-scripts
timeout 12m ./scripts/test-focused.sh --area browser --spec local-sign-in.spec.ts --tag 'cancelling the device dialog cancels the owned native attempt'
timeout 12m ./scripts/test-focused.sh --area browser --spec local-sign-in.spec.ts --tag '@local-github'
```

The final focused case passed on its own and again with both neighboring GitHub cases (3 passed). As a negative control, the same focused command ran with a temporary Playwright route answering the browser DELETE with HTTP 200 and a cancelled attempt, without forwarding it to the host. The request ID and HTTP status checks passed, but the independent GET caught the same native attempt still in `device_code`. The route was removed before the final passes. No live account or full browser gate was used.
