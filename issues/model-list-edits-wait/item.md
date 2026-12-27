---
created: 2026-12-27
updated: 2026-12-27
type: bug
reporter: jari
status: in-progress
priority: high
related: ['@quick-model-choice']
---

# Arranging the model list waits for every save

## Description

Arranging one's own model list is too slow to use (maintainer, 27.12.2026, on a test installation with little load). Pressing × on a model locks the other rows until the save is over. Dragging lags so much that a model could not be moved to its place at all, and *Saving…* after every move is infuriating.

Measured in that installation's request log over twelve minutes: a write took 4.2 s (median of six, longest 4.6 s), a read 2.1 s. The daemon starts Pi's helper once per read and twice per write (`PiModelListHandler`: it reads the settings, then runs `model-list-update`), each about two seconds, and the page waits for the answer before it lets go of the list.

## Next action

Let the page show the person's change at once and keep every row usable while it is saved in the background, and take the second start of Pi out of the write.

## Acceptance Criteria

- [ ] Removing, adding, moving and changing a level show at once. Several in a row need no waiting; the last arrangement is what is stored, and one save runs at a time.
- [ ] Dragging follows the pointer without lag while a save is running, by mouse, touch and keyboard.
- [ ] An ordinary save shows nothing, or a quiet mark that does not move the rows. Only a failure speaks: it says what was not saved and offers another try, and nothing the person did is lost without a word.
- [ ] A change made elsewhere meanwhile (`model_list_stale`) is met by taking the newer list and applying the person's last change to it where that is unambiguous.
- [ ] Leaving the page or closing the tab in the middle of a save does not lose the arrangement silently.
- [ ] A write starts Pi's helper once, and still refuses a list changed in between.
- [ ] The model picker opens from what is known at once and does not wait for a new read.
