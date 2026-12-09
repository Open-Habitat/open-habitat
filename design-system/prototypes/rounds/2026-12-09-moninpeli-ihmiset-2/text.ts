// The round's words, Finnish only: the round is reviewed in Finnish.
// Production words come through the production components and
// web/src/text/multiplayer.ts where they already say the thing. Every person,
// workspace, operation and message is synthetic.

export type Who = "aino" | "ville" | "eero" | "maija" | "sanna" | "juha";
export const NAMES: Record<Who, string> = {
  aino: "Aino Laine",
  ville: "Ville Virtanen",
  eero: "Eero Salo",
  maija: "Maija Koski",
  sanna: "Sanna Niemi",
  juha: "Juha Mäkelä",
};
export const first = (w: Who) => NAMES[w].split(" ")[0];
/** People on the server who accept invitations, beyond those already in. */
export const INVITABLE: Who[] = ["ville", "eero", "maija", "sanna", "juha"];

/** Operations an owner can remember for a participant: bounded and named
 * (multiplayer-remember-tool-approval research), never "all tools". */
export type Op = "test" | "site";
export const OPS: Record<Op, { label: string; code: string }> = {
  test: { label: "Ajaa testit", code: "make test" },
  site: { label: "Rakentaa sivut esikatseluun", code: "make site" },
};

export const T = {
  title: "Moninpeli: ihmiset sirurivillä",
  intro:
    "Ihmisten siru on nyt kirjoituskentän yllä olevalla sirurivillä, jolla tuotannossa ovat jo workerit, prosessit sekä näkymät ja tiedostot. Valikko on kierroksen 1 valikko sellaisenaan, ja se aukeaa ylös. Suunnat eroavat sirun paikasta rivillä ja siitä, mitä siru sanoo, kun rivi täyttyy. Omistajan rivillä on kaksi workeria, kaksi prosessia ja kaksi tiedostoa; osallistujalla ei tuotannossa ole riviä, joten siellä siru on rivillä yksin. Puhelimissa agentti työskentelee.",
  directions: ["1 Kasvot", "2 Merkki", "3 Nimet", "Rinnakkain"],
  lines: [
    "Siru on rivin ensimmäinen: kasvot ja ’2 paikalla’. Kun rivi täyttyy, sanat jäävät pois ja kasvot jäävät.",
    "Siru on rivin viimeinen, näkymien ja tiedostojen jälkeen, ja näyttää muiden merkkien tavoin kuvakkeen ja luvun. Se ei muutu rivin mukana.",
    "Siru on rivin ensimmäinen: kasvot ja muiden nimet. Kun tilaa on vähemmän, siinä lukee vain, kuka on paikalla, ja lopuksi jäävät kasvot.",
    "Kaikki kolme puhelimessa rinnakkain: rivi täynnä valikko kiinni, sama valikko auki, ja osallistuja valikko auki.",
  ],
  bgLabel: "Omistajan rivillä",
  bgStates: { busy: "Taustatyötä", empty: "Ei muuta" },
  role: "Villen oikeudet",
  roles: { participant: "Osallistuja", full_rights: "Täydet oikeudet" },
  agent: "Agentti (työpöytä)",
  agentStates: { idle: "Vapaa", working: "Työskentelee, pyytäjä Eero" },
  theme: "Teema",
  themes: { light: "Päivä", dark: "Yö" },
  reset: "Alusta",
  ownerSection: "Omistaja · Aino",
  ownerSectionNote: "Rivillä ovat tuotannon merkit: kaksi workeria, kaksi prosessia, näkymät ja tiedostot, sekä ihmisten siru. Valikko on auki.",
  ownerSectionEmpty: "Ei taustatyötä: ilman ihmisten sirua rivi olisi tyhjä, eikä tuotanto silloin piirrä sitä lainkaan. Valikko on auki.",
  guestSection: "Osallistuja · Ville",
  guestSectionNote: "Osallistujan näkymässä ei ole tuotannossa taustatyön riviä, joten siru on rivillä yksin. Valikko on auki, eikä siinä ole muutostoimintoja.",
  phoneNote: "390 px, agentti työskentelee, valikot kiinni. Sirua painamalla valikko aukeaa ylös koko leveydeltä.",
  desk: "Työpöytä",
  phone: "Puhelin",
  sideOwner: "Omistaja",
  sideGuest: "Osallistuja",
  sideClosed: "Omistaja · rivi täynnä, valikko kiinni",
  sideOpen: "Omistaja · valikko auki",
  sideGuestOpen: "Osallistuja · valikko auki",
  rowLabel: "Keskustelun ihmiset ja taustatyö",

  // The synthetic workspace and conversation.
  workspace: "yhdistys-sivut",
  title1: "Kevään tapahtumasivu",
  ownerOf: (name: string) => `Omistaja: ${name}`,
  model: "Claude Sonnet 5.5",
  modelId: "anthropic/claude-sonnet-5-5",
  mpMark: "Moninpeli",

  // The people control: the button itself.
  peopleLabel: (n: number, here: number) => `Keskustelun ihmiset: ${n}, paikalla ${here}`,
  here: (n: number) => `${n} paikalla`,
  presentNames: (names: string[]) => `${names.join(" ja ")} paikalla`,

  // The menu, owner.
  menuTitle: "Keskustelun ihmiset",
  you: "Sinä",
  roleOwner: "Omistaja",
  states: {
    here: "Paikalla",
    typing: "Kirjoittaa…",
    away: "Mukana, ei nyt paikalla",
    invited: "Kutsuttu, ei vielä liittynyt",
  },
  rowMore: (name: string) => `Toiminnot: ${name}`,
  remember: "Muista luvat…",
  rememberTitle: (name: string) => `Mitä agentti saa tehdä kysymättä, kun pyytäjä on ${name}?`,
  rememberNote: "Vain tässä keskustelussa. Muut työkalut odottavat yhä sinun päätöstäsi.",
  rememberSave: "Muista",
  rememberCancel: "Peruuta",
  cancelInvite: "Peru kutsu",
  inviteMore: "Kutsu lisää",
  inviteTitle: "Kutsu palvelimen käyttäjiä",
  inviteOne: "Kutsu",
  inviteNone: "Kaikki palvelimen käyttäjät ovat jo mukana tai kutsuttuja.",
  settingsTitle: "Tämä moninpeli",
  modelLabel: "Malli",
  modelServer: "Palvelimen malli",
  modelNote: "Ylläpitäjä on valinnut mallin moninpeliä varten. Omia AI-tunnuksiasi tai kiintiötäsi ei käytetä.",
  approvalsLabel: "Muistetut luvat",
  approvalsNone: "Ei muistettuja lupia. Kun joku pyytää työtä, joka tarvitsee työkaluja, agentti vastaa tekstillä ja kysyy sinulta.",
  approvalFor: (name: string) => name,
  forget: "Unohda",
  fullRightsRow: (name: string) => `${name}: täydet oikeudet`,
  fullRightsNote: "Agentti tekee hänen pyyntönsä kaikilla työkaluillasi kysymättä.",
  yoursNote: "Tiedostot, GitHub ja yhdistetyt palvelut ovat sinun. Muiden pyynnöistä agentti käyttää niitä vain, kun sallit.",

  // Habitat's lines the round adds (production has no line for these yet).
  lineStarted: "Aino aloitti moninpelin. Malli: Claude Sonnet 5.5 (palvelimen).",
  lineInvited: (name: string) => `Aino kutsui: ${name}.`,
  lineInviteCancelled: (name: string) => `Kutsu peruttiin: ${name}.`,
  lineRemembered: (name: string, what: string) => `Agentti saa nyt kysymättä: ${what}. Pyytäjä: ${name}.`,
  lineForgot: (name: string) => `Muistetut luvat unohdettiin, ja pyynnöt odottavat taas omistajan päätöstä. Pyytäjä: ${name}.`,
  lineWaiting: "Pyyntösi tarvitsee työkaluja. Agentti vastasi tekstillä ja odottaa omistajan päätöstä.",

  // The menu, participant.
  rightsTitle: "Sinun oikeutesi",
  rightsParticipant: (owner: string) =>
    `Agentti vastaa viesteihisi tekstillä. Jos pyyntösi tarvitsee työkaluja, kuten tiedostojen muuttamista tai komentojen ajamista, omistaja päättää, saako agentti jatkaa. Omistaja: ${owner}.`,
  rightsRemembered: (owner: string) => `${owner} on antanut luvan, jota ei kysytä erikseen:`,
  rightsFull: (owner: string) =>
    `${owner} antoi sinulle täydet oikeudet. Agentti tekee pyyntösi omistajan työkaluilla ja tunnuksilla kysymättä. Omistaja voi ottaa oikeudet pois milloin tahansa.`,
  stopTitle: "Pysäyttäminen",
  stopText:
    "Kun agentti työskentelee, voit pysäyttää sen vastauksen, kenen tahansa viestistä se alkoi. Ohjelmia, jotka agentti on jo käynnistänyt, et voi pysäyttää; ne ovat omistajan.",
  stopNow: "Agentti työskentelee nyt, pyytäjä Eero. Pysäytä on kirjoituskentän vieressä.",
  guestModel: "Malli on palvelimen, ei sinun eikä omistajan oma.",

  // Conversation content.
  m1: "Tehdään kevään tapahtumasivu: talkoot 12.4. ja kevätkokous 26.4. Ville ja Eero tuntevat tapahtumat, kutsun heidät mukaan.",
  r1: "Selvä. Teen tapahtumille omat osiot tiedostoon `sivut/tapahtumat.md`, kun tiedot ovat koossa. Kertokaa paikat ja ajat.",
  m2: "Talkoot ovat kerhotalon pihalla klo 10–14. Voitko lisätä sen ja ajaa testit?",
  r2: "Lisään talkoot tapahtumasivulle. Tarkistan ensin, että linkit pysyvät ehjinä.",
  r2text: "Talkoot: Kerhotalon piha, la 12.4. klo 10–14. Kirjoitin tekstin valmiiksi; sivun muutos ja testit tarvitsevat omistajan luvan.",
  m3: "Kevätkokous on seurakuntatalolla klo 18. Laita kokouskutsu myös etusivulle.",
  r3: "Lisään kevätkokouksen tapahtumasivulle ja nostan sen etusivun uutisiin…",
  m4: "Aino tässä: Eero, onko esityslista jo valmis?",
};
