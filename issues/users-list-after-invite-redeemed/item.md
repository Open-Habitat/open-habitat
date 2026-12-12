---
created: 2026-12-12
updated: 2026-12-13
type: bug
reporter: conductor
status: fixed
priority: normal
provenance: other
provenance_detail: lab check
source_ref: taskfleet:01m9p2ck935be71fha6n2k3j4g/lab:invite-users-list
lane: unlaned
preparation: ready
closed: 2026-12-13
commits:
- hash: aee338c65b49fa8a5026e4ceb5df185fbd3bc23d
  summary: Validate local inviter provenance and keep valid access rows usable
---

# Users and access stops loading after a local invitation is redeemed

## Description

On an invitation-enabled server with local sign-in, a local administrator makes a regular-user invitation and a new person redeems it. Reopen Users and access as the administrator: it shows ‘The user list could not be loaded’, hides the invitation controls and does not display the Used state, even though the access and invitation endpoints succeed. The access list emits a local administrator ID in the invitee row’s actor field, which the browser’s entry schema accepts only as root or a numeric actor. Keep the people and invitation lists usable after redemption and add a real local-admission regression check.

## Acceptance Criteria

- [x] A redeemed local invitation leaves the new person, the Used state and the invitation controls visible.
- [x] The redemption regression, focused checks and independent review are recorded in result.md.

## Resolution

### 2026-12-12T22:06:02Z · @issuectl

The Users and access page now shows the redeemed invitee and the Used invitation without losing the invitation controls. Focused checks and independent review are recorded in result.md.
