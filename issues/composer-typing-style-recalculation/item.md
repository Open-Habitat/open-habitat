---
created: 2026-12-15
updated: 2026-12-15
type: improvement
status: open
priority: normal
provenance: chat
lane: composer-typing
lane_seq: 1
collision: [web/src/components/ServerBrowser.css, web/src/components/TerminalPanel.css]
preparation: ready
---

# Reduce style recalculation while typing during a streaming reply

## Description

In Chromium with synthetic profile A streaming at 1x, each textarea defaultValue change invalidated broad :has() rules in ServerBrowser.css and TerminalPanel.css even when neither matched. Removing both desktop rules in a disposable experiment reduced typical recalculation from 6725 to about 146 elements. Across three paired runs the median of key-to-value-frame p95 fell from 307 to 148 ms; dropping only one rule left most style work. This is not a production fix or evidence about a physical display. Next proposal: scope both selectors to named targets or explicit panel state, check the equivalent phone rule, repeat the full matrix and alternating A trials, and verify browser split, terminal maximize/restore and draft retention on phone and desktop. Do not bypass React input updates or freeze history. Separate React menu and live history costs remain.
