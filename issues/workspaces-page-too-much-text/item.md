---
created: 2027-01-02
updated: 2027-01-02
type: improvement
reporter: jari
status: in-progress
priority: normal
related: ['@workspaces-page']
lane: unlaned
preparation: ready
---

# The Workspaces page opens with too much to read

## Description

A daily user of a pilot installation, 2027-01-02, translated: "The Workspaces page is a bit of an information flood: there is an awful lot of information, and lines of text appear when you click it open. It is always nicer in an interface when there is perhaps a little to read first, and then you can control a great deal yourself what you see and what you do not."

The page today stacks what waits for the person, every workspace and a shared archive that goes on as one scrolls, and most rows carry a second line of text. Each part was chosen for a reason (`design-system/prototypes/rounds/2026-12-26-tyotilojen-sivu-6`), but together they ask for a lot of reading before anything is done.

The second half of the remark is meant for the whole interface: little first, and the person opens what they want. It is written into `design-system/design.md`.

## Next action

A prototype round with its video: how little the page can show first, and how the person opens the rest. The maintainer chooses.

## Acceptance Criteria

- [ ] The round shows the page with a realistic large account (ten waiting, twenty workspaces, hundreds archived) and with a small one.
- [ ] A direction is chosen.

## Decisions

### 2027-01-02T08:21:20Z · @jari

(via conductor) 2.1.2027 on round 1: **Osat**. Translated: "The archive could still be riffed on. It could for example be the recent past by week, then by month, then by year and so on." Next: Osat is built with its closed archive part as in the round; a second round is only about what opens inside the archive.

### 2027-01-02T12:09:37Z · @jari

(via conductor) 2.1.2027 on the archive round: no direction chosen. Something simple, and built from the viewpoint of browsing and filtering in general, with time only as a part of it: @browse-and-filter.
