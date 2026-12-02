---
created: 2026-12-01
updated: 2026-12-02
type: task
reporter: jari
status: open
priority: normal
provenance: conductor
provenance_detail: Jari's request in the conductor conversation 1.12.2026
lane: unlaned
related: ['@replace-remaining-production-side-stripes']
preparation: pending
commits:
- hash: 0fa1d243a
  summary: share prototype round builds and browser checks
- hash: f717310082c86e266967aa03b46c7aac8700f1ed
  summary: keep readable text on the meta type scale
- hash: 10b00e173
  summary: meta type scale rebased onto current main, unchanged production diff
- hash: fe1d63a90
  summary: Callout and Surface; notices onto Callout with a warning tone
- hash: ef2673fcf
  summary: cards onto Surface, area by area
- hash: b25719a94
  summary: warning strip placement independent of stylesheet order
---

# Design instructions: fact-check, rethink and standard-component study

## Problem

Prototype and UI workers keep producing things the design rules already
forbid (1.12.2026: a side stripe on a block, which `design-system/design.md`
rules out), and recurring patterns are rebuilt by hand in each round. Jari
(1.12.2026) wants the design instructions themselves made better, top down,
so that design work stops producing such by-products.

## Plan (conductor, from Jari's outline)

1. Inventory the design instructions: `design-system/design.md`,
   `design-system/AGENTS.md`, `design-system/process.md`,
   `design-system/prototypes/AGENTS.md`, `design-system/drafts/AGENTS.md`,
   `design-system/fonts/AGENTS.md`, `design-system/guidelines/*.html`, the
   design parts of `web/AGENTS.md`, and `website/AGENTS.md`.
2. Fact-check them against the code and tokens as they are now
   (`/fact-check-instructions`), repairing stale claims.
3. Rethink them in small batches on Fable (`/rethink-instructions`).
4. In parallel, a Fable study of which design principles and recurring
   patterns could become standard components (so a rule is enforced by
   using the component rather than remembered), plus other refactors.

## Acceptance Criteria

- [x] Fact-check landed, with its table in result.md.
- [ ] Each batch rethought and landed.
- [ ] Standard-component study written, with proposals for Jari.

## Decisions

### 2026-12-01T06:39:38Z · @jari

(via conductor) Jari 1.12.2026 on study.md: the side-stripe ban as a test is too absolute (soften it). Surface/Callout: show first, as a prototype round, what the existing cards and notes are and what they would become when unified. Type scale: raise the sub-meta texts to meta, but show it as a prototype first. Breakpoints: have a worker think them through from different viewpoints (earlier work exists).

### 2026-12-01T06:43:23Z · @jari

(via conductor) Jari 1.12.2026: no side-stripe test at all; it is overkill, since there are cases where a stripe must be accepted. Remove the check; the design rule stays as guidance in design.md.

### 2026-12-01T18:50:12Z · @jari

(via conductor) Jari 1.12.2026: surfaces round 1 questions as recommended (add --ah-turn-soft; a selection card is not a navigation item and gets the accent; attention as border only; the three sunken surfaces become one; empty state in its own round). Type scale round 1 questions as recommended (marks stay off the text scale; uppercase label raised to meta; inline control font 12 -> 12.5 px).

### 2026-12-02T04:27:48Z · @jari

(via conductor) Jari 2.12.2026 on Pinnat ja huomautukset round 2: the proposal is good except two rows, BrowserTurnCard state ask and state control, whose buttons are oddly tall. Questions 1-4 as recommended (all cards line border; Surface gets a pending state with dashed border; an in-card strip stays a status row, not a Callout; a waiting front-page card stays an ordinary card). Question 5: corners may differ by card size (a small Surface size keeps the 8 px corner). Next: implement Surface and Callout.

### 2026-12-02T05:56:45Z · @jari

(via conductor) Jari 2.12.2026 on Katkaisukohdat round 1: 800 px is the right boundary (the account menu's sheet and the 760 px menus such as the model picker move to the 800 px frame boundary). Questions 1-3 and 6 not yet answered.

## Comments

### 2026-12-01T06:45:44Z · @agent

Removing the shared side-stripe source check and its prototype hook; the design guidance now distinguishes decorative stripes from information-bearing author colour. The replacement campaign is closed as wontfix. Detailed verification is recorded in result.md.

### 2026-12-01T07:46:44Z · @agent

The corrected type-scale offline file must be offered as a new view: previously offered views retain their frozen HTML bytes and do not pick up a rebuilt file.

### 2026-12-02T04:27:48Z · @jari

(via conductor) Jari 2.12.2026: the Katkaisukohdat round 1 page does not scroll in the Habitat view, so he cannot review it. Fix scrolling and re-offer.
