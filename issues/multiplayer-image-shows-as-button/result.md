# Result: a participant's image shows as a picture at once

## What changed

- A participant's image is read when its message comes into view, and shows as the picture alone, to the owner and to every joined participant.
- The picture stays while the conversation goes on. Before, every new entry would have made it load again.
- If the image cannot be read, the load button and the explanation come back.
- A reader at the end of the conversation stays there when a picture gets its height.

The block route, its membership check and the limits on type and size are unchanged.

## Proof

- `web/src/app/HistoryView.test.tsx`: the picture shows without a press, a refused read of a passed revision is not shown as a failure, and later revisions do not read it again. It failed before the fix.
- `web/tests/multiplayer.spec.ts`: picker, paste and drop, at 1440 and 390 px, for both people, without pressing anything.

## Decisions for later review

1. **Only images people send load by themselves.** Images in tool results keep their button, as in ordinary conversations.
2. **The picture does not open larger when pressed.** The owner's own attachments do, through a preview tied to the owner's attachment store, which participants cannot reach.
