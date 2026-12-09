// The round's words, Finnish only: the round is reviewed in Finnish.
// Production words come through the production components and
// web/src/text/multiplayer.ts where they already say the thing. Every person,
// workspace and message is synthetic. Names are interpolated only in the
// nominative, as production does, because the browser cannot inflect them.

export type Who = "aino" | "ville" | "eero" | "maija";
export const NAMES: Record<Who, string> = {
  aino: "Aino Laine",
  ville: "Ville Virtanen",
  eero: "Eero Salo",
  maija: "Maija Koski",
};
export const first = (w: Who) => NAMES[w].split(" ")[0];

/** The story's moments, in the order they happen. */
export type Step = 1 | 2 | 3 | 4 | 5;
export type Decision = "allow" | "decline" | "withdraw";

export const T = {
  title: "Moninpeli: agentti pysähtyy osallistujan pyyntöön",
  intro:
    "Kun osallistujan (Ville) pyyntö tarvitsee työkaluja, agentti sanoo sen lyhyesti ja pysähtyy. Odottava pyyntö on keskustelun nykyinen tila keskustelun lopussa kentän yllä, kunnes omistaja (Aino) päättää. Muiden sillä välin kirjoittamat viestit näkyvät kaikille heti ja odottavat agenttia jonossa. Päätöksen jälkeen tila muuttuu tavalliseksi riviksi, ja agentti jatkaa siitä. Osallistuja vasemmalla, omistaja oikealla samalla hetkellä. Kehysten painikkeet toimivat: Ainon Salli ja Älä salli, Villen Peru pyyntö sekä kummankin Lähetä vievät tarinaa eteenpäin molemmissa kehyksissä.",
  directions: ["1 Lopussa", "2 Kentässä", "Rinnakkain"],
  lines: [
    "Odottava pyyntö on keskustelun viimeinen kortti. Uudet viestit tulevat sen yläpuolelle, joten kortti pysyy lopussa ja vierii keskustelun mukana.",
    "Odottava pyyntö on telakoitu kirjoituskentän ylle ihmisten sirurivin päälle. Keskustelu päättyy agentin sanoihin ja jonon viesteihin; telakka näkyy aina, vaikka lukija vierittäisi ylös.",
    "Molemmat suunnat puhelimessa samassa vaiheessa, osallistuja ja omistaja.",
  ],
  stepLabel: "Vaihe",
  steps: {
    1: "1 Ville kirjoittaa",
    2: "2 Agentti pysähtyi",
    3: "3 Muut kirjoittavat odottaessa",
    5: "5 Myöhemmin",
  } as Record<1 | 2 | 3 | 5, string>,
  decisionSteps: { allow: "4 Aino salli", decline: "4 Aino ei sallinut", withdraw: "4 Ville perui" } as Record<Decision, string>,
  stepNotes: {
    1: "Ville kirjoittaa pyyntöä, joka tarvitsee työkaluja. Lähetä se kehyksen Lähetä-painikkeella tai valitse vaihe 2.",
    2: "Agentti sanoi, mitä se tekisi, ja pysähtyi. Villelle pyyntö odottaa omistajaa ja hän voi perua sen; Ainolla on päätös samassa kohdassa.",
    3: "Ville täydensi pyyntöään ja Eero kysyi muuta. Viestit näkyvät kaikille, mutta agentti ei vastaa niihin ennen päätöstä; odottava pyyntö pysyy keskustelun lopussa. Kirjoita kehykseen lisää ja lähetä: viesti menee jonoon.",
    5: "Agentti on tehnyt pyynnön ja vastannut jonon viesteihin järjestyksessä. Pysähdyksestä jäi historiaan agentin sanat ja yksi rivi.",
  } as Record<1 | 2 | 3 | 5, string>,
  decisionNotes: {
    allow: "Aino salli. Odotus muuttui riviksi, agentti jatkaa Villen pyyntöä ja lukee hänen täydennyksensä samalla. Eeron viesti on seuraavana.",
    decline: "Aino ei sallinut. Odotus muuttui riviksi, eikä agentti tee pyyntöä. Se jatkaa jonosta ja vastaa nyt Eerolle.",
    withdraw: "Ville perui pyyntönsä itse ennen Ainon päätöstä. Odotus muuttui riviksi, ja agentti jatkaa jonosta: vastaa nyt Eerolle.",
  } as Record<Decision, string>,
  theme: "Teema",
  themes: { light: "Päivä", dark: "Yö" },
  reset: "Alusta",
  guestSide: "Osallistuja · Ville",
  ownerSide: "Omistaja · Aino",
  scrolledSide: "Osallistuja · vierittänyt ylös",
  desk: "Työpöytä",
  phone: "Puhelin 390 px",
  sideBy: "Suunnat rinnakkain puhelimessa",
  rowLabel: "Keskustelun ihmiset",

  workspace: "yhdistys-sivut",
  title1: "Kevään tapahtumasivu",
  ownerOf: (name: string) => `Omistaja: ${name}`,
  model: "Claude Sonnet 5.5",
  modelId: "anthropic/claude-sonnet-5-5",
  mpMark: "Moninpeli",
  working: "Työskentelee",
  waitingOwner: "Odottaa päätöstäsi",
  waitingGuest: "Odottaa omistajaa",

  // The people chip and menu (people rounds 1 and 2, unchanged).
  peopleLabel: (n: number, here: number) => `Keskustelun ihmiset: ${n}, paikalla ${here}`,
  menuTitle: "Keskustelun ihmiset",
  you: "Sinä",
  roleOwner: "Omistaja",
  states: { here: "Paikalla", typing: "Kirjoittaa…", away: "Mukana, ei nyt paikalla" },
  rightsTitle: "Sinun oikeutesi",
  rightsParticipant: (owner: string) =>
    `Agentti vastaa viesteihisi tekstillä. Jos pyyntösi tarvitsee työkaluja, kuten tiedostojen muuttamista tai komentojen ajamista, agentti pysähtyy ja omistaja päättää, saako se jatkaa. Omistaja: ${owner}.`,
  stopTitle: "Pysäyttäminen",
  stopText:
    "Kun agentti työskentelee, voit pysäyttää sen vastauksen, kenen tahansa viestistä se alkoi. Ohjelmia, jotka agentti on jo käynnistänyt, et voi pysäyttää; ne ovat omistajan.",
  modelLabel: "Malli",
  modelServer: "Palvelimen malli",
  guestModel: "Malli on palvelimen, ei sinun eikä omistajan oma.",
  ownerModelNote: "Ylläpitäjä on valinnut mallin moninpeliä varten. Omia AI-tunnuksiasi tai kiintiötäsi ei käytetä.",
  settingsTitle: "Tämä moninpeli",

  // The stopped state.
  guestTitle: "Pyyntösi odottaa omistajan päätöstä",
  guestLead: "Agentti on pysähtynyt eikä jatka ennen päätöstä. Voit kirjoittaa lisää: agentti lukee viestisi, kun jatkaa.",
  guestLeadShort: "Agentti ei jatka ennen päätöstä. Voit kirjoittaa lisää.",
  withdraw: "Peru pyyntö",
  ownerLead: "Agentti odottaa päätöstäsi. Viestit, jotka kirjoitetaan sillä välin, odottavat jonossa.",
  ownerLeadShort: "Agentti odottaa päätöstäsi.",
  queuedCount: (n: number) => (n === 1 ? "Jonossa 1 viesti" : `Jonossa ${n} viestiä`),
  queuedTag: "Jonossa · agentti lukee tämän, kun jatkaa",
  nextTag: "Jonossa · seuraavana",
  guestPlaceholder: "Kirjoita viesti · agentti lukee sen, kun jatkaa",
  ownerPlaceholder: "Kirjoita viesti · agentti lukee sen päätöksesi jälkeen",

  // After the decision: the stopped state as a plain line.
  lineAllowedYou: (owner: string) => `${owner} salli pyyntösi. Agentti jatkaa siitä omistajan työkaluilla.`,
  lineDeclinedYou: (owner: string) => `${owner} ei sallinut pyyntöäsi. Agentti ei tee sitä ja jatkaa jonosta.`,
  lineWithdrawnYou: "Peruit pyyntösi. Agentti jatkaa jonosta.",
  lineWithdrawn: (name: string) => `${name} perui pyyntönsä, joten agentti ei toimi sen pohjalta.`,

  lineStarted: "Aino aloitti moninpelin. Malli: Claude Sonnet 5.5 (palvelimen).",

  // Conversation content.
  draft: "Lisää talkoot tapahtumasivulle ja aja testit, kiitos. Talkoot ovat kerhotalon pihalla la 12.4. klo 10–14.",
  m1: "Tehdään kevään tapahtumasivu: talkoot 12.4. ja kevätkokous 26.4. Ville ja Eero tuntevat tapahtumat, kutsun heidät mukaan.",
  r1: "Selvä. Teen tapahtumille omat osiot tiedostoon `sivut/tapahtumat.md`, kun tiedot ovat koossa. Kertokaa paikat ja ajat.",
  m2: "Lisää talkoot tapahtumasivulle ja aja testit, kiitos. Talkoot ovat kerhotalon pihalla la 12.4. klo 10–14.",
  rStop:
    "Tähän tarvitsen työkaluja: lisäisin talkoot tiedostoon `sivut/tapahtumat.md` ja ajaisin `make test`. Pysähdyn tähän, kunnes omistaja päättää.",
  mAdd: "Lisää myös, että sateella ollaan kerhotalon sisällä.",
  m3: "Voitko kirjoittaa kevätkokouksen kutsuun lyhyen saatteen? Kokous on seurakuntatalolla 26.4. klo 18.",
  r4: "Lisään talkoot tiedostoon `sivut/tapahtumat.md`, myös Villen sadevaihtoehdon, ja ajan `make test`…",
  r4done:
    "Lisäsin talkoot tiedostoon `sivut/tapahtumat.md`: kerhotalon piha la 12.4. klo 10–14, sateella kerhotalon sisällä. `make test` meni läpi.",
  r3: "Eerolle saate kevätkokoukseen:\n\nTervetuloa yhdistyksen kevätkokoukseen seurakuntatalolle su 26.4. klo 18. Käsittelemme",
  r3done:
    "Eerolle saate kevätkokoukseen:\n\nTervetuloa yhdistyksen kevätkokoukseen seurakuntatalolle su 26.4. klo 18. Käsittelemme toimintakertomuksen ja tilinpäätöksen sekä valitsemme hallituksen. Kahvitarjoilu.",
};
