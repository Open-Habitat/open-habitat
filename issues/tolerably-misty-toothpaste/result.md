# Result

Screenshot and download refuse an occupied output name with `invalid_arguments`
(exit 1) before opening the browser connection. The diagnostic names the path
and asks for an unused `--name`. Files, directories and dangling symlinks are
covered. Final exclusive creation still protects against a concurrent writer;
a collision there is also a definite input error, not an uncertain action.

## Verification

- `OH_BROWSER_ACTION_CHROME=/opt/google/chrome/google-chrome ./scripts/test-focused.sh --area go --go-package ./internal/cli` passed, including the sandboxed native browser fixture.
- Unit coverage proves refusal without a CDP listener and preservation of existing bytes. Native coverage repeats screenshot and cookie-authenticated download names and checks preserved bytes.
- `git diff --check` passed.
- Evidence: `/var/tmp/agent-keep/browser-cli-friction/first-go.log`.
- Tested the implementation tree in this commit. No live account or installed-service isolation claim.

## Decisions for later review

No `--overwrite`: choosing a new name already resolves this failure without a
new destructive option. Retain the exclusive-create safeguard rather than
silently replace files. A read-only early check avoids leaving placeholder files
when a browser connection fails; exclusive creation handles races at save time.
