// Every person, workspace and conversation here is invented (Example Studio).

export const T = {
  title: "Keskustelun nimi heti · kierros 1",
  axis: "Akseli: missä vahvistamaton tai hylätty nimi näkyy. Enter vapauttaa kentän heti kaikissa suunnissa.",
  names: ["1 Ilmoitus", "2 Nimen alla", "3 Nimessä"],
  lines: [
    "Ilmoitusrivi kertoo kaiken, kuten arkistoinnissa. Hylätyssä vanha nimi palaa, ja ilmoitus säilyttää yrityksen.",
    "Nimen omalla paikalla, rivillä ja otsikossa. Hylätyssä vanha nimi palaa, ja yritys jää sen alle.",
    "Uusi nimi jää paikalleen merkittynä. Hylättykin nimi pysyy näkyvissä, ja merkki avaa selityksen.",
  ],
  now: "Vertailukohta: tuotanto tänään. Kenttä on lukossa, kunnes palvelin vastaa; suuntien merkit eivät ole käytössä.",
  states: { refused: "Hylätty", done: "Juuri vaihdettu", pending: "Viipyy" },
  scenes: {
    success: "Onnistuu",
    refuse: "Palvelin hylkää",
    slow: "Hidas palvelin",
    undo: "Kumoa heti",
    second: "Toinen nimi perään",
    away: "Hylkäys, kun olet muualla",
    lost: "Vastaus katoaa",
    elsewhere: "Toinen välilehti ehtii ensin",
  },
  stateHead: "Näytä tila",
  sceneHead: "Soita",
  placeHead: "Nimeä",
  places: { header: "otsikosta", rail: "sivupalkin riviltä" },
  delayHead: "Palvelimen viive",
  outcomeHead: "Palvelin",
  outcomes: {
    ok: "vahvistaa",
    refuse: "hylkää seuraavan",
    always: "hylkää aina",
    lost: "vastaus katoaa",
    elsewhere: "toinen välilehti ehtii ensin",
  },
  fieldHead: "Kenttä",
  fields: { free: "Heti vapaa", locked: "Nykyinen (lukossa)" },
  theme: "Teema",
  themes: { light: "Päivä", dark: "Yö" },
  desktop: "Työpöytä",
  phone: "Puhelin 390 px",
  tryIt: "Voit nimetä itse: paina otsikkoa tai rivin kynää. Viive ja vastaus koskevat myös omia nimeämisiäsi.",
  idle: "Ei vielä mitattua nimeämistä",
  stuck: (settled: string) => `Enter → kenttä yhä auki · ${settled}`,
  measured: (closed: number, settled?: string) =>
    `Enter → kenttä vapaa ${closed} ms${settled ? ` · ${settled}` : " · palvelin ei ole vielä vastannut"}`,
  settled: { confirmed: "vahvistettu", refused: "hylätty", uncertain: "vastaus katosi", superseded: "uudempi nimi korvasi" } as Record<string, string>,
};

// The interface's own words, as they would ship.
export const U = {
  changed: "Nimi vaihdettu:",
  notChanged: "Nimeä ei vaihdettu:",
  saving: "Tallennetaan nimeä:",
  undo: "Kumoa",
  undoTo: (name: string) => `Kumoa, palauta nimi ${name}`,
  retry: "Yritä uudelleen",
  edit: "Muokkaa",
  drop: "Hylkää yritys",
  keepOld: "Palauta vanha nimi",
  attempt: "Ei tallentunut:",
  short: "Toinen Pi kirjoittaa keskustelua juuri nyt.",
  popTitle: "Nimi ei tallentunut",
  elsewhereNow: (name: string) => `Muualla keskustelun nimi on yhä ”${name}”.`,
  otherTab: (name: string) => `Keskustelu sai toisessa välilehdessä nimen ”${name}”.`,
  mark: (name: string) => `Nimi ${name} ei tallentunut. Näytä syy`,
  slowMark: "Vahvistus palvelimelta viipyy",
};

export const WS = { site: "Kotisivu", fair: "Messut 2027" };
export type Row = { id: string; title: string; ws: string; section: "yours" | "running" | "quiet"; ago: number; ask: string; answer: string };
export const ROWS: Row[] = [
  { id: "hinnasto", title: "Hinnaston päivitys", ws: WS.site, section: "yours", ago: 4, ask: "Päivitä hinnasto kevään hinnoilla ja lisää alennukset omaksi osiokseen.", answer: "Hinnasto on päivitetty. Alennukset ovat nyt omassa osiossaan hinnaston lopussa, ja vanhat hinnat ovat poissa sivulta." },
  { id: "galleria", title: "Kuvagallerian koko", ws: WS.site, section: "yours", ago: 14, ask: "Miksi kuvagalleria latautuu hitaasti?", answer: "Galleria lataa kuvat täysikokoisina. Pienensin esikatselukuvat, ja sivu on nyt noin neljä kertaa kevyempi." },
  { id: "osasto", title: "Osaston pohjapiirros", ws: WS.fair, section: "running", ago: 1, ask: "Piirrä osastosta pohjapiirros, jossa on kaksi esittelypöytää.", answer: "Teen piirroksen 6 × 4 metrin osastolle. Pöydät tulevat käytävän puolelle." },
  { id: "esite", title: "Esitteen taitto", ws: WS.fair, section: "quiet", ago: 190, ask: "Taita esite kahdelle sivulle.", answer: "Esite mahtuu kahdelle sivulle, kun yhteystiedot siirtyvät takasivun alareunaan." },
  { id: "lomake", title: "Yhteydenottolomake", ws: WS.site, section: "quiet", ago: 1500, ask: "Lisää lomakkeeseen kenttä yrityksen nimelle.", answer: "Kenttä on lisätty. Se ei ole pakollinen." },
];
export const NEW_NAME = "Kevään hinnasto ja alennukset";
export const SECOND_NAME = "Kevään 2027 hinnasto";
export const OTHER_NAME = "Hinnasto, kevät";
