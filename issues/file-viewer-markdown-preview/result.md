# Read-only viewer previews document kinds

## What changed

- The read-only file viewer now uses the editor's own preview boundary: the
  same text/preview pair (`EditorViewToggle`), the same
  `EditorContentPreview`/`DocumentPreviewFrame` renderers, the same wording,
  shortcut (Ctrl/Cmd+Alt+P, Ctrl/Cmd+Shift+V, Escape) and starting state
  (`initialPreview`: preview unless the link names a line).
- Markdown, YAML/JSON, CSV/TSV, SVG and HTML get the preview in the viewer. The
  HTML page preview stays inert and sandboxed; SVG stays a data URL; tables and
  YAML remain plain client-side renderers. Nothing in their safety depends on a
  workspace.
- A workspace-less preview uses the `none` locator, so a file in the viewer
  never becomes a workspace start page and never calls the workspace start-page
  check. Task boxes remain ordinary GFM disabled checkboxes.
- Relative links and images in a viewer preview resolve against the viewed
  file's folder. Links become rooted references for the existing viewer/editor
  open path; raster images load through the existing `/api/v1/files/image`
  route. Missing, unreadable, external or unsupported images show the existing
  image-unavailable message instead of a broken image control. No daemon route
  or permission changed.
- Source lines now wrap like the editor. Each logical line contributes its
  number and its wrapping text to shared grid columns, so numbers and marked
  lines stay beside the right logical line, including wrapped ranges. Each row
  keeps its own newline, so selecting and copying preserves blank lines. A file
  above 20,000 lines falls back to the previous unwrapped two-`<pre>` view.
- `EditorViewToggle` is shared by the editor toolbar and the viewer header;
  `previewKey` moved there unchanged.
- Independent review follow-up: inline code still uses the conversation file
  grammar before resolving relative to the document (so `npm` and `git status`
  stay code while `a.md:3` links), empty-alt images keep their previous
  conversation fallback, and a repeated fresh line link returns from preview to
  its marked source line.

## Proof

- Without the product changes, the new tests fail: 20 failed / 33 passed across
  `FileViewer.test.tsx`, `fileRefs.test.ts` and `DocumentPreviewFrame.test.tsx`
  (preview control absent, relative resolution missing, start-page check still
  attempted without a workspace).
- With the changes:
  - `./scripts/test-focused.sh --area web` passed Biome, TypeScript and all 331
    Vitest suites (2924 tests).
  - Focused Chromium `@file-view` cases passed with two workers:
    `browser-editor.spec.ts` (new Markdown preview test plus the existing
    cross-workspace read-only test) and `workspace-editor.spec.ts` (desktop VS
    Code and phone viewer tests), 4 passed.
  - Screenshots at 1440 and 390 px in Finnish and English were captured under
    the run's conductor shots folder for this issue.
- No Go, contract, daemon, packaging or live-installation checks were needed;
  the change is browser-only and uses existing file-view endpoints.

## Limits

- Below 20,000 lines the per-line grid replaces the previous two-`<pre>` source
  view so line numbers stay aligned with wrapped lines; that creates one small
  element per logical line (memoized, but not virtualized). Above the threshold
  the plain view returns, so very long lines there do not wrap.
- Relative images resolve for raster formats the existing image route serves.
  SVG images in Markdown are shown unavailable, while an SVG file itself still
  previews as an image through the editor's data-URL renderer.
- Browser evidence uses the synthetic host fixture; no live installation trial
  was run.

## Decisions for later review

- **Resolve relative links and images against the viewed file's folder** rather
  than showing them absent. Alternative: leave them as plain text. Chosen because
  a document outside a workspace naturally references its neighbours, and
  resolution still ends at the existing viewer/editor path with kernel-checked
  reads; no new route or permission is introduced.
- **Include every editor preview kind whose safety is independent of a
  workspace** (Markdown, YAML/JSON, tables, SVG, HTML). Alternative: Markdown
  only. Chosen because the inert HTML page, data-URL SVG and text/table
  renderers do not consult workspace state, and keeping the same kind mapping
  as the editor avoids a second rule set. Start pages are the one
  workspace-only renderer and are explicitly absent without a workspace.
- **Wrap source with shared grid columns per logical line up to 20,000 lines.**
  Alternative: keep only the two-`<pre>` fast path, or render rows for every
  size. Chosen because the issue calls out unwrapped source and the grid keeps
  numbers and marks aligned, while the threshold keeps a 1 MiB log file from a
  large per-line DOM.
- **Recover relative `../` destinations by lexical normalization, never above
  `/`**, and let the daemon's kernel check decide readability. Alternative:
  keep the conversation grammar's refusal of all `..` paths. Chosen for viewer
  documents outside the workspace; the resulting path is then an ordinary
  rooted read request that the person could already make from an absolute link.
