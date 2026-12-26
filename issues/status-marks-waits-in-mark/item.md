---
created: 2026-12-26
updated: 2026-12-26
type: feature
status: testing
priority: normal
provenance: chat
source_ref: chat:pi-conductor/2026-12-26/proto-status-marks-round-g
originating_run: 01masgk33bj26ekx8m1rq8v3x7
originating_run_kind: spinoff
related: ['@proto-status-marks']
---

# Status marks: the mark's centre shows what the agent waits for (Merkissä)

## Description

Implement the settled status-mark design from `@proto-status-marks` (round G, `design-system/prototypes/rounds/2026-12-21-tilamerkit-muu-odotus-1`): direction 2 **Merkissä**.

The centre of the stationary background mark shows what the agent waits for: another person, a worker (centre empty, workers orbit), a process or a wake (clock). When several waits exist, the mark shows the first in this order: the person, another person, a worker, a process, a wake; all are listed in the row's details. The agent itself is the moving mark only while it really works; waiting for its workers or for a scheduled wake now shows the background mark. Colours, spindle, waves, faces, sections and Your turn stay as decided. No second row.

The phone's list, the wide and narrow rail, the conversation header and the neighbouring marks follow the same state. The state catalog (Storybook) includes the wait glyphs; both themes and reduced motion keep the mark readable.

Browser only: where the snapshot lacks a fact (another person's waiting request is not in the snapshot's rail row), stop at that part and report it rather than widening the contract. No experimental switch.

Acceptance criteria:
- The waiting mark shows the first available target in the decided order; worker waits leave the centre empty and show the orbiting workers.
- Waiting for workers or a wake shows the background mark; a wake-only conversation stays in its section.
- The row's details still name every wait.
- Catalog stories, both themes, reduced motion and the phone's list cover the states.
