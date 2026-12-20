---
created: 2026-12-20
updated: 2026-12-20
type: bug
reporter: jari
status: testing
priority: normal
related: ['@file-link-opens-modal']
preparation: ready
lane: relative-file-link-404
---

# Repository-relative file links show a warning or open a 404 tab

## Description

Observed by the maintainer on a pilot installation (20.12.2026, v0.1.21). An agent's reply links a file by its repository-relative path with a line number, of the form `projects/<area>/<topic>/<name>.md:1`. The file is in one of the person's workspaces (possibly not the conversation's own workspace; two related repositories are involved). Clicking such links behaves in two different broken ways:

- some links only show a warning in the bottom row, and the file does not open;
- others open a new browser tab that shows 404.

Expected: the file opens in the editor at the line, as documented in the agent guide; when it really cannot be resolved, one clear in-place message, never a new tab with 404.

Investigate: which rendering paths produce each symptom (backticked path vs Markdown link, relative href resolved by the browser against the page URL, link in a conversation whose workspace is not the one containing the file), and whether a relative path that matches no file in the conversation's workspace but exists in another workspace should open there. No pilot file names, repository names or workspace IDs in public text.
