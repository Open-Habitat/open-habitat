---
created: 2026-12-11
updated: 2026-12-12
type: improvement
reporter: conductor
status: done
priority: normal
provenance: other
provenance_detail: lab layout audit
source_ref: lab:visual/D2D3D6D7
lane: unlaned
blocked_by: ['@proto-header-crowding']
preparation: ready
closed: 2026-12-12
---

# Conversation header and narrow column crowd out the title, composer controls and phone targets

## Description

Found by an automated layout audit of a test installation (product main c096a8eff, Chromium).

**D2 (M) – Conversation header title collapses (F3).** With the rail open at 1000×800 the title button
(`conversation-rename`) is 28 px wide for a 180 px title ("W…"), because the header carries ten controls; the same happens at
1600×1000 beside an open offer panel. 

**D3 (M) – Narrow conversation column beside an open panel (F9–F13).** With the offer panel open: at 1000 px the composer's
`file-picker` overlaps `dictation-mic` by 364 px², `explain-toggle` is cut 17 px by the column and the menu icon 9 px; at 1280 px
the conversation menu button is cut 9 px and the offer card title breaks inside a word ("Big / synt / hetic view" in a 70 px box).


**D6 (L-M) – Phone header touch targets under 24 px (F4–F6).** At 390: `conversation-rename` 174×19.4, `phone-header-facts`
174×20, `header-activity` 16×26 px.

**D7 (L-M) – Model and Icon tiles at 390 px (F15, F16).** The Malli tile shows "GPT-…" and the Icon tile "From …" (Sound
"Kalim…"): the three tiles are too narrow for their value, so the model cannot be read in the header on a phone.

## Decisions

### 2026-12-12T06:33:21Z · @jari

(via conductor) 12.12.2026: build proto-header-crowding round 1 direction 4 Lukema (round 2026-12-12-otsakkeen-ahtaus-1, result in issues/proto-header-crowding/result.md).

## Agent Runs

### 2026-12-12T07:36:39Z · @worker-01m9mfa0

Lukema header built (D2, D3, D6 fixed); D7 (WorkspaceStrip tiles at 390 px) is not part of it. Details and decisions for review in result.md.

## Resolution

### 2026-12-12T07:51:59Z · @issuectl

Fixed: the phone tiles show their full primary values at 390 px, and the offer title no longer splits words beside the open panel at 1280 px. Both browser regressions and the full focused web check pass.
