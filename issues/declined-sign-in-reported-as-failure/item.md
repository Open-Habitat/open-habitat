---
created: 2026-12-23
updated: 2026-12-24
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Found while fixing passkey-cancel-not-failure
source_ref: taskfleet:01majcavqqhhncdx5g4qazbkr9/follow-up:declined-sign-in
originating_run: 01majcavqqhhncdx5g4qazbkr9
originating_run_kind: spinoff
preparation: ready
closed: 2026-12-24
---

# Other administrator pages still report a declined sign-in as a failed or uncertain change

## Description

## Steps

1. As an administrator whose sign-in is older than ten minutes, change something in Server administration, for example the server's name, a storage limit, a live conversation limit, a site rule, the site text, or remove a search or speech key.
2. In the sheet that asks for the sign-in, choose Back.

## Expected

The change is dropped quietly: the person chose not to do it and nothing was written.

## Observed

Found by reading the callers while fixing the same defect for public addresses, invitations and site API keys. These pages treat the gateway's `reauthentication_required` as any other failed write: some say that the change failed, and some that its result is uncertain, although nothing was sent. `signInDeclined` in `web/src/app/adminConfirmation.ts` recognises the answer.

## Acceptance Criteria

- [x] Back drops the pending administrator write without reporting a failure or a save.
- [x] A refusal after a retry is not treated as Back, and uncertain writes still report their outcome as uncertain.
