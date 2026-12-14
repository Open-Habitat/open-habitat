---
created: 2026-12-14
updated: 2026-12-14
type: bug
status: fixed
priority: normal
provenance: chat
source_ref: taskfleet:01m9sn7dnnqsczb7mh1wxy8ben/report:editor-text-selection
originating_run: 01m9sn7dnnqsczb7mh1wxy8ben
originating_run_kind: spinoff
preparation: ready
closed: 2026-12-14
commits:
- hash: 89d639bcc
  summary: leave single-line link targets unselected
---

# First drag after following an editor line link drags the whole line instead of selecting characters

## Description

A report describes selection in the text editor as possible only one sentence at a time. The report does not identify the editor view, file type, browser, device, or gesture. The built-in editor has a reproducible case after opening a line link; it is not yet known whether this is the route in the report.

## Reproduction

1. Open a Markdown file named `notes.md` in the built-in editor. Let it open in Preview. Put `Äänetön yö. Sataa lunta. Tänään tuulee.` on line 1, a single long sentence that wraps onto several rows on line 3, and inline-code references `notes.md:1` and `notes.md:3` in separate paragraphs below.
2. Click the reference to line 1. The source opens with all three sentences selected as one logical line.
3. Without clicking to place the caret first, press inside `Äänetön` and drag a few characters to the right, staying inside the word. The full line stays selected during the gesture and after release. The editor treats the gesture as dragging the existing selection, not selecting new text (`dragstart` and `dragend` fired). The same sequence for line 3 leaves the entire logical line selected across visual rows. In both tests the buffer was unchanged after release.
4. Click once in the word to clear the arrival selection, then repeat. The drag now selects `äne`, including after release. Double-click selects `Äänetön`; Shift+Right twice from a caret selects `än`, and Shift+Left shrinks it to `ä`.

## Scope and evidence

Reproduced with the app and a synthetic workspace in headless desktop Chromium and WebKit. Verified both the DOM selection and CodeMirror's selected range, not just the background color: the active-line tint can span the whole line even while only one character is selected. An ordinary file-picker open of a `.txt` file selected characters and words normally, including on a wrapped line. Switching Preview → Text did not restore the line-link selection after a smaller selection had been made.

Plain paragraphs in Markdown Preview selected characters by mouse drag and words by double-click without switching to source. Shift+Left/Right did not select text there with default browser settings (read-only preview, no editing caret). Dragging within the reference label itself did not select a substring or switch to source; clicking it followed the link. At a narrow viewport with simulated WebKit touch input, tapping the reference selected the line and a single simulated tap in the source collapsed the selection to a caret. This did not test real device long-press or selection handles.

The most useful detail to ask for is **the action immediately before the failed selection**: was the text opened via a line link and already highlighted, or did the first selection drag start in unselected text? If it was unselected, ask for the view and the browser/device and gesture used.

## Acceptance Criteria

- [x] A single-line link brings the target into view and identifies it without selecting text; explicit multi-line range links still select their range.
- [x] In the preview-first browser regression, the first drag without a clearing click selects exact characters on both a multi-sentence line and a wrapped line without changing the buffer. Word double-click, Shift-arrow selection and the ordinary click-to-source path still work.

## Resolution

### 2026-12-14T09:04:42Z · @issuectl

The regression reproduced before the change and passed afterward in Chromium and WebKit. See result.md for verification and scope.
