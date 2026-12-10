// The round's words, Finnish only: the round is reviewed in Finnish.
// Production words come through the production components and
// web/src/text/multiplayer.ts where they already say the thing. Every person,
// workspace and message is synthetic. Names are interpolated only in the
// nominative, as production does, because the browser cannot inflect them.

export type Who = "aino" | "ville" | "eero";
export const NAMES: Record<Who, string> = {
  aino: "Aino Laine",
  ville: "Ville Virtanen",
  eero: "Eero Salo",
};
// A fixture's genitive for a rail group heading; synthetic names only (as rail round 2).
export const GEN: Record<Who, string> = { aino: "Ainon", ville: "Villen", eero: "Eeron" };
export const first = (w: Who) => NAMES[w].split(" ")[0];

/** The story's moments, in the order they happen. */
export type Step = 1 | 2 | 3 | 4 | 5;

export const T = {
  title: "Moninpeli: läsnäolo ja ilmoitukset",
  intro:
    "Kuka on keskustelussa nyt ja kuka kirjoittaa, ja miten ihminen saa tietää, mitä tapahtui, kun hän oli muualla: kutsu moninpeliin, toisen ihmisen viesti, omistajan päätös osallistujan pyynnöstä ja agentin kysymys omistajalle. Osallistuja (Ville) vasemmalla, omistaja (Aino) oikealla samalla hetkellä. Kaikissa suunnissa vasen palkki näyttää sovitut merkit (kuvake ja luku, kutsu lihavoituna Sinun vuorosi -rivinä), ja ääni soi kerran, kun keskustelu siirtyy Sinun vuorosi -osioon, kuten nyt. Suunnat eroavat siinä, mitä tämän lisäksi on.",
  directions: ["1 Palkissa", "2 Keskustelussa", "3 Ilmoituksena"],
  lines: [
    "Uutiset odottavat palkissa eivätkä keskeytä avointa keskustelua. Läsnäolo on ihmisten valikossa (paikalla, kirjoittaa, kävi klo …), ja kirjoittajan nimi näkyy sirurivillä ihmisten sirun vieressä.",
    "Kaikki näkyy keskustelussa, jota katsot. Lanka näyttää, mihin asti kukin on lukenut ja kuka kirjoittaa; muun keskustelun uutinen tulee sirurivin siruksi; palatessa lanka avautuu kohtaan ”Uutta, kun olit poissa”.",
    "Uutinen tulee luo: Habitatin ilmoitus kulmaan, missä ikinä olet, ja järjestelmän ilmoitus, kun Habitat on taustalla. Läsnäolo on keskustelun yläpalkin tilarivillä (paikalla, kirjoittaa).",
  ],
  stepLabel: "Vaihe",
  steps: {
    1: "1 Aino kutsuu",
    2: "2 Paikalla, Eero kirjoittaa",
    3: "3 Agentti kysyy Ainolta",
    4: "4 Aino päätti, Eero kirjoitti",
    5: "5 Ville palaa",
  } as Record<Step, string>,
  stepNotes: {
    1: "Aino aloitti moninpelin ja kutsui Villen ja Eeron. Ville on omassa keskustelussaan. Avaa kutsu Villen kehyksestä (palkin rivi, siru tai ilmoitus suunnasta riippuen).",
    2: "Ville ja Eero liittyivät. Kaikki kolme ovat paikalla, ja Eero kirjoittaa. Avaa ihmisten siru nähdäksesi valikon.",
    3: "Ville pyysi jotain, mikä tarvitsee työkaluja, ja agentti pysähtyi odottamaan omistajaa. Aino on toisessa keskustelussa. Ville näkee, ettei Aino ole paikalla. Avaa keskustelu Ainon kehyksestä ja päätä.",
    4: "Ville siirtyi omaan keskusteluunsa. Sillä välin Aino salli pyynnön ja Eero kirjoitti. Ville saa tietää molemmista. Aino on keskustelussa: Eero kirjoittaa taas, ja Ville kävi viimeksi klo 14.06. Avaa keskustelu Villen kehyksestä.",
    5: "Ville palasi moninpeliin. Mitä hän näkee ensin, ja mitä Aino näkee hänen palatessaan.",
  } as Record<Step, string>,
  theme: "Teema",
  themes: { light: "Päivä", dark: "Yö" },
  reset: "Alusta",
  guestSide: "Osallistuja · Ville",
  ownerSide: "Omistaja · Aino",
  desk: "Työpöytä",
  phone: "Puhelin 390 px",
  osTitle: "Kun Habitat on taustalla",
  osNote:
    "Järjestelmän ilmoitus samoista asioista kuin Habitatin ilmoitus, vain Sinun vuorosi -tapahtumista. Työpöydällä selaimen ilmoitus, puhelimessa asennetun Habitatin ilmoitus. Napautus avaa keskustelun.",
  osApp: "Habitat",
  osNow: "nyt",
  rowLabel: "Keskustelun sirut",

  // Sound and tab title, said under each frame.
  soundPlays: (why: string) => `Ääni soi: ${why}`,
  soundQuiet: "Ei ääntä",
  tabTitle: (n: number) => (n ? `Välilehti: (${n}) Habitat` : "Välilehti: Habitat"),
  why: {
    invite: "kutsu tuli Sinun vuorosi -osioon",
    decision: "Ainon päätös toi keskustelun Sinun vuorosi -osioon",
    ask: "agentti kysyy sinulta",
  },

  // Workspaces and conversations.
  mpWorkspace: "yhdistys-sivut",
  mpTitle: "Kevään tapahtumasivu",
  villeWs: "kotisivu",
  villeTitle: "Yhteystietolomake",
  villeTitle2: "Kuvien pakkaus",
  ainoWs: "jasenrekisteri",
  ainoTitle: "Jäsenrekisterin siivous",
  ownerConv: (w: Who) => `${GEN[w]} keskustelu`,
  ownerOf: (name: string) => `Omistaja: ${name}`,
  model: "Claude Sonnet 5.5",
  modelId: "anthropic/claude-sonnet-5-5",
  mpMark: "Moninpeli",
  working: "Työskentelee",
  waitingOwner: "Odottaa päätöstäsi",
  waitingGuest: "Odottaa omistajaa",

  // Rail row words (production row: the description says who).
  railInvite: "Kutsu",
  railInvited: (owner: string) => `Kutsu · ${owner} kutsui sinut moninpeliin`,
  railDecided: (owner: string) => `${owner} salli pyyntösi`,
  railAsk: "Agentti kysyy lupaa",
  railAskSaid: (who: string) => `Agentti odottaa päätöstäsi · Pyytäjä: ${who}`,
  railUnread: (n: number, who: string) => (n === 1 ? `1 uusi viesti: ${who}` : `${n} uutta viestiä: ${who}`),

  // The people chip and menu (people round 2) with presence.
  peopleLabel: (n: number, here: number) => `Keskustelun ihmiset: ${n}, paikalla ${here}`,
  menuTitle: "Keskustelun ihmiset",
  you: "Sinä",
  roleOwner: "Omistaja",
  roleParticipant: "Osallistuja",
  states: {
    here: "Paikalla",
    typing: "Kirjoittaa…",
    invited: "Kutsuttu, ei ole vielä avannut",
    seen: (time: string) => `Kävi viimeksi klo ${time}`,
  },
  presenceHelp: "Paikalla on se, jolla keskustelu on auki nyt. Kirjoittaa näkyy, kun hän kirjoittaa viestiä.",
  modelLabel: "Malli",
  modelServer: "Palvelimen malli",
  settingsTitle: "Tämä moninpeli",
  guestModel: "Malli on palvelimen, ei sinun eikä omistajan oma.",
  ownerModelNote: "Ylläpitäjä on valinnut mallin moninpeliä varten. Omia AI-tunnuksiasi tai kiintiötäsi ei käytetä.",

  // Direction 1: who writes, beside the chip.
  typingRow: (name: string) => `${name} kirjoittaa…`,
  // Direction 2: in the thread.
  seenBy: (names: string) => `Lukenut tähän asti: ${names}`,
  typingBubble: "kirjoittaa…",
  sinceAway: (n: number) => (n === 1 ? "Uutta, kun olit poissa · 1 tapahtuma" : `Uutta, kun olit poissa · ${n} tapahtumaa`),
  chipOpen: (title: string, what: string) => `${title}: ${what}. Avaa keskustelu`,
  chipInvite: (owner: string) => `${owner} kutsui sinut`,
  chipDecided: (owner: string, n: number) => (n ? `${owner} salli pyyntösi · ${n} uusi viesti` : `${owner} salli pyyntösi`),
  chipAsk: "odottaa päätöstäsi",
  // Direction 3: the header's presence line, the toast.
  headPresence: (here: string) => `Paikalla: ${here}`,
  headAway: (who: string, time: string) => `${who} kävi klo ${time}`,
  headTyping: (who: string) => `${who} kirjoittaa…`,
  toastOpen: "Avaa",
  toastClose: "Sulje ilmoitus",
  toastInviteTitle: (owner: string) => `${owner} kutsui sinut moninpeliin`,
  toastInviteBody: (title: string) => `${title}. Liityt avaamalla keskustelun.`,
  toastDecisionTitle: (owner: string) => `${owner} salli pyyntösi`,
  toastDecisionBody: (title: string, who: string) => `${title}. Agentti jatkoi pyynnöstäsi. Lisäksi 1 uusi viesti: ${who}.`,
  toastAskTitle: (who: string) => `${who} pyytää työkaluja`,
  toastAskBody: (title: string) => `${title}. Agentti on pysähtynyt ja odottaa päätöstäsi.`,
  osInvite: (owner: string, title: string) => [`${owner} kutsui sinut moninpeliin`, title],
  osDecision: (owner: string, title: string) => [`${owner} salli pyyntösi`, title],
  osAsk: (who: string, title: string) => [`Agentti odottaa päätöstäsi`, `${title} · Pyytäjä: ${who}`],

  // The stopped state (participant view round 2, Kentässä).
  guestTitle: "Pyyntösi odottaa omistajan päätöstä",
  guestLeadShort: "Agentti ei jatka ennen päätöstä. Voit kirjoittaa lisää.",
  guestOwnerAway: (owner: string, time: string) => `${owner} ei ole paikalla, kävi klo ${time}.`,
  withdraw: "Peru pyyntö",
  ownerLeadShort: "Agentti odottaa päätöstäsi.",
  lineAllowed: (owner: string) => `${owner} salli pyyntösi. Agentti jatkoi siitä omistajan työkaluilla.`,
  lineAllowedOwner: (who: string) => `Sallit pyynnön (${who}). Agentti jatkoi siitä työkaluillasi.`,
  lineDeclinedOwner: (who: string) => `Et sallinut pyyntöä (${who}). Agentti ei tehnyt sitä.`,
  lineStarted: "Aino aloitti moninpelin. Malli: Claude Sonnet 5.5 (palvelimen).",

  // Conversation content.
  m1: "Tehdään kevään tapahtumasivu: talkoot 12.4. ja kevätkokous 26.4. Ville ja Eero tuntevat tapahtumat, kutsun heidät mukaan.",
  r1: "Selvä. Teen tapahtumille omat osiot tiedostoon `sivut/tapahtumat.md`, kun tiedot ovat koossa. Kertokaa paikat ja ajat.",
  v1: "Hei! Talkoista tiedän eniten, kerron kohta.",
  e1: "Kevätkokous on seurakuntatalolla su 26.4. klo 18.",
  v2: "Lisää talkoot tapahtumasivulle ja aja testit, kiitos. Kerhotalon piha la 12.4. klo 10–14.",
  rStop:
    "Tähän tarvitsen työkaluja: lisäisin talkoot tiedostoon `sivut/tapahtumat.md` ja ajaisin `make test`. Pysähdyn tähän, kunnes omistaja päättää.",
  r4: "Lisäsin talkoot tiedostoon `sivut/tapahtumat.md`: kerhotalon piha la 12.4. klo 10–14. `make test` meni läpi.",
  e2: "Laitetaanko kokouskutsuun maininta kahvitarjoilusta?",
  // Ville's own conversation.
  vo1: "Lomakkeen lähetä-painike ei tee mitään mobiilissa. Katso mikä on vialla.",
  vo1r: "Painike jäi sivupalkin alle alle 400 px leveydellä. Korjasin tiedoston `css/lomake.css` (z-index ja marginaali) ja testasin 360 px leveydellä.",
  vo2: "Hyvä. Lisää vielä kenttään puhelinnumeron muoto.",
  vo2r: "Lisäsin kenttään muodon `+358 40 123 4567` ja tarkistuksen, joka hyväksyy välilyönnit.",
  // Aino's other conversation.
  ao1: "Poista jäsenrekisteristä rivit, joilla ei ole sähköpostia eikä puhelinta, ja kerro montako niitä oli.",
  ao1r: "Rivejä oli 14. Siirsin ne tiedostoon `poistetut-2026.csv` enkä poistanut mitään lopullisesti. Jäljellä on 212 jäsentä.",
};
