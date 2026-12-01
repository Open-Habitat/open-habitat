---
created: 2026-12-01
updated: 2026-12-02
type: improvement
reporter: jari
status: in-progress
priority: normal
preparation: ready
provenance: chat
lane: graduate-experimental
lane_seq: 1
---

# Graduate seven experimental features to ordinary features

## Description

Jari (1.12.2026): graduate these experimental features to ordinary features: remove their switches and gates, keep their behaviour and coverage.

- `model-picker-one-list` (Yksi mallilista)
- `wake-as-chip` (Herätykset siruna)
- `reply-to-message` (Vastaa agentin viestiin)
- `conversation-times` (Ajat keskustelussa)
- `remote-browser` (Oma palvelinselain)
- `own-machines-ssh-config` (Koneet ~/.ssh/config:sta)
- `sounds-active-device` (Ääni vain käyttämälläsi laitteella)

## Acceptance Criteria

- [ ] All seven work without experimental opt-in; their switches, gates and experimental marks are removed, and stored switch values are ignored safely.
- [ ] Agent-facing texts (guide, shipped skills) no longer call them experimental.
- [ ] Behaviour and existing coverage stay; defaults and review are recorded in result.md.
