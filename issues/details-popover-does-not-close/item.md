---
created: 2026-12-13
updated: 2026-12-13
type: bug
reporter: conductor
status: fixed
priority: normal
provenance: chat
source_ref: chat:2026-12-13/tiedot-not-closing
lane: unlaned
preparation: ready
closed: 2026-12-13
---

# The conversation's Tiedot popover does not close with Esc or a click outside

## Description

The maintainer (recording 13.12.2026) opened Tiedot from the header menu; the popover rendered correctly but stayed over the conversation: a click outside it did nothing, and there is no Esc or close button. Only the same menu item or the model chip toggles it. Code: Navigation.tsx renders section.ah-details-popover when detailsExpanded (absolute, z-index 15, max-height 70vh, overlaying content); setDetails(false) happens only on conversation change (useConversation.ts) and for narrow viewports (BrowserConversation.tsx). Expected: Esc and a click/tap outside close it and return focus to the control that opened it, like the product's other popovers.

## Decisions

### 2026-12-13T07:18:05Z · @jari

(via conductor) 13.12.2026: yes, the problem is that Tiedot does not close. Fix directly.

## Acceptance Criteria

- [x] Esc and an outside pointer press dismiss Details and return focus at desktop and phone widths. Inside actions do not dismiss it.
