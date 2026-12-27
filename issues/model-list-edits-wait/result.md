# Result

The Models page shows an addition, removal, move or thinking-level change before saving. One write runs at a time; the next write includes the latest queued changes. Ordinary saves are quiet. A failed save keeps the edits on screen and offers Retry or Discard, even after leaving Models. Closing a tab with pending edits invokes the browser's unsaved-changes warning where supported.

The picker shows the model and level it already knows rather than blocking on the list read. The conversation picker stays open when changing the thinking level, without changing where the choice applies.

The daemon uses one Pi helper per list write. The helper compares the native revision and preserves unshown patterns while holding Pi's settings lock. The receipt is for that write, not a later read. Undo restores only a confirmed edit, with the values it actually replaced after any rebase.

## Verification

- Before the change, the first removal took 4,123 ms on a synthetic browser host with a four-second write delay. In the final run, the three removals, mouse move and three level changes appeared in 7.6–22.3 ms. The rows stayed usable and a second write stored the complete arrangement.
- Ten host-backed browser cases passed. They cover mouse, touch and repeated keyboard moves during a save, tab-close warnings, leaving Models while saving, a failed middle write and Retry outside Models, and two tabs editing the same list. They also cover repeated level changes in the picker, Undo, workspace choices retaining their scope, and accessibility and fit across the affected panels.
- Web static checks and all 3,128 web unit and component tests passed.
- Pinned Pi tests cover one helper invocation, concurrent first writes, stale requests, native pattern and level preservation, and an old revision staying stale after identical settings bytes are restored.
- Astra reviewed the risk of lost or resurrected entries. Regression tests cover the resulting fixes for lost replies and intervening writes, and Undo after rebase. A separate native Pi problem—a running settings manager can overwrite newer settings with its own cached copy—is in `@ridiculously-tidy-boats`.

## Changelog

- Edit, reorder and change thinking levels in your model list without waiting for each save. The model picker stays open when you adjust a conversation's thinking level.
