// Invented people, workspaces and conversations. Nothing here names a real
// person, installation or project.

export const P = {
  aino: { subject: "u-aino", name: "Aino Lehto", first: "Aino" },
  ville: { subject: "u-ville", name: "Ville Koski", first: "Ville" },
  maija: { subject: "u-maija", name: "Maija Rinne", first: "Maija" },
  oskari: { subject: "u-oskari", name: "Oskari Salo", first: "Oskari" },
} as const;
export type Who = keyof typeof P;

export const WS = "kylayhdistys-sivut";
export const CONV = "Kevätjuhlan ilmoittautumislomake";
export const CONV2 = "Talkoolistan siistiminen";
export const OSKARI_CONV = "Kesäteatterin aikataulu";
export const SERVER_MODEL = "claude-sonnet-4-5";
export const DAY = "ma 8.12.2026";

/** The name candidates. The first is the leading one and is used on the
 * rest of the page. */
export const NAMES = [
  {
    id: "ryhma",
    fi: "Ryhmäkeskustelu",
    en: "Group conversation",
    short: "Ryhmä",
    newBtn: "Uusi ryhmäkeskustelu",
    inviteTo: "Kutsu ryhmäkeskusteluun",
    invited: (o: string) => `${o} kutsui sinut ryhmäkeskusteluun`,
    setting: "Ryhmäkeskustelut",
    modelSetting: "Ryhmäkeskustelujen malli",
    why: "Tuttu muista viestimistä: keskustelu, jossa on useampi ihminen. Ei sekoitu Jaa-linkkeihin eikä Jaettu kanssasi -osioon. Englanniksi yhtä selvä.",
  },
  {
    id: "yhteis",
    fi: "Yhteiskeskustelu",
    en: "Joint conversation",
    short: "Yhteinen",
    newBtn: "Uusi yhteiskeskustelu",
    inviteTo: "Kutsu yhteiskeskusteluun",
    invited: (o: string) => `${o} kutsui sinut yhteiskeskusteluun`,
    setting: "Yhteiskeskustelut",
    modelSetting: "Yhteiskeskustelujen malli",
    why: "Korostaa yhteistä työtä eikä ihmisten määrää. Sana on harvinaisempi, ja ”yhteinen” on lähellä ”jaettua”.",
  },
  {
    id: "yhdessa",
    fi: "Keskustelu yhdessä",
    en: "Conversation together",
    short: "Yhdessä",
    newBtn: "Aloita yhdessä",
    inviteTo: "Kutsu keskustelemaan yhdessä",
    invited: (o: string) => `${o} kutsui sinut keskustelemaan yhdessä`,
    setting: "Keskustelut yhdessä",
    modelSetting: "Yhdessä käytävien keskustelujen malli",
    why: "Lämmin ja kuvaava, mutta ei ole substantiivi: asetuksissa ja listoissa siitä tulee kömpelö.",
  },
] as const;
export const NAME = NAMES[0];

/** One line per column kind at the top of the page: what differs. */
export const LINES = [
  "Nyt: tuotanto tänään (main, multiplayer-kokeilu käytössä). Jokaisen ruudun vasen sarake.",
  "1 · Paikat: jokainen löydös korjataan siinä, missä se tänään näkyy: kutsut omana osionaan sivupalkissa, tila yhtenä rivinä kentän yllä, osoite (@) kentässä, oikeudet hyväksyntäkortissa.",
  "2 · Ihmiset yhdessä: keskustelun oikeassa reunassa on Ihmiset-paneeli, jossa näkyvät läsnäolo, kirjoittaminen, agentin työ, oikeudet ja kutsu. Agentti päättää itse, onko viesti sille, ja kertoo, jos jättää sen ihmisille.",
];
export const RECOMMEND =
  "Suositus: 1 · Paikat, koska se korjaa jokaisen löydöksen siinä kohdassa, jossa ongelma huomattiin, eikä vie tilaa keskustelulta. Suunnasta 2 kannattaa ottaa nykyisen keskustelun kiinnitys sivupalkin yläreunaan (ruutu 3). Ensin nimi, kutsut ja sivupalkki (2, 3), sitten osoittaminen ja tila (6, 8).";

export const MSG = {
  ainoStart:
    "Tehdään kevätjuhlan ilmoittautumislomake sivuille. Kentät: nimi, aikuisten ja lasten määrä, ruokavaliot.",
  agentStartShort:
    "Lisäsin lomakkeen sivulle `sivut/kevatjuhla.md` ja taulukon `data/ilmoittautumiset.csv`.",
  agentStartLong: [
    "Lisäsin lomakkeen sivulle `sivut/kevatjuhla.md` ja taulukon `data/ilmoittautumiset.csv`.",
    "",
    "Mitä tein:",
    "",
    "- Lomakkeessa ovat kentät nimi, aikuiset (1–10), lapset ja ruokavaliot vapaatekstinä.",
    "- Lähetys kirjoittaa rivin taulukkoon ja näyttää kiitossivun.",
    "- Taulukon sarakkeet: aika, nimi, aikuiset, lapset, ruokavaliot.",
    "- Lisäsin testit `tests/lomake.test.mjs` (12 kpl), kaikki menevät läpi.",
    "",
    "Huomioita: lasten määrälle ei ole ylärajaa, ja ruokavaliot kannattaisi ehkä tehdä valinnoiksi. Sivun tyylit seuraavat nykyistä teemaa.",
  ].join("\n"),
  villeAsk:
    "Voisiko ruokavaliot olla valintoina? Gluteeniton, laktoositon, vegaani ja muu.",
  agentVilleLong: [
    "Valinnat sopivat hyvin. Ehdotan kenttää, jossa on neljä valintaruutua ja Muu-kohtaan tekstikenttä.",
    "",
    "- Gluteeniton, laktoositon ja vegaani ovat valintaruutuja.",
    "- Muu avaa tekstikentän.",
    "- Taulukkoon tulee jokaiselle oma sarake, jotta keittiö voi laskea määrät.",
    "",
    "Lomakkeen muuttaminen vaatii tiedostojen muokkausta, joten se odottaa Ainon päätöstä.",
  ].join("\n"),
  agentVilleShort:
    "Valinnat sopivat hyvin: neljä valintaruutua ja Muu-kohtaan tekstikenttä.",
  maijaToVille: "Ville, ehditkö jo kysyä Oskarilta tilavarauksesta?",
  agentWrong:
    "Teen tilavarauksen lomakkeen. Lisään sivun `sivut/tilavaraus.md`, jossa on kentät päivämäärälle ja kellonajalle…",
  villeToMaija: "En vielä, soitan hänelle huomenna.",
  maijaAgent: "Lasten määrälle riittää 0–6, isompia ryhmiä ei ole tullut.",
  agentMaija: "Hyvä rajaus. Lasten määrä on silloin valikko 0–6.",
  catchUp: [
    "Aino aloitti kevätjuhlan ilmoittautumislomakkeen. Lomake ja taulukko ovat valmiina (`sivut/kevatjuhla.md`).",
    "Ville ehdotti ruokavalioista valintoja, ja Aino hyväksyi muutoksen. Se on tehty.",
    "Maija rajasi lasten määrän 0–6:een. Tämä on vielä tekemättä.",
    "Avoinna: tilavaraus Oskarilta (Ville soittaa huomenna).",
  ],
};

export const TOOL_ARGS = '{\n  "command": "npm test -- lomake"\n}';
export const PROCS = [
  { cmd: "npm run dev -- --port 5173", at: "14.21", ago: "9 min" },
];

/** Bounded operations a conversation-wide approval can cover: invented. */
export const OPS = [
  {
    id: "read",
    label: "Lukea työtilan tiedostoja",
    hint: "Ei kirjoita mitään.",
  },
  {
    id: "edit",
    label: "Muokata tiedostoja kansiossa sivut/",
    hint: "Ei muita kansioita, ei poistoja.",
  },
  {
    id: "test",
    label: "Ajaa testit (npm test)",
    hint: "Vain tämä komento.",
  },
] as const;

export const T = {
  nowBadge: "Nyt",
  both: "1 ja 2",
  enlarge: "Suurenna",
  shrink: "Pienennä",
  desktop: "Työpöytä",
  phone: "Puhelin",
  ownerEyes: (n: string) => `${n} (omistaja)`,
  guestEyes: (n: string) => `${n} (osallistuja)`,
  notInRound: "Ei tässä kierroksessa.",
  mpMark: NAME.short,
  peopleTitle: "Ihmiset",
  remembered: (n: number) => `Hyväksytty (${n})`,
  sec: {
    invites: "Kutsut",
    yours: "Sinun vuorosi",
    running: "Käynnissä",
    quiet: "Hiljaiset",
    shared: "Jaettu kanssasi",
    workspaces: "Työtilat",
  },
  // Invitations.
  inviteRow: (o: string, c: string) => `${o}: ${c}`,
  invitedYou: "kutsui sinut",
  join: "Liity",
  notNow: "Ei nyt",
  staleArchived: (o: string) => `${o} arkistoi keskustelun. Kutsu poistui.`,
  staleRemoved: (o: string) => `${o} perui kutsun.`,
  unavailable: "Keskustelu ei ole saatavilla",
  // Current conversation.
  youAreHere: "Avoinna",
  writeTo: (c: string) => `Kirjoita keskusteluun ${c}`,
  seenBy: (names: string) => `Näkyy: ${names}`,
  // Messages.
  answerTo: (n: string) => `Vastaus: ${n}`,
  answerToYou: "Vastaus sinulle",
  showAll: (n: number) => `Näytä koko vastaus (${n} riviä)`,
  showLess: "Näytä vähemmän",
  catchUpTitle: (n: number) => `Kooste: ${n} viestiä ennen sinua`,
  catchUpNote:
    "Koosteen teki keskustelun malli, kun liityit. Se voi erehtyä; alkuperäiset viestit ovat alla.",
  catchUpBtn: "Mitä on tapahtunut?",
  catchUpMaking: "Kootaan…",
  catchUpSide: "Mitä on tapahtunut",
  agentDid: (n: number) => `Agentti: ${n} toimea ja vastaus`,
  open: "Avaa",
  close: "Sulje",
  // Addressing.
  toAgent: "Agentille",
  toPeople: "Ihmisille",
  toPerson: (n: string) => `${n}lle`,
  agentSilent: "Agentti ei vastaa",
  agentLeft: (n: string) =>
    `Agentti jätti viestin ihmisille: se oli osoitettu henkilölle ${n}.`,
  mentionAgent: "agentti",
  mentionHint: "@ osoittaa viestin ihmiselle tai agentille",
  addrRule1:
    "Ryhmäkeskustelussa viesti menee oletuksena ihmisille. Agentti vastaa, kun valitset Agentille tai kirjoitat @agentti.",
  addrRule2:
    "Agentti päättää itse. Jos viesti on osoitettu ihmiselle (@Ville tai nimellä alussa), agentti ei tee siitä tehtävää ja kertoo sen yhdellä rivillä.",
  // Live status.
  typing: (n: string) => `${n} kirjoittaa…`,
  bothTyping: (a: string, b: string) => `${a} ja ${b} kirjoittavat…`,
  agentWorksFor: (n: string, what: string) =>
    `Agentti työskentelee (${n}): ${what}`,
  agentFree: "Agentti on vapaa",
  here: "Paikalla",
  away: (m: string) => `Poissa ${m}`,
  invitedNotJoined: "Kutsuttu, ei vielä liittynyt",
  // Participant status.
  rights1: (o: string) =>
    `Agentti vastaa sinulle tekstillä. ${o} päättää, saako se muokata tiedostoja tai ajaa komentoja.`,
  rightsFull: (o: string) =>
    `Agentti voi käyttää työkaluja viestiesi pohjalta, kuten ${o}n viesteistä.`,
  turnYours: "Agentti vastaa sinun viestiisi",
  turnOwner: (o: string) => `Agentti tekee ${o}n pyyntöä`,
  turnWaiting: (o: string) => `Pyyntösi odottaa ${o}n päätöstä`,
  stopMine: "Pysäytä vastaus",
  stopMineHint: "Pysäyttää vain vastauksen sinun viestiisi.",
  stopOther: (o: string) => `Vain ${o} voi pysäyttää tämän.`,
  stopped: "Pysäytetty. Viestisi jäi keskusteluun.",
  canDo: "Mitä voit tehdä",
  canDoList: (o: string) => [
    "Kirjoittaa kaikille keskustelun ihmisille",
    "Pyytää agentilta vastauksia tekstinä",
    `Pyytää muutoksia: ${o} päättää, tehdäänkö ne`,
    "Pysäyttää vastauksen omaan viestiisi",
  ],
  // Permissions.
  allowConv: "Salli tässä keskustelussa",
  allowOnce: "Salli kerran",
  deny: "Älä salli",
  allowedConv: (n: string) => `Sallittu tässä keskustelussa: ${n}`,
  convRights: "Mitä agentti saa tehdä muiden pyynnöstä",
  ladder: ["Vain teksti", "Valitut toimet", "Täydet oikeudet"] as const,
  ladderHint: [
    "Agentti vastaa tekstillä. Työkalut odottavat sinua.",
    "Valitut toimet ilman kysymistä koko keskustelun ajan.",
    "Agentti toimii heidän viesteistään sinun käyttäjänäsi.",
  ],
  approvalsTitle: "Sallittu tässä keskustelussa",
  revoke: "Peru",
  // Notifications.
  newFrom: (n: string) => `${n} kirjoitti`,
  newMsgs: (n: number) => `${n} uutta viestiä`,
  sound: "Ääni: lyhyt merkkiääni (kerran, ei toistu 2 minuuttiin)",
  notifySetting: "Ilmoita, kun joku kirjoittaa",
  simulateWrite: "Ville kirjoittaa viestin",
  scenario8: [
    "Agentti vastaa Villen viestiin",
    "Agentti tekee Ainon pyyntöä",
    "Villen pyyntö odottaa Ainoa",
    "Agentti on vapaa",
  ],
  scenario2: ["Kaksi kutsua", "Kutsu on vanhentunut"],
};
