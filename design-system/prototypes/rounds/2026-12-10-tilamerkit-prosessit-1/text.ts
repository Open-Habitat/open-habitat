// The round's words, Finnish only: the round is reviewed in Finnish.
// Production words come through the production components. Every workspace,
// conversation and process is synthetic.

export const T = {
  title: "Tilamerkit, kierros E: prosessit merkissä, uudelleen",
  intro:
    "Prosessit ovat agentin omia taustakomentoja (palvelin, vahti, pitkä käännös), eivät aliagentteja. Workerit (aliagentit) piirretään kaikissa kolmessa Kehät-asteikolla Kiertolaisten väreissä; vain prosessien paikka vaihtuu. Kaikki kolme näkyvät alla oikeassa koossa ja suurennettuina; valitsin vaihtaa sen, jolla palkit ja puhelin piirretään.",
  names: ["1 Ikkunat", "2 Kehrä", "3 Vartijat"],
  lines: [
    "Seinässä: jokainen prosessi on valaistu ikkuna talon seinässä, vasemman seinän keskeltä molempiin suuntiin; valo sykkii vuorotellen. Ovi ja oikea alakulma jäävät vapaiksi.",
    "Asukkaan ympärillä: prosessit ovat agentin omia käsiä, ohut kehrä asukkaan ympärillä, yksi kaari kutakin prosessia kohti, pyörii hitaasti. Workerit kiertävät ulompana.",
    "Talon ulkopuolella: jokainen prosessi on lyhyt viiva, joka kiertää taloa sen ulkopuolella hitaasti kuin vartija; talo ja sen sisäosa jäävät tilalle ja workereille.",
  ],
  theme: "Teema",
  themes: { light: "Päivä", dark: "Yö" },
  motion: "Liike",
  motions: { on: "päällä", off: "pois (kuten vähennetty liike)" },
  agentState: "Pääagentti:",
  states: {
    working: "työskentelee",
    background: "odottaa taustatyötä",
    done: "valmis",
    waiting: "uusi vastaus",
    read: "luettu",
  },
  tryHead: "Kokeile",
  workers: "Workerit",
  waitingWorkers: "joista odottaa sinua",
  processes: "Prosessit",
  minus: "Yksi vähemmän",
  plus: "Yksi lisää",
  scaleHead: "Rivin oikea koko 20 px",
  zoomHead: "Sama kolminkertaisena",
  procHead: "prosessia →",
  subsRow: (n: number) => (n === 0 ? "ei workereita" : n === 1 ? "1 worker" : `${n} workeria`),
  statesHead: "Vuoron tilat",
  statesLoad: (s: number, p: number) => `${s} workeria, ${p} prosessia`,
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
