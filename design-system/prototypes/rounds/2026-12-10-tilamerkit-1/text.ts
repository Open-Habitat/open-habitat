// The round's words, Finnish only: the round is reviewed in Finnish.
// Production words come through the production components. Every person,
// workspace, command and message is synthetic.

export const T = {
  title: "Keskustelujen ja agenttien tilamerkit yhtenä joukkona · kierros 1",
  intro:
    "Vasemmalla jokainen tila, joka keskustelurivillä voi olla, yksi rivi kutakin (rivin nimi on tila). Oikealla Ainon tavallinen ilta, jossa tilat yhdistyvät. Merkin keltainen kulmakiekko (avain = lupa tai pyyntö, kysymysmerkki = kysymys) on valittu; suunnat vertaavat, miten muut tilat, erityisesti moninpelin, asettuvat sen rinnalle.",
  names: ["1 Yksi kulma", "2 Kaksi paikkaa", "3 Perheet"],
  lines: [
    "Merkin kulmassa yksi kiekko, tärkein voittaa: avain › kysymys › kirjoittaa (vihreä …) › uudet viestit ihmisiltä (luku) › joku paikalla (vihreä piste). Ihmiskuvake otsikon edessä kertoo vain, että keskustelu on jaettu.",
    "Kaksi paikkaa, jotka eivät kilpaile: merkin kulma kertoo, odottaako agentti sinua (avain, kysymys); otsikon edessä ihmiskuvake kertoo ihmiset (vihreä piste = paikalla, luku = uudet viestit, vihreä … = kirjoittaa).",
    "Kaikki lisämerkit samanlaisia kiekkoja merkin kulmassa pinona, väri kertoo perheen: keltainen = sinun siirtosi, vihreä = ihmiset paikalla, neutraali tumma = uudet viestit ihmisiltä. Kaikki voimassa olevat näkyvät, enintään kolme.",
  ],
  theme: "Teema",
  themes: { light: "Päivä", dark: "Yö" },
  events: "Tapahtumat:",
  evWrite: "Eero alkaa kirjoittaa",
  evAsk: "Galleria kysyy lupaa",
  evMsg: "Ville kirjoittaa retkelle",
  reset: "Alusta",
  colCatalog: "Kaikki tilat, leveä palkki",
  colCatalogNarrow: "Kapea",
  colEvening: "Ainon ilta, leveä palkki",
  colEveningNarrow: "Kapea",
  colPhone: "Puhelin, valikko auki",
  phoneTitle: "Kotisivu",
  workspaces: "Työtilat",
  notHere: "Ei tällä kierroksella.",
  selected: (t: string) => `Valittu: ${t}`,
  badgeSaid: (asks: number, total: number) => (asks ? `${total} odottaa sinua, ${asks} niistä kysyy` : `${total} odottaa sinua`),
  wsAsks: (n: number) => `${n} kysyy sinulta`,
  present: (who: string) => `${who} paikalla`,
  writing: (who: string) => `${who} kirjoittaa…`,
  unread: (n: number) => (n === 1 ? "1 uusi viesti ihmiseltä" : `${n} uutta viestiä ihmisiltä`),
  shared: "Moninpeli",
  legendHead: "Merkit tässä suunnassa",
};
