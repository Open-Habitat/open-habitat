# Result

The `editor` glyph in `web/src/components/Icon.tsx` is now round 3 K7 (four lines of different lengths and a tall heavy cursor). Every use goes through `Icon name="editor"`, so the header button (closed and open), Avaa editorissa and settings all pick it up. Stories render `Icon`, so no separate reference changed. No frame, so it differs from the terminal (framed) and file icons.

Checks: `test-focused.sh --area web`: 298 files, 2556 tests passed. The run also printed 5 unhandled `ERR_INVALID_URL '/auth/session'` errors from untouched code; not chased. No browser specs run (the change is one SVG path; no spec asserts its shape). Not viewed at 16 px in a browser; distinctness rests on the round's evaluation.

## Decisions for later review
- K7 stroke widths copied from the prototype (cursor 2.4). Alternative: normalise to the family 1.8. Chosen to match what Jari approved.
- Review level: self-review only; presentational SVG, no authority, session or contract change.
