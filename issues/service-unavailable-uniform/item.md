---
created: 2026-12-09
updated: 2026-12-15
type: improvement
reporter: conductor
status: open
priority: normal
provenance: chat
source_ref: chat:conductor-0812/service-unavailable-uniform
lane: service-unavailable-uniform
preparation: ready
collision: [service-failure-row]
---

# One way to show that an external service is not answering

## Description

Maintainer 9.12.: when an external service (GitHub, Microsoft, Google, any integration or model provider) does not answer, Habitat should react the same way everywhere, with one generic error pattern, instead of each integration designing its own. Inventory how the product shows unreachable services today and propose one pattern. Not scheduled; design first.

## Decisions

### 2026-12-09T20:39:34Z · @jari

(via conductor) Jari 9.12.: plan how to do this: first general ideation, then prototype rounds based on it.

### 2026-12-15T08:18:57Z · @maintainer

Use Rivi from 2026-12-15-palveluhairio-psh7w1, not Kiire or Kortti. First map all actual service failure cases and their messages in the current product. Then refine the compact row against that inventory in an interactive prototype. No production changes.

### 2026-12-15T09:10:35Z · @maintainer

Preferred direction: Sana (2) in 2026-12-15-hairiorivi-dxwfq1. Keep the compact row with a leading status column (Habitat hoitaa, Odottaa sinua, Tulos epävarma, Tiedoksi) and the action at the right edge. This selects the presentation, not blanket approval of all proposed copy or new retry behavior.

### 2026-12-15T15:23:53Z · @jari

15.12.2026 (via conductor): implement Sana (direction 2 of 2026-12-15-hairiorivi-dxwfq1) in the product. One shared compact row component with the leading status word (Habitat hoitaa, Odottaa sinua, Tulos epävarma, Tiedoksi) and the action at the right edge; migrate the inventoried cases in row-cases.json/row-cases.md to it. Keep each case's existing behaviour and retries; only presentation and copy change, copy written per case in plain language. New retry behaviour stays out of scope and is filed separately if a case needs it.
