// The round's words, Finnish only: the round is reviewed in Finnish.
// Production words come through the production components and
// web/src/text/multiplayer.ts where they already say the thing. Every person,
// workspace and message is synthetic.

export type Who = "aino" | "ville" | "eero" | "maija";
export const NAMES: Record<Who, string> = {
  aino: "Aino Laine",
  ville: "Ville Virtanen",
  eero: "Eero Salo",
  maija: "Maija Koski",
};
export const first = (w: Who) => NAMES[w].split(" ")[0];

/** The story's moments, in the order they happen to the participant. */
export type Step = 1 | 2 | 3 | 4 | 5;

export const T = {
  title: "Moninpeli: osallistujan näkymä",
  intro:
    "Mitä osallistuja (Ville) näkee ja voi tehdä keskustelussa, siinä järjestyksessä kuin se tapahtuu hänelle. Oikeudet ovat ihmisten valikossa (Merkki-siru kentän yllä), vuoron tila keskustelussa ja kirjoituskentän luona; niitä ei ole samassa laatikossa. Osallistuja vasemmalla, omistaja (Aino) oikealla samalla hetkellä. Kehysten painikkeet toimivat: Villen Lähetä, Ainon Salli ja Älä salli sekä kummankin Pysäytä vievät tarinaa eteenpäin molemmissa kehyksissä.",
  directions: ["1 Keskustelussa", "2 Kentän luona", "Rinnakkain"],
  lines: [
    "Odotus on Habitatin rivi agentin vastauksen alla, ja vuoron tila (kenen pyyntöön agentti vastaa) on keskustelussa vastauksen yläpuolella. Pysäytä on kentän vieressä.",
    "Odotus on merkintä Villen omassa viestissä, joka muuttuu, kun omistaja päättää. Vuoron tila on rivinä kirjoituskentän yllä ihmisten sirun vieressä. Pysäytä on kentän vieressä.",
    "Molemmat suunnat osallistujan näkymänä vierekkäin samassa vaiheessa, työpöydällä ja puhelimessa.",
  ],
  stepLabel: "Vaihe",
  steps: {
    1: "1 Ville kirjoittaa",
    2: "2 Agentti vastasi tekstillä",
    3: "3 Agentti työskentelee",
    4: "4 Omistaja päätti",
    5: "5 Täydet oikeudet",
  } as Record<Step, string>,
  stepNotes: {
    1: "Ville kirjoittaa pyyntöä, joka tarvitsee työkaluja. Kumpikaan ei näe vielä mitään odottavaa.",
    2: "Agentti vastasi Villelle tekstillä, koska pyyntö tarvitsee työkaluja. Ville näkee, että pyyntö odottaa omistajaa; Aino näkee tuotannon kortin.",
    3: "Eero kysyi jotain, mihin agentti vastaa tekstillä. Agentti työskentelee Eeron pyynnöstä; Villen pyyntö odottaa yhä. Kokeile Villen Pysäytä-painiketta.",
    4: "Aino päätti Villen pyynnöstä. Kun hän sallii, agentti tekee pyynnön nyt Ainon työkaluilla, ja Ville näkee vuoron olevan hänen pyyntönsä.",
    5: "Ville on saanut täydet oikeudet. Hänen pyyntönsä ei odota ketään, eikä keskustelussa ole odotusrivejä. Villen valikko on auki työpöydällä: oikeudet ovat siellä.",
  } as Record<Step, string>,
  decisionLabel: "Aino",
  decisions: { allow: "Salli kaikki", decline: "Älä salli" },
  theme: "Teema",
  themes: { light: "Päivä", dark: "Yö" },
  reset: "Alusta",
  guestSide: "Osallistuja · Ville",
  ownerSide: "Omistaja · Aino",
  desk: "Työpöytä",
  phone: "Puhelin 390 px",
  sideDesk: "Osallistuja työpöydällä",
  sidePhone: "Osallistuja puhelimessa",
  rowLabel: "Keskustelun ihmiset ja vuoro",

  workspace: "yhdistys-sivut",
  title1: "Kevään tapahtumasivu",
  ownerOf: (name: string) => `Omistaja: ${name}`,
  model: "Claude Sonnet 5.5",
  modelId: "anthropic/claude-sonnet-5-5",
  mpMark: "Moninpeli",
  working: "Työskentelee",

  // The people chip and menu (people rounds 1 and 2, unchanged).
  peopleLabel: (n: number, here: number) => `Keskustelun ihmiset: ${n}, paikalla ${here}`,
  menuTitle: "Keskustelun ihmiset",
  you: "Sinä",
  roleOwner: "Omistaja",
  states: { here: "Paikalla", typing: "Kirjoittaa…", away: "Mukana, ei nyt paikalla" },
  rightsTitle: "Sinun oikeutesi",
  rightsParticipant: (owner: string) =>
    `Agentti vastaa viesteihisi tekstillä. Jos pyyntösi tarvitsee työkaluja, kuten tiedostojen muuttamista tai komentojen ajamista, omistaja päättää, saako agentti jatkaa. Omistaja: ${owner}.`,
  rightsFull: (owner: string) =>
    `${owner} antoi sinulle täydet oikeudet. Agentti tekee pyyntösi omistajan työkaluilla ja tunnuksilla kysymättä. Omistaja voi ottaa oikeudet pois milloin tahansa.`,
  stopTitle: "Pysäyttäminen",
  stopText:
    "Kun agentti työskentelee, voit pysäyttää sen vastauksen, kenen tahansa viestistä se alkoi. Ohjelmia, jotka agentti on jo käynnistänyt, et voi pysäyttää; ne ovat omistajan.",
  modelLabel: "Malli",
  modelServer: "Palvelimen malli",
  guestModel: "Malli on palvelimen, ei sinun eikä omistajan oma.",
  ownerModelNote: "Ylläpitäjä on valinnut mallin moninpeliä varten. Omia AI-tunnuksiasi tai kiintiötäsi ei käytetä.",
  settingsTitle: "Tämä moninpeli",

  // Turn state: who the agent is answering now. Names stay nominative.
  turnFor: (name: string) => `Agentti vastaa · Pyytäjä: ${name}`,
  turnForYou: "Agentti vastaa · Pyytäjä: sinä",
  turnRow: (name: string) => `Agentti työskentelee · Pyytäjä: ${name}`,
  turnRowYou: "Agentti työskentelee · Pyytäjä: sinä",
  turnStopHint: "Pysäytä lopettaa tämän vastauksen.",

  // Waiting: direction 1 as a Habitat line, direction 2 on the own message.
  waitLine: (owner: string) =>
    `Pyyntösi tarvitsee työkaluja, joten agentti vastasi vain tekstillä. Pyyntö odottaa omistajan päätöstä. Omistaja: ${owner}.`,
  waitLineAllowed: (owner: string) => `${owner} salli pyyntösi. Agentti tekee sen nyt omistajan työkaluilla.`,
  waitLineDeclined: (owner: string) => `${owner} ei sallinut pyyntöäsi. Agentti ei tee sitä.`,
  waitTag: "Odottaa omistajan päätöstä",
  waitTagAllowed: (owner: string) => `${owner} salli`,
  waitTagDeclined: (owner: string) => `${owner} ei sallinut`,
  waitTagFull: "Täydet oikeudet: ei odota",
  waitTagHelp:
    "Pyyntö tarvitsee työkaluja, joten agentti vastasi vain tekstillä. Omistaja päättää, saako agentti jatkaa.",

  // Lines everyone sees.
  lineStarted: "Aino aloitti moninpelin. Malli: Claude Sonnet 5.5 (palvelimen).",
  lineStopped: (by: string, requester: string) => `${by} pysäytti agentin vastauksen. Pyytäjä: ${requester}.`,
  lineStoppedYou: (by: string) => `${by} pysäytti agentin vastauksen pyyntöösi.`,

  // Conversation content.
  draft: "Lisää talkoot tapahtumasivulle ja aja testit, kiitos.",
  m1: "Tehdään kevään tapahtumasivu: talkoot 12.4. ja kevätkokous 26.4. Ville ja Eero tuntevat tapahtumat, kutsun heidät mukaan.",
  r1: "Selvä. Teen tapahtumille omat osiot tiedostoon `sivut/tapahtumat.md`, kun tiedot ovat koossa. Kertokaa paikat ja ajat.",
  m2: "Talkoot ovat kerhotalon pihalla la 12.4. klo 10–14. Lisää talkoot tapahtumasivulle ja aja testit, kiitos.",
  r2text:
    "Tässä talkoiden teksti valmiina:\n\n> **Kevättalkoot** – Kerhotalon piha, la 12.4. klo 10–14. Ota omat työhanskat mukaan.\n\nSivun muuttaminen ja testien ajaminen tarvitsevat työkaluja, joten en tehnyt niitä vielä.",
  m3: "Voitko kirjoittaa kevätkokouksen kutsuun lyhyen saatteen? Kokous on seurakuntatalolla 26.4. klo 18.",
  r3: "Saate kevätkokoukseen:\n\nTervetuloa yhdistyksen kevätkokoukseen seurakuntatalolle su 26.4. klo 18. Käsittelemme toimintakertomuksen ja",
  r3done:
    "Saate kevätkokoukseen:\n\nTervetuloa yhdistyksen kevätkokoukseen seurakuntatalolle su 26.4. klo 18. Käsittelemme toimintakertomuksen ja tilinpäätöksen sekä valitsemme hallituksen. Kahvitarjoilu.",
  r3stopped: "Saate kevätkokoukseen:\n\nTervetuloa yhdistyksen kevätkokoukseen seurakuntatalolle su 26.4. klo 18.",
  r4: "Lisään talkoot tiedostoon `sivut/tapahtumat.md` ja ajan `make test`…",
  r4stopped: "Lisäsin talkoot tiedostoon `sivut/tapahtumat.md`. Testejä en ajanut, koska vastaus pysäytettiin.",
  m5: "Talkoot ovat kerhotalon pihalla la 12.4. klo 10–14. Lisää talkoot tapahtumasivulle ja aja testit, kiitos.",
  r5: "Lisään talkoot tiedostoon `sivut/tapahtumat.md` ja ajan `make test`…",
};
