# Result

`EditorView.lineWrapping` added to the CodeMirror 6 editor for every file, with a 2ch hanging indent on wrapped lines (`.cm-line` padding and negative text-indent); line numbers sit on the first visual row. code-server is untouched.

Evidence: web unit suite 298 files / 2556 tests passed (5 unhandled `/auth/session` relative-URL errors in untouched code); new unit test; browser specs "long line wraps without sideways scrolling" at 1280 and 390 and the "long file scroll" specs pass.

## Decisions for later review
- Hanging indent of 2ch for wrapped lines, instead of none or indent-matching the line's own leading whitespace: smallest change that reads as one block.
- Wrap applied to every file type, as the done criteria say, rather than text only.
