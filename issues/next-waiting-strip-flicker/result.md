# Next-waiting strip flicker

## Changelog

- **Fixed:** The green next-waiting strip above the message field stays visible after sending or returning to a working conversation instead of flashing while status is rechecked.

## What changed

`ConversationStore` compares a pending status read against a separate
invalidation counter, so a newer status applied by the active view is not
mistaken for a new invalidation when the store's own read lands. A real newer
notification still causes another check.

The regression tests mount the real store, window hook and waiting dock for
both the accepted-send and return-to-working paths, asserting that each
crossed read keeps the slot and offer visible after the fresh status. The
store test also proves a newer status wins over its older crossed read and
that a notification crossing an open read still triggers a fresh check.

## Verification

- New regressions failed on the previous store code for both entry paths and
  passed after the fix.
- `./scripts/test-focused.sh --area web`: check, typecheck, UI reference and
  3,128 tests passed.
- Ordinary browser specs: `next-waiting-row.spec.ts`,
  `conversation-return.spec.ts` and `queued-send.spec.ts` (63 passed);
  `browser-conversation.spec.ts` send/switch/another-conversation cases and
  `browser-editor.spec.ts` switching-conversation case (20 passed).
- Focused self-review only; no external review.
