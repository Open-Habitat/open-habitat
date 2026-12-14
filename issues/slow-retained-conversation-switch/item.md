---
created: 2026-12-14
updated: 2026-12-14
type: bug
status: fixed
priority: normal
provenance: chat
source_ref: chat:rail-switch-latency
lane: conversation-switch
lane_seq: 1
preparation: ready
closed: 2026-12-14
commits:
- hash: 8b3a83b2e
  summary: show retained selection before mounting history
- hash: 58ecb5c64
  summary: reuse saved-message time formatters
- hash: 85743e79b
  summary: verify reading position after the transcript commits
---

# Selecting a retained tool-heavy conversation delays even the rail and header feedback

## Description

A synthetic 1,200-turn retained read-only conversation with five tool pairs per turn delayed rail selection and title by 380–500 ms, and over two seconds with 4x Chromium CPU throttling. Cold selection can show the title promptly even with history delayed two seconds. Reproduce in a writable conversation too. Show trustworthy selection feedback promptly without blocking on heavy transcript rendering. Verify draft isolation, rapid navigation, reading position and absence of stale content or wrong-recipient sends.
