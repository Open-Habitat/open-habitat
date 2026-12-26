// Every name, conversation and message here is synthetic.

export type Dir = 0 | 1 | 2;
export type W = "A" | "B";
export type Item = { id: string; who: "me" | "agent"; time: string; text: string; more?: string };

export const NAMES = ["Siirtyy", "Paikallaan", "Taittuu"];
export const LINES = [
  "Siirtyy: muualla luettu on luettu, ja ikkuna on valmiiksi uusien alussa. Vanhaan kohtaan pääsee takaisin.",
  "Paikallaan: ikkuna pysyy kohdassaan, ja yksi painike kertoo, mihin asti luit muualla, ja vie uusiin.",
  "Taittuu: muualla lukemasi kutistuu yhdeksi riviksi, joten uudet ovat heti vanhan kohtasi alla.",
];

export const TITLE = "Syysretken varaukset";
export const SPACE = "retket";
export const OWNER = "Aino Laine";

const T = {
  o1: { who: "me", time: "7.40", text: "Suunnitellaan syysretki 14 hengelle, kaksi yötä. Katso majat, junat, ruoka ja budjetti, ja kerro sitä mukaa kun saat valmista." },
  o2: { who: "agent", time: "7.41", text: "Vertasin majat. Kaikissa on sauna ja paikka 14 hengelle.\n\n| Maja | Yö | Asemalta |\n| --- | --- | --- |\n| Kuusiranta | 310 € | 4 km |\n| Harjula | 265 € | 11 km |\n| Lammenpää | 340 € | 2 km |\n| Vanha koulu | 220 € | 16 km |\n\nKuusiranta on paras: asemalta pääsee kävellen, ja keittiössä on kaksi liettä. Harjulaan tarvittaisiin kimppakyyti molempiin suuntiin." },
  o3: { who: "me", time: "7.46", text: "Kuusiranta. Jatka muihin, luen kun ehdin." },
  o4: { who: "agent", time: "7.47", text: "Selvä. Lähetin Kuusirantaan varauspyynnön kahdeksi yöksi, perjantaista sunnuntaihin.\n\nJatkan tässä järjestyksessä:\n\n1. junat molempiin suuntiin,\n2. ruokalista ja erikoisruokavaliot,\n3. mitä kukin ottaa mukaan,\n4. budjetti henkeä kohden." },
  n1: { who: "agent", time: "8.05", text: "**Junat löytyivät.**\n\n- Meno perjantaina 15.42, perillä 17.58. Ryhmälle on vielä 14 paikkaa samassa vaunussa.\n- Paluu sunnuntaina 14.10, perillä 16.31. Paikat jakautuvat kahteen vaunuun.\n\nMyöhempi paluu 17.10 maksaa 6 € enemmän henkeä kohden, mutta silloin sunnuntaille jää kokonainen retkipäivä. Varasin paikat alustavasti aiempaan junaan, ja varauksen voi vaihtaa torstaihin asti." },
  n2: { who: "agent", time: "8.16", text: "**Ruokalista.** Keittiössä on kaksi liettä ja iso uuni, joten yksi pata riittää kerralla kaikille.\n\n| Ateria | Ruoka |\n| --- | --- |\n| Pe ilta | linssikeitto ja leipä |\n| La aamu | puuro ja marjat |\n| La päivä | eväsleivät |\n| La ilta | uunijuurekset ja kala |\n| Su aamu | munakas |\n\nKolme syö kasvisruokaa ja yksi gluteenitonta. Lauantain kalan voi vaihtaa heille paahdettuun kikherneeseen samassa uunissa." },
  n3: { who: "agent", time: "8.31", text: "**Varaus tarvitsee ennakkomaksun.** Kuusiranta pyytää 120 € ennen perjantaita, muuten varaus raukeaa.\n\nEn maksa mitään itse. Lasku on tiedostossa `varaukset/kuusiranta-ennakko.pdf`, ja eräpäivä on torstai." },
  n4: { who: "agent", time: "8.40", text: "**Mukaan otettavat.** Majalla on patjat ja peitot, mutta ei lakanoita.\n\n- jokaiselle lakanat, pyyhe, otsalamppu ja sadevaatteet\n- yhteiset: kaksi termoskannua, ensiapulaukku ja kartat\n- majalla valmiina: astiat 20 hengelle, polttopuut ja kaksi soutuvenettä\n\nTein listasta tulostettavan sivun, jonka voi lähettää kaikille sellaisenaan: `mukaan.html`." },
  n5: { who: "agent", time: "8.52", text: "**Budjetti on 96 € henkeä kohden.**\n\n| Kulu | Yhteensä |\n| --- | --- |\n| Maja, 2 yötä | 620 € |\n| Junat | 476 € |\n| Ruoka | 210 € |\n| Muut | 38 € |\n\nSumma pysyy alle sadan euron, vaikka yksi peruisi. Jos kaksi peruu, hinta nousee 105 euroon.",
    more: "**Tarkistin vielä perumisen ehdot.** Majan voi perua maksutta kahta viikkoa ennen. Sen jälkeen ennakkomaksua ei palauteta, joten kahden peruminen viime hetkellä nostaisi hinnan 114 euroon.\n\nEhdotan, että jokainen vahvistaa tulonsa ennen kuin ennakko maksetaan." },
  x1: { who: "agent", time: "9.20", text: "Kuusiranta vahvisti ajankohdan. Avaimen saa naapuritalosta klo 17 jälkeen." },
  x2: { who: "agent", time: "9.34", text: "**Yksi päätös odottaa sinua: paluujuna.**\n\n1. Klo 14.10, varattuna nyt. Retkipäivä loppuu puoliltapäivin.\n2. Klo 17.10, 6 € enemmän henkeä kohden. Koko sunnuntai jää käyttöön, ja kaikki mahtuvat samaan vaunuun.\n\nEhdotan myöhempää. Varauksen voi vaihtaa torstaihin asti." },
  x3: { who: "agent", time: "9.34", text: "**Kokosin kaiken yhteen tarkistettavaksi.**\n\n- Maja: Kuusiranta, perjantaista sunnuntaihin, 620 €\n- Meno perjantaina 15.42, paluu sunnuntaina 14.10\n- Ruoka viidelle aterialle, kolme kasvisruokailijaa ja yksi gluteeniton\n- Mukaan otettavien lista valmiina lähetettäväksi\n\nNeljä asiaa on vielä auki:\n\n1. Ennakkomaksu 120 € torstaihin mennessä.\n2. Kaksi osallistujaa ei ole vastannut. Lähetin heille muistutuksen luonnokseksi.\n3. Kimppakyyti asemalta majalle, jos sataa. Matkaa on neljä kilometriä.\n4. Kuka ottaa ensiapulaukun.\n\nLauantain reitistä on kaksi vaihtoehtoa. Järven kierros on 9 km ja helppo, ja puolivälissä on laavu. Harjureitti on 13 km, ja siinä on yksi jyrkkä nousu, mutta näkymä on parempi. Sateella ehdottaisin järveä.\n\nTärkein: **jos ennakko jää maksamatta torstaina, maja menee seuraavalle jonossa.**" },
} satisfies Record<string, Omit<Item, "id">>;
export type Id = keyof typeof T;
export const item = (id: Id): Item => ({ id, ...T[id] });
export const OLD: Id[] = ["o1", "o2", "o3", "o4"];
export const NEW: Id[] = ["n1", "n2", "n3", "n4", "n5"];

export const REPLY = "Selvä. Teen niin ja kerron, kun se on valmis.";

/* ---------- Moments ---------- */

export type Moment = "kesken" | "loppuun" | "uutena" | "eiuutta" | "ylhaalla" | "katsoessa" | "piteni" | "valiin" | "palkki" | "puhelin" | "yhteys";
/** What happens between two steps, as B or the agent would do it. */
export type Op =
  | { op: "read"; win: W; ids: Id[]; at?: "end" | "new" }
  | { op: "arrive"; ids: Id[] }
  | { op: "grow"; id: Id }
  | { op: "online"; win: W }
  | { op: "open"; win: W }
  | { op: "use"; win: W }
  | { op: "unread"; win: W; id: Id };
export type Start = {
  items: Id[]; read: Id[];
  A: { at: "end" | "new" | { row: Id; off: number }; mode: "end" | "front" | "back"; here: Id[]; open?: boolean; online?: boolean };
  B: { at: "end" | "new"; here: Id[] };
};
export type Story = { id: Moment; label: string; what: string; see: [string, string, string]; start: Start; steps: { label: string; look: W; ops: Op[] }[]; first: number };

const midA = { at: { row: "o4", off: 0 }, mode: "front", here: OLD } as const;
const bNew = { at: "new", here: OLD } as const;
const before: Start = { items: [...OLD, ...NEW], read: OLD, A: { ...midA, here: [...OLD] }, B: { ...bNew, here: [...OLD] } };
const readAll: Op = { op: "read", win: "B", ids: NEW, at: "end" };
const two: Op = { op: "arrive", ids: ["x1", "x2"] };

export const STORIES: Story[] = [
  {
    id: "kesken", label: "Luit B:llä, palaat A:lle",
    what: "Luit A:lla viestiin 7.47 asti. Jatkoit B:llä viestiin 8.52, ja sen jälkeen tuli kaksi uutta.",
    see: ["A siirtyi itse uusiin, kun et käyttänyt sitä.", "A on siinä, mihin jäit. Alhaalla on yksi painike.", "A on siinä, mihin jäit. Viisi luettua on taittunut, ja uudet ovat heti alla."],
    start: before, first: 2,
    steps: [{ label: "A jäi kesken", look: "A", ops: [] }, { label: "Luit B:llä", look: "A", ops: [readAll] }, { label: "Kaksi uutta", look: "A", ops: [two] }],
  },
  {
    id: "loppuun", label: "A jäi auki loppuun",
    what: "A on ollut eilisestä auki keskustelun lopussa. Yöllä tuli viisi viestiä, ja luit ne B:llä.",
    see: ["A on taas lopussa, eikä mikään ole lukematta.", "Sama kuin Siirtyy: loppuun jätetty ikkuna pysyy lopussa.", "Sama, mutta muualla luettu on taittunut. Viimeinen viesti jää aina näkyviin."],
    start: { items: OLD, read: OLD, A: { at: "end", mode: "end", here: OLD }, B: { at: "end", here: OLD } }, first: 2,
    steps: [{ label: "Eilen", look: "A", ops: [] }, { label: "Yöllä viisi uutta", look: "A", ops: [{ op: "arrive", ids: NEW }] }, { label: "Luit ne B:llä", look: "A", ops: [readAll] }],
  },
  {
    id: "uutena", label: "A avataan uutena",
    what: "A:lla ei ole ollut keskustelua auki, joten sillä ei ole omaa kohtaa.",
    see: ["Avautuu uusien alkuun ja laskee vain ne.", "Sama kaikissa suunnissa: ei kohtaa, jossa pysyä.", "Sama kaikissa suunnissa: ei taiteta mitään, koska A ei jäänyt kesken."],
    start: { ...before, A: { at: "new", mode: "end", here: [], open: false } }, first: 2,
    steps: [{ label: "Luit B:llä", look: "B", ops: [readAll] }, { label: "Kaksi uutta", look: "B", ops: [two] }, { label: "Avaa A", look: "A", ops: [{ op: "open", win: "A" }] }],
  },
  {
    id: "eiuutta", label: "Ei mitään uutta",
    what: "Luit B:llä kaiken, eikä sen jälkeen ole tullut mitään.",
    see: ["A siirtyi loppuun. Erotinta ei ole, koska uutta ei ole.", "A pysyy. Painike sanoo, että luit loppuun, eikä laske mitään.", "Luetut taittuivat, ja viimeinen viesti jäi näkyviin."],
    start: before, first: 1,
    steps: [{ label: "A jäi kesken", look: "A", ops: [] }, { label: "Luit B:llä loppuun", look: "A", ops: [readAll] }],
  },
  {
    id: "ylhaalla", label: "Vieritit A:lla ylös",
    what: "Vieritit A:lla tahallasi takaisin majojen taulukkoon ja jätit sen esiin.",
    see: ["A ei siirry, koska katsoit jo luettua. Painike vie uusiin.", "A pysyy, ja painike on sama kuin muulloinkin.", "Taulukko pysyy paikallaan. Taitos tehdään näkyvän alapuolelle."],
    start: { ...before, A: { at: { row: "o2", off: 30 }, mode: "back", here: OLD } }, first: 2,
    steps: [{ label: "A taulukossa", look: "A", ops: [] }, { label: "Luit B:llä", look: "A", ops: [readAll] }, { label: "Kaksi uutta", look: "A", ops: [two] }],
  },
  {
    id: "katsoessa", label: "Uutta katsoessasi",
    what: "Palasit A:lle ja käytät sitä. Silloin tulee kaksi uutta.",
    see: ["Käytössä oleva ikkuna ei hyppää. Lopussa se seuraa uusia vain ensimmäisen alkuun.", "A ei liiku. Painikkeen teksti vaihtuu: loppuun → 2 uutta.", "A ei liiku. Uudet tulevat alle, eikä näkyvää taiteta."],
    start: before, first: 1,
    steps: [{ label: "Palasit A:lle", look: "A", ops: [readAll, { op: "use", win: "A" }] }, { label: "Kaksi uutta", look: "A", ops: [two] }],
  },
  {
    id: "piteni", label: "Vastaus piteni",
    what: "Luit viestin 8.52 B:llä. Sen jälkeen agentti jatkoi samaa vastausta.",
    see: ["A on jatkon alussa. Alkuosa on luettu.", "Painike laskee jatkon yhdeksi uudeksi ja vie sen alkuun.", "Pidentynyt vastaus ei taitu. Jatkon alussa on erotin."],
    start: before, first: 1,
    steps: [{ label: "Luit B:llä", look: "A", ops: [readAll] }, { label: "Vastaus piteni", look: "A", ops: [{ op: "grow", id: "n5" }] }],
  },
  {
    id: "valiin", label: "Jotain jäi väliin",
    what: "B:llä viesti 8.31 meni ohi: luit sen ympäriltä ja lopun, mutta et sitä.",
    see: ["A on uusissa. Erotin kertoo ohitetusta ja vie siihen.", "Painike vie uusiin ja laskee vain ne. Ohitetussa on viiva.", "Ohitettu jää näkyviin kahden taitoksen väliin."],
    start: before, first: 2,
    steps: [{ label: "A jäi kesken", look: "A", ops: [] }, { label: "Luit B:llä, yksi jäi", look: "A", ops: [{ op: "read", win: "B", ids: ["n1", "n2", "n4", "n5"], at: "end" }] }, { label: "Kaksi uutta", look: "A", ops: [two] }],
  },
  {
    id: "palkki", label: "Palkki",
    what: "A:lla näkyy palkki. Lue B:llä keskustelu loppuun ja katso A:n ylintä riviä.",
    see: ["Rivin merkki vaihtuu luetuksi noin sekunnissa. Rivi ei vaihda paikkaa.", "Sama kaikissa suunnissa.", "Sama kaikissa suunnissa."],
    start: { ...before, A: { at: "new", mode: "end", here: OLD } }, first: 0,
    steps: [{ label: "Uusi vastaus", look: "A", ops: [] }, { label: "Luit B:llä", look: "A", ops: [readAll] }, { label: "Kaksi uutta", look: "A", ops: [two] }],
  },
  {
    id: "puhelin", label: "Puhelin",
    what: "Vilkaisit puhelinta: lyhyt viesti 9.20 näkyi kokonaan, pitkästä 9.34 vain alku.",
    see: ["Lyhyt on luettu myös A:lla, pitkä ei. Viestin kulman piste palauttaa lukemattomaksi.", "Sama: pitkä on yhä uusi. Viestin kulman piste palauttaa lukemattomaksi.", "Sama: pitkä on yhä uusi. Viestin kulman piste palauttaa lukemattomaksi."],
    start: { items: [...OLD, ...NEW], read: [...OLD, ...NEW], A: { at: "end", mode: "end", here: [...OLD, ...NEW] }, B: { at: "end", here: [...OLD, ...NEW] } }, first: 1,
    steps: [{ label: "Kaksi uutta", look: "B", ops: [{ op: "arrive", ids: ["x1", "x3"] }] }, { label: "Vilkaisit", look: "A", ops: [{ op: "read", win: "B", ids: ["x1"], at: "new" }] }, { label: "Palautit", look: "A", ops: [{ op: "unread", win: "B", id: "x1" }] }],
  },
  {
    id: "yhteys", label: "Yhteys poikki",
    what: "A luki viestin 8.05 ilman yhteyttä. B luki loput, ja uutta tuli. Sitten A sai yhteyden.",
    see: ["Lukemiset yhdistyvät, ja A siirtyy uusiin vasta nyt.", "Lukemiset yhdistyvät, ja painike ilmestyy vasta nyt.", "Lukemiset yhdistyvät. A:n itse lukema 8.05 ei taitu."],
    start: { ...before, A: { at: { row: "n1", off: 0 }, mode: "front", here: [...OLD, "n1"], online: false } }, first: 2,
    steps: [{ label: "A ilman yhteyttä", look: "A", ops: [] }, { label: "Luit B:llä, uutta tuli", look: "A", ops: [readAll, two] }, { label: "Yhteys palaa", look: "A", ops: [{ op: "online", win: "A" }] }],
  },
];

export const WORDS = {
  since: "Uutta, kun olit poissa",
  grown: "Vastaus jatkui",
  count: (n: number) => (n === 1 ? "1 viesti" : `${n} viestiä`),
  toNew: (n: number) => `Siirry uusiin · ${n}`,
  readTo: (time: string, n: number) => `Luit muualla klo ${time} asti · ${n} ${n === 1 ? "uusi" : "uutta"}`,
  readEnd: "Luit muualla loppuun",
  back: "Takaisin kohtaan, jossa olit",
  fold: (n: number, a: string, b: string) => `Luit muualla · ${n} viestiä, klo ${a}–${b}`,
  skipped: (n: number) => `Ohitit ${n}`,
  unread: "Palauta lukemattomaksi tästä alkaen",
  below: (n: number) => `Uutta alempana · ${n}`,
  next: (n: number) => `Seuraava lukematon · ${n}`,
  latest: "Viimeisimpään",
};
