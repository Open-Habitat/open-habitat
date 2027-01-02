---
created: 2027-01-02
updated: 2027-01-02
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: found while preparing a prototype round
source_ref: taskfleet:01mbb52f4xse0eb95fk9aer0qs/phone-back
originating_run: 01mbb52f4xse0eb95fk9aer0qs
originating_run_kind: spinoff
---

# Phone: the device's Back leaves the conversation with the drawer or the terminal open

## Description

On a phone the navigation drawer and the terminal cover the conversation, but neither adds a history entry. The device's Back button or gesture therefore does not close them: it leaves the page under them. A view opened from a card and the account sheet do add an entry, so the same gesture closes those and returns to the conversation.

Read from the code, not reproduced in the lab: `pushState` is called only in `web/src/app/ViewHost.tsx`, `web/src/components/useAccountSheet.ts` and `web/src/app/OfferOpenPage.tsx`. The drawer is a state of `Shell` in `web/src/components/Navigation.tsx`, and the terminal a state of the conversation.

## Quick Test

On a phone, open a conversation from a workspace, open the drawer and use the device's Back. The drawer closes and the conversation stays. The same with the terminal open. Back once more leaves the conversation.

Related: @interface-motion
