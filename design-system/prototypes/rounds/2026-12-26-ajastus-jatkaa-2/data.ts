// Everything here is invented: the shop, the school, the customers, the sums.
// Round 1's bicycle workshop, later in time. The first weeks hold a price that
// changed (the note keeps the old one), a battery the note believes settled,
// and a spare key it lost altogether.
export type Dir = 1 | 2 | 3;
export const NAMES = ["Vaihtuu", "Ehdottaa", "Tiivistyy"];
export const LINES = [
  "",
  "Kun keskustelu täyttyy, aamun ajo alkaa uudessa ja vanha arkistoituu. Kukaan ei kysy.",
  "Agentti kertoo ajoissa ja näyttää, mitä tulisi mukaan. Sinä vaihdat. Jos et vastaa, se vaihtuu lopulta itse.",
  "Keskustelu pysyy. Vanhemmat aamut kootaan muistiinpanoon, jonka voit lukea ja korjata. (Suositus)",
];
export const WS = "Pyöräpaja";
export const PLAIN = "Aamukatsaus";
export const PROMPT = "Käy läpi sähköposti ja avoimet asiat. Kerro, mikä on uutta ja mikä odottaa minua. Älä lähetä mitään kysymättä.";

export type Q = { text: string; since: string; details: string; options: string[]; effects: string[]; replies: string[]; recommended?: number };
const letter = (price: string, more = ""): Q => ({ text: "Lähetänkö kevätkirjeen 212 asiakkaalle?", since: "su 3.1.", details: `Luonnoksessa huolto maksaa ${price}.${more} Kirje on tiedostossa kevatkirje.md.`, options: ["Lähetä", "Odota"], effects: ["Kirje lähtee heti.", "Kysyn uudelleen huomenna."], replies: ["Lähetin kevätkirjeen 212 asiakkaalle.", "Selvä, kirje odottaa."] });
export const QS: Record<string, Q> = {
  kirje: letter("37 €"),
  "kirje-ok": letter("42 €"),
  nouto: { text: "Haetaanko koulun pyörät yhdellä vai kahdella kyydillä?", since: "la 2.1.", details: "Koulun 49 pyörää tulevat huoltoon ma 11.1. Pakettiautoon mahtuu 26 pyörää.", options: ["Kahdella", "Yhdellä isommalla autolla"], effects: ["Varaan oman auton kahteen kyytiin.", "Kysyn isomman auton hinnan."], replies: ["Varasin auton kahteen kyytiin ma 11.1.", "Kysyn isomman auton hinnan tänään."], recommended: 0 },
  kuitit: { text: "Mikä summa kuuluu kolmeen epäselvään kuittiin?", since: "tänään", details: "Kuitit ovat tiedoston kuitit-2026.csv riveillä 41, 187 ja 263.", options: ["Katson ne itse", "Pyydä kopiot"], effects: ["Jätän rivit auki.", "Pyydän kopiot kaupoista."], replies: ["Selvä, rivit jäävät auki.", "Pyysin kopiot kolmesta kaupasta."] },
};

export type Item = {
  id: string;
  kind: "you" | "pi" | "run" | "moved" | "fold" | "notice" | "next" | "said" | "work" | "steps";
  text?: string;
  day?: string;
  time?: string;
  quote?: string;
  n?: number;
  /** A run whose report is folded under one line. */
  head?: string;
  /** Still in the agent's memory word for word after a compaction. */
  keep?: boolean;
  why?: string;
  note?: string;
  children?: Item[];
  unread?: number;
  to?: { label: string; conv: string };
  earlier?: { label: string; conv: string; unread?: number }[];
};
const D0 = Date.UTC(2026, 11, 14);
const WD = ["su", "ma", "ti", "ke", "to", "pe", "la"];
/** "4.1." → its weekday label and the run's number (14.12. was run 38). */
export function date(d: string) {
  const [day, month] = d.split(".").map(Number);
  const t = Date.UTC(month > 6 ? 2026 : 2027, month - 1, day);
  return { label: `${WD[new Date(t).getUTCDay()]} ${d}`, n: 38 + (t - D0) / 86_400_000 };
}
const run = (d: string): Item => ({ id: `run-${d}`, kind: "run", day: date(d).label, n: date(d).n });
const row = (d: string, head: string, text = `Huomenta. ${head}.`): Item => ({ ...run(d), head, text });
const pi = (id: string, d: string, text: string, time = "6.35"): Item => ({ id, kind: "pi", day: date(d).label, text, time });
const you = (id: string, d: string, text: string, time: string, quote?: string): Item => ({ id, kind: "you", day: date(d).label, text, time, quote });
const keep = (items: Item[]) => items.map((i) => ({ ...i, keep: true }));

/* ---------- What was said, by period ---------- */

const A: Item[] = [
  run("14.12."), pi("a1", "14.12.", "Huomenta. Yksi vahvistettava aika: Pohjolan pyörähuolto keskiviikkona klo 14."), you("a2", "14.12.", "Vahvista se.", "8.02"), pi("a3", "14.12.", "Vahvistin ajan.", "8.03"),
  row("15.12.", "Renkaat myöhässä, koulu pyysi tarjouksen"), row("16.12.", "Renkaat luvattu torstaiksi, kysymys lahjakortista"), row("17.12.", "Renkaat tulossa, kirjanpitäjä pyytää kuittia"),
  run("18.12."), pi("b1", "18.12.", "Huomenta. Koulun tarjous odottaa: 46 pyörää, 37 € pyörältä, yhteensä 1 702 €."), you("b2", "18.12.", "Lähetä. Kysy minulta aina ennen kuin lähetät mitään.", "9.14"), pi("b3", "18.12.", "Lähetin tarjouksen. Kysyn jatkossakin joka kerta.", "9.15"),
  row("19.12.", "Koulu haluaa mukaan kolme pyörää lisää"), row("20.12.", "Ei uutta"), row("21.12.", "Ketjuja on enää kolme"),
  run("22.12."), pi("c1", "22.12.", "Huomenta. Kanervan tavarapyörän akku ei lataudu. Hän kysyy, milloin pyörän saa takaisin."), you("c2", "22.12.", "Akun takuu päättyy 31.1. Älä lupaa korjausta ennen kuin valmistaja vastaa.", "8.40"), pi("c3", "22.12.", "Selvä. Kysyn valmistajalta enkä lupaa Kanervalle vielä mitään.", "8.41"),
  row("23.12.", "Joulun aukioloajat ovat sivuilla"), row("24.12.", "Ei uutta"), row("25.12.", "Ei uutta"), row("26.12.", "Ei uutta"), row("27.12.", "Ei uutta"),
  run("28.12."), pi("d1", "28.12.", "Huomenta. Tukku toimittaa renkaat ensi viikolla aamuisin ennen avaamista."), you("d2", "28.12.", "Vara-avain on nyt kahvila Rannassa. Kuljettaja saa sen sieltä.", "9.20"), pi("d3", "28.12.", "Selvä. Kerron sen kuljettajalle, jos hän kysyy.", "9.20"),
  row("29.12.", "Varaosakuitti löytyi ja on kirjanpitäjällä"),
  run("30.12."), pi("e1", "30.12.", "Huomenta. Kevätkirjeen luonnos on tiedostossa kevatkirje.md."), you("e2", "30.12.", "Huolto maksaa tammikuun alusta 42 €. Koululle pidetään 37 €. Uusi hinnasto on kuvassa hinnasto.jpg.", "10.05"), pi("e3", "30.12.", "Selvä. Käytän uutta hintaa kaikille muille kuin koululle.", "10.06"),
  row("31.12.", "Ei uutta"),
];
const A2 = keep([
  row("1.1.", "Ei uutta"),
  run("2.1."), pi("f1", "2.1.", "Huomenta. Ketjuja on neljä. Koulu kysyy, milloin pyörät haetaan."), you("f2", "2.1.", "Tilaa ketjuja aina, kun niitä on alle viisi. Ja muistuta minua perjantaina vakuutuksesta.", "9.31"), pi("f3", "2.1.", "Tilasin 12 ketjua. Muistutan vakuutuksesta pe 8.1. klo 9.", "9.32"),
]);
const LAST = "Huomenta. Kaksi asiaa odottaa sinua: kevätkirjeen lähetys ja koulun pyörien kyydit. Muuta uutta ei ole.";
const A3 = (offer: boolean) => keep([run("3.1."), pi("g1", "3.1.", offer ? `${LAST}\n\nTämä keskustelu alkaa olla täynnä. Ehdotan, että jatkamme uudessa. Listasin, mitä ottaisin mukaan.` : LAST)]);

const morning = (price: string, tail = "") => `Huomenta. Kaksi asiaa odottaa sinua.\n\n**Odottaa sinua**\n- **Kevätkirje** on valmis. Siinä huolto maksaa ${price}. Lähetänkö sen 212 asiakkaalle?\n- **Koulun pyörät** tulevat ma 11.1. Haetaanko ne yhdellä vai kahdella kyydillä?\n\n**Uutta tänään**\n- Viikonloppuna varattiin kolme huoltoaikaa.${tail}`;
const AGAIN = "\n\nKeskustelu täyttyy tänään. Jos et ehdi katsoa listaa, vaihdan huomisaamuna itse.";
const B0 = (price: string, tail?: string): Item[] => [run("4.1."), pi("h1", "4.1.", morning(price, tail))];
const FIXED: Item[] = [
  you("h2", "4.1.", "Korjasin muistiinpanoa:\n- Huolto maksaa 42 €. Koululle hinta on 37 €.\n- Kanervan akku on yhä kesken.\n- Vara-avain on kahvila Rannassa.", "8.10"),
  pi("h3", "4.1.", "Kiitos. Vaihdoin kevätkirjeeseen hinnaksi 42 €. Kysyn valmistajalta tänään Kanervan akusta, ja kuljettaja saa tiedon avaimesta.", "8.11"),
];
const B1: Item[] = [
  row("5.1.", "Renkaat tulivat, kuljettaja sai avaimen kahvilasta"), row("6.1.", "Ei uutta"), row("7.1.", "Koulun kyydit varattu"),
  row("8.1.", "Muistutin vakuutuksesta"),
];
const AWAY1: Item[] = [
  row("9.1.", "Kolme uutta huoltoaikaa"), row("10.1.", "Ei uutta"), row("11.1.", "Koulun 49 pyörää tulivat"), row("12.1.", "Kanerva kysyi akustaan"), row("13.1.", "Ei uutta"),
];
const AWAY2 = keep([
  row("14.1.", "Valmistaja vaihtaa Kanervan akun", "Huomenta. Valmistaja vastasi: Kanervan akku vaihdetaan takuuseen. Uusi akku tulee viikolla 6."), row("15.1.", "Ei uutta"), row("16.1.", "Koulun pyöristä 30 on valmiina"),
]);
const C: Item[] = [row("17.1.", "Ei uutta"), row("18.1.", "Koulun pyörät ovat valmiit"), row("19.1.", "Koulu haki pyörät"), row("20.1.", "Kaksi peruutusta"), row("21.1.", "Ei uutta")];
const BACK = "Huomenta. Olit poissa kaksi viikkoa. Kaksi asiaa odottaa sinua.\n\n**Odottaa sinua**\n- **Kevätkirje** odottaa yhä lupaasi.\n- **Kanervan akku** vaihdetaan takuuseen viikolla 6. Hän toivoo soittoa.\n\n**Hoitui sillä välin**\n- Koulun 49 pyörää huollettiin ja noudettiin 19.1.\n- Tukku toi renkaat.\n\nMuistutin vakuutuksesta pe 8.1. En näe, onko se uusittu.";
const BACK2 = BACK.replace("kaksi viikkoa", "neljä viikkoa").replace("vaihdetaan takuuseen viikolla 6. Hän toivoo soittoa.", "tuli 4.2. Kanerva kysyy, milloin pyörän saa.");
const C2: Item[] = [...keep([row("27.1.", "Ei uutta"), row("28.1.", "Tukun hinnat nousevat maaliskuussa"), row("29.1.", "Ei uutta")])];
const C1: Item[] = [row("22.1.", "Ei uutta"), row("23.1.", "Kaksi uutta huoltoaikaa"), row("24.1.", "Ei uutta"), row("25.1.", "Ei uutta"), row("26.1.", "Kirjanpitäjä kiitti kuiteista")];
const DD: Item[] = [row("30.1.", "Ei uutta"), row("31.1.", "Ei uutta"), row("1.2.", "Viisi uutta huoltoaikaa"), row("2.2.", "Ei uutta"), row("3.2.", "Ei uutta"), row("4.2.", "Kanervan uusi akku tuli"), row("5.2.", "Ei uutta")];
const D2: Item[] = [row("6.2.", "Kanerva sai pyöränsä"), row("9.2.", "Kevätkirje lähti"), ...keep([row("12.2.", "18 varausta kirjeen jälkeen"), row("13.2.", "Ei uutta")])];
const EE: Item[] = [row("14.2.", "Ei uutta"), row("20.2.", "Kesän renkaat tilattu"), row("28.2.", "Ei uutta"), row("1.3.", "Viisi uutta huoltoaikaa")];

/** The person's own matter in the assistant's conversation. */
const RENT: Item[] = [
  you("v1", "13.1.", "Mietitään kesän vuokrapyöriä. Mitä 12 pyörän hankinta maksaisi?", "13.02"),
  pi("v2", "13.1.", "Käytettyinä noin 4 200 €, uusina noin 7 800 €. Käytetyissä menee huoltoon arviolta 60 € pyörältä keväällä.", "13.04"),
  you("v3", "13.1.", "Otetaan käytetyt. Päivähinta voisi olla 25 €.", "13.10"),
  pi("v4", "13.1.", "Silloin hankinta on kuitattu 197 vuokrapäivällä, kun kevään huolto lasketaan mukaan.\n\n| Kuukausi | Vuokrapäiviä | Tulot |\n| --- | --- | --- |\n| Kesäkuu | 70 | 1 750 € |\n| Heinäkuu | 110 | 2 750 € |\n| Elokuu | 60 | 1 500 € |", "13.12"),
  you("v5", "13.1.", "Lapsille pitää olla neljä pienempää. Loput aikuisten pyöriä.", "13.55"),
  pi("v6", "13.1.", "Selvä: neljä lasten ja kahdeksan aikuisten pyörää. Lasten pyörät ovat noin 80 € halvempia, joten hankinta laskee 3 880 euroon.", "13.57"),
];
export const RENT_DRAFT = "Riittääkö 12 pyörää, jos juhannus on täynnä?";
export const RENT_ASK = you("v7", "13.1.", RENT_DRAFT, "14.20");
export const RENT_REPLY = pi("v8", "13.1.", "Aikuisten pyörät loppuvat juhannuksena kesken. Kahdeksan riittää neljälle pariskunnalle, ja viime kesänä kyselyjä oli enimmillään yksitoista. Kolme lisää maksaisi noin 1 050 €.", "14.23");
const WED: Item[] = [run("13.1."), pi("u1", "13.1.", "Huomenta. Uutta ei ole. Kanervan akusta ei ole vielä vastausta.")];
const THU = "Huomenta. Valmistaja vastasi: Kanervan akku vaihdetaan takuuseen. Uusi akku tulee viikolla 6.";

/* ---------- The note ---------- */

export type NoteLine = { id: string; text: string; day: string; src: string; mine?: boolean };
export type Note = { of: string; lines: NoteLine[]; left: { id: string; name: string; why: string; add: string; day: string; src: string }[]; kept: string[]; changes: string[] };
const nl = (id: string, text: string, day: string, src: string, mine = false): NoteLine => ({ id, text, day, src, mine });
const LEFT = [
  { id: "akku", name: "Kanervan tavarapyörän akku", why: "Arvelin hoidetuksi", add: "Kanervan tavarapyörän akku on kesken. Takuu päättyy 31.1. Korjausta ei luvata ennen valmistajan vastausta.", day: "22.12.", src: "c2" },
  { id: "lahja", name: "Lahjakortti huollon maksuna", why: "Hoidettu", add: "Lahjakortilla saa maksaa huollon.", day: "16.12.", src: "run-16.12." },
  { id: "joulu", name: "Joulun aukioloajat", why: "Mennyt", add: "Joulun aukioloajat olivat sivuilla.", day: "23.12.", src: "run-23.12." },
  { id: "rengas", name: "Renkaiden toimitus joulukuussa", why: "Hoidettu", add: "Tukun toimitus myöhästyi joulukuussa kaksi päivää.", day: "17.12.", src: "run-17.12." },
];
const PRICE_BAD = nl("hinta", "Huolto maksaa 37 € pyörältä.", "18.12.", "b1");
const PRICE_OK = nl("hinta", "Huolto maksaa 42 €. Koululle hinta on 37 €.", "30.12.", "e2", true);
const COMMON = [
  nl("koulu", "Koulun 49 pyörää tulevat huoltoon ma 11.1.", "19.12.", "run-19.12."),
  nl("lupa", "Aino haluaa päättää jokaisesta lähtevästä viestistä itse.", "18.12.", "b2"),
  nl("kirje", "Kevätkirjeen luonnos on tiedostossa kevatkirje.md.", "30.12.", "e1"),
  nl("ketju", "Ketjuja tilattiin 12 kpl.", "2.1.", "f2"),
];
const KEPT = ["2 avointa kysymystä", "Muistutus vakuutuksesta pe 8.1. klo 9", "Tiedostot ja kuvat, kuten hinnasto.jpg. Agentti avaa ne uudelleen, kun tarvitsee.", "Lupa tilata ketjuja ei siirry. Agentti kysyy uudelleen. Pysyvän luvan voi lisätä ajastuksen ohjeeseen."];
function note(fixed: boolean, of: string, kept = KEPT): Note {
  const [first, ...rest] = COMMON;
  // Direction 3 still remembers 2.1. word for word, so the note skips it.
  if (of === "14.–31.12.") rest.pop();
  return {
    of, kept, changes: [],
    lines: fixed
      ? [first, PRICE_OK, ...rest, nl("akku", LEFT[0].add, "22.12.", "c2", true), nl("avain", "Vara-avain on kahvila Rannassa. Kuljettaja saa sen sieltä.", "28.12.", "d2", true)]
      : [first, PRICE_BAD, ...rest],
    left: fixed ? LEFT.slice(1) : LEFT,
  };
}
/** Mid-January: the school's bicycles are in the shop, the battery is open. */
function mid(of: string, settled: boolean, rent = false): Note {
  const n = note(true, of, ["1 avoin kysymys", "Tiedostot ja kuvat"]);
  const words: Record<string, NoteLine> = {
    koulu: nl("koulu", "Koulun 49 pyörää ovat huollossa.", "11.1.", "run-11.1."),
    akku: settled ? nl("akku", "Kanervan akku vaihdetaan takuuseen. Uusi tulee viikolla 6.", "14.1.", "run-14.1.") : nl("akku", "Kanervan akku odottaa valmistajan vastausta. Takuu päättyy 31.1.", "22.12.", "c2", true),
  };
  n.lines = n.lines.filter((l) => l.id !== "ketju").map((l) => words[l.id] ?? l);
  n.left = [
    ...(rent ? [{ id: "vuokra", name: "Kesän vuokrapyörät", why: "Oma asiasi, jäi edelliseen", add: "Kesäksi hankitaan 12 käytettyä vuokrapyörää.", day: "13.1.", src: "v5" }] : []),
    { id: "vakuutus", name: "Vakuutuksen uusiminen", why: "Muistutettu", add: "Vakuutus piti uusia tammikuussa.", day: "8.1.", src: "run-8.1." },
    { id: "ketju", name: "Ketjujen tilaus", why: "Hoidettu", add: "Ketjuja tilattiin 12 kpl.", day: "2.1.", src: "f2" },
  ];
  return n;
}
/** Later notes keep the person's own lines and drop what is over. */
function later(of: string): Note {
  return {
    of, changes: [], kept: ["1 avoin kysymys", "Tiedostot ja kuvat"],
    lines: [PRICE_OK, COMMON[1], COMMON[2], nl("avain", "Vara-avain on kahvila Rannassa. Kuljettaja saa sen sieltä.", "28.12.", "d2", true)],
    left: [{ id: "koulu", name: "Koulun 49 pyörää", why: "Hoidettu", add: "Koulun 49 pyörää huollettiin tammikuussa.", day: "11.1.", src: "run-11.1." }, { id: "akku", name: "Kanervan akku", why: "Hoidettu", add: "Kanervan akku vaihdettiin takuuseen.", day: "14.1.", src: "run-14.1." }],
  };
}
export const RENT_NOTE: Note = {
  of: "ke 13.1.", changes: [], kept: ["Aamukatsauksen kysymykset jäivät aamukatsaukseen"], left: [{ id: "uudet", name: "Uusien pyörien hinta", why: "Valitsit käytetyt", add: "12 uutta pyörää maksaisi noin 7 800 €.", day: "13.1.", src: "v2" }],
  lines: [nl("r1", "Kesäksi hankitaan 12 käytettyä vuokrapyörää: neljä lasten ja kahdeksan aikuisten.", "13.1.", "v5"), nl("r2", "Hankinta maksaa noin 3 880 €. Päivähinta on 25 €.", "13.1.", "v6"), nl("r3", "Juhannuksena aikuisten pyöriä tarvittaisiin yksitoista.", "13.1.", "v8")],
};

/* ---------- The host at one moment ---------- */

export type Offer = "swap" | "swap-last" | "topic" | "weekly";
export type Conv = {
  id: string;
  title: string;
  items: Item[];
  qs: string[];
  archived?: boolean;
  unread?: string;
  draft?: string;
  offer?: Offer;
  worker?: string;
  look?: string;
  used: number;
};
export type World = { convs: Conv[]; notes: Record<string, Note>; path: string; day: string; panel?: string; search?: string; phone?: "list" };

export const MOMENTS = [
  { id: "aamu", label: "Se aamu", subs: [["aamu", "Aamu"], ["aamu-kesken", "Viesti ja työ kesken"], ["aamu-itse", "Et vastannut"]] },
  { id: "ennen", label: "Edellinen aamu", subs: [] },
  { id: "korjaus", label: "Korjaaminen", subs: [["korjaus", "Ennen"], ["korjaus-valmis", "Korjattu"]] },
  { id: "puhe", label: "Oma asia", subs: [["puhe", "Täyttyy nyt"], ["puhe-aamu", "Seuraava aamu"]] },
  { id: "iso", label: "Iso ajo", subs: [] },
  { id: "loma", label: "Poissa", subs: [["loma", "Kaksi viikkoa"], ["loma-kaksi", "Neljä viikkoa"]] },
  { id: "haku", label: "Vanha asia", subs: [["haku", "Haku"], ["haku-kysy", "Agentilta"], ["haku-ajastus", "Ajastuksen sivu"]] },
  { id: "puhelin", label: "Puhelin", subs: [["puhelin", "Aamu"], ["puhelin-muistio", "Korjaaminen"]] },
] as const;
export const ATS = MOMENTS.flatMap((m) => (m.subs.length ? m.subs.map((s) => s[0] as string) : [m.id as string]));
export const momentOf = (at: string) => MOMENTS.find((m) => m.id === at.split("-")[0]) ?? MOMENTS[0];
export const has = (dir: Dir, at: string) => at !== "aamu-itse" || dir === 2;

export function hint(dir: Dir, at: string): string {
  switch (at) {
    case "aamu": return ["", "Uusi keskustelu odottaa. Katso, mitä agentti muistaa edellisestä.", "Toinen ehdotus. Vaihda nyt tai katso ensin lista.", "Sama keskustelu. Rivi ajon alussa kertoo, mitä koottiin."][dir];
    case "aamu-kesken": return ["", "Luonnos ja käynnissä oleva työ siirtyivät mukana.", "Vaihda nyt: luonnos ja työ siirtyvät mukana.", "Luonnos ja työ pysyvät paikallaan."][dir];
    case "aamu-itse": return "Ehdotukseen ei vastattu kahteen aamuun, joten agentti vaihtoi itse.";
    case "ennen": return dir === 2 ? "Ensimmäinen ehdotus raportin lopussa." : "Mitään ei näy, koska mitään ei tarvitse tehdä.";
    case "korjaus": return "Kokeile: hinta on nyt 42 €, Kanervan akku jäi pois, vara-avain puuttuu kokonaan.";
    case "korjaus-valmis": return dir === 2 ? "Korjattu ennen vaihtoa." : "Agentti sai korjaukset ja muutti kevätkirjettä.";
    case "puhe": return "Lähetä kentässä oleva viesti.";
    case "puhe-aamu": return ["", "Oma asia jäi auki vanhaan. Listassa on kaksi keskustelua.", "Oma asia on omassa keskustelussaan.", "Oma asia ja aamun raportti ovat samassa keskustelussa."][dir];
    case "iso": return "Muisti täyttyi kesken ajon. Avaa ajon vaiheet.";
    case "loma": return "Vaihto tai tiivistys tapahtui 17.1. ilman sinua.";
    case "loma-kaksi": return "Se tapahtui kahdesti: 17.1. ja 30.1.";
    case "haku": return "Valitse osuma. Se on kolmen vaihdon tai tiivistyksen takaa.";
    case "haku-kysy": return "Agentti ei muistanut, joten se luki vanhan osan.";
    case "haku-ajastus": return "Kaikki aamut löytyvät ajastuksen sivulta.";
    default: return "";
  }
}

type Period = { id: string; span: string; items: Item[]; foldTo?: string; unread?: number; why?: string };
const dated = (span: string) => `${PLAIN} · ${span}`;
const day = (i: Item) => i.day ?? "";

/** The same weeks as one conversation per period, or as one with a fold. */
export function weave(dir: Dir, periods: Period[], extra: Partial<Conv>, steps?: (conv: Item[]) => Item[]): Conv[] {
  const last = periods.length - 1;
  if (dir === 3) {
    const before = periods.slice(0, last).flatMap((p, i) => (i === last - 1 ? p.items : p.items.map((x) => ({ ...x, keep: false }))));
    const old = before.filter((i) => !i.keep);
    const near = before.filter((i) => i.keep);
    const [head, ...rest] = periods[last].items;
    const end = old.at(-1)?.day?.split(" ")[1] ?? "";
    const span = end.endsWith(".12.") ? `14.–${end}` : `14.12.–${end}`;
    const fold: Item[] = old.length ? [{ id: "fold", kind: "fold", text: span, children: old, note: "nyt", unread: periods[last - 1]?.unread }] : [];
    const items = last ? [...fold, ...near, head, ...(old.length ? [{ id: "notice", kind: "notice", note: "nyt", day: day(head), text: span, why: near.length ? "near" : undefined } as Item] : []), ...rest] : periods[0].items;
    return [{ id: "aamu", title: PLAIN, qs: [], used: 45, items: steps ? steps(items) : items, ...extra }];
  }
  return periods.map((p, i): Conv => {
    const open = i === last;
    const [head, ...rest] = p.items;
    const earlier = periods.slice(0, i).reverse().map((e) => ({ label: e.span, conv: e.id, unread: e.unread }));
    const moved: Item[] = i ? [{ id: `moved-${p.id}`, kind: "moved", note: open ? "nyt" : undefined, why: p.why, earlier, day: day(head) }] : [];
    const items = [head, ...moved, ...rest];
    const next = periods[i + 1];
    return open
      ? { id: p.id, title: PLAIN, qs: [], used: i ? 39 : 96, items: steps ? steps(items) : items, ...extra }
      : { id: p.id, title: dated(p.span), archived: true, qs: [], used: 98, items: [...items, { id: `next-${p.id}`, kind: "next", to: { label: open ? "" : next.id === periods[last].id ? PLAIN : dated(next.span), conv: next.id } }] };
  }).reverse();
}
const pA = (offer = false): Period => ({ id: "v1", span: "14.12.–3.1.", items: [...A, ...A2, ...A3(offer)] });
const DONE_QS = ["kirje-ok"];

export function world(dir: Dir, at0: string): World {
  const at = has(dir, at0) ? at0 : "aamu";
  const [moment, sub] = at.split("-");
  const qs = ["kirje", "nouto"];
  const base = (convs: Conv[], day: string, n: Note, more: Partial<World> = {}): World => ({ convs, notes: { nyt: n }, day, path: `/c/${convs.find((c) => !c.archived)?.id}`, ...more });
  const n1 = note(false, "14.12.–3.1.");
  if (moment === "ennen") return base([{ id: "v1", title: PLAIN, qs: [...qs.map((q) => (q === "kirje" ? "kirje-ok" : q))], used: 94, items: pA(dir === 2).items, offer: dir === 2 ? "swap" : undefined, look: "run-3.1." }], "su 3.1.", n1);

  const kesken = sub === "kesken" ? { draft: "Kysy koululta vielä, saako pyörät noutaa jo", worker: "Verkkosivun kuvien pienennys" } : {};
  if (moment === "aamu" || moment === "korjaus" || moment === "puhelin") {
    const fixed = sub === "valmis";
    const panel = moment === "korjaus" || sub === "muistio" ? "nyt" : undefined;
    // Direction 2 asks while the old conversation still remembers everything.
    if (dir === 2 && sub !== "itse")
      return base([{ id: "v1", title: PLAIN, qs: ["kirje-ok", "nouto"], used: 99, items: [...pA(true).items, ...B0("42 €", AGAIN)], offer: "swap-last", look: "run-4.1.", ...kesken }], "ma 4.1.", note(fixed, "14.12.–4.1."), { panel });
    if (dir === 2) {
      const items = [run("5.1."), pi("h9", "5.1.", morning("37 €").replace("Viikonloppuna varattiin kolme huoltoaikaa.", "Renkaat tulevat tänään."))];
      const first = { ...pA(true), span: "14.12.–4.1." };
      first.items = [...first.items, ...B0("42 €", AGAIN)];
      return base(weave(2, [first, { id: "aamu", span: "", items, why: "Ehdotin vaihtoa su 3.1. ja ma 4.1. Vastausta ei tullut, ja keskustelu täyttyi." }], { qs, look: "run-5.1." }), "ti 5.1.", note(false, "14.12.–4.1."));
    }
    return base(weave(dir, [pA(), { id: "aamu", span: "", items: [...B0("37 €"), ...(fixed ? FIXED : [])], why: "Edellinen tuli täyteen." }], { qs: fixed ? ["kirje-ok", "nouto"] : qs, look: "run-4.1.", ...kesken }), "ma 4.1.", note(fixed, dir === 3 ? "14.–31.12." : "14.12.–3.1."), { panel });
  }

  const n2 = note(true, dir === 3 ? "14.–31.12." : "14.12.–3.1.", ["1 avoin kysymys", "Tiedostot ja kuvat"]);
  if (moment === "puhe") {
    const upto: Item[] = [...B0("42 €"), ...B1, ...AWAY1.slice(0, 4), ...WED, ...RENT];
    if (!sub) return base(weave(dir, [pA(), { id: "aamu", span: "", items: upto, why: "Edellinen tuli täyteen." }], { qs: DONE_QS, draft: RENT_DRAFT, used: 97 }), "ke 13.1. klo 14.20", n2);
    const talk = [...upto, RENT_ASK, RENT_REPLY];
    const thu = [run("14.1."), pi("w1", "14.1.", THU)];
    if (dir === 1) {
      const convs = weave(1, [pA(), { id: "v2", span: "4.–13.1.", items: talk }, { id: "aamu", span: "", items: thu, why: "Edellinen tuli täyteen. Se jäi auki, koska puhuit siinä eilen vuokrapyöristä." }], { qs: DONE_QS, look: "run-14.1." });
      convs[1] = { ...convs[1], archived: false, items: [...convs[1].items.slice(0, -1), { id: "stay", kind: "said", text: "Aamukatsaus jatkuu uudessa keskustelussa. Tämä jäi auki, jotta voit jatkaa vuokrapyöristä.", to: { label: "Avaa aamukatsaus", conv: "aamu" } }] };
      return base(convs, "to 14.1.", mid("4.–13.1.", false, true));
    }
    if (dir === 2) {
      const convs = weave(2, [pA(), { id: "aamu", span: "", items: [...talk, { id: "split", kind: "said", text: "Jatkoit vuokrapyöristä omassa keskustelussa.", to: { label: "Avaa Kesän vuokrapyörät", conv: "vuokra" } }, ...thu], why: "Vaihdoit ma 4.1." }], { qs: DONE_QS, look: "run-14.1." });
      convs.push(rentConv());
      const w = base(convs, "to 14.1.", n2);
      w.notes.vuokra = RENT_NOTE;
      return w;
    }
    return base([squeezeNow({ ...weave(3, [pA(), { id: "aamu", span: "", items: upto }], { qs: DONE_QS })[0] }, [RENT_ASK, RENT_REPLY, ...thu], "run-14.1.")], "to 14.1.", mid("14.12.–12.1.", false));
  }
  if (moment === "iso") {
    const report = "Huomenta. Kävin läpi vuoden 312 kuittia ja sähköpostin. Ajo kesti 47 minuuttia.\n\n**Odottaa sinua**\n- Kolmesta kuitista en saa summasta selvää.\n\n**Valmista**\n- Kaikki 312 kuittia ovat tiedostossa kuitit-2026.csv.\n\nMuistini täyttyi kerran kesken ajon. Jatkoin kuitista 181. Jokainen kuitti on taulukossa kerran, enkä lähettänyt mitään.";
    const items: Item[] = [run("1.2."), { id: "steps", kind: "steps", text: "312 kuittia, 47 min" }, pi("x1", "1.2.", report, "7.17")];
    const earlier = [pA(), { id: "v2", span: "4.–16.1.", items: [...B0("42 €"), ...B1, ...AWAY1, ...AWAY2] }, { id: "v3", span: "17.–31.1.", items: [...C, ...C1, ...C2, ...DD.slice(0, 2)].map((i) => ({ ...i, keep: false })) }];
    // Direction 2 changed two days ago; the big run finds room only by asking for smaller ones.
    if (dir === 2) return base(weave(2, [earlier[0], earlier[1], { id: "aamu", span: "", items: [...C, ...C1, ...C2, ...DD.slice(0, 2), ...items], why: "Vaihdoit su 17.1." }], { qs: ["kuitit"], look: "run-1.2.", offer: "weekly" }), "ma 1.2.", later("4.–16.1."));
    return base(weave(dir, [...earlier, { id: "aamu", span: "", items, why: "Tämä ajo tarvitsi tilaa." }], { qs: ["kuitit"], look: "run-1.2." }), "ma 1.2.", later(dir === 3 ? "14.12.–31.1." : "17.–31.1."));
  }
  const jan = (end: Item[]): Period[] => [
    pA(),
    { id: "v2", span: "4.–16.1.", unread: 8, items: [...B0("42 €"), ...FIXED, ...B1, ...AWAY1, ...AWAY2] },
    { id: "v3", span: "17.–29.1.", unread: 13, items: end },
  ];
  const self = (d: string) => (dir === 2 ? `Ehdotin vaihtoa kahtena aamuna. Et ollut paikalla, joten vaihdoin itse ${d}` : `Edellinen tuli täyteen ${d}`);
  if (moment === "loma") {
    if (sub) {
      const p = [...jan([...C, ...C1, ...C2]), { id: "aamu", span: "", items: [...DD, run("6.2."), pi("y2", "6.2.", BACK2)], why: self("la 30.1.") }];
      if (dir === 3) p[2].unread = 18;
      return base(weave(dir, p, { qs: DONE_QS, unread: dir === 3 ? "fold" : "run-30.1.", look: dir === 3 ? "fold" : "run-30.1." }), "la 6.2.", later(dir === 3 ? "14.12.–26.1." : "17.–29.1."));
    }
    const p = [...jan([]).slice(0, 2), { id: "aamu", span: "", items: [...C, run("22.1."), pi("y1", "22.1.", BACK)], why: self("su 17.1.") }];
    if (dir === 3) p[1].unread = 5;
    return base(weave(dir, p, { qs: DONE_QS, unread: dir === 3 ? "fold" : "run-17.1.", look: dir === 3 ? "fold" : "run-17.1." }), "pe 22.1.", mid(dir === 3 ? "14.12.–13.1." : "4.–16.1.", dir !== 3));
  }
  // An old matter, three changes back.
  const tail: Item[] = [...EE, run("2.3."), pi("z1", "2.3.", "Huomenta. Uutta ei ole.")];
  if (sub === "kysy") tail.push(you("z2", "2.3.", "Mitä valmistaja vastasi Kanervan akusta?", "10.12"), { ...pi("z3", "2.3.", "En muistanut tätä, joten luin keskustelun vanhempaa osaa. Valmistaja vastasi to 14.1.: akku vaihdetaan takuuseen. Uusi akku tuli 4.2.", "10.13"), to: { label: "to 14.1.", conv: "run-14.1." } });
  const p = [...jan([...C, ...C1, ...C2]).map((x) => ({ ...x, unread: undefined })), { id: "v4", span: "30.1.–13.2.", items: [...DD, ...D2] }, { id: "aamu", span: "", items: tail, why: dir === 2 ? "Vaihdoit su 14.2." : "Edellinen tuli täyteen." }];
  return base(weave(dir, p, { qs: [], look: sub === "kysy" ? "z2" : undefined }), "ti 2.3.", later(dir === 3 ? "14.12.–9.2." : "30.1.–13.2."), sub === "ajastus" ? { path: "/schedules" } : sub ? {} : { search: "takuu" });
}

export function rentConv(): Conv {
  return { id: "vuokra", title: "Kesän vuokrapyörät", qs: [], used: 38, items: [{ id: "moved-r", kind: "moved", note: "vuokra", why: "Vuokrapyörät ovat nyt omassa keskustelussaan.", earlier: [{ label: "ke 13.1.", conv: "aamu" }], day: "ke 13.1." }, { id: "r-pi", kind: "pi", text: "Jatketaan tästä. Seuraavaksi voisi päättää, hankitaanko juhannusta varten kolme aikuisten pyörää lisää.", time: "14.24" }] };
}
/** Direction 3 in the middle of the person's work: the mornings go into the
 * note, the matter under discussion stays word for word. */
export function squeezeNow(c: Conv, add: Item[], look?: string): Conv {
  const cut = c.items.findIndex((i) => i.id === "run-13.1.");
  const fold = c.items[0];
  const older = c.items.slice(1, cut).filter((i) => i.kind !== "notice");
  return { ...c, draft: "", used: 52, look: look ?? c.look, items: [{ ...fold, text: "14.12.–12.1.", children: [...(fold.children ?? []), ...older] }, ...c.items.slice(cut), { id: "notice-2", kind: "notice", note: "nyt", text: "puhe" }, ...add] };
}

export const STEPS = [
  ["6.30", "Luki sähköpostin"], ["6.38", "Kirjasi kuitit 1–180 tiedostoon kuitit-2026.csv"],
  ["6.59", "Muisti täyttyi. Alkuosa koottiin muistiinpanoon."], ["7.00", "Tarkisti taulukosta, mihin jäi, ja jatkoi kuitista 181"], ["7.16", "312 kuittia valmiina, ei yhtään kahdesti"],
];

export function find(w: World, q: string, older = false) {
  const words = q.toLowerCase().split(/\s+/).filter((x) => x.length > 2).map((x) => (x.length > 6 ? x.slice(0, -2) : x));
  if (!words.length) return [];
  return w.convs.flatMap((c) => c.items.flatMap((i) => (i.kind === "fold" ? (i.children ?? []) : older && !c.archived && c.items.some((x) => x.kind === "fold" || x.kind === "moved") ? [] : [i])).filter((i) => ["you", "pi", "run"].includes(i.kind) && i.text && words.every((x) => i.text!.toLowerCase().includes(x))).map((item) => ({ conv: c, item })));
}
