---
created: 2026-12-03
updated: 2026-12-09
type: feature
status: done
priority: normal
provenance: other
originating_run: conductor
originating_run_kind: conductor
lane: browser-cli-friction
lane_seq: 3
preparation: ready
closed: 2026-12-09
---

# Browser CLI: no way to attach a local file to a page's file input

## Description

## Description

Report from a production deployment (anonymized). The agent browser CLI has
no upload command. Filling a web form that requires attachments (a portal
with a multi-file `input[type=file]` in a modal iframe) needed a workaround:
base64 chunks pushed through repeated `eval` calls (each capped at 64 KiB of
JavaScript), reassembled in the page and set via `DataTransfer` on the
input. A local HTTP server was not reachable from the browser.

Expected: something like `browser upload --tab <id> --selector <css> --file
<path>...` backed by CDP `DOM.setFileInputFiles`, with the paths restricted
to the person's own files.

## Resolution

### 2026-12-09T20:07:13Z · @issuectl

Verified on a test installation 2026-12-04.
