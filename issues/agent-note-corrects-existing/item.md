---
created: 2026-12-04
updated: 2026-12-09
type: feature
reporter: jari
status: done
priority: normal
provenance: maintainer
lane: agent-note-settings
preparation: ready
lane_seq: 2
closed: 2026-12-09
---

# Note conversation: the agent may correct the existing note, not only append

## Description

## Description

Maintainer 4.12.2026: the note conversation's instruction says "Jos tiedosto … on jo olemassa, lue se ensin, säilytä sen teksti ja lisää vain uutta". That keeps the agent from correcting the note: when the person changes their language or answer style in Settings, the old line stays and the new one is appended, so the agent reads two contradicting instructions and the note grows every time.

Maintainer-approved wording (`web/src/text/agentNote.ts`, `instruction.frame`):

- fi: "Jos tiedosto ${path} on jo olemassa, lue se ensin. Korjaa siinä se, mihin vastaukseni nyt muuttavat jotain, ja lisää uusi. Jätä muu teksti ennalleen."
- en: "If the file ${path} already exists, read it first. Change what my answers now change, add what is new, and leave the rest of its text as it is."

The rest of the frame (show the whole note, write only after acceptance) stays. Swedish follows the English meaning if a Swedish catalog exists.

## Resolution

### 2026-12-09T20:07:13Z · @issuectl

Verified on a test installation 2026-12-04.
