# Result

`agent browser click` now answers definitely. The accessibility lookup
(`Accessibility.getPartialAXTree`) belongs to the `--text` candidate scan, which
runs **before** any input is sent; when it, or any other step before the
mouse press, failed, the error fell through to `browser_action_uncertain` even
though nothing had been clicked. Those failures (a dialog closing or a
re-render under the scan, a navigation in flight) are now
`browser_action_refused` with "nothing was clicked", which an agent may retry.

After the press was delivered, the settle and page-metadata checks no longer
fail the click. If the page changed under them, the result is a success whose
`after_click` field says so; the stale `url`/`title` are dropped and
`source_url`/`source_title` stay. `browser_action_uncertain` remains for a
failure at or after the press (`browserCDP.dispatched` is set before
`mousePressed` is sent, so a lost reply counts), which is the real ambiguity.

Classification lives in `classifyBrowserActionError`
(`internal/cli/browser_actions_linux.go`).

## Verification

- `internal/cli/browser_click_definite_linux_test.go`: scripted CDP peer; the lookup failing before the press refuses and sends no press, a page change after the press is a success with `after_click`, a failed `mousePressed` stays uncertain.
- `TestBrowserActionsNative` (real Chrome) gained a modal confirm closed by OK followed by a navigating link, by text and by selector. It passes; the `.crdownload` failure did not occur on this run.
- `OH_BROWSER_ACTION_CHROME=/usr/bin/google-chrome ./scripts/test-focused.sh --area go --go-package ./internal/cli`: passes.

Not reproduced: I could not make real Chrome refuse `getPartialAXTree` (a node
removed or re-rendered mid-scan still answered), so the original refusal is
covered by the scripted peer, not by Chrome.

## Decisions for later review

- Only `click` gets the pre-press refusal; `type`/`upload`/`eval` keep uncertain because their dispatch point is not tracked the same way. Alternative: extend later.
- No automatic retry of the lookup; the refusal says to inspect and retry. Alternative: one silent retry, which hides page instability.
- Post-press failures are tolerated whatever their kind (including timeouts in the settle wait), reported in `after_click`.
- A refusal that arises after the press (for example `--expect-download` timing out) is now reported as `browser_action_uncertain` ("the click was sent, then: …"), because a refusal promises nothing was sent. Found by the independent review (gpt-6-astra, source-based); it found no other defect. Alternative: a dedicated "clicked, download failed" code.

Review level: self-review plus one targeted independent reviewer; no session, contract, daemon-state or authorization change.
