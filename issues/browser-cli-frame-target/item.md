---
created: 2026-12-04
updated: 2026-12-09
type: feature
reporter: jari
status: done
priority: normal
provenance: maintainer
lane: browser-cli-friction
lane_seq: 2
preparation: ready
closed: 2026-12-09
---

# Browser CLI: page actions cannot act inside cross-origin iframes (--frame)

## Description

## Description

Anonymized report from a production deployment (4.12.2026): `open-habitat agent browser click/type/eval` act only on the main document. A booking site embeds its whole flow in a cross-origin iframe, so the agent cannot complete it; `click` refuses with "covered by iframe". `--text` says "main document only". CDP supports frame-targeted execution contexts (and out-of-process iframes as their own targets).

Expected: page actions can target a frame, e.g. `--frame <url-substring|index>` on click, type, eval (and the other page actions where it fits), with `browser status` or a `browser frames` listing the frames to choose from. At minimum `eval` in a named frame.

Related: `server-browser-reveal-guard-frames`; `browser upload` already reaches an input inside an iframe.

## Quick Test

On a page whose form lives in a cross-origin iframe, the agent lists the frames, then fills and submits the form with frame-targeted `type` and `click`.

## Resolution

### 2026-12-09T20:07:13Z · @issuectl

Verified on a test installation 2026-12-04.
