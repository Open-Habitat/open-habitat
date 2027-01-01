---
created: 2027-01-01
updated: 2027-01-01
type: bug
reporter: jari
status: testing
priority: high
provenance: user
source_ref: bb-20270101-0837
lane: unlaned
preparation: ready
---

# A Microsoft account with missing permissions breaks its card

## Description

In **Settings › Data for agents**, a connected Microsoft 365 account whose organisation has not granted everything is unreadable. Seen on 0.6.0 in Finnish on a desktop, 2027-01-01, right after connecting.

- The level's mark spells out every missing service on one line that does not wrap: *Full, without: OneDrive and SharePoint, SharePoint, Contacts, Teams chats and channels*. It takes the whole width.
- The account's address and organisation are squeezed to one letter per row, so the card's top is taller than the screen.
- *Change level…* is cut, and *Check* and *Remove* lie outside the card, partly under the settings window's close button.

The notice directly below lists the same missing services again, and each has its own row that says *Not in use*. Files are named twice: *OneDrive and SharePoint* and *SharePoint*.

## Acceptance Criteria

- [ ] The card's top is readable and its actions inside the card with the longest combination of missing services, at every width and in every language.
- [ ] The mark is short; what is missing is said once in the notice.
- [ ] The two file services are distinguishable when their states differ and share one row when they are the same.

## Result

[What changed and how it was tested](result.md).
