// node --experimental-strip-types design-system/prototypes/rounds/2026-12-25-ensisilmays-2-tyotila/match-koe.ts
// How often the words alone find the place: invented messages, forty invented
// workspaces. The messages were written before the rule was run on them, but
// by the same author, so this shows the kinds of misses, not a real rate.
import { ABOUT, forty, nameOf } from "./data.ts";
import { read } from "./match.ts";

const said: [string, string][] = [
  ["Lisää joulukuun sähkölasku taulukkoon", "talous"],
  ["Kotisivun etusivulle uusi kuva", "kotisivu"],
  ["Mihin aikaan lautta lähtee lauantaina?", "pyoraretki"],
  ["Tee viikon ostoslista", "reseptikirja"],
  ["Muuta pannukakun resepti gluteenittomaksi", "reseptikirja"],
  ["Milloin ruusut pitää leikata?", "puutarha"],
  ["Mitkä tositteet puuttuvat marraskuulta?", "kirjanpito"],
  ["Kysy putkimieheltä tarjous mökin keittiöön", "kesamokki"],
  ["Järjestä kesän valokuvat kansioihin", "valokuvat"],
  ["Tee ranskan sanoista kertauskortit", "kielikurssi"],
  ["Kuka oli isoäidin äiti?", "sukututkimus"],
  ["Kirjoita blogiin juttu talvipyöräilystä", "blogi"],
  ["Vaihda blogin fontti isommaksi", "blogin-teema"],
  ["Paljonko sähkö maksoi marraskuussa?", "talous"],
  ["Vertaa autovakuutuksia", "talous"],
  ["Seuraava öljynvaihto kalenteriin", "autohuolto"],
  ["Päivitä ansioluetteloon uusi työ", "ansioluettelo"],
  ["Sivu latautuu puhelimessa hitaasti", "kotisivu"],
  ["Lisää yhteystietosivulle aukioloajat", "kotisivu"],
  ["Tee kuorolle harjoitusaikataulu keväälle", "kuorolaulu"],
  ["Ota varmuuskopio tietokannasta", "varmuuskopiot"],
  ["Lähetä uutiskirje tilaajille", "uutiskirje"],
  ["Mitä lahjoja lapsille on jo ostettu?", "joululahjat"],
  ["Pakkaa teltta ja makuupussit listalle", "pyoraretki"],
  ["Korjaa testi, joka kaatuu", "verkkokauppa"],
  ["Tee tästä esitys perjantaiksi", "esitykset"],
  ["Vuokrasopimus päättyy, mitä pitää tehdä?", "vuokrasopimus"],
  ["Mitä teimme viime viikolla?", ""],
  ["Tiivistä tämä sähköposti", ""],
  ["Laita olohuoneen valot ajastimeen", "kotiautomaatio"],
];
const world = forty(false);
const places = world.workspaces.map((w) => ({ id: w.workspace_id, name: w.name, about: ABOUT[w.name], titles: world.talks.filter((t) => t.ws === w.workspace_id).map((t) => t.title) }));
const count: Record<string, number> = {};
for (const [text, right] of said) {
  const r = read(text, places);
  const got = r.kind === "none" ? [] : r.kind === "torn" ? r.clues.map((c) => nameOf(c.id)) : [nameOf(r.id)];
  const verdict = !got.length ? (right ? "ei vihjettä" : "oikein: ei vihjettä") : r.kind === "torn" ? (got.includes(right) ? "kysyy, oikea mukana" : "kysyy, oikea puuttuu") : got[0] === right ? "oikein" : "väärin";
  count[verdict] = (count[verdict] ?? 0) + 1;
  console.log(verdict.padEnd(22), text, "→", got.join(" / ") || "–", right && `(${right})`);
}
console.log(count);
