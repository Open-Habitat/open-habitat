import { type PlaceWord, placeWord } from "./pinnedPlace";
import { visibleControl } from "./pinnedVisibility";

export type PlaceKey = PlaceWord | "besideField" | "gone";

/** Where a control is now: gone when it cannot be seen, beside the message
 * field inside the composer, otherwise the third of the view it sits in. */
export function placeKeyOf(el: HTMLElement): PlaceKey {
  const seen = visibleControl(el);
  if (!seen) return "gone";
  if (el.closest(".ah-composer-stack, .ah-composer")) return "besideField";
  return placeWord(seen.t, seen.bounds);
}
