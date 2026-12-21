// The round's words and its one story, Finnish only: the round is reviewed in
// Finnish. Production words come through the production components and
// web/src/text/multiplayer.ts where they already say the thing. Example
// Studio, its people and the screenshot are invented. Names are interpolated
// only in the nominative, as production does.

export type Who = "aino" | "ville" | "eero" | "maija";
export const NAMES: Record<Who, string> = {
  aino: "Aino Laine",
  ville: "Ville Virtanen",
  eero: "Eero Salo",
  maija: "Maija Koski",
};
export const first = (w: Who) => NAMES[w].split(" ")[0];
/** Everyone who sees Ville's message besides Ville. */
export const AUDIENCE: Who[] = ["aino", "eero", "maija"];

export type Dir = 1 | 2;
/** queued: people see it, the agent has not read it. cancelled: the sender
 * took it back before the agent read it. */
export type Sent = { id: string; who: Who; text: string; shot?: string; state: "queued" | "read" | "cancelled" };
export type Story = {
  /** Whether the conversation's model reads images. */
  reads: boolean;
  /** The person tried to add an image although the model does not read them. */
  refused: boolean;
  /** Eero's request that needs tools (the settled Kentässä dock). */
  wait: "none" | "pending" | "allow" | "decline";
  /** The one screenshot under review in Ville's browser; nobody else has it. */
  shot: string | null;
  sent: Sent[];
  /** Replaces the field's text in one person's frames when n changes. */
  field: { n: number; who: Who; text: string };
};

const svg = (body: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="800" viewBox="0 0 1280 800" font-family="Helvetica, Arial, sans-serif">${body}</svg>`)}`;
const input = (y: number, label: string, value: string) =>
  `<text x="340" y="${y}" font-size="17" fill="#4a5568">${label}</text><rect x="340" y="${y + 12}" width="600" height="46" rx="6" fill="#fff" stroke="#b6bfcc"/><text x="358" y="${y + 42}" font-size="18" fill="#1f2937">${value}</text>`;
/** A browser window with the booking form, and two things its sender may not
 * have meant to share: another tab's name and a message notification. */
export const SHOT = svg(
  `<rect width="1280" height="800" fill="#eef1f5"/>
  <rect width="1280" height="52" fill="#cfd6e0"/>
  <path d="M16 52V20a8 8 0 0 1 8-8h272a8 8 0 0 1 8 8v32z" fill="#fff"/><text x="36" y="38" font-size="16" fill="#1f2937">Varaa aika – Example Studio</text>
  <path d="M312 52V20a8 8 0 0 1 8-8h232a8 8 0 0 1 8 8v32z" fill="#dfe5ed"/><text x="332" y="38" font-size="16" fill="#1f2937">Palkat 2026 – taulukko</text>
  <rect y="52" width="1280" height="48" fill="#fff"/><rect x="110" y="60" width="900" height="32" rx="16" fill="#eef1f5"/><text x="130" y="82" font-size="16" fill="#4a5568">example-studio.example/varaa</text>
  <rect x="290" y="130" width="700" height="700" rx="12" fill="#fff" stroke="#d8dee7"/>
  <text x="340" y="190" font-size="30" font-weight="700" fill="#17324d">Varaa aika studioon</text>
  ${input(232, "Nimi", "Testi Asiakas")}${input(322, "Palvelu", "Tuotekuvaus, 2 tuntia")}${input(412, "Päivä", "15.1.2027")}${input(502, "Toiveet kuvaukseen", "Vaalea tausta")}${input(592, "Laskutusosoite", "")}
  <rect x="340" y="772" width="180" height="50" rx="8" fill="#1d6b57"/><text x="394" y="796" font-size="18" fill="#fff">Lähetä</text>
  <rect x="900" y="116" width="360" height="92" rx="12" fill="#1f2937"/><circle cx="936" cy="162" r="18" fill="#e4b04a"/><text x="968" y="152" font-size="17" font-weight="700" fill="#fff">Uusi viesti · Maija Koski</text><text x="968" y="180" font-size="16" fill="#e5e7eb">Tarjous on 4 200 €, älä kerro</text>`,
);

const CAPTION = "Lähetä-painike jää sivun alareunan alle, kun lomakkeessa on viisi kenttää. Mistä se johtuu?";

const base: Story = { reads: true, refused: false, wait: "none", shot: null, sent: [], field: { n: 0, who: "ville", text: "" } };
const review: Partial<Story> = { shot: SHOT, field: { n: 0, who: "ville", text: CAPTION } };
const sent = (state: Sent["state"]): Sent => ({ id: "shot", who: "ville", text: CAPTION, shot: SHOT, state });

/** After a cancel the sending browser still has its own copy. 1 puts it back
 * where it was reviewed; 2 does not open a sheet by itself. */
export function cancelled(s: Story, dir: Dir, id: string): Partial<Story> {
  const m = s.sent.find((x) => x.id === id);
  const next = { sent: s.sent.map((x) => (x.id === id ? { ...x, state: "cancelled" as const } : x)) };
  return dir === 1 && m ? { ...next, shot: m.shot ?? null, field: { n: s.field.n + 1, who: "ville", text: m.text } } : next;
}

export const PRESETS: { id: string; label: string; note: string; make: (dir: Dir) => Story }[] = [
  {
    id: "tyhja",
    label: "Ennen kuvaa",
    note: "Ville painaa Kuvakaappaus tai liittää kuvan kenttään näppäimistöllä. Painike tuo esimerkkikuvan; oman kuvan voi liittää, eikä se lähde tältä sivulta.",
    make: () => base,
  },
  {
    id: "tarkistus",
    label: "Tarkistus",
    note: "Kuva on vain Villen selaimessa, Aino ei näe siitä mitään. Kuvassa on tahallaan välilehti ja ilmoitus, joita Ville ei ehkä halunnut jakaa: huomaako ne tästä?",
    make: () => ({ ...base, ...review }),
  },
  {
    id: "odottaessa",
    label: "Tarkistus, agentti odottaa",
    note: "Agentti odottaa Ainon päätöstä Eeron pyyntöön, kun Ville tarkistaa kuvaansa. Ahtain tilanne puhelimessa.",
    make: () => ({ ...base, ...review, wait: "pending" }),
  },
  {
    id: "ei-kuvia",
    label: "Malli ei lue kuvia",
    note: "Ville yritti liittää kuvan. Kuvaa ei oteta tarkistettavaksi, ja syy näkyy kentän yllä. Sama molemmissa suunnissa.",
    make: () => ({ ...base, reads: false, refused: true }),
  },
  {
    id: "malli-vaihtui",
    label: "Malli vaihtui",
    note: "Keskustelun malli vaihtui kesken tarkistuksen. Kuvaa ei voi lähettää, mutta tekstin voi.",
    make: () => ({ ...base, ...review, reads: false }),
  },
  {
    id: "jonossa",
    label: "Jonossa",
    note: "Ihmiset näkevät kuvan jo, agentti ei ole lukenut sitä. Ville voi perua. Ainon Salli tai Älä salli vie viestin perille.",
    make: () => ({ ...base, wait: "pending", sent: [sent("queued")] }),
  },
  {
    id: "peruttu",
    label: "Peruttu",
    note: "Ville perui ennen kuin agentti luki kuvan. Kuva poistui kaikilta, ja Villen selaimessa on vielä oma kopio.",
    make: (dir) => {
      const s: Story = { ...base, wait: "pending", sent: [sent("queued")] };
      return { ...s, ...cancelled(s, dir, "shot") };
    },
  },
  {
    id: "perilla",
    label: "Perillä",
    note: "Agentti luki kuvan ja vastasi. Lähettäjä ja omistaja näkevät saman viestin; kuva avautuu isoksi painamalla.",
    make: () => ({ ...base, sent: [sent("read")] }),
  },
];

export const T = {
  title: "Moninpeli: osallistujan kuvakaappaus",
  directions: ["1 Kentän yllä", "2 Tarkistusarkki"],
  lines: [
    "Kuva ja sen yleisö ovat viestikentässä tekstin yllä. Keskustelu pysyy näkyvissä, ja viesti lähtee tavallisesta Lähetä-painikkeesta.",
    "Kuva avautuu isona omaan arkkiinsa keskustelun päälle. Ihmiset luetellaan nimeltä, ja viesti lähtee arkin omasta painikkeesta.",
  ],
  stepLabel: "Tilanne",
  theme: "Teema",
  themes: { light: "Päivä", dark: "Yö" },
  guestSide: "Lähettäjä · Ville",
  ownerSide: "Omistaja · Aino",
  desk: "työpöytä",
  phone: "puhelin 390 px",

  workspace: "example-studio-sivut",
  conversation: "Varauslomakkeen viimeistely",
  ownerOf: (name: string) => `Omistaja: ${name}`,
  models: {
    yes: { name: "Claude Sonnet 5.5", id: "anthropic/claude-sonnet-5-5" },
    no: { name: "Example Text 2", id: "example/example-text-2" },
  },
  mpMark: "Moninpeli",
  rowLabel: "Keskustelun ihmiset",
  waitingOwner: "Odottaa päätöstäsi",
  waitingGuest: "Odottaa omistajaa",

  // The people chip and its menu (people rounds 1 and 2, unchanged).
  peopleLabel: (n: number, here: number) => `Keskustelun ihmiset: ${n}, paikalla ${here}`,
  menuTitle: "Keskustelun ihmiset",
  you: "Sinä",
  roleOwner: "Omistaja",
  here: "Paikalla",
  away: "Mukana, ei nyt paikalla",
  modelLabel: "Malli",
  modelServer: "Palvelimen malli",

  // The blocking request (participant round 2, Kentässä, unchanged). Ville is
  // not the one who asked, so he has nothing to withdraw.
  dockGuestTitle: "Agentti odottaa omistajan päätöstä",
  dockGuest: "Voit kirjoittaa lisää.",
  dockOwner: "Agentti odottaa päätöstäsi.",
  queuedCount: (n: number) => (n === 1 ? "Jonossa 1 viesti" : `Jonossa ${n} viestiä`),
  queuedTag: "Jonossa · agentti lukee tämän, kun jatkaa",

  // The screenshot.
  add: "Kuvakaappaus",
  addLabel: "Lisää kuvakaappaus",
  placeholder: "Kirjoita viesti tai liitä kuvakaappaus",
  phonePlaceholder: "Kirjoita viesti agentille",
  captionPlaceholder: "Kirjoita kuvateksti, jos haluat",
  shotName: "Kuvakaappaus",
  reviewTitle: "Tarkista kuvakaappaus",
  seenBy: "Näkevät heti",
  seenByNames: "Aino, Eero ja Maija",
  alsoLater: "Myös myöhemmin liittyvät näkevät kuvan.",
  alsoLaterShort: "sekä myöhemmin liittyvät",
  readBy: "Kuvan lukee",
  serverModel: "palvelimen malli",
  enlarge: "Suurenna",
  removeLabel: "Poista kuvakaappaus",
  open: "Avaa kuvakaappaus isona",
  close: "Sulje",
  caption: "Kuvateksti",
  cancelReview: "Peruuta",
  send: "Lähetä",
  sendTextOnly: "Lähetä vain teksti",
  refusedTitle: "Tämän keskustelun malli ei lue kuvia",
  refusedText: (model: string) => `Malli on ${model}. Kerro asia tekstinä.`,
  changedTitle: "Malli vaihtui, eikä uusi lue kuvia",
  changedText: (model: string) => `Malli on nyt ${model}. Kuvaa ei lähetetty kenellekään.`,
  blockedReason: "keskustelun malli ei lue kuvia",
  cancel: "Peru",
  cancelLabel: "Peru kuvakaappauksen lähetys",
  cancelledYou: "Peruit kuvakaappauksen. Agentti ei lukenut sitä, mutta muut ovat voineet jo nähdä sen.",
  cancelledOther: (name: string) => `${name} perui kuvakaappauksen. Agentti ei lukenut sitä.`,
  reopen: "Avaa kuva uudelleen",

  // Conversation content.
  lineStarted: "Aino aloitti moninpelin.",
  m1: "Viimeistellään varauslomake ennen julkaisua. Ville ja Eero kokeilevat sitä omilla koneillaan.",
  r1: "Hyvä. Lomakkeessa on nyt viisi kenttää ja lähetyspainike. Kertokaa, mikä ei toimi, niin etsin syyn.",
  mEero: "Vaihda painikkeen teksti muotoon Varaa aika ja aja testit.",
  rStop: "Tähän tarvitsen työkaluja: muuttaisin tiedostoa `src/varaus.html` ja ajaisin `npm test`. Pysähdyn tähän, kunnes omistaja päättää.",
  rAllow: "Vaihdoin painikkeen tekstiksi Varaa aika tiedostossa `src/varaus.html`. `npm test` meni läpi.",
  rShot: "Kuvassa lomakkeen kortti jatkuu ikkunan alareunan yli, eikä sivu vieri. Todennäköinen syy on kiinteä korkeus kortin ympärillä. Korjaus on vaihtaa se vähimmäiskorkeudeksi.",
};
