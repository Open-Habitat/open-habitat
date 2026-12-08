// Invented people, workspace and conversation. Nothing here names a real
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
export const OTHER_CONV = "Talkoolistan siistiminen";
export const OWN_QUIET = "Jäsenkirjeen luonnos";
export const OSKARI_CONV = "Kesäteatterin aikataulu";
export const SERVER_MODEL = "claude-sonnet-4-5";
export const SERVER_MODEL_2 = "gpt-5.1-mini";
export const OWN_MODEL = "gpt-5.1 · ChatGPT-tilaus";
export const DAY = "ma 8.12.2026";

/** One line per direction at the top of the page: what differs. */
export const LINES = [
  "Nyt: tuotanto tänään (multiplayer-kokeilu käytössä). Jokaisen ruudun vasen sarake.",
  "1 · Paikat: nykyiset osat pysyvät paikallaan, ja kunkin suunnitelman aukko korjataan siinä, missä se on (kutsu ihmisrivillä, liittynyt keskustelu normaaleihin osioihin, Muista hyväksyntä henkilön rivillä).",
  "2 · Ihmiset yhdessä: ihmiset, kutsu, oikeudet ja muistetut hyväksynnät kootaan yhteen Ihmiset-paneeliin keskustelun oikeaan reunaan, ja keskustelu näyttää pyynnön ja agentin vastauksen parina.",
];
export const RECOMMEND =
  "Suositus: 1 · Paikat useimmissa ruuduissa, koska se on lähellä tuotantoa ja jokainen aukko korjautuu erikseen. Kahdesta kohdasta 2 kannattaa harkita: kutsu Sinun vuorosi -osiossa (ruutu 1) ja vastauksen saaja näkyvissä (ruutu 3). Ruudun 6 kysymys (oma vuoro osallistujalle) on ainoa, joka tarvitsee uuden hostin tiedon.";

export const MSG = {
  ainoStart:
    "Tehdään kevätjuhlan ilmoittautumislomake sivuille. Kentät: nimi, aikuisten ja lasten määrä, ruokavaliot.",
  agentStart:
    "Lisäsin lomakkeen sivulle `sivut/kevatjuhla.md` ja taulukon `data/ilmoittautumiset.csv`. Ruokavaliot ovat vapaatekstinä.",
  villeAsk:
    "Voisiko ruokavaliot olla valintoina? Gluteeniton, laktoositon, vegaani ja muu.",
  agentVille:
    "Valinnat sopivat hyvin. Ehdotan kenttää, jossa on neljä valintaruutua ja Muu-kohtaan tekstikenttä. Lomakkeen muuttaminen vaatii tiedostojen muokkausta, joten se odottaa Ainon päätöstä.",
  maijaAsk: "Lasten määrälle riittää 0–6, isompia ryhmiä ei ole tullut.",
  agentMaija:
    "Hyvä rajaus. Lasten määrä on silloin valikko 0–6. Tämäkin muutos odottaa, että Aino sallii tiedostojen muokkauksen.",
  ainoMore: "Kiitos molemmille. Tehdään nuo.",
  villeTools:
    "Päivitä lomakkeen ruokavaliot valinnoiksi ja aja testit, niin nähdään että lähetys toimii.",
  agentTextOnly:
    "Teen sen mielelläni, mutta tarvitsen tähän tiedostojen muokkausta ja testien ajoa. Kerroin Ainolle, että pyyntösi odottaa hänen päätöstään.",
  agentAfter: "Ruokavaliot ovat nyt valintoja ja testit menivät läpi (12/12).",
  villeShot:
    "Tältä lomake näyttää puhelimessa, Lähetä-painike jää näppäimistön alle.",
  agentShot:
    "Näen kuvasta, että painike jää näkymän alareunaan. Ehdotan, että lomakkeen alareuna pysyy näkyvissä kirjoitettaessa.",
};

export const TOOL_ARGS = '{\n  "command": "npm test -- lomake"\n}';
export const PROCS = [
  { cmd: "npm run dev -- --port 5173", at: "14.21", ago: "9 min" },
  {
    cmd: "node scripts/tuo-ilmoittautumiset.mjs --watch",
    at: "14.24",
    ago: "6 min",
  },
];

/** Operations a remembered approval can cover: synthetic, reviewed, bounded. */
export const OPS = [
  {
    id: "read",
    label: "Lue tähän keskusteluun jaettuja tiedostoja",
    hint: "Vain tiedostot, joita keskustelussa on jo näytetty.",
  },
  {
    id: "edit",
    label: "Muokkaa tiedostoja kansiossa sivut/",
    hint: "Ei muita kansioita, ei poistoja.",
  },
  {
    id: "test",
    label: "Aja testit (npm test)",
    hint: "Vain tämä komento, ei muita komentoja.",
  },
] as const;

export const T = {
  nowBadge: "Nyt",
  both: "1 ja 2",
  same: "ennallaan",
  enlarge: "Suurenna",
  shrink: "Pienennä",
  desktop: "Työpöytä",
  phone: "Puhelin",
  ownerEyes: (n: string) => `${n} (omistaja)`,
  guestEyes: (n: string) => `${n} (osallistuja)`,
  notInRound: "Ei tässä kierroksessa.",
  mpMark: "Moninpeli",
  serverModel: (m: string) => `${m} · palvelimen avain`,
  // Direction 1/2 copy for invite and the invite page.
  inviteLead1:
    "Kutsuttu näkee keskustelun liityttyään. Agentti vastaa hänelle palvelimen mallilla ja tekstillä, kunnes sallit työkalut. Tiedostosi ja yhteytesi eivät ole hänen käytössään.",
  inviteWhose1: (owner: string) =>
    `Agentti vastaa sinulle tekstillä. Jos pyyntösi tarvitsee työkaluja, ${owner} päättää. Keskustelu käyttää palvelimen mallia.`,
  alreadyIn: "Mukana",
  peopleTitle: "Ihmiset",
  addPerson: "Lisää ihminen",
  searchPeople: "Hae palvelimen käyttäjistä",
  waitingJoin: "Kutsuttu · ei vielä liittynyt",
  you: "sinä",
  invitesInTurn: "Kutsu",
  joinedLine: "Liityit keskusteluun.",
  stripText1: (others: string, owner: string) =>
    `${others} näkevät viestisi. Agentti vastaa sinulle tekstillä; työkaluja vaativat pyynnöt odottavat omistajaa (${owner}).`,
  writeAll: "Kirjoita kaikille",
  whatCan: "Mitä agentti voi tehdä pyynnöstäsi?",
  whatCanBody: (owner: string) =>
    `Agentti vastaa sinulle tekstillä. Kun pyyntö tarvitsee tiedostoja tai komentoja, ${owner} päättää, saako se jatkaa.`,
  answerTo: (n: string) => `Vastaus: ${n}`,
  textOnly: "vain teksti",
  pairOf: (n: string) => `Pyytäjä: ${n}`,
  pairWaits: (owner: string) =>
    `Agentti vastasi tekstillä. Työkaluja vaativa osa odottaa omistajaa (${owner}).`,
  // Remembered approval.
  allowAllRequest: "Salli kaikki tälle pyynnölle",
  rememberLink: (n: string) => `Muista hyväksyntä henkilölle ${n}…`,
  rememberTitle: (n: string) =>
    `Muistetaanko työkalujen hyväksyntä henkilölle ${n}?`,
  rememberLead: (n: string) =>
    `Hänen (${n}) uusiin pyyntöihinsä tässä keskustelussa agentti voi käyttää valittuja toimia kysymättä sinulta joka kerta. Muut työkalut odottavat edelleen hyväksyntääsi. Voit lopettaa muistamisen Ihmiset-paneelista.`,
  rememberConfirm: "Muista tässä keskustelussa",
  rememberScope:
    "Muistaminen ei koske muita ihmisiä, muita keskusteluja eikä erillisiä vahvistuksia. Se päättyy, jos henkilö poistetaan tai kutsutaan uudelleen.",
  remembered: (n: number) => `Hyväksyntä muistettu (${n})`,
  stopRemember: "Lopeta muistaminen",
  rememberedLine: (n: string, ops: string) =>
    `Muistit henkilölle ${n} hyväksynnän tässä keskustelussa: ${ops}.`,
  usedRemembered: (op: string, n: string) =>
    `Agentti käytti muistettua hyväksyntää: ${op}. Pyytäjä: ${n}.`,
  stoppedRemember: (n: string) =>
    `Lopetit hyväksynnän muistamisen henkilöltä ${n}.`,
  allowOnce: "Salli tämä kerta",
  allowAlways: (n: string, op: string) => `Salli aina henkilölle ${n}: ${op}`,
  ladder: ["Vain teksti", "Muistetut toimet", "Täydet oikeudet"] as const,
  ladderHint: [
    "Agentti vastaa tekstillä. Työkalut odottavat sinua.",
    "Valitut toimet ilman kysymistä, muut odottavat sinua.",
    "Agentti toimii hänen viesteistään sinun käyttäjänäsi.",
  ],
  // Rail.
  sec: {
    yours: "Sinun vuorosi",
    running: "Käynnissä",
    quiet: "Hiljaiset",
    shared: "Jaettu kanssasi",
  },
  waitsOwner: (_n: string) => "odottaa omistajaa",
  answeredYou: "Vastaus sinulle",
  scenario: [
    "Agentti odottaa Ainon päätöstä Villen pyynnöstä",
    "Agentti vastasi Villelle",
    "Aino kirjoitti, kukaan ei kysy Villeltä",
  ],
  // Start.
  newConversation: "Uusi keskustelu",
  multiplayer: "Moninpeli",
  whoInvite: "Ketä kutsut?",
  modelLabel: "Malli",
  modelServerNote:
    "Palvelimen avain. Ylläpitäjä valitsee, mitkä mallit ovat moninpelissä tarjolla.",
  modelFixedNote:
    "Ylläpitäjä on valinnut moninpelien mallin. Sitä ei vaihdeta keskustelussa.",
  start: "Aloita moninpeli",
  defaultModel: "oletus",
  started: (m: string) =>
    `Moninpeli aloitettiin. Malli: ${m} (palvelimen avain).`,
  inviteAnywhere:
    "Tänään Kutsu on jokaisen keskustelun ihmisrivillä, ja osallistujan vuorot käyttävät omistajan omaa mallia ja tunnusta.",
  // Screenshot.
  screenshot: "Kuvakaappaus",
  screenshotHint: "Liitä tai valitse kuvakaappaus",
  shotVisible: "Näkyy keskustelun ihmisille ja lähetetään keskustelun malliin.",
  shotRemove: "Poista kuva",
  noImages: "Tämän keskustelun malli ei ota kuvia vastaan. Teksti toimii.",
  pasteNothing:
    "Liitit kuvan: tuotannossa mitään ei tapahdu, koska osallistujan kenttä on vain tekstiä.",
  pasteImage: "Liitä kuva (simuloitu)",
  modelNoImages: "Malli ei tue kuvia",
  // Removal.
  reasons: [
    "Poistettu",
    "Arkistoitu",
    "Omistajan palvelu ei käynnissä",
  ] as const,
  removedTitle: (o: string) => `${o} poisti sinut keskustelusta`,
  removedBody:
    "Et näe keskustelua enää. Viestisi jäivät keskusteluun, ja omistaja näkee ne edelleen.",
  archivedTitle: (o: string) => `${o} arkistoi keskustelun`,
  archivedBody:
    "Arkistoitua keskustelua ei voi avata muille. Jos tarvitset sitä, pyydä omistajaa avaamaan se uudelleen.",
  offlineTitle: (o: string) => `Keskustelu ei ole juuri nyt tavoitettavissa`,
  offlineBody: (o: string) =>
    `Omistajan (${o}) palvelu ei ole käynnissä. Keskustelu palaa, kun se käynnistyy. Yritetään uudelleen minuutin välein.`,
  at: (t: string) => `${DAY} klo ${t}`,
  dismiss: "Poista listalta",
  unreachable: "ei tavoitettavissa",
};
