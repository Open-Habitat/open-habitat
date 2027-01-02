---
created: 2027-01-02
updated: 2027-01-02
type: bug
reporter: agent
status: in-progress
priority: normal
lane: unlaned
preparation: ready
---

# Two browser cases fail in the whole suite before 0.9.0

## Description

The ordinary browser suite on `a2f27c1ce`, 2027-01-02, with six workers: 1753 passed, 28 skipped, two failed.

- `browser-conversation.spec.ts:727`, *validated pending send receipt never reposts*: the message with delivery *pending* never became visible.
- `microsoft-organisations.spec.ts:256`, *a person connects one address in two organisations, a guest's files alone, and reads each refusal*. The Microsoft sign-in dialog changed on the same day (`microsoft-ask-admin-approval`).

## Acceptance Criteria

- [ ] For each it is known whether a person would meet the defect, and the cause is shown by controlling the order of events.
- [ ] The repaired cases pass repeatedly under load, without longer timeouts or weaker assertions.

## Comments

### 2027-01-02T10:15:35Z · @conductor

The lab suite on the same commit: 546 passed, 13 skipped, two more failed. lab-new-conversation-start-page.spec.ts:524, six goals and 8 workspaces: 8 visible goals instead of 6. lab-phone-rail-lists.spec.ts:53: the Quiet section is folded where the case expects it open.
