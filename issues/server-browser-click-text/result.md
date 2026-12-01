# Result

Implemented in `837ce115c`: `click --text` matches an exact, case-sensitive
accessible name or trimmed visible text. Only visible enabled buttons, links
and button/link-role elements participate. `--within dialog` scopes to the
topmost open dialog. No match or ambiguity returns `browser_action_refused`
(exit 1), with bounded candidate text, accessible names, roles and locators;
no pointer events are sent. Positional and named CSS selectors remain available
but cannot be combined with `--text`.

Chromium computes accessible names. Temporary remote element handles avoid
page tagging and selector re-resolution. The selected element goes through the
existing visible-centre hit test and real pointer event sequence. The shipped
browser skill and both help forms describe the new route instead of eval-based
element tagging.

## Verification

Final runnable sources: `837ce115c` (tests ran on its identical pre-commit
working tree). Both runs used `umask 077` and the focused runner's private
short Go TMPDIR:

- `timeout 240 env OH_BROWSER_ACTION_CHROME=/opt/google/chrome/google-chrome ./scripts/test-focused.sh --area go --go-package ./internal/cli` — passed, race-enabled, 45.200 s. Native Chromium opt-in was enabled, not skipped.
- `timeout 180 ./scripts/test-focused.sh --area go --go-package ./internal/browserhost` — passed, race-enabled, 34.798 s. Separate Xvnc/relaunch native opt-ins were not enabled; those are outside this change.
- `python3 scripts/validate-project-view.py` — passed.
- `git diff --check` — passed.
- `issuectl doctor --json` — passed; no schema, transition, reference or instruction-drift findings.

The native synthetic localhost fixture exercises unique, absent, case-sensitive
and duplicate matches; visible text distinct from an accessible name;
aria-label, hidden aria-labelledby references, image alt names and native submit
names; links and role controls; hidden, transparent, disabled-fieldset,
aria-disabled and inert alternatives; below-fold scrolling; covered-element
refusal; a frame-only target refusal; absent dialogs; overlapping ARIA dialogs
with z-order opposite DOM order; and native modals opened opposite DOM order.
Refusals assert that no click reached the page. Parser tests check selector/text
exclusivity, empty and oversized text, duplicate flags, invalid dialog scope,
and rejection on other verbs. Existing native tests still cover pointer
activation, navigation, input refusals, screenshots and last-tab protection.

Focused self-review was proportionate: matching and CLI surface changed, not
sessions, contracts, daemon state, control arbitration or an authorization
boundary. The existing hit-test/pointer implementation and password input
refusals are unchanged; no frame traversal or password/reveal guard changes
were made. No independent model review was required or claimed.

No whole browser suite or clean gate was run, as instructed. No installed-site
or real-account acceptance is claimed. No screenshots or captured HTML were
retained.

## Decisions for later review

- Keep `type --label` out of this change. Field-label matching would need its
  own coverage for field kinds and typing refusals; sharing only the new
  button/link resolver would not make that addition small. `type --selector`
  remains the supported route.
- Restrict text discovery to the main document, as the selector route does,
  instead of adding frame or shadow-root traversal and changing its scope.
- Use Chromium's computed accessible names instead of an approximate local
  aria-label/text algorithm, so native labels and referenced hidden label text
  behave consistently with the browser.
- Limit text discovery to 500 eligible controls and diagnostics to 20 rows,
  with 200-character labels/locators. A larger search refuses rather than
  guessing; callers can narrow to a dialog or use a selector. This bounds
  per-control protocol work and diagnostic output.
- For topmost dialogs, use paint-order hit testing where they overlap; for
  disjoint dialogs prefer modal, then z-index, then document order. This avoids
  treating the last DOM dialog as the topmost when a modal was opened later.
- `--within` is accepted only with `--text`, not selectors; absent dialogs
  produce zero matches rather than silently searching the whole page.

## Live check

After deployment, on a harmless page in the server browser, ask the agent to
click a button by its exact label using `click --text '<label>' --tab <id>`.
Repeat with a dialog that has the same button label as the page, adding
`--within dialog`. Two eligible matches without a scope must refuse and list
candidates; a missing or differently cased label must also refuse. Confirm
that the browser skill printed by the deployed CLI explains this route.
Installed-site verification remains for the deployment conductor.
