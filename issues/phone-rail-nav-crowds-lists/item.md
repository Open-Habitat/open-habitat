---
created: 2026-12-04
updated: 2026-12-04
type: bug
reporter: jari
status: testing
priority: normal
provenance: maintainer
lane: phone-rail-space
lane_seq: 1
preparation: ready
---

# Phone rail: navigation rows take the screen, leaving no room for workspaces and conversations

## Description

## Description

Maintainer report (4.12.2026, phone, test installation): with the rail open on a phone, the four navigation rows at the top (Etusivu, Tuotokset, Oma selain, Agentin käytössä) are each about 120 px tall, and together with search, the Sinun vuorosi heading and the workspace filter they take almost the whole screen. The workspace list is left a strip of about four rows that scrolls under the filter, and conversations hardly fit at all. The lists are what the rail is for on a phone.

## Quick Test

On a 390 × 844 phone viewport with six workspaces and several conversations, the rail shows most of the workspace and conversation lists without scrolling past the navigation, and the navigation rows have phone-appropriate height (still at least 44 px touch targets).
