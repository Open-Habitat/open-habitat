// The round's words, Finnish only: the round is reviewed in Finnish.
// Production words come through the production components. Every workspace,
// conversation and process is synthetic.

export const T = {
  title: "Tilamerkit: Kiertolaiset kasvavat kiertäväksi aalloksi",
  intro:
    "Pohja on Kiertolaiset: 1–7 workeria kiertää merkissä pisteinä omissa väreissään (työskentelevä korostusvärinen, sinua odottava keltainen). 8:sta alkaen pisteet sulautuvat yhdeksi merkkiä kiertäväksi aalloksi, ja lisää tulee aina päälle: aallonpituus kasvaa (12), toinen aalto ilmestyy (16), sen aallonpituus kasvaa (24), kolmas aalto ilmestyy (32). Suunnat eroavat siinä, mihin uusi aalto tulee. Prosessit ovat viivoja merkin alla (kierros D:n suositus).",
  names: ["1 Punos", "2 Sisäkkäin", "3 Ulospäin"],
  lines: [
    "Uusi aalto kiertää samalla radalla kuin edellinen, eri tahtiin, ja aallot punoutuvat yhteen; merkki ei kasva eikä sen sisään tule uusia ratoja.",
    "Uusi aalto saa oman radan renkaan sisällä (16: renkaan viereen, 32: asukkaan ympärille), ja radat kiertävät vastakkain kuin kierros D:n Kehät.",
    "Ensimmäinen aalto pysyy renkaan sisällä; uusi aalto kiertää renkaan ulkopuolella kaarena yläkautta, eikä se koskaan ulotu avaimen kulmaan tai prosessiviivoihin.",
  ],
  recommended: "Suositus",
  theme: "Teema",
  themes: { light: "Päivä", dark: "Yö" },
  focusHead: "Suurennos ja Kokeile:",
  states: {
    working: "Työskentelee",
    new: "Uusi vastaus",
    worker: "Worker odottaa sinua",
    read: "Luettu, ei vastattu",
    key: "Kysyy lupaa (avain)",
  },
  scaleHead: "Rivin oikea koko 20 px, workerien määrä sarakkeina; jokainen tila ilman prosesseja ja kahden prosessin kanssa",
  zoomHead: (s: string) => `Kolminkertaisena: ${s}`,
  countHead: "workeria",
  procHead: "pros.",
  noCell: "–",
  tryHead: "Kokeile",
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
