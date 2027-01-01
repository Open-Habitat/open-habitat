# Result: calendar-independent tests

The schedule, fired-wake and server-access tests now supply the browser date explicitly. They still require the year to be omitted for a date in the same year and included for a date in another year. The wake editor checks an earlier and a later time against a fixed clock, and the switcher checks times zero, one and five calendar days apart across December 31. The GitLab Playwright case that expects a valid token now fixes its browser clock before the fixture’s October 27, 2027 expiry.

## Evidence

- On January 1, 2027 the original three focused Vitest files reproduced one failure each. With the repair, all 53 tests in the four touched Vitest files passed in both `Europe/Helsinki` and `UTC`. Targeted Biome and web type checking also passed.
- Checked other unit/component and Playwright fixtures for fixed dates compared with the real clock, and Go, Node extension and script tests for baked-in expiry dates and relative-day arithmetic. Focused Go cases covering machine expiry, worker attention, invitations and GitLab token descriptions passed. Nine Node extension cases covering upgrade notices and open questions passed, as did the issue-doctor calendar boundary test. No test changes were needed in those areas.
- All six GitLab component tests passed. The focused GitLab Playwright run timed out waiting for the host-wide browser lock held by the concurrent full suite, before it could start. To verify the browser change: `./scripts/test-focused.sh --area browser --spec gitlab.spec.ts --tag 'its nested projects are cloned'`.

## Limits

No production behavior changed. The previous-year label missing from schedule run summaries and visible run rows was reproduced with synthetic data and filed separately as `schedule-run-previous-year`. This run did not run the full suites or produce a release-gate receipt.
