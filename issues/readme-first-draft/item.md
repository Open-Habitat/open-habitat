---
created: 2026-10-31
updated: 2026-12-24
type: task
reporter: jari
status: done
priority: normal
lane: readme-first-draft
lane_seq: 1
preparation: pending
closed: 2026-12-24
closed_by: audit
---

# First README draft and OSS release contract

## Description

Jari 31.10.: Open Habitat will be published as open source. Produce the first README draft through the shipshape family (`/shipshape-init` for the `OSS-RELEASE.md` contract draft, `/shipshape-readme` for the README), informed by our own findings: the benchmarks (`issues/benchmark-*/report.md`) for positioning and the launch research (`../open-habitat-site/marketing/orca-launch-research.md`) for what a README must do. The contract stays a draft until Jari approves it (licence, maturity, distribution), so the README is a draft for his review, not installed at the root yet.

## Acceptance Criteria

- [ ] `OSS-RELEASE.md` drafted and validated (`status: draft`), with the open decisions listed for Jari.
- [ ] README draft in this directory (`README.draft.md`), English, written to the shipshape-readme rules (true of this repository, marker regions, no invented commands), with its positioning grounded in the benchmarks.
- [ ] A short Finnish note for Jari: what the draft claims, every placeholder, the decisions it waits on.

## Comments

### 2026-10-31 · Jari's decisions

Licence **MIT** (not Apache-2.0). Domains `open-habitat.ai` (canonical),
`open-habitat.dev`, `openhabitat.ai`, `openhabitat.dev` (redirect to the
canonical one).

Copyright holder: left out for now (Jari 31.10.); the LICENSE file and any copyright line wait until he decides.

### 2026-10-31 · Jari (decisions round)

Licence MIT. Finnish site version kept.

## Resolution

### 2026-12-24T03:20:12Z · @audit

6e61ace6a and 09fc53eb2 supplied README.draft.md, NOTES.md and the contract. The root README, MIT LICENSE and approved OSS-RELEASE.md supersede the draft.
