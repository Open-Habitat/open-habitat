---
created: 2026-12-08
updated: 2026-12-08
type: feature
reporter: conductor
status: open
priority: normal
provenance: chat
source_ref: chat:conductor-0812/browser-click-coordinates-nbsp
lane: unlaned
preparation: ready
---

# Browser click cannot target canvas apps or text containing non-breaking spaces

## Description

Anonymized report from a production deployment, relayed by the maintainer. `agent browser click --text` does not match a button whose visible text uses non-breaking spaces ('Jatka tilausta' written with U+00A0), so an agent has to fall back to an eval that tags the element and then click it by selector. Canvas-rendered apps (Flutter web) expose no controls until the semantics placeholder is activated through eval. A coordinate click (`click --x --y`) and whitespace-normalized text matching would remove both workarounds.
