---
created: 2026-12-04
updated: 2026-12-04
type: bug
reporter: jari
status: testing
priority: normal
provenance: maintainer
lane: spinoff-pill
lane_seq: 1
preparation: ready
---

# Spinoff pill shows dashed 'nobody waits' rings while the agent waits on every run

## Description

## Description

Maintainer report (4.12.2026, a pilot installation, "this pill with the agents does not work"): the conversation's spinoff pill above the composer shows three dashed rings (screenshot: branch icon + three dashed marks). Per the design (`BackgroundStrip.tsx`, "Pisteet") a dashed ring means nobody waits on that spinoff. At the same moment the conversation's agent had a live `taskfleet run wait <run-id> --output json --check-in 30m` running through the process tool for each of the three runs, so each should have shown the background-wait mark. The waits were started after the conversation's Pi had been stopped for idleness and restarted.

Also check whether opening the pill works at all from that state (the report says only that it "does not work").

## Quick Test

Start a spinoff and a process-tool `taskfleet run wait` on it (with extra flags such as `--output json --check-in 30m`, and after a Pi restart): the pill shows the wait mark, and clicking the pill opens its panel.
