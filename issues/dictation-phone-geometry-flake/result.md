# Result

Fixed test sampling and fixture lifetime, not product layout.

The phone assertions read the chip, Stop, microphone and aids in separate
browser tasks. `BrowserConversation` withholds `onInterrupt` while status is
stale, independently of the working chip. Stop can therefore disappear and
return between those reads: the chip's earlier right edge is compared with
Stop's later left edge, although those rectangles never coexisted. The missing
36 px Stop plus its margin accounts for the reported discrepancy. Visibility
of Stop before reading the chip does not freeze this state.

The working and dictating assertions now collect all relevant rectangles in
one synchronous browser evaluation and retry the complete invariant when a
control is absent during refresh. They retain the same non-overlap and touch
size requirements, and additionally compare the current Stop and Send during
dictation. A persistent overlap still fails. The shared `work` helper holds
the existing synthetic turn instead of assuming a slow turn lasts long enough.

## Evidence

Tested base: `349ff0f26` plus this commit's spec diff. All runs used synthetic
host-backed Chromium, two workers, 0–250 ms reply jitter, umask 077, leased
scratch and one parallel CPU hog bounded by timeout.

- Before: phone cases repeated ten times at CPU 4x: 20/20 passed. The exact
  historical overlap was not reproduced in this run; its cross-state sampling
  cause is established from the control rendering and separate locator reads.
- Diagnostic old test at CPU 12x, with extra chip/Stop sampling: at least three
  cases hit their 120-second timeout waiting for the chip after the finite
  slow turn ended. The 300-second enclosing run expired before its ten-case
  batch completed; this is a failed/incomplete diagnostic, not a pass.
- After: entire `dictation-bar.spec.ts --repeat-each=3`, CPU 4x: 15/15 passed
  (1.7 min), including desktop geometry, cancellation, keyboard and axe checks.
- After: both phone widths, `--repeat-each=3`, CPU 12x: 6/6 passed (1.4 min).
  Both after runs were bounded at 480 seconds, CPU hog at 470 seconds.
- `./scripts/test-focused.sh --area web`: passed static checks and all 2,430
  tests in 282 files.
- Logs and diagnostic traces: `/var/tmp/agent-keep/gate-flakes-wave-2/`,
  `dictation-before.log`, `dictation-diagnostic.log`,
  `dictation-diagnostic-results/`, `dictation-after.log`,
  `dictation-heavy-after.log`, `web.log`.

The first after-run launch found the diagnostic run's orphaned Vite listener.
Only that worktree's identified process chain was stopped; the after-run was
then rerun successfully. No live-server or physical-device result is claimed.

## Decisions for later review

Use atomic geometry plus a held turn rather than longer sleeps, wider overlap
tolerance or changing CSS. The test should compare a rendered layout, not
invent one from multiple refresh states. Focused self-review is proportionate:
only this spec changes; no session, daemon or authorization logic changes.
