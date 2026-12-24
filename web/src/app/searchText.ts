/** Lower case without accents, one character for one: "Ääni" → "aani".
 * Indices in the folded text are indices in the original. */
export function fold(text: string) {
  return [...text]
    .map(
      (c) =>
        c
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")[0] || " ",
    )
    .join("");
}

/** Scripts written without spaces between words, where a word can start
 * anywhere and two characters already make a word. */
export const unspaced =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;

/** Where `term` (folded) starts in `text`. It must begin a word unless the
 * term is in an unspaced script, or is at least `insideFrom` characters long
 * and may sit inside one. */
export function wordHits(text: string, term: string, insideFrom: number) {
  const folded = fold(text);
  const anywhere = term.length >= insideFrom || unspaced.test(term);
  const out: number[] = [];
  for (let i = folded.indexOf(term); i >= 0; i = folded.indexOf(term, i + 1))
    if (anywhere || i === 0 || /[^\p{L}\p{N}]/u.test(folded[i - 1]))
      out.push(i);
  return out;
}
