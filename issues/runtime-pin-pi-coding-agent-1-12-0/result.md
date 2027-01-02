# Pi 1.12.0

The [1.12.0 changelog](https://github.com/earendil-works/pi/blob/v1.12.0/packages/coding-agent/CHANGELOG.md) covers the only release since 1.11.0. Pi reports the actual shell run time when a timeout finds the shell already exited, uses a more general sign-in prompt for Google AI Ultra, changes the Radius MCP installation description, and updates `semver` to 7.8.6 for version-range parsing. The npm registry published 1.12.0 on December 25, 2026; no newer stable release was listed.

## Compatibility

- The auth store, config value resolver and bundled CLI chunk targeted by the credential patch are identical in the two published Pi versions. The existing patch still supplies the atomic replacement, concurrent refresh and non-executing credential-read behavior; neither Pi nor the unchanged Claude bridge and process extension replaced those local behaviors. Both patch lists applied during the fixture install and native amd64 core build. Pi still uses the bundled loader's version of Undici.
- The scoped Claude Agent SDK override still keeps the bridge and login on the same SDK. This update adds no bridge or process dependency changes; the process extension retains its existing npm optional-peer warning.
- Native SessionManager on the pinned Node opened synthetic 1.11.0 history on 1.12.0 and synthetic 1.12.0 history on 1.11.0. Both kept the title, user and assistant messages and legacy process notification, without writing the file. This checks these saved conversations, not arbitrary future extensions or data formats.
- The release verifier's acceptance rules are unchanged. The new core version is required for an installation target; previously released cores are still handled as predecessors.

## Checks

- The focused daemon tests passed against Pi 1.12.0 on Node 22.24.0: conversation and RPC continuation, queued inputs, steer after settlement, abort, restart, process wake/recovery and resource stop, plus credential and device handling.
- All 75 native Node tests in the focused auth-store, bridge, turn-mode and catch-up files passed, including Claude tools dispatched through Pi, process wait notices and the restart behavior of scheduled wakes.
- The native amd64 core build and release closure tests passed. The verifier source tripwire passed after refreshing its golden; the acceptance contract stays `runtime-release-v15`. No arm64 build or live provider test was run.
- One Astra review of the Pi pin and the process hold found no actionable issue. The worker checked the Git diff locally; the reviewer could inspect files but not Git objects.

## Limit: the mapped-UID controller lab is not green

`test-real-pi-controller.sh` failed at its SSE frame assertion in the same fixture on the committed Pi 1.11.0 baseline and the 1.12.0 candidate. The replay has persisted history, command changes and settlement, then an unnumbered heartbeat while the test waits for a provisional delta. A scratch-only relaxation got both versions to the same repeated-command assertion failure. This does not qualify the mapped-UID lab. Its assertions were left unchanged; the pin is going forward on the focused native checks above.
