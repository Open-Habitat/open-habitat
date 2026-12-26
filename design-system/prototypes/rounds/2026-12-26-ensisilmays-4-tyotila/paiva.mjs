// node paiva.mjs: how often each rule suggests the right workspace over one
// invented day, and what a miss looks like. The notes quote the table.
// [the workspace whose page is open, or "-" on the front page; where it goes]
const M = "kotisivu";
const day = [
  ["-", M], [M, M], [M, "talous"], ["talous", "talous"], ["talous", M], [M, M], [M, M], ["-", M],
  [M, "muistiinpanot"], ["muistiinpanot", M], [M, M], ["-", "pyoraretki"], ["pyoraretki", "pyoraretki"], ["-", M], [M, M],
  [M, "puutarha"], ["puutarha", "puutarha"], ["puutarha", M], ["-", M], ["-", "talous"],
];
const rules = {
  "avoin, muuten viimeisin (kierros 3)": (at, last) => (at === "-" ? last : at),
  "viimeisin aina": (_, last) => last,
  "tavallisin aina": () => M,
  "avoin, muuten tavallisin": (at) => (at === "-" ? M : at),
};
console.log(`${day.length} painallusta`);
for (const [name, rule] of Object.entries(rules)) {
  let last = M;
  let right = 0, stay = 0, blind = 0;
  for (const [at, to] of day) {
    const said = rule(at, last);
    if (said === to) right++;
    else if (at === to) stay++;
    else if (at === "-" && to === M) blind++;
    last = to;
  }
  console.log(`${name}: oikein ${right}, väärin samassa työtilassa jatkettaessa ${stay}, väärin tavallisimpaan mentäessä etusivulta ${blind}, muut ${day.length - right - stay - blind}`);
}
// Round 3's three latest: is the wanted one among them when a change is needed?
let seen = [M, "pyoraretki", "sukututkimus", "talous", "muistiinpanot", "puutarha"], hit = 0, need = 0;
const orders = new Set();
for (const [at, to] of day) {
  const said = at === "-" ? seen[0] : at;
  const three = seen.filter((x) => x !== said).slice(0, 3);
  orders.add(three.join());
  if (to !== said) { need++; if (three.includes(to)) hit++; }
  seen = [to, ...seen.filter((x) => x !== to)];
}
console.log(`kierroksen 3 kolme painiketta: vaihto tarvittiin ${need} kertaa, oikea oli näkyvissä ${hit}; eri rivejä päivässä ${orders.size}`);
