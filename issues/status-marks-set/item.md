---
created: 2026-12-11
updated: 2026-12-11
type: feature
reporter: jari
status: done
priority: normal
lane: status-marks
lane_seq: 1
preparation: ready
closed: 2026-12-11
closed_by: worker
---

# Status marks: the decided set (orbit, wave, Kehrä, Hiljaa kotona in indigo)

Build the conversation and agent status mark Jari decided in `proto-status-marks` (decisions 10.–11.12.2026 in that issue; rounds under `design-system/prototypes/rounds/2026-12-10-tilamerkit-*` and `2026-12-11-tilamerkit-*`, results in its `result.md`).

The decided set:
- Workers: round A *Kiertolaiset* (production orbiting dots in their own colours) for 1–7; from 8 the wave of wave round 2 direction 2 *Harjat ja korkeus* (dots merge into a wave, crests and amplitude rise with every step to 32, more waves at higher counts, per the round's table), on the *Sisäkkäin* layout.
- Processes: round E *Kehrä* (spindle around the resident, one arc per process), reconciled with the wave by wave round 3 direction 2 *Sisärata* (Kehrä keeps the inner orbit; the wave's third orbit yields while processes run).
- Waiting: round F *Hiljaa kotona* (no motion; your turn is the mark's colour and the resident's size; read is a small resident), coloured per round F3 direction 1 *Indigo* (light #5a49d1, dark #a99dff): every former amber use in the waiting family (your turn, a worker waiting for you, the corner key/question disc, the permission state) takes the indigo token; the disc is the same colour and told apart by form. The bouncing ball into the number and the empty corner ring go away.

## Done criteria
- One mark component carries the whole set in the rail (wide, narrow, phone) and wherever the production mark appears today; tokens for the indigo in both themes, no amber left in the waiting family.
- Reduced motion honoured; animation cost bounded (the rounds' one-animation lesson: many rows animating must not stutter).
- Storybook stories for the state matrix (0/1/3/7/8/16/32 workers × 0/1/2/4 processes × waiting states); touched browser specs green; full web unit suite green.

## Resolution

### 2026-12-11T10:27:50Z · @worker

Implemented; see result.md (verification, performance, review, decisions for later review).
