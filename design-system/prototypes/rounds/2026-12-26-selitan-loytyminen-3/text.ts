import type { CardId } from "../../../../web/src/components/explainParts";
import type { Phase, Reason } from "./held-state";
// Everything is invented: a small club's trip and a summer cottage.

export type Moment = "one" | "write" | "two" | "page" | "later" | "hover";
export const MOMENTS: { id: Moment; label: string }[] = [
  { id: "one", label: "Kysyn yhdestä" },
  { id: "write", label: "Jatkan kirjoittamista" },
  { id: "two", label: "Kysyn kahdesta" },
  { id: "page", label: "Kohta toisella sivulla" },
  { id: "later", label: "Näytä myöhemmin" },
  { id: "hover", label: "Pelkkä hiiri" },
];
export const NAMES = ["1 Kiinnitetty", "2 Osoitus", "3 Lukittu tila"];
export const LINES = [
  "Selitys kiinnittyy kohtaansa ja pysyy, kunnes päästät sen pois.",
  "Selitys on vastauksessa. Näytöllä näkyy vain, missä kohta on.",
  "Selitystila aukeaa, ja kortti pysyy, kunnes painat toista kohtaa.",
];

/* ---------- The line of advice: it goes on as the trial does ---------- */

const REASONS: Record<Reason, string> = {
  close: "suljit sen", esc: "painoit Esc", press: "painoit kohtaa", send: "lähetit uuden viestin", write: "jatkoit kirjoittamista",
  page: "sivu vaihtui", away: "kohta vieri pois näkyvistä", gone: "kohta poistui näytöltä", found: "osoitin löysi kohdan",
  tap: "napautit muualle", row: "suljit sen vastauksesta", others: "avasit selitystilan", stop: "lopetit selitystilan", moved: "",
};
const OPEN: Record<Moment, string>[] = [
  {
    one: "Vie hiiri nyt kentästä kohtaan muiden painikkeiden yli ja jää välillä jonkin päälle. Selitys pysyy. Päästä se pois rastista, Escillä tai painamalla kohtaa.",
    write: "Kirjoita nyt jatkoviesti. Selitys pysyy, kunnes lähetät sen.",
    two: "Paina toisen rivin Näytä: kiinnitys siirtyy. Vie hiiri sitten naapurien yli.",
    page: "Sivu vaihtui, koska painoit nappia. Vie hiiri muiden painikkeiden yli: selitys pysyy.",
    later: "Sama selitys samoilla ehdoilla. Sen voi sulkea myös vastauksen napista.",
    hover: "Kiinnitit selityksen itse. Vie hiiri naapureihin: ne vastaavat yhä.",
  },
  {
    one: "Seuraa viivaa ja vie hiiri kohtaan. Kehys häviää, kun löydät sen.",
    write: "Kirjoita nyt jatkoviesti. Kehys häviää, ja selitys jää vastaukseen.",
    two: "Molemmat näkyvät yhtä aikaa, numeroituina. Vie hiiri kumpaankin.",
    page: "Kohta on kehystetty. Vie hiiri siihen.",
    later: "Viiva ja kehys tulivat uudelleen. Vie hiiri kohtaan.",
    hover: "",
  },
  {
    one: "Vie hiiri nyt kentästä kohtaan. Kortti pysyy. Paina jotain muuta kohtaa, niin se selittyy. Esc lopettaa.",
    write: "Kirjoita nyt jatkoviesti. Tila loppuu ensimmäisestä merkistä, koska siinä ei voi lähettää.",
    two: "Paina toisen rivin Näytä tai itse kohtaa: lukitus siirtyy.",
    page: "Sivu vaihtui, koska painoit nappia. Kortti pysyy, vaikka hiiri liikkuu.",
    later: "Tila aukesi samaan kohtaan. Paina muita kohtia tai lopeta Escillä.",
    hover: "Tila on lukittu kohtaan. Paina muita kohtia, niin ne selittyvät.",
  },
];
const OPEN_TOUCH = [
  "Selitys on kiinni kohdassa. Sulje, napauta kohtaa tai napauta muualle.",
  "Kohta on kehystetty, ja selitys on vastauksessa. Kehys häviää, kun napautat jotain.",
  "Kortti on alareunassa. Napauta muita kohtia tai paina Lopeta.",
];
const ROWS: Partial<Record<Moment, string>> = {
  two: "Kohtia on kaksi, joten mitään ei auennut itsestään. Paina toisen Näytä.",
  page: "Sivu ei vaihdu itsestään. Paina Avaa sivu ja näytä.",
};
export function advice(v: number, moment: Moment, touch: boolean, phase: Phase, reason?: Reason): string {
  if (phase === "wait") return "Älä koske mihinkään hetkeen. Hiirtä saa liikuttaa.";
  if (phase === "open") return touch ? OPEN_TOUCH[v] : OPEN[v][moment];
  if (phase === "rows") return (touch && moment === "two" ? "Kohdat ovat ⋯-valikossa, joten mitään ei auennut itsestään. Paina Näytä." : ROWS[moment]) ?? "Mitään ei auennut itsestään. Paina vastauksen Näytä.";
  if (phase === "let-go" && reason) return `Päästi irti, koska ${REASONS[reason]}. ${moment === "hover" ? "Kokeile uudelleen tai vaihda suuntaa." : "Vastauksen Näytä tuo sen takaisin."}`;
  if (moment === "later") return touch ? "Paina vanhan vastauksen Näytä. Kohta on sivupalkissa, joka aukeaa samalla." : "Selaat vanhaa vastausta. Paina siinä Näytä.";
  if (moment === "hover") {
    if (touch) return "Paina mikrofonia pitkään: nimi kasvaa selitykseksi. Napautus muualle sulkee.";
    return `Pidä hiirtä yläpalkin kuvakkeen päällä noin sekunti ja vie se pois: tämä selitys seuraa hiirtä.${v === 0 ? " Kun painat itse laatikkoa, se jää kiinni." : ""}`;
  }
  return "Kysymys on valmiina kentässä. Paina Enter tai Lähetä.";
}

export const T = {
  others: "Selitä muutkin kohdat",
  whole: "Selitä koko näkymä",
  menuWhat: "Mitä nämä tekevät?",
  close: "Sulje",
  closeThis: (name: string) => `Sulje selitys: ${name}`,
  notHere: "Tämä paikka ei ole mukana prototyypissä.",
  hidden: "Kohta ei ole nyt näkyvissä.",
  lockHint: "Kortti pysyy. Paina toista kohtaa, niin se selittyy.",
  lockAgain: (what: string) => `Paina uudelleen: ${what}. Tila loppuu samalla.`,
  lockOpens: "Paina uudelleen, niin se avautuu ja tila loppuu.",
  saidPin: (name: string, lead: string) => `Selitys avattu. ${name}: ${lead} Esc sulkee.`,
  saidPoint: (names: string[]) => `Merkitty näytölle: ${names.join(" ja ")}.`,
  saidLock: (name: string) => `Selitystila auki kohdassa ${name}. Esc lopettaa.`,
  hide: "Sulje selitys",
  again: "Näytä uudelleen",
};

/* ---------- Asking the agent ---------- */

/** A place on the person's screen, as the agent names it. */
export type Place = {
  /** The place's address in the agent's command. */
  address: string;
  card: CardId;
  name: string;
  where: string;
  sel: string;
  view?: "workspace";
  rail?: true;
  menu?: string;
  button: string;
};
const BROWSER: Place = { address: "explain:B07", card: "B07", name: "Oma selain", where: "Sivupalkissa", sel: '[data-testid="browser-rail-row"]', rail: true, button: "Näytä" };
const FILE: Place = { address: "explain:V04", card: "V04", name: "Tiedosto", where: "Viestikentän alla", sel: '[data-testid="file-picker"]', button: "Näytä" };
const EDITOR: Place = { address: "explain:Y07", card: "Y07", name: "Editori", where: "Yläpalkissa", sel: '[data-testid="toggle-editor"]', menu: '[data-testid="menu-toggle-editor"]', button: "Näytä" };
const TERMINAL: Place = { address: "explain:Y08", card: "Y08", name: "Pääte", where: "Yläpalkissa", sel: '[data-testid="toggle-terminal"]', menu: '[data-testid="menu-toggle-terminal"]', button: "Näytä" };
const DELETE: Place = { address: "explain:T06", card: "T06", name: "Poista työtila…", where: "Työtilan sivulla", sel: '[data-testid="delete-workspace"]', view: "workspace", button: "Avaa sivu ja näytä" };

export type Question = { ask: string; match: RegExp; places: Place[]; /** Said before the place is shown, and what goes on growing after it. */ first: string; rest: string };
const Q = {
  arrow: {
    ask: "Mikä tuo nuolen kuva tuolla vasemmalla on?", match: /nuol|selain|vasemmalla/i, places: [BROWSER],
    first: "Se on **Oma selain**, palvelimella oleva selain, jota voimme käyttää molemmat.",
    rest: "Tarvitset sitä, kun pyydät minua hoitamaan jotain sivustolla, jolle vain sinä voit kirjautua. Kirjaudut itse, ja minä jatkan siitä. Bussiyhtiön varaussivu on hyvä esimerkki: siellä voisin tarkistaa, onko retken bussi jo vahvistettu.",
  },
  at: {
    ask: "Mikä tuo @-merkki kentän alla on?", match: /@/, places: [FILE],
    first: "Sillä liität viestiin tiedoston, joka on jo tässä työtilassa.",
    rest: "Voit esimerkiksi valita osallistujalistan ja pyytää minua laskemaan, montako kasvisruokaa tarvitaan.",
  },
  square: {
    ask: "Mikä se neliö ylhäällä on?", match: /neliö|ylhäällä/i, places: [EDITOR, TERMINAL],
    first: "Ylhäällä on kaksi neliön näköistä kuvaketta. **Editori** avaa tiedostot ja **Pääte** komentorivin.",
    rest: "Tarkoitit luultavasti editoria, jos halusit lukea muistutuksen itse.",
  },
  remove: {
    ask: "Mistä poistan työtilan?", match: /poist/i, places: [DELETE],
    first: "Työtilan omalta sivulta, painikkeesta **Poista työtila…**",
    rest: "Kansio menee roskakoriin, ja sieltä sen saa takaisin.",
  },
} satisfies Record<string, Question>;
export const QUESTIONS: Question[] = [Q.at, Q.arrow, Q.square, Q.remove];
export const UNKNOWN = "Tässä kokeilussa osaan vastata vain valmiisiin kysymyksiin nuolesta, neliöstä, @-merkistä ja työtilan poistamisesta.";
/** The question that waits in the field, ready to send. */
export const DRAFTS: Record<Moment, (phone: boolean) => string> = {
  one: (phone) => (phone ? Q.at : Q.arrow).ask,
  write: (phone) => (phone ? Q.at : Q.arrow).ask,
  two: () => Q.square.ask,
  page: () => Q.remove.ask,
  later: () => "",
  hover: () => "",
};

export type Said = { id: string; who: "you" | "agent"; text: string; tail?: string; time: string; places?: Place[] };
export const SAID: Said[] = [
  { id: "q1", who: "you", text: "Montako ilmoittautunutta retkelle on, ja mahtuvatko kaikki yhteen bussiin?", time: "10.02" },
  { id: "a1", who: "agent", text: "Ilmoittautuneita on **46**, ja bussissa on 49 paikkaa, joten kaikki mahtuvat.\n\n- Neljä pyysi kasvisruokaa.\n- Kaksi nousee kyytiin vasta huoltoasemalta.\n\nPäivitin osallistujalistan. Haluatko, että kirjoitan muistutuksen niille, jotka eivät ole vielä maksaneet?", time: "10.04" },
  { id: "q2", who: "you", text: "Kirjoita. Pidä se lyhyenä.", time: "10.06" },
  { id: "a2", who: "agent", text: "Muistutus on valmis tiedostossa `muistutus.md`. En ole lähettänyt sitä kenellekään.", time: "10.07" },
];
export const LATER: Said[] = [
  ...SAID,
  { id: "q3", who: "you", text: Q.arrow.ask, time: "10.12" },
  { id: "a3", who: "agent", text: Q.arrow.first, tail: Q.arrow.rest, time: "10.12", places: Q.arrow.places },
  { id: "q4", who: "you", text: "Hyvä. Monelta bussi lähtee?", time: "10.20" },
  { id: "a4", who: "agent", text: "Kello 8.30 seurantalon pihasta.", time: "10.20" },
];

export const CONVERSATIONS = [
  { id: "retki", title: "Kevätretken bussi", ws: "kevatretki", state: "waiting", age: 4 },
  { id: "kutsu", title: "Kutsu jäsenille", ws: "kevatretki", state: "waiting", age: 32 },
  { id: "laituri", title: "Laiturin puutavara", ws: "kesamokki", state: "working", age: 2 },
  { id: "kasvimaa", title: "Kasvimaan suunnitelma", ws: "kesamokki", state: "quiet", age: 1500 },
  { id: "budjetti", title: "Yhdistyksen budjetti", ws: "yhdistys", state: "quiet", age: 2900 },
] as const;
