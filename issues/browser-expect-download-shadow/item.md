---
created: 2026-12-08
updated: 2026-12-08
type: feature
reporter: conductor
status: done
priority: normal
provenance: chat
source_ref: chat:conductor-0812/browser-expect-download-shadow
lane: unlaned
blocked_by: ['@browser-click-coordinates-nbsp']
preparation: ready
closed: 2026-12-08
closed_by: agent
---

# Browser download cannot capture blob/JS-generated downloads; click misses open shadow roots

## Description

Anonymized report from a production deployment, relayed by the maintainer. On a signed-in site, document links are javascript: handlers that fetch a PDF, wrap it in URL.createObjectURL(blob) and click a temporary <a download>. `agent browser download <url>` only fetches HTTP(S) URLs, so the file cannot be obtained without monkeypatching URL.createObjectURL / HTMLAnchorElement.prototype.click in eval and returning the blob as base64. Expected: a way to capture the next download a click triggers (e.g. `agent browser click … --expect-download --name file.pdf`), saved into the download directory. Also: `click --text` does not reach links inside open shadow roots, so such sites need eval for every navigation.

## Comments

### 2026-12-08T19:40:06Z · @agent

Implementation and focused Go checks are complete; the required independent review timed out twice without findings to assess, so the change is preserved for review rather than merged.

## Resolution

### 2026-12-08T19:48:50Z · @agent

Critical review addressed control-handoff ordering and no-overwrite publication; focused Go and synthetic Chrome checks passed.
