---
created: 2026-12-27
updated: 2026-12-27
type: bug
reporter: agent
status: testing
priority: normal
related: ['@graduate-new-shell']
---

# Texts on the Workspaces page break on a phone

## Description

On the *Workspaces* page at 390 px, seen on the release candidate in a real installation, light and dark:

- The English heading breaks inside the word: "Worksp / aces". The Finnish one fits.
- The archive search field's hint is cut off beside the filter, without an ellipsis, in English and Finnish.
- In a workspace's waiting mark the number and the word stand together without a space: "1waiting", "1odottaa".

Searching and every action work.

## Next action

Repair the three on the phone width, and look for the same in the other languages and at 320 px.

## Acceptance Criteria

- [x] No heading of the page breaks inside a word in any shipped language at 320–430 px.
- [x] The search hint is whole, or a shorter one is used where it does not fit; the field's accessible name is unchanged.
- [x] The number and its word are apart, for the eye and for a screen reader.
