# Result

Every failure of the `3973affa6` clean gate except one was deterministic and
reproduced on the first focused run of the current main. Most of them came
from making the composed workspace header standard (`72a31f92e`): specs still
pointed at the old header. One was a product defect (the wake chip's switch
missing from settings search), one a Go fixture race. The remaining failure
does not reproduce and is filed with the reason.

| Failure | Classification | Cause | Fix or issue |
|---|---|---|---|
| Go `TestGuardedCallsNeedAnAskingPi` (`internal/msmcp`, `-race`) | Test defect | The test cleared `Options.Asks` after `Serve` started while connections read it | `startHarness` takes final options; the nil-`Asks` server starts unset, fail-closed assertion unchanged. Focused single-package Go runs now use `-race` like the gate |
| `settings-search.spec.ts:39` | Product defect | `wake-as-chip` had no row in the settings index, so search could not find the switch | Row added (fi/en); UI references regenerated |
| `reconnect-recovery.spec.ts:251` (both variants) | Test defect (outdated) | Looked for the start inside `.ah-workspace-page-head`, removed with the old header | Asserts one start, inside the `workspace-actions` group |
| `workspace-archive.spec.ts:98` | Test defect (outdated) | Expected `aria-pressed="false"` on the hide button; the standard header's button names its state by its archive/restore identity instead | Asserts the enabled `workspace-archive` button |
| `workspace-slice.spec.ts:38` | Test defect (outdated) | `.ah-workspace-page-title code` no longer exists | Reads the path from `workspace-path` (both sites) |
| `lab-explain-mode.spec.ts:119` (four viewports/locales) | Test defect (outdated) | The name is now the rename button inside the heading, so pointing at it gives the rename card AS05, not T01 | Row for T01 dropped; AS05 (already in the list) covers the name, T46 the folder |
| `lab-sidebar-default.spec.ts:8` | Test defect (outdated) | Expected six buttons in the action group; copy-path moved beside the path | Five buttons in two places; copy-path asserted inside `workspace-path` |
| `lab-workspace-page.spec.ts:179` | Test defect (outdated) | Expected `aria-pressed="true"` after hiding | Asserts the `workspace-restore` button. The same spec's icon-size check matched no buttons since the header change and passed vacuously; it now requires the three icon actions |
| `next-waiting-row.spec.ts:344` | Unexplained timing failure | Stop stayed on screen 30 s after the hold was released; not reproduced in 30 stressed focused runs, and the gate kept no page snapshot or host log | Filed: `staggeringly-amazing-cook` |

## Checks

- `./scripts/test-focused.sh --area go --go-package ./internal/msmcp`
  (race detector): passed twice.
- `python3 scripts/test-test-focused.py`: passed.
- `./scripts/test-focused.sh --area web`: passed.
- Touched specs `--repeat-each 3`, `OH_BROWSER_WORKERS=4`, 60 ms reply
  jitter: ordinary 72/72, lab 84 passed plus `lab-sidebar-default` 9/9 after
  its second count was corrected.
- `next-waiting-row.spec.ts:344`: 12/12 (four workers, no jitter) and 18/18
  (six workers, 250 ms jitter).

Run logs: `/var/tmp/agent-keep/inordinately-guiltless-nut/`.

## Decisions for later review

- **The hide button keeps no `aria-pressed`.** The standard header removed it
  deliberately and swaps the button's label and identity between hide and
  restore. Alternative: restore `aria-pressed` as a toggle. Chosen because a
  button whose label already says what it will do should not also be a
  pressed toggle; screen readers would announce both.
- **Explain card T01 is now unreachable** in the workspace page: the heading
  wraps the rename button, whose card AS05 wins. Left in place rather than
  removed, since removing explain content is a design call; AS05 explains the
  name accurately.
- **Focused single-package Go runs use `-race`.** Alternative: a separate
  flag. Chosen because the gate always runs with the race detector, and a
  focused run that does not is how this race passed before the gate.
