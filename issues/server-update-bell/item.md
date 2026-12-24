---
created: 2026-12-14
updated: 2026-12-24
type: feature
status: done
priority: normal
provenance: chat
source_ref: chat:server-update-bell
lane: server-update
lane_seq: 1
preparation: ready
closed: 2026-12-24
closed_by: audit
---

# Notify administrators about new server releases in the bell

## Description

Selected variant 1 Kello from 2026-12-14-palvelinpaivitys. Default-off experiment. Show an unobtrusive server update notice only to administrators, with release details, reminders and a way back from server administration. Distinguish a published version from a supported upgrade path and a successful machine preflight. Advisory only, no installation or new privileges.

## Comments

### 2026-12-17T12:49:54Z · @engineering

Kello already covers the default-off administrator bell, release details, reminders and the return/restore route in Server administration. The prototype's two follow-up questions under Prepare update can be answered with local advice; they do not need an agent or an upgrade action.

Two design questions remain if we want to go beyond the current publication-only notice:

- Should the bell show a short release benefit as in the mockup? If so, who supplies that summary and how is it published? Today the notice links to release notes rather than importing prose.
- Should Habitat ever display a verified upgrade path or a successful machine preflight, and what trusted evidence would back each claim? Today the browser explicitly leaves both unverified; a newer published tag is not that evidence.

The prototype also shows a transient Undo receipt; the current recovery route is the persistent Restore notice control in Server administration. Is an immediate receipt needed as well, and where should it appear without interrupting the conversation?

## Resolution

### 2026-12-24T03:20:30Z · @audit

300e268ef and c0e623a2c implement the advisory administrator bell, preparation answers and restore action in ServerReleaseNotice.tsx. f0f82d4fa graduated it.
