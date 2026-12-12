# Result: native browser test, not a download defect

`runtime/core/browser-lock.json` pins Chromium Headless Shell 145.0.7632.6 for the runtime page reader. The interactive server browser instead uses the installed `google-chrome-stable` (`internal/host/server_browser_linux.go`). The two are not interchangeable for native click downloads.

## Reproduction and verdict

- Before the fix, the pinned shell failed at the generated receipt: Chrome reported the click download as canceled or interrupted. It did not reach the `.crdownload` assertion. Chromium's `DevToolsDownloadManagerDelegate` denies default downloads when it has no original download delegate; the shell has none here. The cookie-authenticated direct PDF download had already succeeded.
- Full Chrome 158.0.8127.107 passed the unchanged test four times. The reported `Unconfirmed … .crdownload` listing failure did not recur. Chromium's `DownloadTargetDeterminer::DoDetermineIntermediatePath` uses that filename for an intermediate file, and `DownloadItemImpl::ReleaseDownloadFile` posts file cancellation to the download task runner. An immediate directory listing after HTTP cancellation can race that cleanup; it is not evidence that the CLI returned a file as complete. No Chrome naming change was established.
- The CLI only publishes a click download after the matching CDP download reports `completed` and a usable path. That code and Chrome's default download policy are unchanged. The fixture still checks completed bytes and output-name collision on full Chrome. For the deliberately stalled transfer it checks the timeout, cancellation reaching the server, no success result, and neither the requested nor Chrome's native final filename on disk. The shell checks that its default cancellation also produces no success result or final file.

## Verification

Ran `scripts/test-focused.sh --area go --go-package ./internal/cli` with `OH_BROWSER_ACTION_CHROME` set to the installed runtime's pinned shell and `GOFLAGS='-run=^TestBrowserActionsNative$ -v'`: pass. The same runner with full Chrome and no test filter ran the entire CLI Go package, including `TestBrowserActionsNative`: pass. Logs are in `/var/tmp/agent-keep/unreasonably-disturbed-amusement/` (`pinned-before.log`, `pinned-after.log`, `installed-before.log`, `installed-baseline-repeats.log`, `installed-after.log`).

Focused self-review: test only. The new assertions catch a premature success result or publication under either final name. No changes to sessions, contracts, daemon state, browser policy, or authorization; no user-visible change.

## Decisions for later review

- Exercise each executable's native download behavior rather than overriding the shell's policy or substituting full Chrome for the pin. Full Chrome remains the positive control for interactive downloads; the pinned shell is a negative control for native click downloads and still exercises the direct download path.
- Do not require synchronous deletion of Chrome's private temporary files or whitelist their names. Assert cancellation and the publication boundary instead.
- Keep out-of-process frame coverage on the shell with a test-only `--site-per-process` flag and create a spare tab explicitly on both variants. Keep the final close-with-blocking-modal case on full Chrome, since the shell did not leave that modal open.
