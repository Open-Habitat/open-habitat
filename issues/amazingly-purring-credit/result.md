# Session read observer no longer rejects unhandled

The app's detached last-seen observer now handles a rejected session read. The loader still uses the original promise, so it reports the same failure and preserves sign-in, identity binding and abort behavior.

A deterministic regression case rejects the session read while the companion status call answers. Before the fix the unavailable landing rendered correctly, but Vitest reported an unhandled rejection and exited 1. After the fix the focused web check passed: 298 files, 2557 tests, no unhandled errors. The host-backed loading and identity-refresh browser specs passed. A focused independent review of the promise handling found no change to the original load outcomes and no actionable findings.
