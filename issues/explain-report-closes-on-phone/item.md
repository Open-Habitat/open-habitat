---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: testing
priority: normal
provenance: other
provenance_detail: browser checks of the Chinese visual review
source_ref: taskfleet:01majzxr2qtcy3jehh8xcybf4v/observation:explain-report-closes-phone
originating_run: 01majzxr2qtcy3jehh8xcybf4v
originating_run_kind: spinoff
lane: unlaned
preparation: ready
---

# The explain card's report closes by itself on a phone

## Description

`lab-explain-mode.spec.ts`, "on a phone the first tap explains, a second does
it, and ⋯ opens the mode", fails in about half of the runs, without any other
change in the tree: 4 of 9 repeats at the time of filing, with three workers
on an otherwise idle test lock. The report on the explain card closes by
itself between two taps:

- `explain-feedback-send` is detached from the document while it is tapped,
- `explain-report` is detached while it is tapped,
- `explain-feedback-done` never appears after the report was sent,
- or the card for the message is gone before it is read.

The same can meet a person on a phone who writes a report on a card: the card
goes away and the text with it. Something closes or redraws the pinned card
while the conversation below is quiet; the message is scrolled into view just
before, so a late scroll or resize that lets the card go is the first thing
to look at (`web/src/components/ExplainMode.tsx`).

Reproduce: `--repeat-each 9 --grep "on a phone the first tap"` with
`playwright.lab.config.ts`.
