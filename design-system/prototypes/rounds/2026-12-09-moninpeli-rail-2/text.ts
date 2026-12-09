// The round's words, Finnish only: the round is reviewed in Finnish.
// Production words come through the production components. Every person,
// workspace and message is synthetic.

export type Who = "aino" | "ville" | "maija" | "pekka";
export const NAMES: Record<Who, string> = {
  aino: "Aino Laine",
  ville: "Ville Virtanen",
  maija: "Maija Koski",
  pekka: "Pekka Salo",
};
export const first = (w: Who) => NAMES[w].split(" ")[0];
/** Genitive of a first name. */
export const GEN: Record<Who, string> = { aino: "Ainon", ville: "Villen", maija: "Maijan", pekka: "Pekan" };
/** Partitive of a first name ("odottaa Maijaa"). */
export const PART: Record<Who, string> = { aino: "Ainoa", ville: "Villeä", maija: "Maijaa", pekka: "Pekkaa" };

export const T = {
  title: "Moninpeli: keskustelut vasemmassa palkissa · kierros 2",
  intro:
    "Suunta 3 Vuorossa jatkuu: kutsu on Sinun vuorosi -rivi, liitytyt moninpelit ovat tavallisissa osioissa ja koko palkki vierii yhtenä. Jokainen näkymä vertaa yhtä kohtaa 2–3 muunnelmana rinnakkain Villen (osallistuja) palkissa. Puhelin näyttää samat 390 px leveinä.",
  screens: ["1 Tilat", "2 Kutsu", "3 Toiminnot", "4 Nappi"],
  lines: [
    "Moninpelirivin tilat kolmella tavalla: A kuvake ja luku (kirje = kutsu, ihmiset = mukana, täytetty = oma), B kasvot (kenen keskustelu, kuka kirjoitti, kenen pyynnöstä), C sanat rivin lopussa.",
    "Tarvitseeko avaamaton kutsu oman tilan, ja miten kutsut eivät roskaa: A pelkkä rivi lihavoituna, B Uusi-merkki ja saman ihmisen kolmas kutsu niputetaan, C saman ihmisen kutsut aina yhtenä rivinä.",
    "Kutsun hylkääminen ja keskustelusta poistuminen: A yksi painike (hover; puhelimessa pitkä painallus), B …-valikko (puhelimessa aina näkyvissä), C kutsurivillä Liity ja Hylkää suoraan. Rivi lähtee heti, Kumoa 8 s; omistaja näkee rivin keskustelussa vasta sen jälkeen.",
    "Erillinen Moninpelit-paikka palkin yläosaan vain jos sitä tarvitaan: A ilman (kaikki riveiltä ja Ihmiset-paneelista), B Moninpelit-paikka ja oma sivu, jolla kutsut, mukana olevat, omat ja hylätyt.",
  ],
  theme: "Teema",
  themes: { light: "Päivä", dark: "Yö" },
  phone: "Puhelin",
  events: "Tapahtumat:",
  reset: "Alusta",
  notHere: "Ei tällä kierroksella.",
  variants: {
    s1: ["A Kuvake ja luku", "B Kasvot", "C Sanat"],
    s2: ["A Rivi riittää", "B Uusi-merkki ja nippu", "C Aina nippuna"],
    s3: ["A Yksi painike", "B Valikko", "C Napit kutsurivillä"],
    s4: ["A Ei erillistä paikkaa", "B Moninpelit-paikka"],
  },
  legendHead: "Rivit tiloittain",
  legend: [
    ["Talkoopäivän ilmoittautumiset", "uusi kutsu, avaamatta"],
    ["Jäsenkirje joulukuulle", "kutsu avattu, ei liitytty"],
    ["Kevätjuhlan ohjelma", "sinun vuorosi osallistujana (agentti vastasi viestiisi)"],
    ["Kerhon kevätretki", "oma keskustelu, agentti kysyy lupaa Ainon pyyntöön"],
    ["Jäsenmaksujen muistutus", "agentti työskentelee Ainon pyynnöstä"],
    ["Kirjaston aukioloajat", "odottaa omistajaa (Maija hyväksyy pyyntösi)"],
    ["Arpajaisten palkinnot", "Maija kirjoitti, 2 lukematonta"],
    ["Kioskin hinnasto", "liitytty, hiljainen"],
    ["Ajokalenteri keväälle", "oma keskustelu, Aino ja Maija mukana, Aino paikalla"],
  ] as [string, string][],

  ws: { pyora: "pyorakerho", kotisivu: "kotisivu" },
  ownerConv: (w: Who) => `${GEN[w]} keskustelu`,

  // Marks and words on rows
  mpMark: "Moninpeli",
  inviteWord: "Kutsu",
  newWord: "Uusi",
  invitedShort: (who: string) => `${who} kutsui`,
  invitedBy: (who: string, when: string) => `${who} kutsui sinut · ${when}`,
  bundle: (who: string, n: number) => `${who} kutsui ${n} keskusteluun`,
  bundleMore: (who: string, n: number) => `${who}: ${n} muuta kutsua`,
  repliedYou: "Agentti vastasi sinulle",
  toYou: "sinulle",
  askedFor: (who: string) => `${who} pyysi`,
  askedYou: (who: string) => `Agentti kysyy lupaa ${GEN_OF(who)} pyyntöön`,
  forWho: (who: string) => `${GEN_OF(who)} pyynnöstä`,
  waitsFor: (w: Who) => `odottaa ${PART[w]}`,
  waitsOwnerSaid: (w: Who) => `Odottaa omistajaa (${first(w)})`,
  unread: (n: number) => (n === 1 ? "1 uusi" : `${n} uutta`),
  unreadWho: (who: string, n: number) => `${who}: ${n === 1 ? "1 uusi" : `${n} uutta`}`,
  unreadSaid: (n: number, who: string) => (n === 1 ? `1 uusi viesti: ${who}` : `${n} uutta viestiä: ${who}`),
  here: (names: string) => `Paikalla: ${names}`,
  members: (names: string) => `Mukana: ${names}`,
  plus: (n: number) => `+${n}`,
  badge: (n: number) => `Puhelimen valikkomerkki: ${n}`,

  // Screen 2 events
  ev2Reinvite: "Aino kutsuu uudelleen talkoisiin",
  ev2Pekka: "Pekka kutsuu viiteen keskusteluun",
  ev2Open: "Ville avaa talkookutsun",
  expand: (n: number) => `Näytä ${n}`,
  collapse: "Piilota",
  reinvited: "kutsui uudelleen",

  // Screen 3 actions
  decline: "Hylkää kutsu",
  join: "Liity",
  leave: "Poistu keskustelusta",
  open: "Avaa",
  people: (n: number) => `Ihmiset (${n})…`,
  archive: "Arkistoi",
  archiveShared: (names: string) => `${names} eivät enää näe sitä`,
  rowMenu: (title: string) => `Toiminnot: ${title}`,
  declined: (title: string) => `Hylkäsit kutsun: ${title}`,
  left: (title: string) => `Poistuit keskustelusta ${title}`,
  archived: (title: string) => `Arkistoit keskustelun ${title}`,
  undo: "Kumoa",
  undoLeft: (s: number) => `${s} s`,
  ownerSees: "Mitä omistaja näkee",
  ownerNothing: "Ei vielä mitään: rivi kirjoitetaan omistajan keskusteluun, kun Kumoa-aika on kulunut.",
  ownerPending: "Odottaa Kumoa-ajan loppua…",
  lineDeclined: (name: string) => `${name} ei liittynyt keskusteluun.`,
  lineLeft: (name: string) => `${name} poistui keskustelusta.`,
  lineArchived: "Omistaja arkistoi keskustelun. Se poistui Ainon ja Maijan palkista.",
  longPress: "Puhelimessa: paina riviä pitkään",
  hoverHint: "Työpöydällä: vie osoitin rivin päälle",
  actionsFor: (title: string) => title,

  // Screen 4
  mpPlace: "Moninpelit",
  mpPageTitle: "Moninpelit",
  mpPageIntro: "Kaikki keskustelut, joihin sinut on kutsuttu tai joihin olet kutsunut muita. Palkki näyttää samat rivit vuoron mukaan; tämä sivu on niiden hallintaa varten.",
  secInvites: "Kutsut",
  secJoined: "Mukana",
  secOwn: "Omat",
  secGone: "Hylätyt ja poistutut",
  goneHint: "Omistaja voi kutsua sinut uudelleen. Täältä voit pyytää kutsua takaisin.",
  askBack: "Pyydä kutsua",
  whenNeeded: "Milloin tarvitaan",
  whenA: "Ilman paikkaa kaikki hoituu riveiltä: kutsu ja keskustelu ovat palkissa vuoronsa mukaan, rivin toiminnoilla hylätään ja poistutaan, ja omistaja hallitsee ihmisiä keskustelun Ihmiset-paneelista.",
  whenB:
    "Paikka tarvitaan, jos (1) hylätty tai poistuttu keskustelu pitää löytää uudelleen, (2) kutsuja tulee niin paljon, että niitä halutaan käsitellä kerralla, tai (3) kutsujien hiljentäminen ja omien jakojen yhteenveto tarvitsevat kodin. Mikään näistä ei ole vielä toteutunut.",
};

function GEN_OF(name: string) {
  const w = (Object.keys(NAMES) as Who[]).find((k) => first(k) === name);
  return w ? GEN[w] : name;
}
