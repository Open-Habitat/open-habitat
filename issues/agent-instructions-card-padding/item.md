---
created: 2026-12-04
updated: 2026-12-09
type: bug
reporter: jari
status: fixed
priority: normal
provenance: maintainer
lane: agent-note-settings
preparation: ready
lane_seq: 1
closed: 2026-12-09
---

# Settings: the agent instructions card's content touches its edges

## Description

## Description

Maintainer report (4.12.2026, test installation, pilot.998): Settings › Ohjeet agentille. The card's content sits too close to its edges: the lead sentence ("Muistilappu, jonka agentti lukee…") touches the card's top border and runs to its right edge, the Esikatselu/Muokkaa tabs and the preview start at the left border, and the file line and the "Muokkaa agentin kanssa" button touch the left and bottom border. Other Settings cards have inner padding. `web/src/app/AgentInstructionsSettings.tsx`, `web/src/components/InstructionsEditor.tsx`, `OnboardingSettings.css`.

## Quick Test

Settings › Ohjeet agentille at 1440 and 390 px, light and dark: the card's content has the same inner spacing as the other Settings cards.

## Resolution

### 2026-12-09T20:07:13Z · @issuectl

Verified on a test installation 2026-12-04.
