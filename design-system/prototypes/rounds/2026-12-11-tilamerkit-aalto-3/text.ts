// The round's words, Finnish only: the round is reviewed in Finnish.
// Production words come through the production components. Every workspace,
// conversation and process is synthetic.

export const T = {
  title: "Tilamerkit, aalto 3: Harjat ja korkeus kohtaavat Kehrän",
  intro:
    "Valitsit kaksi osaa yhteen merkkiin: aaltokierroksesta suunnan 2 Harjat ja korkeus (8:sta workerista alkaen yksi merkkiä kiertävä aalto, jonka harjat lisääntyvät ja nousevat 32:een asti, toinen aalto 16:sta ja kolmas asukkaan ympärillä 32:lla) ja kierroksesta E Kehrän (asukkaan ympärillä ohut kehrä, yksi kaari kutakin prosessia kohti). Ne valittiin erikseen, ja molemmat haluavat asukkaan ympäristön. Ensimmäisenä vertailu sellaisenaan, sitten kolme tapaa sovittaa ne yhteen. Nauhoissa 0, 1, 3, 8, 16 ja 32 workeria ja 0, 1, 2 ja 4 prosessia.",
  names: ["1 Aallossa", "2 Sisärata", "3 Himmeänä"],
  baseName: "Ei sovitusta (vertailu)",
  baseShort: "ei",
  baseLine:
    "Aalto ja Kehrä sellaisenaan: Kehrä kiertää asukkaan ympärillä aina 3,2 yksikön säteellä, ja 32:lla aallon kolmas rata kulkee 3,35:ssä, eli samalla säteellä. Tästä näkee, missä ne törmäävät.",
  lines: [
    "Prosessit ovat ensimmäiseen aaltoon leikattuja kaaria, yksi kutakin prosessia kohti; kehrärengasta ei piirretä, kun aalto on (8 workerista alkaen). Alle kahdeksalla workerilla kehrä on kuten kierroksella E. Sisäratoja ei tarvita, mutta aalto katkeaa.",
    "Kehrä pitää sisimmän radan: kun prosesseja on, aallon kolmas rata (24 ja 32) väistyy sen tieltä. Aalto ja Kehrä ovat omia viivojaan, mutta 24 ja 32 workeria erottuvat toisistaan vähemmän, kun prosessi käy.",
    "Kehrä on paikallaan mutta himmeänä (45 %) niin kauan kuin aalto kiertää, ja aallon kaikki radat piirretään. Kaikki tieto on mukana, mutta prosessi on aallon aikana heikko ja 32:lla sen alla kulkee vielä kolmas rata.",
  ],
  recommended: "Suositus",
  theme: "Teema",
  themes: { light: "Päivä", dark: "Yö" },
  still: "Liike pois (vähennetty liike)",
  focusHead: "Tila:",
  states: {
    working: "Työskentelee",
    new: "Uusi vastaus",
    worker: "Worker odottaa sinua",
    read: "Luettu, ei vastattu",
    key: "Kysyy lupaa (avain)",
  },
  scaleHead: "Rivin oikea koko 20 px, workerien määrä sarakkeina; jokainen tila 0, 1, 2 ja 4 prosessilla",
  zoomHead: (s: string) => `Kolminkertaisena: ${s}`,
  energyHead: "Energia askelittain (kaikkien ratojen harjat, korkein harja, nopein kierros)",
  eCrests: "harjoja",
  eAmp: "korkeus",
  eTurn: "kierros, s",
  eOrbits: "ratoja",
  cycleHead: "Askella itsestään 3 → 32",
  liveHead: "Elävä näyte",
  liveDirection: "Näytteen suunta",
  liveHint: "Muut merkit ovat pysäytettyinä (vähennetyn liikkeen kuva). Valitse näyte klikkaamalla nauhan merkkiä tai nuolinäppäimillä nauhan sisällä.",
  noWork: "ei workereita eikä prosesseja",
  pickLabel: (name: string, state: string, c: number, p: number) => `${name}, ${state}, ${c} workeria, ${p} prosessia`,
  countHead: "workeria",
  procHead: "pros.",
  noCell: "–",
  tryHead: "Kaikki neljä näytteen kuormalla, pysäytettynä",
  workers: "Workerit",
  waitingWorkers: "joista odottaa sinua",
  processes: "Prosessit",
  minus: "Yksi vähemmän",
  plus: "Yksi lisää",
  colWide: "Leveä palkki",
  colNarrow: "Kapea",
  colPhone: "Puhelin, valikko auki",
  phoneTitle: "Kotisivu",
  current: "Palkeissa nyt:",
  notHere: "Ei tällä kierroksella.",
  selected: (t: string) => `Valittu: ${t}`,
  said: (w: number, idle: number, p: number) =>
    [
      w ? `${w} ${w === 1 ? "worker" : "workeria"}${idle ? `, ${idle} odottaa sinua` : ""}` : "",
      p ? `${p} ${p === 1 ? "prosessi" : "prosessia"} käynnissä` : "",
    ]
      .filter(Boolean)
      .join(" · "),
  badgeSaid: (n: number) => `${n} odottaa sinua`,
};
