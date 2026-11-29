import { factsText } from "../text/facts";
import { textNow } from ".";

/** The separator between short facts on one line, in the current
 * language. A component that renders it rerenders on a language change
 * with the rest of the frame. */
export function factSeparator(): string {
  return textNow(factsText).separator;
}
