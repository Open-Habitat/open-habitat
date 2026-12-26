// The round's Finnish texts, its moments and the presses that walk them.
export type Dir = 0 | 1 | 2 | 3; // 0 is the product as it is, a switch for comparison
export const NAMES = ["1 Uusi keskustelu", "2 Työtilat", "3 Siihen, missä olit"];
export const LINES = [
  "Habitat aukeaa tyhjään kenttään, kuin olisit painanut plussaa. Odottavat näkyvät samalla.",
  "Habitat aukeaa Työtilat-sivulle: näet ensin, miten kaikki on. Plus on yhden painalluksen päässä.",
  "Habitat aukeaa siihen, mikä sinulla oli täällä viimeksi auki. Ensimmäisellä kerralla se on uusi keskustelu.",
];
export const COMPARE = "Nyt: Habitat aukeaa Etusivulle. Tämä on vertailu eikä versio.";

export type Moment = "aamu" | "uusi" | "odottavat" | "tilanne" | "arkisto" | "eka" | "puhelin";
export type How = "aamu" | "tunti" | "linkki" | "valilehti" | "kone" | "oma" | "vieras";
export const MOMENTS: { id: Moment; name: string; hint: string; hows?: { id: How; name: string; hint: string }[] }[] = [
  { id: "aamu", name: "Aamu", hint: "", hows: [
    { id: "aamu", name: "Päivän ensimmäinen", hint: "Avaat Habitatin aamulla. Yön aikana kolme keskustelua on jäänyt odottamaan sinua." },
    { id: "tunti", name: "Tunnin päästä", hint: "Palaat välilehteen, joka jäi auki. Mikään ei vaihdu, ja vastaus on tullut." },
    { id: "linkki", name: "Linkistä", hint: "Avasit linkin yhteen keskusteluun. Linkki vie aina perille, aloitus ei tule väliin." },
    { id: "valilehti", name: "Uusi välilehti", hint: "Keskustelu on auki toisessa välilehdessä, ja avaat Habitatin sen viereen." },
    { id: "kone", name: "Toinen kone", hint: "Kirjauduit koneella, jolla et ole ennen käyttänyt Habitatia." },
  ] },
  { id: "uusi", name: "Uusi toisaalle", hint: "Olet juuri avannut Habitatin. Kysy tomaateista työtilassa puutarha." },
  { id: "odottavat", name: "Lue odottavat", hint: "Käy läpi kolme keskustelua, jotka odottavat sinua." },
  { id: "tilanne", name: "Miten kaikki on", hint: "Katso, mitä missäkin työtilassa on kesken." },
  { id: "arkisto", name: "Arkistoinnin jälkeen", hint: "Luit sähkölaskut ja asia on valmis. Arkistoi keskustelu: minne päädyt?" },
  { id: "eka", name: "Ensi kerta", hint: "", hows: [
    { id: "oma", name: "Uusi käyttäjä", hint: "Ei tekoälyä, työtilaa eikä keskustelua. Kirjaudu ja lähetä ensimmäinen viesti." },
    { id: "vieras", name: "Vieras", hint: "Sinulla ei ole omaa tekoälyä. Venla on jakanut sinulle yhden keskustelun." },
  ] },
  { id: "puhelin", name: "Puhelin", hint: "Sama aamu puhelimella. Palsta on valikon takana, joten odottavat eivät näy siinä." },
];

/** A test id, `#id`, or text to write in the field. */
export type Step = string | { type: string };
const TOMATO: Step = { type: "Milloin tomaatit kylvetään?" };
const FIRST: Step = { type: "Tee ostoslista viikonlopuksi" };
const row = (id: string) => `agent-item-${id}`;
const rows = (...ids: string[]) => ids.map(row);
const same = (steps: Step[]): Record<Dir, Step[]> => ({ 0: steps, 1: steps, 2: steps, 3: steps });
export function walkOf(m: Moment, how: How, dir: Dir): Step[] {
  if (m === "aamu") return { aamu: { 0: rows("sahko"), 1: rows("sahko"), 2: ["talk-sahko"], 3: rows("sahko") }, tunti: same([{ type: "Kyllä, julkaise se." }, "send"]), linkki: same([{ type: "Varaa klo 9.15." }, "send"]), valilehti: { 0: ["workspace-start-kotisivu", TOMATO], 1: [TOMATO], 2: ["#uusi", TOMATO], 3: ["#uusi", TOMATO] }, kone: { 0: rows("sahko"), 1: rows("sahko"), 2: ["talk-sahko"], 3: rows("sahko") } }[how as "aamu"][dir];
  if (m === "uusi") return { 0: ["workspace-start-puutarha", TOMATO, "send"], 1: ["#paikka-puutarha", TOMATO, "send"], 2: ["start-puutarha", TOMATO, "send"], 3: ["#uusi", "#paikka-puutarha", TOMATO, "send"] }[dir] as Step[];
  if (m === "odottavat") return dir === 2 ? ["talk-sahko", ...rows("yhteys", "lautat"), "place-spaces"] : rows("sahko", "yhteys", "lautat");
  if (m === "tilanne") return dir === 0 ? ["workspace-kotisivu"] : dir === 2 ? ["space-kotisivu"] : ["place-spaces", "space-kotisivu"];
  if (m === "arkisto") return ["archive", "#palauta"];
  if (m === "eka" && how === "vieras") return dir === 0 ? ["#avaa-jaettu"] : ["#uusi", "#kirjaudu"];
  if (m === "eka") return { 0: ["#kirjaudu", "home-create", "#luo-tila", "conversation-start", FIRST, "send"], 1: ["#kirjaudu", FIRST, "send"], 2: ["#kirjaudu", "#eka-viesti", FIRST, "send"], 3: ["#kirjaudu", FIRST, "send"] }[dir] as Step[];
  return { 0: ["home-conversation-sahko"], 1: ["wait-sahko", "#uusi"], 2: ["talk-sahko", "#uusi"], 3: ["#nayta-odottavat", "wait-sahko", "#uusi"] }[dir];
}
