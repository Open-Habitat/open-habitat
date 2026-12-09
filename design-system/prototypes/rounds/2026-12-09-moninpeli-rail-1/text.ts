// The round's words, Finnish only: the round is reviewed in Finnish.
// Production words come through the production components. Every person,
// workspace and message is synthetic.

export type Who = "aino" | "ville" | "maija";
export const NAMES: Record<Who, string> = {
  aino: "Aino Laine",
  ville: "Ville Virtanen",
  maija: "Maija Koski",
};
export const first = (w: Who) => NAMES[w].split(" ")[0];
/** Genitive of a first name for "Ainon keskustelu". */
export const GEN: Record<Who, string> = { aino: "Ainon", ville: "Villen", maija: "Maijan" };

export type Viewer = "owner" | "guest";

export const T = {
  title: "Moninpeli: keskustelut vasemmassa palkissa · kierros 1",
  intro:
    "Moninpelit vasemmassa palkissa omistajalle (Aino) ja osallistujalle (Ville). Suunnissa 1–3 koko palkki vierii yhtenä alueena. Kokeile tapahtumia ja vaihda katsojaa; Paljon tuo 24 työtilaa ja 40 keskustelua.",
  directions: ["Nykytila", "1 Laatikko", "2 Oma osio", "3 Vuorossa"],
  lines: [
    "Tuotanto tänään: Jaettu kanssasi näyttää kutsujan nimen ja Kutsu-merkin, liitytty keskustelu jää samaan listaan, omistajan rivissä ei ole moninpelin merkkiä, ja palkin osat vierivät kukin erikseen.",
    "Jaettu kanssasi on pelkkä kutsulaatikko: kutsu on kaksirivinen (otsikko, kuka kutsui ja milloin). Liittymisen jälkeen keskustelu on kerran tavallisissa osioissa (Sinun vuorosi, Käynnissä, Hiljaiset) moninpelin merkillä, läsnäolijoilla ja lukemattomien määrällä.",
    "Kaikki moninpelit ovat omassa Moninpelit-osiossaan palkin ylimpänä: kutsut ja liitytyt, omat ja muiden. Rivin toinen rivi kertoo vuoron ja ihmiset; tavallisissa osioissa moninpelejä ei ole.",
    "Erillistä kutsulistaa ei ole: kutsu on yksirivinen rivi Sinun vuorosi -osiossa, koska se odottaa vastaustasi, ja rivin lopussa lukee kuka kutsui. Liitytty keskustelu on tavallisissa osioissa kuten suunnassa 1.",
  ],
  viewer: "Katsoja",
  viewers: { owner: "Aino (omistaja)", guest: "Ville (osallistuja)" } as Record<Viewer, string>,
  theme: "Teema",
  themes: { light: "Päivä", dark: "Yö" },
  many: "Paljon työtiloja",
  phone: "Puhelin",
  events: "Tapahtumat:",
  evVilleWrites: "Ville kirjoittaa",
  evAsk: "Agentti kysyy Ainolta",
  evReply: "Agentti vastaa Villelle",
  evJoin: "Ville liittyy jäsenkirjeeseen",
  evArchive: "Maija arkistoi keskustelunsa",
  reset: "Alusta",
  notHere: "Ei tällä kierroksella.",

  // The conversations
  ws: { yhdistys: "yhdistyssivut", kirjasto: "kotikirjasto", pyora: "pyorakerho", kotisivu: "kotisivu" },
  kevat: "Kevätjuhlan ohjelma",
  kirje: "Jäsenkirje joulukuulle",
  talkoo: "Talkoopäivän ilmoittautumiset",
  aukiolo: "Kirjaston aukioloajat",

  // Round marks
  mpMark: "Moninpeli",
  mpGlyph: "Moninpeli",
  invitedBy: (who: string, when: string) => `${who} kutsui sinut · ${when}`,
  invitedShort: (who: string) => `${who} kutsui`,
  inviteWord: "Kutsu",
  unread: (n: number) => (n === 1 ? "1 uusi" : `${n} uutta`),
  unreadSaid: (n: number, who: string) => (n === 1 ? `1 uusi viesti: ${who}` : `${n} uutta viestiä: ${who}`),
  here: (names: string) => `Paikalla: ${names}`,
  typing: (who: string) => `${who} kirjoittaa…`,
  ownerConv: (who: Who) => `${GEN[who]} keskustelu`,
  sectionMp: "Moninpelit",
  sectionInvites: "Kutsut",
  // second lines in direction 2
  l2Yours: "Sinun vuorosi",
  l2Waits: (who: string) => `Odottaa ${who}a`,
  rowWaits: (who: string) => `odottaa ${who}a`,
  l2Works: "Agentti työskentelee",
  l2Quiet: "Hiljainen",
  l2Invite: (who: string) => `${who} kutsui sinut`,
  waitsOwner: (who: string) => `Odottaa omistajaa (${who})`,
  repliedYou: "Agentti vastasi sinulle",
  askedYou: "Agentti kysyy lupaa",

  // The conversation area
  inviteTitle: (who: string) => `${who} kutsui sinut keskusteluun`,
  inviteBody: "Liityttyäsi näet keskustelun ja voit kirjoittaa siihen. Agentti vastaa sinulle tekstillä; työkaluja vaativat toimet odottavat omistajaa.",
  join: "Liity",
  decline: "Ei kiitos",
  composerFor: (title: string) => `Kirjoita: ${title}`,
  seenBy: (n: number) => `Näkyy ${n} ihmiselle`,
  msgs: {
    aino1: "Juhlan ohjelmaan tarvitaan vielä esiintyjien järjestys ja aikataulu.",
    ville1: "Laitoin kuoron toiveen: he haluavat aloittaa ennen puheita.",
    agent1: "Päivitin ohjelmaluonnoksen: kuoro 18.00, puheet 18.20, arpajaiset 19.00. Tallennanko sen tiedostoon `ohjelma.md`?",
    maija1: "Arpajaisten palkinnot ovat valmiina.",
    villeNew: "Voisiko arpajaiset siirtää loppuun?",
    agentReply: "Arpajaiset voi siirtää loppuun; ehdotan 19.30. Aino vahvistaa muutoksen tiedostoon.",
    ordinary: "Tämä on tavallinen keskustelu. Kierroksessa avautuvat moninpelit ja kutsut.",
  },
  ownerAsk: "Agentti pyytää lupaa kirjoittaa tiedostoon ohjelma.md.",
};

/** Ordinary rows: [id, title, workspace key, section, minutes ago]. */
export type Ord = [string, string, keyof typeof T.ws, "yours" | "running" | "quiet", number];
export const OWNER_ROWS: Ord[] = [
  ["o-tapahtumat", "Tapahtumasivun korjaus", "yhdistys", "yours", 6],
  ["o-rekisteri", "Jäsenrekisterin siivous", "yhdistys", "running", 2],
  ["o-hakemisto", "Hakemiston rakenne", "yhdistys", "quiet", 95],
  ["o-lainat", "Lainaushistorian tuonti", "kirjasto", "quiet", 300],
  ["o-kansiot", "Kansikuvien haku", "kirjasto", "quiet", 1500],
];
export const GUEST_ROWS: Ord[] = [
  ["g-reitti", "Reittikartan päivitys", "pyora", "yours", 12],
  ["g-galleria", "Kuvagallerian koko", "kotisivu", "running", 1],
  ["g-kalenteri", "Ajokalenteri keväälle", "pyora", "quiet", 80],
  ["g-favicon", "Favicon ja otsikot", "kotisivu", "quiet", 2900],
];
const MANY_WORDS = [
  "talous", "kuvat", "arkisto", "uutiskirje", "kerhot", "varaukset", "kalusto", "lomakkeet", "kartat", "jasenet",
  "tapahtumat", "lahjoitukset", "nuoret", "kurssit", "saunavuorot", "kioski", "tiedotteet", "ohjeet", "kilpailut", "huolto", "vieraskirja", "saatiot",
];
export const MANY_WS = MANY_WORDS.map((w) => `${w}`);
const MANY_TITLES = [
  "Budjetin vertailu", "Kuvien pakkaus", "Vanhat pöytäkirjat", "Uutiskirjeen pohja", "Kerhojen sivut", "Varauskalenteri",
  "Kaluston luettelo", "Lomakkeen kentät", "Karttatasot", "Jäsenmaksujen muistutus", "Tapahtumien syöte", "Lahjoitusraportti",
  "Nuorisoillan juliste", "Kurssien hinnat", "Saunavuorojen jako", "Kioskin hinnasto", "Tiedotepohja", "Käyttöohjeen päivitys",
  "Tulosluettelo", "Huoltokirja", "Vieraskirjan siivous", "Säätiön hakemus", "Talousarvion liite", "Kuva-arkiston nimet",
  "Arkiston järjestys", "Uutiskirjeen tilastot", "Kerhojen yhteystiedot", "Varausten vahvistus", "Kaluston lainat",
  "Lomakkeen saavutettavuus", "Karttojen värit", "Jäsenlistan tuonti", "Tapahtumien kuvat", "Lahjoitusten kuittaus", "Nuorten kysely",
];
export const manyRows = (prefix: string): Ord[] =>
  MANY_TITLES.map((t, i) => [`${prefix}-m${i}`, t, "yhdistys", i % 9 === 4 ? "running" : "quiet", 200 + i * 170] as Ord);
export const manyWsOf = (i: number) => MANY_WS[i % MANY_WS.length];
