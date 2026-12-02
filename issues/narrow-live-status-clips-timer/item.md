---
created: 2026-12-02
updated: 2026-12-02
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Synthetic visual inspection, reproduced on the unchanged base commit
source_ref: taskfleet:01m8sq9p43f1h9grahwmnv2sb7/observed:narrow-live-status-clock
originating_run: 01m8sq9p43f1h9grahwmnv2sb7
originating_run_kind: spinoff
lane: small-ui-fixes
lane_seq: 1
preparation: ready
closed: 2026-12-02
---

# Live status row clips its timer beside a wide editor panel

## Description

# The live status row clips its timer beside a wide editor panel

## Observed

At a 1280 × 900 viewport, opening a file beside a conversation and moving the
editor divider to its widest position leaves a 320 px conversation column.
While the agent works, the status text and timer extend beyond that column:
only the timer's first character is visible at the window's right edge.
A person using the supported split cannot read the elapsed time.

Reproduced with the synthetic lab on the unchanged base commit
`d6ad02fc8cbdd306b93f46fe567457924446d4b8` as well as the type-scale branch.
This is not introduced by the type-scale increase. The work-status name was
already meta-sized in the desktop layout before that change.

## Reproduction

1. Open a lab conversation at 1280 × 900, with reduced motion enabled.
2. Open `cmd/main.go` in the side editor.
3. Focus `resize-editor` and press End to maximize its width.
4. Use the `pi-visual-hold` scenario and send a short message.
5. Inspect the live row: the elapsed-time text is cut off on the right.

`components.css` gives `.ah-turn-status` a 116 px left inset for the show-work
control; the non-wrapping status name and clock then do not fit the remaining
space. The viewport-only phone rule does not apply to a narrow desktop column.
Choose how that row yields space (for example a truncated status name with an
intact clock) without reducing text below meta or changing the editor limit.

## Done when

The full clock stays inside the conversation at the minimum editor split,
the show-work control remains reachable, and a browser geometry test covers
that narrow column in both reduced and ordinary motion.

Synthetic before/after screenshots and static twins are outside git:
`/var/tmp/agent-keep/design-instructions-quality/type-scale/narrow-probe-base.*`
and `narrow-probe.*` in the same directory. No live installation was captured.
