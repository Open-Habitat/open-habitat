# Result

`.ah-popover.ws-model-popover` now has `overflow-y: auto`. React Aria already caps the pop-up's
height to the space left in the window, but the pop-up let its content overflow, so the list ran
past the card and the window. It now scrolls inside the pop-up.

Spec: `web/tests/workspace-model-dialog-overflow.spec.ts` (1600x1000, 1280x900, 1000x800, 390x844,
light and dark, a 24-model catalog). It failed before the change and passes after it. It checks that the pop-up
stays in the window, that it scrolls, and that a mouse wheel brings the last control into view.

## Decisions for later review

- Scroll the pop-up rather than the inner list: smallest change that keeps the design and keeps
  the footer button inside the same scroll. Alternative: pin *Choose* in a sticky footer.
