# Result

`browser type` replaces contenteditable text through Chrome's native input path,
including plaintext-only fields and selectors on editable descendants (the
whole editing host is replaced). Literal markup stays text; Unicode and
multiline text work; empty input clears selected content. Existing input and
textarea behavior remains unchanged. Noneditable and hidden elements refuse
with the correct match count. Help and the shipped browser skill describe the
new behavior.

## Verification

Tested the implementation tree carried by this commit:

- `OH_BROWSER_ACTION_CHROME=/opt/google/chrome/google-chrome ./scripts/test-focused.sh --area go --go-package ./internal/cli` passed after the final code changes (52 seconds), including the sandboxed production CDP host/native Chrome fixture. Unit tests cover native command payloads, clearing and person-control refusal; native tests cover host/descendant replacement, multiline Unicode, literal markup, trusted beforeinput/input, cancellation, empty no-op and noneditable/hidden refusal. The output-collision regressions from the preceding commit also pass.
- `OH_BROWSER_WORKERS=2 ./scripts/test-focused.sh --area browser --spec server-browser.spec.ts`, with a disposable `PLAYWRIGHT_BROWSERS_PATH`, passed all 13 viewer/control cases. This spec is unchanged. The parent approved extending the native CDP fixture instead of adding a duplicate Playwright-to-CLI harness.
- Initial browser invocations were blocked by missing checkout dependencies and Playwright's browser download; installing the pinned checkout dependencies and disposable browser resolved them. An unsupported attempt to pass `--repeat-each` to the focused wrapper was rejected before execution. No modified Playwright spec requires repetitions.
- `issuectl doctor --json`, `python3 scripts/validate-project-view.py` and `git diff --check` passed.
- Logs: `/var/tmp/agent-keep/browser-cli-friction/final-go.log` and `/var/tmp/agent-keep/browser-cli-friction/browser.log`.

No live-account, installed systemd, distinct-UID, headed background-tab or
framework-specific rich-editor acceptance is claimed. No full browser suite or
clean gate was run.

## Review

Focused self-review plus one independent targeted reviewer (`claude-fable-5-2`),
with local assessment. Routine scope: no authority, session ownership, daemon
state, wire contract or control-arbitration change. Three findings were repaired:
conservative readback catches cancelled/transformed edits, truly empty host
clearing sends no Backspace, and new refusal diagnostics report one match.
A proposed arbitrary line-count cap was dropped: native editing speed is
page-dependent and the existing adjustable timeout explicitly covers slow
operations. No new issue was warranted. The reviewer found no output-collision
defect in the preceding commit.

Review and assessment working artifacts are `history/review-browser-cli-friction.md`
and `history/assessment-browser-cli-friction.{json,md}`; the decision and evidence
above stand without those local files.

## Decisions for later review

- Use native CDP insertion for contenteditable only, preserving existing input/textarea validation and behavior. No innerHTML assignment or new browser context.
- Resolve an editable descendant to its editing host, replacing the whole host. A noneditable island remains refused rather than climbing out of it.
- Clear through a native deletion key only when the selection contains content. A truly empty DOM host is a no-op; textless markup/media is still content to remove.
- Post-edit readback ignores layout whitespace because rich block markup contributes extra newlines to innerText. It detects substantive text mismatches, not exact byte preservation or arbitrary later page scripts. A mismatch reports an uncertain outcome and requires inspection, not automatic retry.
- Parent decision: native sandboxed Chrome fixture plus the focused unchanged viewer spec supplies the requested browser evidence. No decision was taken by timeout default.
