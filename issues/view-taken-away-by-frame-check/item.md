---
created: 2026-12-25
updated: 2026-12-25
type: bug
reporter: jari
status: in-progress
priority: high
related: ['@view-nested-iframe-policy']
lane: unlaned
preparation: ready
provenance: chat
source_ref: chat:2026-12-25/view-taken-away-by-frame-check
---

# A view disappears when a frame in it does not announce itself

A view with frames of its own files was replaced by *Näkymä yritti upottaa sivun, jota ei voi näyttää* (maintainer, 25.12.2026, v0.1.26, five views). Nothing had been refused: the check that Habitat puts into a view's page reads `frames`, the page had its own `const frames = []`, and so no frame ever counted as having announced itself. After 1.5 s the whole view was taken away.

The maintainer: this is too strict for views and can be loosened.

## Next action

1. **A view is never taken away because a frame in it did not load.** The view stays. What could not be shown leaves its own place empty, and a small line near the view says that a part of it could not be shown. The page's own work, a video or a form half filled in, is not lost.
2. **The check cannot be broken by the page's own names.** It takes what it needs from the window when it starts and does not look up global names that a page may declare.
3. **`data:` and `blob:` frames are allowed inside a view.** Generated pages use them, and they inherit the view's policy: sandbox, no network. Show it in Chromium, Firefox and WebKit; if an engine does not carry the policy into such a frame, that kind stays refused there and the result says so.

Frames of outside addresses, of Habitat itself, of the editor and of other views stay refused: a frame with an outside address is how a page could send out what it shows, and the reader has been promised that a view does not reach the network.

## Acceptance Criteria

- [x] A page that declares `frames`, `parent`-like or other global names of its own works with nested files.
- [x] A refused frame leaves the rest of the view in use, in the panel, in its own tab and at a public address.
- [x] The decision record on views says what is allowed now and why.
