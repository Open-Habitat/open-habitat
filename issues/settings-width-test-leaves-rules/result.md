# Result

Fixed in `012fc9c6b`, in the test only.

The sweep turns on the experiment of each page that has one (Usage and Rules) through the settings page. It waits for the Rules content before measuring, and after the last width it checks that the address and the page are still the ones it set out to measure. That last check runs for every section.

Usage and Rules are the only sections `Account.tsx` leads away from. All 25 sections pass with the new check, so no other one was skipped this way.

## Proof

- Old test, assertion made only after the preferences reply: failed in 6 of 6 runs.
- Old test, preferences reply held until the assertion had passed: the address was `/settings` before the sweep, and the test still passed (one run).
- Repaired test under both of those timings: passed (one run each), on `/settings/rules`.
- Repaired Rules case and the Usage case, 20 repeats each with 0–60 ms reply delays: 40 of 40 passed.
- Whole spec: 25 of 25 passed. `npm run check` and `npm run typecheck` passed.

## Limits

The sweep measures the Rules page as a new installation shows it, in Chromium only.

## Decisions for later review

- The check after the sweep covers every section, not only Rules. The alternative was to check Rules alone; a later page behind an experiment would then be skipped as silently as this one was.
