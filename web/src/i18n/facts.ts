import { factsText } from "../text/facts";
import { textNow } from ".";

/** The separator between short facts on one line, in the current
 * language. A component that renders it rerenders on a language change
 * with the rest of the frame. */
export function factSeparator(): string {
  return textNow(factsText).separator;
}

/** Between two names in a list ("a, b" or "a、b"). */
export function listComma(): string {
  return textNow(factsText).listComma;
}

/** Between two parts of one sentence ("1 running, 2 ended"), where Chinese
 * writes another mark than between names. */
export function clauseComma(): string {
  return textNow(factsText).clauseComma;
}

/** A name or a command quoted inside a sentence. */
export function quoted(text: string): string {
  return textNow(factsText).quoted(text);
}

/** Ends a sentence whose last part is an element, such as a command. */
export function fullStop(): string {
  return textNow(factsText).fullStop;
}

/** Between a label and its value, with the space the language writes. */
export function colon(): string {
  return textNow(factsText).colon;
}

const fullWidth =
  /[\u3001\u3002\uff01\uff0c\uff1a\uff1b\uff1f\uff09\u300d\u300f]$/;

/** The space between `before` and what follows it on the same line. Chinese
 * full-width punctuation carries its own space, so a typed one after it
 * shows as a hole in the line. */
export function gapAfter(before: string): "" | " " {
  return !before || fullWidth.test(before) ? "" : " ";
}

/** Sentences one after another, without the ones that do not apply. */
export function sentences(
  ...parts: readonly (string | false | 0 | null | undefined)[]
): string {
  let text = "";
  for (const part of parts) if (part) text += gapAfter(text) + part;
  return text;
}
