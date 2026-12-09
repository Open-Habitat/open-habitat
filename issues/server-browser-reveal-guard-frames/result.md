# Assessment: policy decision pending

The issue describes a guard from the fixed-command server browser. The commits that installed it were reverted (`9ffa454bc`, `037442c18`). The built-in screenshot command now captures through DevTools without that host-side check. There is no existing per-frame password record to extend. This is a question about adding a guard, not repairing one on the current branch. See also `server-browser-eval-reads-passwords` and `server-browser-eval-reconsider`.

## Recommendation for the maintainer

If the goal is to prevent accidental disclosure, scope the guard to the built-in agent `browser screenshot` command. Keep `eval`, external DevTools clients and the person's browser view unchanged. Do not describe the check as a credential-isolation boundary.

A useful guard needs to account for visible frames and closed shadow roots. Element identity alone cannot recognize a revealed field that was replaced or a field first entered during the person's turn. Decide explicitly when to refuse a screenshot because a visible part of the page cannot be checked: refusing avoids silently accepting incomplete coverage, but can block an otherwise useful screenshot of a page with ordinary embedded widgets. Keep password values out of command output, logs and persistent storage.

## Result

The run's parent directed that this remain open for the maintainer's policy decision. No reveal-guard code changed, so no implementation checks or independent `/llm-review` and `/assess-findings` were run for it.
