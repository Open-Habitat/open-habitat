## Result

Duplicate of @schedule-substitution-test-fixture. The old script replacement
stopped the test before it reached the daemon. The shared fake Pi now reports
a different model through its fallback marker. The focused race-enabled test
passed: the daemon refused startup and no prompt reached the fake Pi.

## Decisions for later review

Keep the verification and fix under the original report rather than treating
this second observation of the same fixture failure as a separate defect.
