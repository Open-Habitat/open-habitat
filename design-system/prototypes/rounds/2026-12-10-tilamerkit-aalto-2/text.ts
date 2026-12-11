// The round's words, Finnish only: the round is reviewed in Finnish.
// Production words come through the production components. Every workspace,
// conversation and process is synthetic.

export const T = {
  title: "Tilamerkit: Sisäkkäin, energia kasvaa määrän mukana",
  intro:
    "Pohja on valitsemasi Sisäkkäin: 1–7 workeria kiertää pisteinä, 8:sta pisteet sulautuvat merkkiä kiertäväksi aalloksi, 16:sta toinen aalto kiertää renkaan vieressä vastakkaiseen suuntaan ja myöhemmin kolmas asukkaan ympärillä. Uutta: mitä enemmän workereita, sitä lyhyempi aallonpituus (enemmän harjoja), jokaisella askeleella. 8:ssa aalto syntyy pisteiden radalle, harja kutakin workeria kohti, ja pisteet ratsastavat harjoilla helminä, jotka sulavat aaltoon 16:een mennessä. Suunnat eroavat siinä, mikä muu kantaa energiaa.",
  names: ["1 Harjat", "2 Harjat ja korkeus", "3 Harjat, vauhti ja sisärata"],
  lines: [
    "Vain harjojen määrä kasvaa; korkeus ja kierron tahti pysyvät pisteiden (16 s), joten merkki pysyy rauhallisena ja määrä luetaan aallon tiheydestä.",
    "Harjoja tulee lisää ja ne kasvavat korkeammiksi; korkeus näkyy 20 px koossa silloinkin, kun tiheät harjat sulavat nauhaksi.",
    "Harjoja tulee lisää, kaikki radat kiertävät nopeammin (16 s → 4,6 s), ja asukkaan ympärille tulee kolmas rata jo 24:llä.",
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
  scaleHead: "Rivin oikea koko 20 px, workerien määrä sarakkeina; jokainen tila ilman prosesseja ja kahden prosessin kanssa",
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
  tryHead: "Kaikki kolme näytteen kuormalla, pysäytettynä",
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
