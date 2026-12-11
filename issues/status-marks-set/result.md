# Status marks: the decided set, implemented

`HabitatMark` is the one component for the whole set; every place that drew the
mark (rail wide, narrow ring and phone, conversation header, spinoff pill,
home cards, worker marks) gets it through the same states.

- Workers: orbiting dots to seven (own colours), a wave from eight, crests and
  height rising at every step to 32, a second wave from 16 and a third from 32
  (table in `HabitatMark.tsx`). A worker waiting for the person is a steady
  indigo dot (up to three ride the wave) and now outranks workers at work in the
  row's state.
- Processes: Kehrä, a spindle round the resident, one arc each (at most eight);
  it keeps the inner orbit, so the wave's third orbit yields while processes
  run. The row model carries `processCount`; the row-end service dot and the
  drifting door are gone.
- Waiting: Hiljaa kotona. No motion. Your turn is the mark's colour and the
  resident's size, read is a small resident, waiting for something else is the
  accent with a dim resident. The bouncing resident, the hollow corner ring and
  the number beside the mark are gone.
- Colour: `--ah-turn`, `--ah-turn-line`, `--ah-turn-soft` are indigo in Päivä,
  Yö and Korkea kontrasti. The corner disc (key for a permission, question mark
  for another question, `askKind` on the row model from `question_kind`) is the
  same colour and told apart by form.

## Verification

Under `umask 077`, logs in `/var/tmp/agent-keep/status-marks-set/`:

- `./scripts/test-focused.sh --area web`: biome check, tsc and **293 files /
  2,511 tests passed** (`web-final.log`). New unit tests cover the mapping, the
  worker/wave/process/disc rendering rules and the contrast of the new tokens
  (including the amber `--ah-warn` pair).
- Browser, small `OH_BROWSER_WORKERS=2`: `rail-groups`, `worker-badges`,
  `process-tray`, `rail-hover-marks`, `permission-question`, `rail-now`,
  `raise-to-your-turn`, `next-waiting-row`, `spinoffs` (30 passed) and the lab
  specs `lab-rail-background-door` and `lab-explain-mode` (22 passed); after
  the review fix `rail-groups`, `worker-badges`, `process-tray`,
  `rail-hover-marks`, `permission-question` and `lab-rail-background-door`
  again (14 + 4 passed, `browser-final.log`). The a11y (axe) cases among them
  pass with the indigo. The whole browser suite was not run. Storybook was not
  built; its stories type-check (`tsc`).
- Visual: the state matrix (0/1/3/7/8/16/32 workers × 0/2 processes × states,
  20 px and narrow ring) in Päivä, Yö and Korkea kontrasti with reduced
  motion: `matrix-light.png`, `matrix-dark.png`, `matrix-contrast.png`.

### Performance

A scratch page of 60 and 300 rail-width rows (`perf*.mjs`, `perf-results.txt`),
Chromium, main-thread time from CDP over 5 s:

- Rows that wait, read, are done or in the background with 32 workers and four
  processes (the heaviest mark, 116 running animations): **0.1 %** main thread,
  frames steady at 16.7 ms. The turning groups are composited.
- A mark out of sight (one shared `IntersectionObserver`) loses its animations:
  with 300 rows only the ~29 in view animate (145 animations, not 1,500), and
  coming back each group takes the page clock's phase again.
- Reduced motion: no animation at all (0 running).
- The cost that remains is the existing working door (`stroke-dashoffset`, not
  composited): 29 visible working rows cost 10.7 % on their own, and when such
  a row also carries heavy workers and processes the browser also pays style
  and layout for its groups, 31 % for 29 such rows at once (14 % for 12). Frames
  stay at 16.7 ms (p95) while scrolling 60 or 300 rows. A rail with ~12 working
  rows is the realistic upper end. Making the door itself composited would need
  a different drawing of the door and was not done.

## Review

Focused self-review plus one targeted reviewer (`gpt-6-astra`, review task, on
`HabitatMark.tsx/.css` and the diff). UI-only, no session, contract, daemon
state or authorization change, so no `/llm-review` plus `/assess-findings`.
One finding survived and was fixed: the observer was attached only to marks in
states that move, so a mark entering a moving state while out of sight stayed
frozen; it is now watched for its whole life. Nothing else found.

## Decisions for later review

- **Warnings keep amber under new `--ah-warn*` tokens.** Round F3 replaced
  `--ah-turn` itself, which would also have made Callout warning, a late wake,
  raised-rights chips and the Server access warning indigo. Alternative: let
  them follow. Why: a turn is not an alarm, and a warning should still look like
  one; the set Jari decided is the waiting family.
- **No one-shot swell when a turn arrives.** Round F's first version had the
  resident swell once; the decided set says no motion, and a one-shot animation
  replays whenever a row mounts. Alternative: add it back. Why: none of the
  rounds' decisions asks for it.
- **A worker waiting for the person outranks workers at work** (round A), but
  the agent's own `working` activity and `waiting_background` still win.
- **A scheduled wake and "waits for its workers" keep today's marks** (done /
  working) rather than the "waits for something else" mark; round F asked and
  Jari did not answer questions 2 and 3.
- **Workers and processes draw from 20 px up and in the narrow ring.** Below
  20 px (header, switcher, cards at 14–16 px) there is nothing and no number.
- **Corner disc and `askKind` only where the row model reaches:** the rail
  rows (wide, narrow, phone). Other 14–16 px marks do not carry it. A pending
  question of kind `permission` is the key; every other kind is the question
  mark.
- **Process count = processes the conversation runs** (waited for, left running
  or not waking the agent, i.e. `kind: "process"` waits plus non-waking
  processes); a worker the agent waits for is a worker, not a process. Max eight
  arcs.
- **Dots breathe only up to three workers** (production's behaviour); four to
  seven dots just orbit, to keep the number of animations down.
- **The row's description gets "Pyytää lupaa" for a permission** (the key has no
  other words); worker and process counts stay in the mark only, the row
  already names the services. Finnish and English in `text/navigation.ts`.
- **High-contrast indigo is `#bdb4ff`** (11:1 on black), measured by the
  boundary-contrast tests together with the new `--ah-warn*` pair.
- **Wave beads and rider dots are inside the first wave's group** (one animation
  fewer per mark) instead of a group of their own as in the round.

## Reopened note (11.12.): Day waiting colour

The waiting family in Day is now Syvä taivas `#2d5fe0` (soft fill `#e4eafb`, a 13 % tint on the card, line `#2d5fe0`), decided in `proto-status-marks` rounds F4 and F5. Contrast on `--ah-rail` is 4.84:1 (5.49 on the card, 4.57 on the soft fill). Night stays indigo `#a99dff` and high contrast keeps its own value. The earlier "indigo" statements above describe the first delivery; for Day read blue. Status of this issue is unchanged.
