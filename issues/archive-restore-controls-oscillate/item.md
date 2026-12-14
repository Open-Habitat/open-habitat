---
created: 2026-12-13
updated: 2026-12-14
type: bug
status: fixed
priority: normal
provenance: chat
source_ref: chat:archive-restore-controls-oscillate
lane: conversation-geometry
preparation: ready
closed: 2026-12-14
---

# Restore controls flash and shift the reply during archive navigation

## Description

Observed on 0.1.17: in half a second after Archive, the header and footer restore controls alternate twice between enabled and disabled. A wait-for-turn explanation appears and disappears and the reply moves up and back about 94 capture pixels. The archived row does not return. BrowserConversation feeds both controls shared eligibility; ArchiveControls uses the same explanation for several unavailable states. Instrument the changing inputs and footer height during navigation. Keep write protection, do not flash an actionable restore or change layout while the archive transition is pending. Verify with delayed status and helper inventory reads.

## Resolution

### 2026-12-14T09:38:14Z · @issuectl

Host-backed synthetic Chromium at 1,280 px and 390 px, repeated three times: held the archive write, a Pi status reply, and the helper inventory independently while reopening the archived view. Trace measurement found that the departure notice alone shrank the phone header by 17.84 CSS px when its inventory read completed. Reopen now omits that duplicate notice and keeps both Restore controls disabled until the archive settles. Footer height and reply top stayed within 0.5 CSS px through those reads and a held restore, with no composer before confirmation. Separate cases verified damaged-history refusals, immediate queued Undo, and helper discovery and restoration.
