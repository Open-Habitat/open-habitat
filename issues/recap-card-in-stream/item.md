---
created: 2026-12-13
updated: 2026-12-13
type: improvement
reporter: conductor
status: done
priority: normal
related: ['@proto-recap-in-stream']
lane: unlaned
preparation: ready
closed: 2026-12-13
---

# The Tilannekatsaus card scrolls in the message stream after the latest message

## Description

Implementation of `proto-recap-in-stream` round 1, direction **1 · Perässä** (`design-system/prototypes/rounds/2026-12-13-tilannekatsaus-virrassa-1`; `issues/proto-recap-in-stream/result.md` "Kierros 1" is the specification). The recap card moves from its fixed place into the message stream, after the latest message, and scrolls with the messages; one card at a time; an outdated automatic recap leaves as today; dismissal holds until a newer recap; refresh, settings, pending and failure states as today; same on the phone. The header's Tilannekatsaus action is removed separately (`wide-header-actions`).

## Resolution

### 2026-12-13T08:07:35Z · @issuectl

Implemented the chosen in-stream placement. See result.md for the browser evidence, reviewed scroll behavior and the post-deploy check.
