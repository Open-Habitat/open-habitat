---
created: 2026-12-16
updated: 2026-12-16
type: feature
reporter: jari
status: open
priority: normal
preparation: pending
---

# See whether the subscription lasts before starting work

_Source: chat_

## Description

All four agent workspaces in a feature comparison (December 2026) show subscription usage before work starts. Some forecast whether the quota lasts until it renews, and say how fresh the figure is. Open Habitat warns once a limit has been hit and knows the reset time. It has no view that answers "is there enough for this long task?" before starting it. Two of the four can also resume automatically when the quota resets.

This is discussion material from the comparison, not an agreed feature. The next action is a design discussion with the maintainer. Questions to settle: which providers expose usage at all through Pi; where the view lives (the composer, the model picker, Settings); what is shown when the data is stale or unknown; and whether automatic resumption after a reset belongs here.
