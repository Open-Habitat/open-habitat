# Result

- **Next unread · N** and **To the end** share a single, one-row pill without sharing a hit target. The end action follows the live conversation and, when there is unread history, marks it read only through the last history entry present when pressed. It advances the same shared read position used by ordinary reading. A refused write leaves the marks alone and is reported in the pill’s place.
- **Undo** appears in that same place for ten seconds after confirmation. It restores the previous unread marks and scroll anchor. It does not overwrite a newer reading decision from another window. If that prevents undoing, the pill says so.
- **⌘↑ / ⌘↓** on Mac and **Ctrl+Home / Ctrl+End** elsewhere work from the transcript or an empty composer. With a draft, the text’s edge takes precedence. The shortcuts leave menus, dialogs, other fields, the editor, terminal and server browser alone; they are listed in Explain mode. Motion is instant for long jumps and with reduced motion.
- The beginning action reads older pages one at a time, yielding between requests. **Stop** or Escape cancels the journey; an already-started page can still finish loading but does not choose a new scroll position. There is no new endpoint or read-state format. Shared participants can use both keys, but their view does not write the owner’s read position.

## Proof

- 332 focused Vitest checks passed, together with TypeScript, catalog and generated-reference checks. The write tests cover a later entry staying unread, no optimistic change on a refused write, exact undo and a newer device’s decision winning. The paging test delays the rendered page beyond the request’s completion and verifies that the jump waits for it.
- 34 host-backed synthetic Chromium cases passed, including a two-window mark and undo, the scroll anchor, a refused write, cancelling and then reaching the first native message in a multi-page history, draft edges, archived and terminal-started history, guest navigation without a write, and Explain mode’s protected end action. This includes the existing read-position, conversation-return and latest-pill focus checks.
- Inspected the split pill and Undo at 390, 900 and 1280 px in both themes, and the Explain card at 390 and 1440 px in Finnish and English. The supplied captures use only synthetic history and are kept outside the repository.

## Limits

- The existing history endpoint has no direct seek to the beginning. A long history takes one request per page and keeps the loaded pages in the view. If the endpoint cannot progress (for example a cut history), the view goes only as far back as it can and says it did not reach the beginning. The browser test covered hundreds of native messages, not a several-thousand-message performance benchmark.
- The Mac mapping and conflicting modifiers were exercised in Chromium with a Mac platform flag and checked against the documented Safari and VoiceOver bindings. Native macOS, VoiceOver and a physical phone were not exercised.
