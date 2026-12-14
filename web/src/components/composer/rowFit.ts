import { type RefObject, useLayoutEffect } from "react";

/** The parts whose content can overflow the composer's bottom row: the left
 * part with the aids and the model, Sanele's fixed slot, and the model pill,
 * which clips its name rather than overflowing. The `!` label and a running
 * command clip with an ellipsis on purpose and are not asked. */
const PARTS =
  ":scope > .ah-crow-lz, :scope > .ah-crow-mslot, :scope > .ah-crow-mslot > *, .ah-composer-model .md-pill";

function overflows(row: HTMLElement) {
  if (row.scrollWidth > row.clientWidth) return true;
  for (const part of row.querySelectorAll<HTMLElement>(PARTS))
    if (part.scrollWidth > part.clientWidth) return true;
  return false;
}

/** Shows the row's aids as icons (`data-fit="icons"`) when their labels do
 * not fit. The row measures itself rather than the viewport, because a side
 * panel narrows the conversation column without changing the viewport, and
 * the labels' width depends on the language and the model's name. Each check
 * starts from the labelled row, so the decision cannot latch either way; the
 * attribute is not React's, so a render does not reset it. */
export function useRowFit(row: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const node = row.current;
    if (!node) return;
    const check = () => {
      delete node.dataset.fit;
      if (overflows(node)) node.dataset.fit = "icons";
    };
    check();
    const resize =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(check);
    resize?.observe(node);
    // A clipped label can change inside a slot of unchanged width. Watch
    // the row itself, not the draft: reading widths on every keystroke
    // forces layout of the conversation before the text can paint.
    const content = new MutationObserver(check);
    content.observe(node, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["class", "hidden"],
    });
    // Media queries can change the controls without resizing this row.
    window.addEventListener("resize", check);
    let live = true;
    document.fonts?.ready.then(() => live && check());
    return () => {
      live = false;
      resize?.disconnect();
      content.disconnect();
      window.removeEventListener("resize", check);
    };
  }, [row]);
}
