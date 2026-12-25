---
created: 2026-12-25
updated: 2026-12-25
type: improvement
reporter: jari
status: testing
priority: normal
related: ['@file-link-opens-modal']
preparation: ready
lane: file-viewer
lane_seq: 10
---

# The read-only file viewer has no rendered preview for Markdown

A Markdown file outside the person's workspaces opens from an agent's link in the read-only file viewer. The editor has an eye button that shows Markdown rendered; the viewer has none, so a long text an agent asks the person to read is shown as source, without line wrapping. Observed by the maintainer on 0.1.26 with a file under the home directory.

Expected: the viewer offers the same preview, with the same button in the same place, as the editor does for the same file. What the editor can preview without its workspace (Markdown at least), the viewer previews too. A relative link or image in such a file works or is shown as unavailable, never as a broken control. A link to a line still shows the marked line.
