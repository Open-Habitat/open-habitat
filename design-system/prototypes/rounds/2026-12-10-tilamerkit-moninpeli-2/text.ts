// The round's words, Finnish only: the round is reviewed in Finnish.
// Production words come through the production components. Every person,
// workspace, command and message is synthetic.

export const T = {
  title: "Tilamerkit, kierros C2: moninpeli rivissä, uudet keinot",
  intro:
    "Kierros C toi ihmiset merkkiin kiekkona, ovena tai kehänä, ja kaikki kolme hylättiin. Tässä ihmiset eivät ole uusi piste tai rengas merkissä: 1 ja 2 jättävät merkin agentille ja workereille ja tuovat ihmiset riviin, 3 muuttaa jaetun keskustelun merkin muodon. Vihreä piste = joku paikalla, kuten ihmisten sirussa kentän yllä. Keltainen kulmakiekko (avain, kysymysmerkki) ja workerien pisteet ovat mukana sellaisinaan. Vasemmalla jokainen yhdistelmä omana rivinään (rivin nimi on tila), oikealla Ainon ilta.",
  names: ["1 Kasvot", "2 Toinen rivi", "3 Puhekupla"],
  lines: [
    "Ihmiset ovat nimikirjaimina rivin lopussa ajan edessä: täysi kasvo ja vihreä piste = paikalla, kasvo kirjoittaa (…) = kirjoittaa, ontto kasvo = jaettu mutta poissa, katkoviiva = kutsu odottaa, luku = uusia viestejä. Merkki pysyy agentin.",
    "Jaetulla rivillä on toinen rivi otsikon alla, ja se kertoo ihmisistä sanoin: vihreä piste ja ”Eero kirjoittaa…” tai ”Ville paikalla”, ihmisen viimeinen viesti ja luku, ”Kaisa kutsuttu”, muuten osallistujat himmeinä. Merkki pysyy agentin.",
    "Jaetun keskustelun merkki on puhekupla: renkaalla on häntä vasemmassa alakulmassa. Ontto häntä = jaettu, katkoviiva = kutsu odottaa, vihreä häntä = joku paikalla, vihreä häntä ja pisteet = kirjoittaa, tumma häntä = uusia viestejä.",
  ],
  theme: "Teema",
  themes: { light: "Päivä", dark: "Yö" },
  events: "Tapahtumat:",
  evWrite: "Eero alkaa kirjoittaa",
  evAsk: "Galleria kysyy lupaa",
  evMsg: "Ville kirjoittaa retkelle",
  evJoin: "Kaisa liittyy nuotteihin",
  reset: "Alusta",
  colCatalog: "Kaikki yhdistelmät, leveä palkki",
  colCatalogNarrow: "Kapea",
  colEvening: "Ainon ilta, leveä palkki",
  colEveningNarrow: "Kapea",
  colPhone: "Puhelin, valikko auki",
  colLegend: "Selite: tuotannon merkki rivin koossa ja suurennettuna",
  phoneTitle: "Kotisivu",
  workspaces: "Työtilat",
  notHere: "Ei tällä kierroksella.",
  selected: (t: string) => `Valittu: ${t}`,
  badgeSaid: (asks: number, total: number) => (asks ? `${total} odottaa sinua, ${asks} niistä kysyy` : `${total} odottaa sinua`),
  wsAsks: (n: number) => `${n} kysyy sinulta`,
  wsPresent: "joku paikalla",
  present: (who: string[]) => `${listOf(who)} paikalla`,
  writing: (who: string) => `${who} kirjoittaa`,
  invited: (who: string) => `${who} kutsuttu, ei vielä liittynyt`,
  invitedN: (n: number) => (n === 1 ? "1 kutsu odottaa" : `${n} kutsua odottaa`),
  unread: (n: number) => (n === 1 ? "1 uusi viesti ihmiseltä" : `${n} uutta viestiä ihmisiltä`),
  shared: "Moninpeli",
  legendHead: "Merkit tässä suunnassa, rivin koossa",
  zoomHead: "Sama kolminkertaisena",
  legendBold: "Lihava otsikko",
  legendBoldSaid: "jotain lukematonta sinulle",
  sampleTitle: "Kevätretki",
};

export function listOf(who: string[]) {
  if (who.length <= 1) return who.join("");
  return `${who.slice(0, -1).join(", ")} ja ${who[who.length - 1]}`;
}
