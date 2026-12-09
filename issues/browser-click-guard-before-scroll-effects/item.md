---
created: 2026-12-04
updated: 2026-12-09
type: bug
status: fixed
priority: normal
provenance: ai-review
source_ref: taskfleet:01m9029qqm6y563n7wpxekzbsa/review-finding:click-validates-before-scroll-effects
review_source: ai-review
originating_run: 01m9029qqm6y563n7wpxekzbsa
originating_run_kind: spinoff
labels:
- ai-review-model:claude-fable-5-2
assessment_classification: CONFIRMED
assessment_outcome: SPIN_OFF
review_confidence: high
review_severity: should-fix
review_target: browser-cli-frame-target change (internal/cli browser frames/--frame)
lane: unlaned
preparation: ready
closed: 2026-12-09
---

# Browser click: the guard measures before scroll-triggered layout changes, so the press can hit another element

## Description

## Problem

`open-habitat agent browser click` on the main document validates the target
in the same synchronous script that scrolls it into view
(`clickPointExpression` in `internal/cli/browser_actions_linux.go`): it calls
`scrollIntoView`, measures the element's visible centre and hit-tests it with
`elementFromPoint`, then the CLI sends the trusted mouse press. Effects that
the scroll sets off run only after that script returns: scroll listeners,
`IntersectionObserver` callbacks, sticky or lazily shown overlays, lazy
blocks that expand above the target. When they change the layout, the press
lands on whatever is at the measured point now, so the covered-element
refusal does not protect against them and another element can receive a
real click.

## Reproduce (synthetic)

A page with a target button below the fold and a scroll listener that shows
a fixed overlay over the button's centred position (or an
`IntersectionObserver` that inserts a tall block above the button when it
enters the viewport). `click '#target' --tab <id>` reports success, and the
overlay (or the element that moved into the point) receives the click.

A review harness reproduced both with the CLI's own helper scripts over raw
CDP in headless Chrome. Reordering to scroll, wait for a presented frame
(double `requestAnimationFrame`, bounded for background tabs), then validate
refused the overlay case and clicked the right button in the lazy-block case.

## Direction

Scroll, wait for the page to present a frame, then run the guard and hit
test, so validation sees the layout the press will meet. `--frame` clicks
already do this inside the frame; the main-document path and `click --text`
without `--frame` do not, and were left unchanged there to keep behaviour
without `--frame` identical in that change.
