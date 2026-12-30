---
created: 2026-12-30
updated: 2026-12-30
type: bug
reporter: jari
status: in-progress
priority: normal
preparation: ready
lane: unlaned
---

# The account menu jumps when the usage row arrives

_Source: chat:2026-12-30/account-menu-usage_

## Description

Opening the account menu at the lower left shows it without the *Usage* row. The row arrives when the server has answered, and everything below or above it moves under the pointer: a person aiming at *Settings* misses it. It happens at every opening, because `useSubscriptionUsage` clears what it knew when the menu closes, so `useUsageMenu().available` is false again until the next read. A usage note, such as a limit about to run out, then makes the same row a line taller.

The row has to stand in its place from the first frame, with a quiet placeholder where the rings go; only the rings appear when the reading arrives.

## Acceptance Criteria

- [ ] No menu row moves and the menu does not change size between its first frame and the settled state, on desktop and phone, with a slow, failed or empty reading, one or several subscriptions, and with and without a usage note
- [ ] The rings take the place of a placeholder of the same size; without motion for reduced motion
- [ ] A person known to have no subscriptions sees no usage row, as before; what is not known yet never adds or removes a row while the menu is open
- [ ] Figures are still never reused across sessions or after a failed read; remembering that the row belongs in the menu is separate from the figures and is tied to the account
