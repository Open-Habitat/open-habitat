import {
  cloneElement,
  createElement,
  Fragment,
  isValidElement,
  type ReactNode,
} from "react";
import {
  settingsIndexEnglish,
  settingsIndexLocale,
} from "../text/settingsIndex";
import { generateLanguage, type LoadedLanguage } from ".";

// The pseudo-locale (en-XA): every catalog message in accented, longer,
// bracketed US English. Text that bypasses the catalogs stays plain beside
// it, and a layout that cannot take a 40 % longer language overflows, before
// any real further language arrives. Loaded only when a developer or a test
// asks for it (nah:language-override); it is never offered to a person.

const accents: Record<string, string> = {
  a: "á",
  b: "ƀ",
  c: "ç",
  d: "ð",
  e: "é",
  f: "ƒ",
  g: "ĝ",
  h: "ĥ",
  i: "î",
  j: "ĵ",
  k: "ķ",
  l: "ļ",
  m: "ɱ",
  n: "ñ",
  o: "ö",
  p: "þ",
  q: "ǫ",
  r: "ŕ",
  s: "š",
  t: "ţ",
  u: "û",
  v: "ṽ",
  w: "ŵ",
  x: "ẋ",
  y: "ý",
  z: "ž",
  A: "Á",
  B: "Ɓ",
  C: "Ç",
  D: "Ð",
  E: "É",
  F: "Ƒ",
  G: "Ĝ",
  H: "Ĥ",
  I: "Î",
  J: "Ĵ",
  K: "Ķ",
  L: "Ļ",
  M: "Ṁ",
  N: "Ñ",
  O: "Ö",
  P: "Þ",
  Q: "Ǫ",
  R: "Ŕ",
  S: "Š",
  T: "Ţ",
  U: "Û",
  V: "Ṽ",
  W: "Ŵ",
  X: "Ẋ",
  Y: "Ý",
  Z: "Ž",
};

/** Accented, about 40 % longer and bracketed. A message's arguments are
 * accented with it: marking them apart would break a message that compares
 * or looks up an argument, and the pseudo-locale is never read by people. */
export function pseudoText(text: string): string {
  if (!text.trim()) return text;
  const pad = "~".repeat(Math.ceil(text.length * 0.4));
  return `[${text.replace(/[A-Za-z]/g, (c) => accents[c] ?? c)} ${pad}]`;
}

/** The text inside a React node, accented in place: element types and
 * props stay, and code stays as it is because it is an identifier. */
function pseudoNode(node: ReactNode): ReactNode {
  if (typeof node === "string") return pseudoText(node);
  if (Array.isArray(node)) return node.map(pseudoNode);
  if (isValidElement<{ children?: ReactNode }>(node)) {
    if (node.type === "code" || node.props.children === undefined) return node;
    return cloneElement(node, undefined, pseudoNode(node.props.children));
  }
  return node;
}

function pseudoResult(value: unknown): unknown {
  if (typeof value === "string") return pseudoText(value);
  if (isValidElement(value) || Array.isArray(value))
    return createElement(
      Fragment,
      null,
      "[",
      pseudoNode(value as ReactNode),
      "]",
    );
  return value;
}

/** A message tree in the pseudo-locale, with the same shape and the same
 * function signatures as `us`. */
export function pseudoMessages(us: unknown): unknown {
  if (typeof us === "string") return pseudoText(us);
  if (typeof us === "function")
    return (...args: unknown[]) => pseudoResult(us(...args));
  if (Array.isArray(us)) return us.map(pseudoMessages);
  if (us && typeof us === "object")
    return Object.fromEntries(
      Object.entries(us).map(([k, v]) => [k, pseudoMessages(v)]),
    );
  return us;
}

export function installPseudo(language: LoadedLanguage) {
  generateLanguage(language, (us) => pseudoMessages(us) as object);
  settingsIndexLocale(
    language,
    pseudoMessages(settingsIndexEnglish) as typeof settingsIndexEnglish,
  );
}
