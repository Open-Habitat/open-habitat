// The story and the state of the round. Everything is invented.

export const DIRECTIONS = ["1 Sivuvastaus", "2 Sivukeskustelu", "3 Oma keskustelu"];
export const DECIDES = [
  "Sivupolku ei koskaan ole keskustelu. Yksi kysymys, yksi vastaus kentän yllä, ja suljettuna se on poissa.",
  "Sivupolku on väliaikainen, kunnes säilytät sen. Se avautuu viereen, siinä voi jatkaa, ja luettuasi päätät, tuleeko siitä oma keskustelu.",
  "Sivupolku on heti oma keskustelu. Siirryt siihen, se jää sivupalkkiin, ja palaat alkuperäiseen linkistä.",
];

export const ORIG = "Kyselyn tiivistelmä johdolle";
export const WORKSPACE = "kevatkysely";
export const U = [
  { t: "10.10", text: "Lue `kysely/vastaukset.csv` ja kirjoita johdolle tiivistelmä tiedostoon `raportti.md`." },
  { t: "10.16", text: "Järjestä teemat heikoimmasta vahvimpaan." },
  { t: "10.36", text: "Laajenna raportti kolmeen sivuun ja lisää jokaiseen teemaan kolme suoraa lainausta vastaajilta." },
];
export const A = [
  { t: "10.12", text: "Kirjoitin `raportti.md`:n. Vastauksia on 412, ja ne jakautuvat neljään teemaan: asiakaspalvelu, vastausaika, tuotteet ja hinnoittelun selkeys." },
  { t: "10.19", text: "Järjestin teemat. Ensimmäisenä on hinnoittelun selkeys (54 % tyytyväisiä) ja viimeisenä asiakaspalvelu (78 %)." },
  { t: "10.41", text: "Raportti on nyt kolme sivua, ja jokaisessa teemassa on kolme lainausta. `raportti.md` on noin 1 400 sanaa." },
];
export const STEPS = ["Luen vastauksia: hinnoittelun selkeys", "Poimin lainauksia: vastausaika", "Poimin lainauksia: tuotteet", "Kirjoitan tiedostoa raportti.md"];
export const EDITED = "Tiivistä raportti yhdelle dialle ja lisää pylväskaavio teemoista.";
export const SEES = "Näkee keskustelun klo 10.19 vastaukseen asti, ei käynnissä olevaa työtä.";
export const SHARED = "Työtilan tiedostot ovat yhteiset: kummankin keskustelun agentti muokkaa samoja tiedostoja, ja muutokset näkyvät molemmissa.";

export type Detour = "luku" | "dia";
type Told = { title: string; q: string; /** Reads files only. */ aside: string; /** May change files. */ own: string; more: string };
/** Two detours, because which one you have in mind decides the direction. */
export const DETOURS: Record<Detour, Told> = {
  luku: {
    title: "Toimitusajan maininnat",
    q: "Moniko vastaaja mainitsi toimitusajan? Tarvitsen luvun puheluun.",
    aside: "**58 vastaajaa 412:sta** eli 14 %. Heistä 41 piti toimitusaikaa liian pitkänä.\n\nLaskin avovastaukset, joissa puhutaan toimituksesta tai odottamisesta.",
    own: "**58 vastaajaa 412:sta** eli 14 %. Heistä 41 piti toimitusaikaa liian pitkänä.\n\nLaskin avovastaukset, joissa puhutaan toimituksesta tai odottamisesta.",
    more: "Eniten mainintoja tuli helmikuussa: 21 vastaajaa 58:sta. Tammikuussa niitä oli 17 ja maaliskuussa 20.",
  },
  dia: {
    title: "Tiivistelmä yhdelle dialle",
    q: "Miltä tämä näyttäisi yhtenä diana johtoryhmälle?",
    aside: "Ehdotan otsikoksi **Hinnoittelu on kyselyn heikoin kohta** ja neljää riviä:\n\n1. Hinnoittelun selkeys 54 %\n2. Tuotteet 69 %\n3. Vastausaika 72 %\n4. Asiakaspalvelu 78 %\n\nTässä voin vain luonnostella. En tehnyt tiedostoa.",
    own: "Tein dian tiedostoon `dia.md`. Otsikko on **Hinnoittelu on kyselyn heikoin kohta**, ja sen alla ovat teemat:\n\n1. Hinnoittelun selkeys 54 %\n2. Tuotteet 69 %\n3. Vastausaika 72 %\n4. Asiakaspalvelu 78 %\n\n`raportti.md`:hen en koskenut.",
    more: "Vaihdoin otsikoksi **Asiakkaat ymmärtävät hinnat huonoiten**. Se sanoo saman ilman sanaa kysely.",
  },
};

export type Turn = { q: string; a?: string; failed?: boolean };
export type Side = { title: string; turns: Turn[] };
export type Place = "orig" | "own" | "draft" | "branch" | "copy";
export type World = {
  detour: Detour;
  orig: "working" | "done" | "asks" | "rewound" | "later";
  step: number;
  /** The field's next message goes aside. */
  asking: boolean;
  /** Directions 1 and 2: the temporary answer. */
  side?: Side;
  closed?: Side;
  /** The detour's own conversation: direction 3 at once, 2 when kept. */
  own?: Side;
  branch?: Side;
  copied: boolean;
  /** Which own message the edited draft or the rewind starts from. */
  from: number;
  rewind: boolean;
  place: Place;
};

export const SITUATIONS = [
  { id: "kysyt", label: "Kysyt" },
  { id: "haetaan", label: "Vastausta haetaan" },
  { id: "vastaus", label: "Vastaus luettavana" },
  { id: "valmis", label: "Alkuperäinen valmistui" },
  { id: "kysyy", label: "Alkuperäinen kysyy sinulta" },
  { id: "virhe", label: "Vastaus epäonnistui" },
  { id: "huomenna", label: "Seuraavana päivänä" },
] as const;
export type Situation = (typeof SITUATIONS)[number]["id"];
export const SAME = [
  { id: "muokkaa", label: "Jatka viestistä" },
  { id: "kopio", label: "Kopio" },
  { id: "palaa", label: "Palaa tähän" },
] as const;
export type Same = (typeof SAME)[number]["id"];

const replyOf = (d: number, detour: Detour) => (d === 2 ? DETOURS[detour].own : DETOURS[detour].aside);

export function make(d: number, id: Situation | Same, detour: Detour): World {
  const w: World = { detour, orig: "working", step: 2, asking: false, copied: false, from: 2, rewind: false, place: "orig" };
  if (id === "kysyt") return { ...w, step: 1, asking: true };
  if (id === "muokkaa") return { ...w, place: "draft" };
  if (id === "kopio") return { ...w, copied: true, place: "copy" };
  if (id === "palaa") return { ...w, rewind: true };
  const side: Side = {
    title: DETOURS[detour].title,
    turns: [{ q: DETOURS[detour].q, ...(id === "haetaan" ? {} : id === "virhe" ? { failed: true } : { a: replyOf(d, detour) }) }],
  };
  const at: World = d === 2 ? { ...w, own: side, place: "own" } : { ...w, side };
  if (id === "valmis") return { ...at, orig: "done" };
  if (id === "kysyy") return { ...at, orig: "asks", step: 3 };
  // The next day the temporary answer is gone; in direction 2 the person had kept it.
  if (id === "huomenna") return { ...w, orig: "later", own: d === 0 ? undefined : side };
  return at;
}

export { replyOf };
