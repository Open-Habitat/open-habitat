---
created: 2026-12-12
updated: 2026-12-12
type: bug
reporter: conductor
status: open
priority: normal
provenance: other
provenance_detail: lab check
source_ref: taskfleet:01m9p2ck935be71fha6n2k3j4g/lab:invite-users-list
lane: unlaned
preparation: ready
---

# Users and access stops loading after a local invitation is redeemed

## Description

On an invitation-enabled server with local sign-in, a local administrator makes a regular-user invitation and a new person redeems it. Reopen Users and access as the administrator: it shows ‘The user list could not be loaded’, hides the invitation controls and does not display the Used state, even though the access and invitation endpoints succeed. The access list emits a local administrator ID in the invitee row’s actor field, which the browser’s entry schema accepts only as root or a numeric actor. Keep the people and invitation lists usable after redemption and add a real local-admission regression check.
