# Result

A recording from a test installation shows an existing conversation reopening after a browser refresh, not its first send. The browser's View menu briefly highlights as the reload starts. The sidebar, title and composer return together while the transcript is loading. The last reply first appears as raw Markdown, then rises by 148 recording pixels as it formats; a preceding Changes card arrives and the reply descends 197 pixels in two steps to its original position. This takes about 0.85 seconds after the first history paint. The composer does not move. The selected sidebar row also moves around 64 pixels earlier during startup; that is separate from the transcript movement and is unchanged here.

The native history read previously opened the scroll view without waiting for the Markdown renderer or the visible Changes reads. The follow-latest shrink hold then treated the provisional transcript as the earlier settled shape. The same paths exist in v0.2.0 with the new shell on (source comparison, not a live check). The first-send lab measurements start at Send in an already loaded document; they watch the composer, opening message and work rows, not reload of settled history.

The Markdown import now starts alongside the cold native-history read, and a conversation opening at latest gives its visible transcript dependencies up to 220 ms to settle before showing that position. The header and composer do not wait. A slow or failed import still leaves readable plain text. Warm returns, saved positions, search targets and live turns do not use the opening tail wait.

## Verification

The new Chromium case delays the renderer and Changes reads on a synthetic writable conversation. Before the fix it fails: the composer draws at 1.10 s, the first reply draws unformatted without Changes at 1.54 s, and both are present at 1.84 s. With the fix the composer draws at 0.92 s and the first visible tail is already formatted and has Changes at 1.59 s. These are local samples with 65 ms and 100 ms response delays, not a server latency benchmark. With the renderer response held, the fixture shows plain words about 244 ms after history is laid out, still keeps them when the request fails, and leaves the composer editable.

On the rebased branch, web checks passed all 3,120 tests. The ordinary browser selection passed 36 cases (one opt-in screenshot case skipped), including saved reading places and the offline first send. All five lab cases passed, including the four first-send layout measurements and title arrival. No installation was changed.

## Changelog

Refreshing a conversation no longer flashes raw Markdown or shifts the latest reply when the transcript's formatting and Changes row are ready promptly.
