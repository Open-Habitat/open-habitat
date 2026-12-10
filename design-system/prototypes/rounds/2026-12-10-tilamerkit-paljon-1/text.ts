// The round's words, Finnish only: the round is reviewed in Finnish.
// Production words come through the production components. Every workspace,
// conversation and process is synthetic.

export const T = {
  title: "Tilamerkit, kierros D: paljon workereita ja prosesseja merkissä",
  intro:
    "Merkki kertoo, montako workeria (aliagenttia) ja prosessia keskustelulla on käynnissä, nollasta vähintään 32:een, ja prosessit ovat merkissä eivätkä erillisenä pisteenä rivin lopussa. Kaikki kolme lisäävää järjestelmää näkyvät alla asteikkona oikeassa koossa; valitsin vaihtaa sen, jolla palkit, työtilarivit ja puhelin piirretään.",
  names: ["1 Aalto", "2 Kehät", "3 Parvi"],
  lines: [
    "Workerit: 1–7 pistettä kiertää, 8:sta alkaen ne sulautuvat yhdeksi aalloksi, joka kasvaa korkeammaksi, tiheämmäksi ja nopeammaksi määrän mukana. Prosessit: jokainen avaa renkaaseen oman oven, joka ajelehtii (yksi prosessi = tuotannon nykyinen ajelehtiva ovi).",
    "Workerit: 1–7 pistettä, 8:sta aalto, ja jokainen tuplaus lisää kehän: 8–15 yksi aalto, 16–31 kaksi vastakkain kiertävää, 32 ja yli kolme; korkea aalto = kehän yläpää (12, 24). Prosessit: viivat merkin alareunassa kuin talon perustus, yksi viiva kutakin.",
    "Jokainen worker ja prosessi on oma hiukkasensa: pallo = worker, neliö = prosessi. Yli seitsemän hiukkasta jakautuu kolmelle radalle ja kulkee aaltona; tiheys kertoo määrän, ja uusi laji saisi oman muotonsa.",
  ],
  theme: "Teema",
  themes: { light: "Päivä", dark: "Yö" },
  agentState: "Pääagentti:",
  states: { working: "työskentelee", done: "valmis", waiting: "sinun vuorosi", read: "luettu" },
  tryHead: "Kokeile",
  workers: "Workerit",
  waitingWorkers: "joista odottaa sinua",
  processes: "Prosessit",
  minus: "Yksi vähemmän",
  plus: "Yksi lisää",
  scaleHead: "Asteikko, rivin oikea koko 20 px",
  zoomHead: "Sama kolminkertaisena",
  countHead: "workeria",
  noProc: "ei prosesseja",
  someProc: (n: number) => `${n} prosessia`,
  colWide: "Leveä palkki",
  colNarrow: "Kapea",
  colPhone: "Puhelin, valikko auki",
  workspaces: "Työtilat",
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
