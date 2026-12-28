# Result

The PDF preview now has one quiet bar above the scrolling pages, in the
attachment dialog and the offer panel alike:

- A page field with the total (`73 / 104`); Enter or blur jumps, fields are
  omitted for a one-page document, and the page number follows scrolling.
- A search field that reads text page by page in the background from the page
  in view, in draw order rather than page order when opened mid-document. It
  ignores case, joins text runs and end-of-line hyphens, and reports either the
  current hit (`3 / 12`), how many pages it has read, no matches, or a document
  with no text. Hits are counted and navigated in document page order, while
  the first hit found from the page in view stays the present hit as more
  arrive (only its number and the total grow). Enter and Shift+Enter move hits
  with wrapping, Esc closes the search and restores focus, and Ctrl/Cmd+F opens
  it only while focus is inside the document. A scan row says it has no text
  instead of "no matches".
- Every page has a placeholder with its real viewport height, so jumping lands
  exactly and pages past the old 200 limit are reachable. Bitmaps are still
  drawn only near the view; far canvases are zero-sized and freed.
- Hits are drawn over the page in a scale-free SVG overlay from pdf.js text
  geometry (`transform`, `width`, ascent/descent and measured glyph widths),
  which also follows rotated pages and resized views. Marks use fixed paper
  colours from `design-system/tokens/colors.css` (yellow for every hit, stronger
  orange with an outline for the present one), multiplied onto the page so
  printed black text stays black in every theme. No new dependency, pdf.js
  viewer or document scripting was added.

## Verification

- Generated fixtures in `web/src/app/documentFixtures.ts`: split text runs and
  a line-end hyphen, a textless scan, rotated pages, mixed page sizes, and a
  500-page document with a word on pages 73 and 237. Unit matching and geometry
  tests are in `web/src/app/pdfSearch.test.ts` (10 passed).
- `./scripts/test-web-fast.sh` after rebasing onto `main`: biome,
  typecheck and 360 test files / 3,204 tests passed. `python3 scripts/generate-ui-reference.py --check` passes after
  regenerating the UI reference for the changed component and catalog.
- `./scripts/test-focused.sh --area browser --spec pdf-find.spec.ts` passed
  after the final changes (28.7 s): jump to page 73 and 450 of 500, far
  canvases freed, search from page 100 finds page 237 first while numbering
  page 73 as 1 and page 237 as 2, Enter/Shift+Enter wrap, Esc focus return,
  Ctrl/Cmd+F outside the document, split-run and hyphen hits, rendered-pixel
  contrast of black text on both yellow and orange marks at least 7:1 in light
  and dark themes with the same mark colours, rotated and resized marks, phone
  390 px fit, axe with search open, no-text scan and one-page field omission.
  It also passed with `OH_CPU_THROTTLE=4` (1.3 min) before the final colour and
  numbering adjustments.
- Existing focused browser checks: `attachment-documents.spec.ts` (2 passed)
  and `agent-file-offers.spec.ts --tag @offered-pdf` (2 passed).
- Pictures and measured geometry are in
  `~/.local/state/oh-conductor/proto/pdf-find/`, captured by
  `web/lab/capture-pdf-find.mjs`: bar at rest, search with a hit marked, all
  hits (yellow and the present orange), no text, and phone, at 1440 and 390 px
  in light and dark, with paired static HTML snapshots and `geometry.json`.
  Measured there: bar bottom equals scroll top at every size/theme with zero
  horizontal overflow; the active mark covers dark text pixels on desktop
  (2,226) and phone (333).
- 500-page memory/time, generated PDF in the synthetic lab, Chromium
  1440×900 light:
  - Before (`main` `da2771ef9`): open 666 ms, JS heap 47.8 MB, 200 holders /
    canvases (all 200 with non-zero default dims), scroll height 256,907 px, no
    page field or search.
  - After: open 565 ms, JS heap 57.8 MB, 500 holders / canvases with 1 drawn
    bitmap and 499 zero-sized; scroll height 588,364 px. Jump to page 450 took
    51 ms; full 500-page search took 372 ms; heap was 53–62 MB (collector
    variance) with only 1–2 drawn canvases after jump/search.
- Limits: browser evidence is the same-UID synthetic host and lab, not a real
  installation or separate UIDs. Real scanned PDFs with embedded image fonts
  were represented by blank drawn pages; the textless state depends on pdf.js
  returning no text items.

## Changelog

The PDF preview can search the document's text and jump to a page, reaches
pages beyond 200 without drawing them all, and marks every hit on the page.
