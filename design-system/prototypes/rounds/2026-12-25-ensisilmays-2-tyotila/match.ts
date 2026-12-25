// Direction 2: which workspace the words belong to. No model: names, what a
// start page says, the titles of conversations, and where the person was.
// Finnish inflects, so two words are the same when they share a long enough
// beginning, or when one contains the other ("lasku" in "sähkölaskut").

export type Place = { id: string; name: string; about?: string; titles: string[] };
export type Clue = { id: string; score: number; why: string };
export type Reading =
  | { kind: "named"; id: string; why: string }
  | { kind: "sure"; id: string; why: string }
  | { kind: "torn"; clues: [Clue, Clue] }
  | { kind: "none" };

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const COMMON = new Set("tama tassa taman siita sitten mika mita missa milloin paljonko joka jossa kaikki kaikille uusi uuden tee teen lisaa kirjoita korjaa paivita etsi haluan voitko sivulle pitaisi tanaan viime ensi vuoden kuukauden minun meidan onko mutta sama myos muista muita muuta valmis".split(" "));
const words = (s: string) => fold(s).split(/[^a-z0-9]+/).filter((w) => w.length > 3);

export function same(a: string, b: string) {
  if (a === b) return true;
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  if (short.length >= 5 && long.includes(short)) return true;
  let n = 0;
  while (n < short.length && short[n] === long[n]) n++;
  return n >= 4 && n >= short.length - 2 && n >= long.length - 5;
}

export function clues(text: string, places: Place[]): Clue[] {
  const said = text.split(/[^\p{L}\p{N}]+/u).filter((w) => fold(w).length > 3 && !COMMON.has(fold(w)));
  return places.map((p) => {
    let score = 0;
    let best = 0;
    let why = "";
    for (const raw of said) {
      const word = fold(raw);
      const hit = (n: number, from: string) => { score += n; if (n * 100 + word.length > best) { best = n * 100 + word.length; why = `kirjoitit ”${raw}”${from}`; } };
      if (words(p.name).some((w) => same(w, word))) hit(6, "");
      else if (p.about && words(p.about).some((w) => same(w, word))) hit(3, `, ja aloitussivulla lukee ”${p.about}”`);
      else {
        const title = p.titles.find((t) => words(t).some((w) => !COMMON.has(w) && same(w, word)));
        if (title) hit(2, `, ja siellä on keskustelu ”${title}”`);
      }
    }
    return { id: p.id, score, why };
  }).filter((c) => c.score > 0).sort((a, b) => b.score - a.score);
}

export function read(text: string, places: Place[], from?: string): Reading {
  const at = /(?:^|\s)@([\p{L}\p{N}-]+)/u.exec(text)?.[1];
  const named = at && places.find((p) => fold(p.name) === fold(at));
  if (named) return { kind: "named", id: named.id, why: "nimesit sen" };
  const found = clues(text, places);
  const [one, two] = found;
  if (!one) return from ? { kind: "sure", id: from, why: "olit juuri siellä" } : { kind: "none" };
  if (two && two.score * 1.4 > one.score) {
    // Where the person was settles an even choice, never a clear one.
    const here = from && [one, two].find((c) => c.id === from);
    return here ? { kind: "sure", id: here.id, why: `${here.why} ja olit juuri siellä` } : { kind: "torn", clues: [one, two] };
  }
  return { kind: "sure", id: one.id, why: one.why };
}
