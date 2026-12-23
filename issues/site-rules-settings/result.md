# Result: Rules in Settings

The production Settings route follows Users and access. It shows the four enforced rules in the chosen actor groups. File tiers and extension modes use the shared segmented control; the two numeric ranges use the shared bounded stepper with Off last. The linked key, conversation and disk pages keep their existing editors.

## Test-server trial

1. Sign in as an administrator and turn on **Rules settings page** under Experimental features. Go to Server administration › Rules, immediately after Users and access, or find it in that area's search. Try Finnish and English, light and dark, and a 390 px window.
2. Change a rule. Cancel once and confirm it kept its old value. Save a reduced limit, then reload to check the source. Try Explain on Restore default and Save rule. Turn the experiment off; the page disappears, but the limit still applies.
3. Sign in as a regular person and check that neither the experiment nor the Rules route is offered. Confirm that a rule locked by `site.json` has no save or reset control.

## Decisions for later review

- Use a numeric control for the full integer ranges rather than inventing a few preset values. Off is distinct from the lowest positive limit.
- Keep permitted choices inline, but stage one row at a time. Every edit or reset gets a fresh preview and explicit save; impact is unknown where no safe count is available.
- The experiment controls the browser page only. It does not silently reset the host policy and is not an authorization boundary for the administrator API.

## Evidence

All 11 focused Chromium cases passed, covering Finnish and US/UK English at desktop and 390 px, light and dark themes, keyboard navigation, lock, cancel, save, reset, stale confirmation, an unavailable read and non-admin exclusion. Explain cards were captured at both widths; pressing Save in Explain mode did not publish. The focused web suite passed 2,754 tests. The checked-in UI reference has pre-existing drift on main; the changed rule entries are included and the release packager regenerates all UI references.

Test-server trial remains pending; no installation was changed.
