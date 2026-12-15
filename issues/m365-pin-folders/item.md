---
created: 2026-11-14
updated: 2026-12-15
type: feature
status: open
priority: normal
preparation: ready
lane: m365-connect
lane_seq: 2
---

# Pin Microsoft folders as local copies (separate feature, prototype first)

## Idea (Jari 14.11.2026)

With Microsoft files reached on demand (`m365-agent-file-search`) and the
connect dialog no longer choosing folders (`m365-connect-without-folder-choice`),
a person may still want some folders kept locally, not only in the cloud:
"pin" a folder so it stays as a local two-way copy (e.g. to work on it
offline-fast or with tools that need real files). A separate feature, to be
prototyped and thought through on its own: where pinning happens, what it
costs against the home quota (size shown at the moment of pinning), how
unpinning works, and how it relates to fetched files.

## Decisions

### 2026-12-15T08:17:00Z · @maintainer

Use Asetukset from 2026-12-15-kansion-kiinnitys-3mv2f3 as the base. Next prototype round: riff on placement and interaction inside the actual Tiedot agenteille settings screen with the existing Microsoft connection. Do not revisit the file-browser or conversation entry points. No production change.
