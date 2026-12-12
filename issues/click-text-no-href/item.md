---
created: 2026-12-11
updated: 2026-12-11
type: bug
reporter: jari
status: done
closed: 2026-12-11
priority: normal
provenance: chat
source_ref: chat:open-habitat-dev/2026-12-11/click-text-no-href
lane: unlaned
preparation: ready
---

# browser click --text does not find a link without an href

## Description

Anonymized report from a production deployment. A single-page app renders navigation as `<a class="nav-link">` elements without `href`, which are clickable through the app's client-side routing. `open-habitat agent browser click --text 'Results' --json` reports 0 matches and does not list the element among the candidates. A CSS selector also matches two elements (a hidden copy for mobile), so the only way to click it was `eval` with `el.click()`.

Expected: `--text` also matches visible anchors without `href` (and other elements that act as controls: a click handler, `role="link"`/`role="button"`, `tabindex`, `cursor: pointer`), and a selector or text match that hits several elements prefers the visible one, or says clearly that the others are hidden.
