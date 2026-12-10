# PDF previews that show only black

The failure reproduced on the v0.1.14 tag and the starting `main` revision with an invented one-page PDF that paints a black background and a red JPEG 2000 image. Both themes showed the black backing without the image. A vector-only control with the same appearance previewed normally. No pilot file or account was used, so this identifies a cause of the reported symptom, not the encoding of the pilot's files.

The file preview fetches the frozen PDF as bytes and PDF.js paints it on a canvas. It is not a native PDF frame. The build contained the PDF.js worker, but did not ship or point the worker at its image decoders. The JPEG 2000 image was skipped, leaving the backing visible. Changing the theme does not recover the missing pixels. The view theme bootstrap only acts on HTML; a PDF is not a supported `agent view offer` entry. File offer kind detection and the original download path are not changed.

An isolated CLI fixture also ran `open-habitat agent file offer` and `open-habitat agent view offer` with both synthetic files. It used the real command dispatch and daemon offer handlers, with only the systemd socket transport replaced by a disposable fixture transport. File offers succeeded; view offers returned `view_entry_not_html`. The browser fixtures use the same PDF bytes and the real freeze/export and gateway read paths.

The fix ships PDF.js's pinned decoder assets and their notices on the app's origin and supplies their location to the shared document preview. A browser spec samples the intended image pixels in the right-hand panel opened from a file card and in the standalone tab, in both themes. Both affected browser specs passed three consecutive focused runs (13 cases per run, two Chromium workers). Focused daemon and web checks passed, and the Linux amd64 release archive passed verification. CLI, browser, and other check logs are retained under `/var/tmp/agent-keep/pdf-views-black/`.

## Decisions for later review

- Fix the decoder lookup rather than changing PDF classification, re-offering files, or relaxing the view sandbox. The existing frozen bytes can be rendered as-is, and the same fix serves both preview surfaces. There is no view sandbox, CSP, contract, session, or daemon state change, so the review is a focused self-review.
- Use the locally bundled assets from the pinned PDF.js dependency, rather than a CDN or a native embedded viewer. This keeps preview working without an external fetch or an additional browser policy exception.
