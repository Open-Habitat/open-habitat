---
created: 2026-12-04
updated: 2026-12-04
type: bug
reporter: jari
status: testing
priority: high
provenance: maintainer
lane: render-loop
lane_seq: 1
preparation: ready
---

# Phone: React error #185 (render loop) replaces the app after a while of clicking

## Description

## Description

Maintainer report (4.12.2026, phone, Safari-engine browser on the test installation): after clicking around for a while the whole app is replaced by "Unexpected Application Error! Minified React error #185" (maximum update depth exceeded: a component sets state on every render or in an effect that retriggers itself). It happens "now and then" on the phone. The stack (minified) repeats two frames (`vu`, `Lu`) many times, which fits a render loop. Also: the app has no error boundary of its own, so the router's raw developer error page with a stack trace is what a person sees.

## Quick Test

The loop is found and fixed with a test that reproduces it; and an unexpected render error shows a Habitat page that lets the person reload, not React's developer page.
