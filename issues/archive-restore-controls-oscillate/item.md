---
created: 2026-12-13
updated: 2026-12-14
type: bug
status: open
priority: normal
provenance: chat
source_ref: chat:archive-restore-controls-oscillate
lane: conversation-geometry
preparation: ready
---

# Restore controls flash and shift the reply during archive navigation

## Description

Observed on 0.1.17: in half a second after Archive, the header and footer restore controls alternate twice between enabled and disabled. A wait-for-turn explanation appears and disappears and the reply moves up and back about 94 capture pixels. The archived row does not return. BrowserConversation feeds both controls shared eligibility; ArchiveControls uses the same explanation for several unavailable states. Instrument the changing inputs and footer height during navigation. Keep write protection, do not flash an actionable restore or change layout while the archive transition is pending. Verify with delayed status and helper inventory reads.
