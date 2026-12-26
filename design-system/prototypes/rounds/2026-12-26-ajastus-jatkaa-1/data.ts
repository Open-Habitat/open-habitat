// Everything here is invented: the shop, the school, the people and the sums.
// The assistant's four mornings hold one matter that settles itself (tyres),
// one that stays open and changes (the school's quote) and one new each day.
export type Dir = 0 | 1 | 2 | 3; // 0 is today's product
export const NAMES = ["Jatkaa", "Siirtyy", "Pysyvä"];
export const LINES = [
  "Nyt: jokainen aamu on oma keskustelunsa. Samat kysymykset toistuvat neljässä paikassa.",
  "Sama pysyy avoin keskustelu. Aamun ajo jatkaa siinä, kunnes arkistoit sen tai se kasvaa pitkäksi. (Suositus)",
  "Samana pysyvät avoimet asiat. Joka aamu alkaa uusi keskustelu, joka ottaa ne mukaansa ja arkistoi edellisen.",
  "Sama pysyy paikka. Keskustelu ei lopu koskaan, ja sen vanhempi osa tiivistetään.",
];
export const WS = "Pyöräpaja";
export const PROMPT = "Käy läpi sähköposti ja avoimet asiat. Kerro, mikä on uutta ja mikä odottaa minua. Älä lähetä mitään kysymättä.";

export type Q = { id: string; text: string; since: string; details: string; options: string[]; effects: string[]; recommended?: number; replies: string[] };
const q = (id: string, text: string, since: string, details: string, options: string[], effects: string[], replies: string[], recommended?: number): Q => ({ id, text, since, details, options, effects, replies, recommended });
export const QS: Record<string, Q> = Object.fromEntries([
  q("tarjous-ti", "Lähetänkö koululle tarjouksen 40 pyörän huollosta, 1 480 €?", "ti 15.12.", "Koulu pyysi tarjousta kevään huollosta. Hinta on 37 € pyörältä.", ["Lähetä tarjous", "Odota"], ["Koulu saa tarjouksen heti.", "Kysyn uudelleen huomenna."], ["Lähetin 40 pyörän tarjouksen koululle.", "Selvä, en lähetä vielä mitään."], 0),
  q("tarjous", "Lähetänkö koululle tarjouksen 46 pyörän huollosta, 1 702 €?", "ti 15.12., päivitetty tänään", "Tiistaina pyöriä oli 40 ja hinta 1 480 €. Koulu korjasi määrän eilen illalla. Hinta on edelleen 37 € pyörältä. Koulu toivoo vastausta tänään klo 16 mennessä.", ["Lähetä tarjous", "Odota"], ["Koulu saa tarjouksen heti.", "Määräaika menee tänään umpeen."], ["Lähetin 46 pyörän tarjouksen koululle.", "Selvä, en lähetä vielä mitään. Koulun määräaika on tänään klo 16."], 0),
  q("lahjakortti", "Saako lahjakortilla maksaa huollon?", "ke 16.12.", "Asiakas kysyi tätä keskiviikkona. Kortissa lukee vain ”Pyöräpaja, 50 €”.", ["Saa", "Vain tuotteet"], ["Vastaan asiakkaalle ja tarjoan aikaa.", "Vastaan, että kortti käy myymälässä."], ["Vastasin asiakkaalle, että kortti käy huoltoon.", "Vastasin asiakkaalle, että kortti käy tuotteisiin."], 0),
  q("kuitti", "Mistä löytyy marraskuun varaosakuitti, 86,40 €?", "to 17.12.", "Kirjanpitäjä tarvitsee sen vuodenvaihteeseen mennessä. Sähköpostissa kuittia ei ole.", ["Tuon sen itse", "Pyydä tukusta kopio"], ["Muistutan 28.12., jos kuittia ei näy.", "Lähetän tukulle pyynnön."], ["Selvä. Muistutan 28.12., jos kuittia ei näy.", "Pyysin tukulta kopion kuitista."], 1),
  q("lisapyorat", "Lähetänkö koululle uuden tarjouksen 49 pyörästä, 1 813 €?", "tänään", "Koulu hyväksyi hinnan ja haluaa mukaan kolme pyörää lisää. Eilen annoit luvan 46 pyörän tarjoukseen, joten uusi tarjous tarvitsee oman lupansa.", ["Lähetä uusi tarjous", "Odota"], ["Koulu saa 49 pyörän tarjouksen.", "46 pyörän tarjous jää voimaan."], ["Lähetin 49 pyörän tarjouksen koululle.", "Selvä. 46 pyörän tarjous on yhä voimassa."], 0),
  q("ketjut", "Tilaanko tammikuun ketjut, 12 kpl, 214 €?", "tänään", "Hyllyssä on kolme ketjua. Tukku toimittaa ennen loppiaista, jos tilaus lähtee tänään.", ["Tilaa", "Älä tilaa"], ["Tilaus lähtee tänään.", "Kysyn uudelleen tammikuussa."], ["Tilasin 12 ketjua tukusta.", "Selvä, en tilaa ketjuja nyt."], 0),
].map((x) => [x.id, x]));

export type Item = {
  id: string;
  kind: "you" | "pi" | "clock" | "run" | "carry" | "squeeze" | "next" | "said" | "work";
  text?: string;
  time?: string;
  quote?: string;
  /** Run line: its day, and whether its report is folded under it. */
  day?: string;
  n?: number;
  head?: string;
  prev?: { label: string; to: string };
  waits?: boolean;
};
const run = (n: number, day: string, extra: Partial<Item> = {}): Item => ({ id: `run-${n}`, kind: "run", n, day, ...extra });
const pi = (id: string, text: string, time: string): Item => ({ id, kind: "pi", text, time });
const you = (id: string, text: string, time: string, quote?: string): Item => ({ id, kind: "you", text, time, quote });

export const TI = "Huomenta.\n\n**Odottaa sinua**\n- Koulu pyysi tarjousta 40 pyörän huollosta. Laskin hinnaksi 1 480 €.\n\n**Uutta**\n- Renkaiden toimitus myöhästyy. Tukku ei vielä kerro uutta päivää.";
export const KE = "Huomenta.\n\n**Odottaa sinua**\n- Koulun tarjous, 40 pyörää ja 1 480 €, on yhä lähettämättä.\n- Asiakas kysyy, saako lahjakortilla maksaa huollon.\n\n**Tiedoksi**\n- Tukku lupaa renkaat torstaiksi.";
export const TO = "Huomenta.\n\n**Odottaa sinua**\n- Koulu kysyi tarjouksen perään ja toivoo sitä perjantaiksi.\n- Lahjakorttia koskeva kysymys on vastaamatta.\n- Kirjanpitäjä pyytää marraskuun varaosakuittia.\n\n**Tiedoksi**\n- Renkaat ovat tulossa tänään noutopisteeseen.";
export const PE = "Huomenta. Kolme asiaa odottaa sinua, ja koulun tarjouksella on kiire.\n\n**Odottaa sinua**\n- **Koulun tarjous:** pyöriä onkin 46, joten päivitin tiistaisen kysymyksen. Koulu toivoo vastausta tänään klo 16 mennessä.\n- **Lahjakortti:** saako sillä maksaa huollon?\n- **Varaosakuitti:** kirjanpitäjä tarvitsee sen vuodenvaihteeseen mennessä.\n\n**Hoitui itsestään**\n- Renkaat tulivat eilen noutopisteeseen.\n\n**Uutta tänään**\n- Maanantain klo 10 asiakas perui aikansa.";
export const LA = "Huomenta. Yksi uusi asia ja yksi vanha odottaa sinua.\n\n**Odottaa sinua**\n- **Koulu** hyväksyi hinnan ja haluaa mukaan kolme pyörää lisää. Eilinen lupasi koski 46 pyörän tarjousta, joten kysyn uudesta erikseen.\n- **Varaosakuitti** puuttuu yhä.\n\n**Hoidettu**\n- Lahjakortin saaja varasi huollon tiistaille.";
export const SU = "Huomenta. Uutta ei ole. Varaosakuitti puuttuu yhä.";
export const MA = "Huomenta. Kaksi asiaa odottaa sinua.\n\n**Odottaa sinua**\n- **Ketjut:** hyllyssä on enää kolme. Tukku toimittaa ennen loppiaista, jos tilaus lähtee tänään.\n- **Varaosakuitti** puuttuu yhä.\n\n**Tiedoksi**\n- Koulun 49 pyörää tulevat huoltoon 11.1.";

const HEAD = { ti: "Renkaat myöhässä, koulu pyysi tarjouksen", ke: "Renkaat luvattu torstaiksi, kysymys lahjakortista", to: "Renkaat tulossa, kirjanpitäjä pyytää kuittia" };
const monday = [run(38, "ma 14.12. klo 6.30"), pi("ma14", "Huomenta. Yksi vahvistettava aika: Pohjolan pyörähuolto keskiviikkona klo 14.", "6.34"), you("ma14y", "Vahvista se.", "8.02"), pi("ma14k", "Vahvistin ajan.", "8.03")];
const away = [run(39, "ti 15.12. klo 6.30", { head: HEAD.ti, text: TI }), run(40, "ke 16.12. klo 6.30", { head: HEAD.ke, text: KE }), run(41, "to 17.12. klo 6.30", { head: HEAD.to, text: TO })];
const friday = [run(42, "pe 18.12. klo 6.30"), pi("pe", PE, "6.36")];
const answered = [
  you("peq1", "Lähetä tarjous", "9.14", QS.tarjous.text), pi("pea1", QS.tarjous.replies[0], "9.15"),
  you("peq2", "Saa", "9.15", QS.lahjakortti.text), pi("pea2", QS.lahjakortti.replies[0], "9.16"),
];
const saturday = [run(43, "la 19.12. klo 6.30"), pi("la", LA, "6.35")];
const satAnswer = [you("laq", "Lähetä uusi tarjous", "9.02", QS.lisapyorat.text), pi("laa", QS.lisapyorat.replies[0], "9.03")];
const sunday = [run(44, "su 20.12. klo 6.30"), pi("su", SU, "6.32")];
const next = [run(45, "ma 21.12. klo 6.30"), pi("ma", MA, "6.36")];

export type Conv = {
  id: string;
  title: string;
  items: Item[];
  qs: string[];
  archived?: boolean;
  /** First entry not seen before this visit, and how many there are. */
  unread?: string;
  working?: boolean;
  foot?: "busy" | "moved" | "offer";
  draft?: string;
  memory?: string;
  /** Where the page opens: an entry's id; the end when absent. */
  look?: string;
};
export type World = { convs: Conv[]; path: string; date: string };
export const MOMENTS = [
  { id: "paluu", label: "Paluu neljän päivän jälkeen", subs: [] },
  { id: "aamu", label: "Tavallinen aamu", subs: [] },
  { id: "vaihto", label: "Vaihto", subs: [["vaihto", "Uusi"], ["vaihto-vanha", "Vanha"]] },
  { id: "asetus", label: "Asettaminen", subs: [["asetus", "Ajastuksen sivu"], ["asetus-pyynto", "Pyytämällä"], ["asetus-ehdotus", "Ehdotus"]] },
  { id: "kirjoitus", label: "Viesti kesken", subs: [["kirjoitus", "Ennen"], ["kirjoitus-ajo", "Ajo alkaa"], ["kirjoitus-valmis", "Ajo valmis"]] },
  { id: "puhelin", label: "Puhelin", subs: [["puhelin", "Keskustelu"], ["puhelin-lista", "Lista"]] },
] as const;
export const ATS = MOMENTS.flatMap((m) => (m.subs.length ? m.subs.map((s) => s[0] as string) : [m.id as string]));
export const momentOf = (at: string) => MOMENTS.find((m) => m.id === at.split("-")[0]) ?? MOMENTS[0];

const PLAIN = "Aamukatsaus";
const dated = (d: string) => `${PLAIN} · ${d}`;
const clock: Item = { id: "clock", kind: "clock", text: PROMPT, time: "6.30" };
const carry = (id: string, day: string, to: string, text: string, why?: string): Item => ({ id, kind: "carry", day, text, prev: { label: day, to }, head: why });
const DRAFT = "Kysy koululta vielä, saako pyörät noutaa jo tammikuun ensimmäisellä viikolla";

function today(offer: boolean): World {
  const conv = (id: string, day: string, n: number, text: string, time: string, qs: string[], prev?: { label: string; to: string }): Conv => ({
    id, title: dated(day), qs, items: [run(n, `${day} klo 6.30`, { prev }), clock, pi(`${id}-r`, text, time)],
  });
  const list = [
    conv("pe", "pe 18.12.", 42, PE, "6.36", ["tarjous", "lahjakortti", "kuitti"], { label: "to 17.12.", to: "to" }),
    conv("to", "to 17.12.", 41, TO, "6.35", ["tarjous-ti", "lahjakortti", "kuitti"], { label: "ke 16.12.", to: "ke" }),
    conv("ke", "ke 16.12.", 40, KE, "6.34", ["tarjous-ti", "lahjakortti"], { label: "ti 15.12.", to: "ti" }),
    conv("ti", "ti 15.12.", 39, TI, "6.33", ["tarjous-ti"]),
  ];
  if (offer) list[0].foot = "offer";
  return { convs: list, path: "/c/pe", date: "pe 18.12." };
}

const NOTE_FRI = "- Koulun tarjous on lähettämättä. Pyöriä on nyt 46, hinta 37 € pyörältä.\n- Lahjakortti ja varaosakuitti odottavat vastausta.\n- Renkaat ovat noutopisteessä. Asia on valmis.";
const NOTE_SAT = "- Annoit eilen luvan 46 pyörän tarjoukseen. Se on lähetetty.\n- Lahjakortti käy huoltoon. Asiakkaalle on vastattu.\n- Varaosakuitti puuttuu yhä.";
const NOTE_MON = "- Koulun 49 pyörän tarjous on lähetetty ja hyväksytty. Pyörät tulevat 11.1.\n- Lahjakortti käy huoltoon.\n- Varaosakuitti puuttuu yhä.\n- Aino haluaa päättää jokaisesta lähetettävästä viestistä itse.";
const squeeze: Item = { id: "squeeze", kind: "squeeze", day: "ma 21.12. klo 6.30", text: NOTE_MON };
const oldSqueeze: Item = { id: "squeeze0", kind: "squeeze", day: "su 13.12. klo 6.30", text: "- Tukku toimittaa tilaukset tiistaisin ja torstaisin.\n- Huollon hinta on 37 € pyörältä.\n- Aino haluaa päättää jokaisesta lähetettävästä viestistä itse." };

/** The whole host at one moment of one direction. */
export function world(dir: Dir, at: string): World {
  if (at === "asetus-ehdotus") return today(true);
  if (dir === 0) return today(false);
  const [moment, sub] = at.split("-");
  const stay = dir !== 2;
  const lead = dir === 3 ? [oldSqueeze] : [];
  const memory = dir === 3 ? (moment === "vaihto" ? "ma 21.12." : "ma 14.12.") : undefined;
  const one = (items: Item[], qs: string[], extra: Partial<Conv> = {}): Conv => ({ id: "aamu", title: PLAIN, items: [...lead, ...items], qs, memory, ...extra });
  const old = (id: string, day: string, items: Item[], to: string, toDay: string): Conv => ({ id, title: dated(day), archived: true, qs: [], items: [...items, { id: `${id}-next`, kind: "next", prev: { label: dated(toDay), to } }] });
  const chain = (upTo: "pe" | "la" | "ma"): Conv[] => {
    const early = [
      old("to", "to 17.12.", [run(41, "to 17.12. klo 6.30"), pi("to-r", TO, "6.35")], "pe", "pe 18.12."),
      old("ke", "ke 16.12.", [run(40, "ke 16.12. klo 6.30"), pi("ke-r", KE, "6.34")], "to", "to 17.12."),
      old("ti", "ti 15.12.", [run(39, "ti 15.12. klo 6.30"), pi("ti-r", TI, "6.33")], "ke", "ke 16.12."),
    ];
    const fri = [run(42, "pe 18.12. klo 6.30"), carry("pe-c", "to 17.12.", "to", NOTE_FRI), pi("pe", PE, "6.36")];
    if (upTo === "pe") return [{ id: "pe", title: dated("pe 18.12."), items: fri, qs: ["tarjous", "lahjakortti", "kuitti"], look: "run-42" }, ...early];
    const friOld = old("pe", "pe 18.12.", [...fri, ...answered], "la", "la 19.12.");
    const sat = [run(43, "la 19.12. klo 6.30"), carry("la-c", "pe 18.12.", "pe", NOTE_SAT), pi("la", LA, "6.35")];
    if (upTo === "la") return [{ id: "la", title: dated("la 19.12."), items: sat, qs: ["lisapyorat", "kuitti"], look: "run-43" }, friOld, ...early];
    return [
      { id: "ma", title: dated("ma 21.12."), items: [run(45, "ma 21.12. klo 6.30"), carry("ma-c", "su 20.12.", "su", NOTE_MON), pi("ma", MA, "6.36")], qs: ["ketjut", "kuitti"], look: "run-45" },
      old("su", "su 20.12.", [run(44, "su 20.12. klo 6.30"), carry("su-c", "la 19.12.", "la", NOTE_SAT), pi("su", SU, "6.32")], "ma", "ma 21.12."),
      old("la", "la 19.12.", [...sat, ...satAnswer], "su", "su 20.12."),
      friOld, ...early,
    ];
  };

  if (moment === "aamu") {
    if (!stay) return { convs: chain("la"), path: "/c/la", date: "la 19.12." };
    return { convs: [one([...monday, ...away, ...friday, ...answered, ...saturday], ["lisapyorat", "kuitti"], { look: "run-43", unread: "run-43" })], path: "/c/aamu", date: "la 19.12." };
  }
  if (moment === "vaihto") {
    if (dir === 2) return { convs: chain("ma"), path: sub ? "/c/su" : "/c/ma", date: "ma 21.12." };
    const past = [...monday, ...away, ...friday, ...answered, ...saturday, ...satAnswer, ...sunday];
    if (dir === 3) return { convs: [one([...past, squeeze, ...next], ["ketjut", "kuitti"], { look: sub ? "la" : "squeeze" })], path: "/c/aamu", date: "ma 21.12." };
    const before: Conv = { id: "vanha", title: dated("14.–20.12."), archived: true, qs: [], items: [...past, { id: "vanha-next", kind: "next", prev: { label: PLAIN, to: "aamu" } }] };
    const now: Conv = { id: "aamu", title: PLAIN, qs: ["ketjut", "kuitti"], look: "run-45", items: [next[0], carry("c", "14.–20.12.", "vanha", NOTE_MON, "Edellinen keskustelu oli kasvanut pitkäksi, joten jatkan uudessa."), next[1]] };
    return { convs: [now, before], path: sub ? "/c/vanha" : "/c/aamu", date: "ma 21.12." };
  }
  if (moment === "kirjoitus") {
    const past = [...monday, ...away, ...friday, ...answered];
    const work: Item = { id: "work", kind: "work", text: "Lukee sähköpostia" };
    if (stay) {
      if (sub === "valmis") return { convs: [one([...past, ...saturday], ["lisapyorat", "kuitti"], { draft: DRAFT, look: "run-43" })], path: "/c/aamu", date: "la 19.12." };
      return { convs: [one(sub ? [...past, saturday[0], work] : past, ["kuitti"], { draft: DRAFT, working: !!sub, foot: sub ? "busy" : undefined })], path: "/c/aamu", date: "la 19.12." };
    }
    const all = chain("la");
    if (!sub) {
      const here = { ...all[1], archived: false, items: all[1].items.slice(0, -1), qs: ["kuitti"], draft: DRAFT, look: undefined };
      return { convs: [here, ...all.slice(2)], path: "/c/pe", date: "la 19.12." };
    }
    const there = sub === "ajo" ? { ...all[0], working: true, qs: ["kuitti"], items: [...all[0].items.slice(0, -1), work] } : all[0];
    return { convs: [there, { ...all[1], draft: DRAFT, foot: "moved" }, ...all.slice(2)], path: "/c/pe", date: "la 19.12." };
  }
  // The return, the phone and setting it share Friday's world.
  const path = moment === "asetus" ? (sub ? "/c/pyynto" : "/schedules") : stay ? "/c/aamu" : "/c/pe";
  const friday0 = stay ? [one([...monday, ...away, ...friday], ["tarjous", "lahjakortti", "kuitti"], { unread: "run-39", look: "run-39" })] : chain("pe");
  return { convs: friday0, path, date: "pe 18.12." };
}

/** Setting it: the words of each direction. */
export const SETTING = [
  { value: "Uusi joka kerta", note: "Jokainen ajo aloittaa oman keskustelunsa." },
  { value: "Jatkaa avoimessa", note: "Ajo jatkaa edellistä keskustelua, jos se on auki. Kun se on arkistoitu tai kasvanut pitkäksi, alkaa uusi." },
  { value: "Uusi korvaa edellisen", note: "Ajo aloittaa uuden keskustelun, siirtää avoimet asiat siihen ja arkistoi edellisen." },
  { value: "Aina sama keskustelu", note: "Kaikki ajot ovat yhdessä keskustelussa. Vanhempi osa tiivistetään." },
];
export const ASK = ["", "Jatka aamukatsausta samassa keskustelussa niin kauan kuin se on auki.", "Aamukatsauksia saa olla auki vain yksi. Ota avoimet asiat aina mukaan uuteen.", "Pidä aamukatsaus aina yhdessä ja samassa keskustelussa."];
export const ASKED = ["", "Selvä. Huomisesta alkaen aamukatsaus jatkaa siinä keskustelussa, joka on auki. Kun arkistoit sen, seuraava ajo aloittaa puhtaalta pöydältä.", "Selvä. Huomisesta alkaen uusi aamukatsaus ottaa avoimet asiat mukaansa ja arkistoi edellisen.", "Selvä. Huomisesta alkaen aamukatsaus on aina samassa keskustelussa. Vanhemman osan muistan tiivistettynä."];
export const CHANGED = ["", "Agentti muutti ajastusta Aamukatsaus: ajo jatkaa avoimessa keskustelussa.", "Agentti muutti ajastusta Aamukatsaus: uusi keskustelu korvaa edellisen.", "Agentti muutti ajastusta Aamukatsaus: kaikki ajot samassa keskustelussa."];

export type RunRow = { n: number; when: string; state: "done" | "asks" | "failed"; what: string; to?: string };
const rr = (n: number, when: string, state: RunRow["state"], what: string, to?: string): RunRow => ({ n, when, state, what, to });
export function runGroups(dir: Dir): { title: string; state: string; rows: RunRow[] }[] {
  const week = (own: boolean) => [
    rr(42, "pe 18.12. 6.30", "asks", "3 kysymystä · 6 min", own ? "pe" : "aamu"), rr(41, "to 17.12. 6.30", "asks", "3 kysymystä · 5 min", own ? "to" : "aamu"),
    rr(40, "ke 16.12. 6.30", "asks", "2 kysymystä · 4 min", own ? "ke" : "aamu"), rr(39, "ti 15.12. 6.30", "asks", "1 kysymys · 3 min", own ? "ti" : "aamu"),
  ];
  const mon = rr(38, "ma 14.12. 6.30", "done", "4 min", dir === 2 || dir === 0 ? undefined : "aamu");
  const sun = rr(37, "su 13.12. 6.30", "failed", "Mallipalvelun viikkokiintiö on käytetty loppuun");
  const sat = rr(36, "la 12.12. 6.30", "done", "3 min");
  if (dir === 1) return [{ title: "Aamukatsaus", state: "auki", rows: [...week(false), mon] }, { title: "Aamukatsaus · 7.–13.12.", state: "arkistoitu", rows: [sun, sat] }];
  if (dir === 3) return [{ title: "Aamukatsaus", state: "auki", rows: [...week(false), mon] }, { title: "Samaa keskustelua, tiivistetty osa", state: "", rows: [sun, sat] }];
  return [...week(true), mon, sun, sat].map((r, i) => ({ title: "", state: dir === 2 ? (i ? "arkistoitu" : "auki") : "auki", rows: [r] }));
}
