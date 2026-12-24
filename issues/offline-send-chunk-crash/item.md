---
created: 2026-12-11
updated: 2026-12-24
type: bug
reporter: conductor
status: fixed
priority: high
provenance: other
provenance_detail: lab layout audit
source_ref: lab:visual/D5
lane: unlaned
preparation: ready
closed: 2026-12-24
closed_by: audit
---

# Offline first send in an installed shell replaces the app with 'Part of the page did not load'

## Description

Found by an automated layout audit of a test installation (product main c096a8eff, Chromium).

**D5 (M) – Offline, first send in a conversation without a Markdown reply breaks the view.** Installed-shell mode
(`nah:shell-worker=on`, service worker in control), a conversation opened online with no assistant reply yet, network off, one
message written: the waiting bubble renders, then the lazy chunks `MarkdownRenderer`, `YamlPreview`, `frontmatter` fail to load
and the app is replaced by "Part of the page did not load – Reload the page; drafts are kept." over an empty page. 8 of 8 cells
(a fresh conversation per size×theme) show it, in an earlier pass over one conversation that had
already received replies it happened in none or some cells depending on whether the chunk had been loaded before going offline. The offline reload that follows
shows the landing page correctly with the message under "Waiting to send" and Edit/Cancel.

## Resolution

### 2026-12-24T03:20:30Z · @audit

1c4a30481 handles a failed lazy import in Markdown.tsx with RendererFailure and a plain-text fallback.
