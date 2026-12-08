# Result

`click --expect-download` subscribes before sending pointer input and waits for Chrome to complete the selected frame's download. The JSON result includes the path, bytes and detected MIME type. An explicit name is checked before clicking; publication refuses to overwrite an existing file. `click --text` matches visible labels and accessible names across light DOM and nested open shadow roots, including button/link roles. Closed roots are not searched.

## Decisions for later review

- Use Chrome's normal download behavior with CDP events enabled, not a browser-wide staging override. This preserves Chrome's checks and leaves unrelated transfers alone. If a collision occurs after the click, Chrome's completed file remains under its native name. The command observes the first download that begins in the selected frame during the gesture/wait; CDP does not establish click causality. A known in-progress transfer is canceled on timeout; the click itself cannot be undone.
- Use Chrome's suggested filename when `--name` is omitted, and the same output directory and name validation as `browser download`. Report MIME type by inspecting the contents, because the download event has no MIME field. Keep `browser download` on its existing authenticated HTTP(S) fetch path: a direct URL can be rendered inline by Chrome rather than emitting any download event.
- Apply open-shadow traversal to text and button/link roles, including dialog scope; CSS selectors retain standard document scope. This preserves existing CSS matches and still counts ambiguity instead of picking a match.

## Verification

Focused `internal/cli` and `internal/browserhost` Go suites passed, including sandboxed Chrome against a synthetic site. Coverage includes an authenticated PDF fetched by a JavaScript link in a nested open shadow root, its native filename and an explicit filename, collisions, missing and stalled transfers, cleanup, and light/shadow ambiguity. The native Playwright frame spec did not reach the viewer on this branch or on main; tracked separately as `@particularly-juicy-value`. No installed-host verification was performed.
