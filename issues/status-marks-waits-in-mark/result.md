# Status marks: the centre shows what the agent waits for (Merkissä)

## What changed

- Direction 2 (Merkissä) of round G is implemented in `HabitatMark`: the stationary `background` mark shows the target in the resident's place — a person for another person, a terminal for a process, a clock for a wake; for workers the centre is empty and the workers keep orbiting. The narrow ring shows the same target as a corner badge (no badge for workers). The resident and the spindle give way while a wait target is shown.
- `markState.waitTargetOf` picks the first available wait in the decided order after the person (handled by waiting/read): another person, worker, process, wake. Workers waiting (spinoffs working or a Taskfleet wait) and a pending future wake now map to `background` instead of `working`/`done`; the agent's own working state still wins, and a wake-only conversation stays in its section. `railNow` fills `waitTarget` and keeps every wait named in the details (including a worker count when only `spinoffs_working` supplies it and the wake time in the row's details).
- The same mapping reaches the wide and phone rail, narrow rail, conversation header, home cards, ReturnView and the switcher. Added the row word for a wake wait (`waitingWake`) in Finnish, English, Japanese, Simplified Chinese and Traditional Chinese.
- Storybook state catalog gains the wait-state table and running examples; the new `rail-wait-marks` Chromium spec covers light and dark, reduced motion, the phone drawer and captures for 1440/390 and fi/en-US.

## Stopped part: another person

The snapshot has no fact for "another person"—a waiting participant request is only in the shared/guest routes today, not in the snapshot's rail row (`people` carries membership and presence, not whether the agent waits for someone). The glyph and its place in the precedence order are drawn and unit-tested in the browser, but no rail row can select them without a new snapshot fact. The contract was not widened.

## Proof

- Web: `./scripts/test-focused.sh --area web` passed 336 files / 2,979 tests (biome + tsc + vitest). New tests cover the wait mapping and order, glyph rendering and narrow badge, rail rows with multiple waits and person precedence, and the header/card state path. The new markState case was seen failing before the change (`working` instead of `background`).
- Browser (small `OH_BROWSER_WORKERS`): new `rail-wait-marks.spec.ts` (light/dark, reduced motion, phone drawer, captures) passed; touched/affected `lab-rail-background-door.spec.ts`, `rail-groups.spec.ts`, `rail-now.spec.ts`, `worker-badges.spec.ts`, `scheduled-wake.spec.ts` (`@scheduled-wake`) and `lab-phone-rail-lists.spec.ts` passed.
- Screenshots: `~/.local/state/oh-conductor/shots/status-marks-waits-in-mark/rail-{1440,390}-{fi,en-US}-{light,dark}.png` (8 files).

## Limits

- Another-person waits have no snapshot fact, as above.
- Storybook was not built; its stories type-check with the web run.
- The full `--area go --go-package ./internal/daemon` package passed on the branch after issue 1; no Go code was changed for this issue.

## Decisions for later review

- **Worker waits are the background mark, centre empty, workers keep orbiting.** Alternative: keep the old working door while spinoffs work. Why: round G question 2's recommendation and the settled direction; the agent is not itself working then, and the moving door is reserved for its own work.
- **A future wake is a background wait even in Hiljaiset.** Alternative: keep done and only show the row-end clock. Why: round G question 3's recommendation; the section stays unchanged and the mark says the agent continues by itself.
- **Wait target is derived in the browser from existing snapshot facts (`waiting_on`, `spinoffs_working`, `wakes`), not added to the contract.** Alternative: add a daemon wait-target field. Why: the browser-only brief; the existing facts carry the three available targets, and the absent fourth (another person) is reported rather than invented.
- **The process glyph displaces the spindle when a process is the shown wait target.** Alternative: keep both. Why: direction 2's centre glyph replaces the resident and the spindle costs the same centre, as the round's NOTES says the process count is not shown when process is the target.
- **Wake wait has its own row label `waitingWake`.** Alternative: reuse `Odottaa taustatyötä` or keep `Odottaa sinua`. Why: a wake-only conversation is not waiting for the person, and the details still carry the exact wake time.
