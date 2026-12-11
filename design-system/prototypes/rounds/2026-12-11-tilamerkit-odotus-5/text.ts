// The round's words, Finnish only: the round is reviewed in Finnish.
// Every workspace, conversation and process is synthetic.

export const T = {
  title: "Tilamerkit, kierros F5: Yön indigo ja vihreä",
  intro:
    "Päivä on päätetty (Syvä taivas #2d5fe0) ja näkyy kerran vertailukohtana. Yössä indigo kirkastuu ja työn vihreä (myös korostusväri) rauhoittuu: ruudukossa neljä indigoa ja kolme vihreää, jokaisessa ruudussa samat tilat Yön palkilla rivikoossa ja suurennettuna. Vihreän vaihto näkyy myös painikkeissa, linkeissä ja kohdistuksessa, joten niistä on oma kaistansa.",
  names: ["1 Kirkas + rauhallinen", "2 Kirkkaampi + rauhallinen", "3 Kirkkaampi + rauhallisin"],
  short: ["1 I1 G1", "2 I2 G1", "3 I2 G2"],
  lines: [
    "Indigo I1 ja vihreä G1: pienin muutos molempiin.",
    "Indigo I2 ja vihreä G1: indigo selvästi kirkkaampi, vihreä sama.",
    "Indigo I2 ja vihreä G2: kirkkaampi indigo ja selvästi tummempi, rauhallisempi vihreä.",
  ],
  theme: "Teema",
  themes: { light: "Päivä", dark: "Yö" },
  motion: "Liike",
  motions: { live: "kuten tuotannossa", still: "pysäytetty" },
  refHead: "Päivä, päätetty",
  refLine: "Syvä taivas #2d5fe0 samoilla tiloilla, vain vertailukohtana.",
  tokHead: "Värit ja etäisyydet",
  tokLine:
    "Kontrasti on Yön palkin taustaa (#0a0f0d) vasten. Etäisyys on OKLab-etäisyys sadalla kerrottuna; alle 15 lukee samana sävyperheenä rivikoossa. Valmiin minttu on #86dba6. Nykyinen vihreä ja nykyinen indigo ovat I0 ja G0.",
  gridHead: "Ruudukko",
  gridLine:
    "Rivit ovat indigoja (I0 nykyinen, I1–I3 kirkkaampia), sarakkeet vihreitä (G0 nykyinen, G1–G2 rauhallisempia). Jokaisessa ruudussa: Työskentelee, Sinun vuorosi, Worker odottaa sinua, Kysyy lupaa, Luettu ja Valmis; ylärivi rivikoossa (20 px), alarivi kolminkertaisena. Ruudun otsikossa indigon etäisyys vihreästä.",
  stripHead: "Missä muualla korostusvihreä näkyy",
  stripLine:
    "Korostusvihreä (--ah-accent ja sen johdannaiset) on Yössä myös ensisijainen painike, linkit, kohdistusrengas (--ah-focus), valittu rivi ja chip (--ah-accent-soft, --ah-accent-line), pääteikkunan valinta ja työn merkki. Jokainen vihreä samalla kaistalla.",
  railHead: "Valittu pari Yön palkilla",
  current: "Palkeissa nyt:",
  states: {
    work: "Työskentelee",
    turn: "Sinun vuorosi",
    worker: "Worker odottaa sinua",
    key: "Kysyy lupaa",
    read: "Luettu",
    done: "Valmis",
  },
  sizeRail: "20 px",
  sizeZoom: "3 ×",
  indigo: "Indigo",
  green: "Vihreä",
  strip: {
    primary: "Ensisijainen",
    quiet: "Toissijainen",
    link: "Linkki tekstissä",
    focus: "Kohdistettu kenttä",
    chip: "Valittu",
    working: "Työskentelee",
  },
  colWide: "Leveä palkki",
  colNarrow: "Kapea",
  notHere: "Ei tällä kierroksella.",
  selected: (t: string) => `Valittu: ${t}`,
  workspaces: "Työtilat",
  title1: "Kuvien pakkaus",
};
