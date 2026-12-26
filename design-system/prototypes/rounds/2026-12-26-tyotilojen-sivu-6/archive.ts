// The archive of the round: some four hundred invented conversations over half
// a year, and the search. No real people or places.
import type { SearchReply } from "../../../../web/src/app/search";
import { rankGroups, stemsOf, type SwitcherConversation } from "../../../../web/src/app/switcherModel";
import { DONE, type Moment, type Row, T0 } from "./data";

/** The archive's own day, a Friday, so that "last week" is the same whenever
 * the page is opened. */
export const NOW = Date.parse("2026-12-18T09:40:00");
export const DAY = 86_400_000;
const dayStart = (t: number) => new Date(t).setHours(0, 0, 0, 0);
export const daysBack = (t: number) => Math.round((dayStart(NOW) - dayStart(t)) / DAY);

export type Old = {
  id: string; title: string; ws: string;
  /** When it was archived, and when it was last used. */
  at: number; used: number;
  /** The newest recap's first sentence. Not every conversation has one. */
  gist?: string;
  /** What came of it and is still there: a page or a file. */
  out?: string;
  /** Who archived it, when it was not the person. */
  by?: "agent" | "handoff"; to?: string;
  /** Work of its own that still waits in a branch. */
  left?: string;
  /** More of what was said, for the search. */
  said?: string;
};

export const HIDDEN = ["joulu-2024", "vanha-kotisivu"];
export const GONE = ["kesäpäivät"];

// days ago (archived[/last used]) | workspace | title | recap | output | flags
const WRITTEN = `
0|kotitalous|Pankin uudet ehdot|Vain kortin kuukausimaksu muuttuu, 2,50 eurosta 2,90 euroon.
0|yhdistys|Kevätkokouksen valmistelu|||handoff:kokous
1|kotitalous|Joulukortin teksti|Kortti on taitettu kahteen kokoon.|Joulukortti
1/30|remontti|Sokkelin halkeama|Halkeama on pinnassa, eikä sitä tarvitse korjata talvella.
1|yhdistys|Talkoolista tammikuulle|Kaikilla seitsemällä vuorolla on tekijä.|Talkoolista
2|retket|Hiihtoreitit lähellä|Kolme alle 12 kilometrin reittiä, joissa on laavu.|Hiihtoreitit kartalla
2|kirjahylly|Lainassa olevat kirjat|Neljä kirjaa on lainassa, kaksi niistä yli vuoden.
2|sukututkimus|Isoisän muuttokirja|Muutto tapahtui 1931, ei 1933.
3|kotisivu|Lomakkeen virheilmoitus|Lomake kertoo nyt, mikä kenttä puuttuu.||left:Työ odottaa haarassa
3|harrastukset|Kuorokonsertin aikataulu|Kenraaliharjoitus alkaa klo 16, konsertti klo 18.
4|puutarha|Tulppaanit ruukkuun|Sipulit tarvitsevat 12 viikkoa kylmää.
6|kotitalous|Joululahjojen lista|Lista on valmis, yhteensä 260 €.
7|remontti|Lattialistojen mitat|Listaa tarvitaan 34 metriä ja hukkavara.|Listojen mitat
8|polkupyörät|Vuokrahintojen vertailu|Halvin on 69 € päivältä, jos sen hakee itse.|Vuokrahinnat rinnakkain|said:Pakettiauto lauantaiksi maksaa 69 €, kun hakee ja palauttaa itse. Kuljetus kotiin olisi 140 €.
8|mökki|Nuohouksen tilaus|Nuohooja tulee 12.1. klo 10. Avain on naapurissa.
9|yhdistys|Pikkujoulujen tilavaraus|Tila on varattu, maksu 80 € on hoidettu.
9|valokuvat|Kalenterin kuvat|Kaksitoista kuvaa on valittu ja rajattu.|Seinäkalenteri 2027
10|kotisivu|Haku ei löytänyt sivua|Sivu puuttui hakemistosta. Nyt se löytyy.
10|kotitalous|Astianpesukoneen virhe E24|Poistoletku oli mutkalla. Huoltoa ei tarvittu.
11|sukututkimus|Kirkonkirjojen luettelo|Luettelossa on 31 kirjaa vuosilta 1780–1900.|Kirkonkirjat
13|harrastukset|Shakkikerhon ottelut|Kevään ottelut ovat kalenterissa.
14|retket|Rinkan paino|Tavaroista lähti 2,3 kiloa pois.|Pakkauslista talveen
15|remontti|Eteisen värit|Seinään tulee sama sävy kuin olohuoneessa.
16|kirjanpito|Marraskuun arvonlisävero|Ilmoitus on lähetetty, maksettavaa 312 €.|Alv-laskelma marraskuu
17|kotitalous|Marraskuun sähkölasku|Lasku on 118 €, kylmä viikko näkyy siinä.
18|kirjahylly|Hyllyjen järjestys|Tietokirjat ovat aiheen, romaanit tekijän mukaan.
20|yhdistys|Avustuksen selvitys|Selvitys on lähetetty liitteineen.|Selvitys 2026
21|reseptit|Joulupöydän aikataulu|Kinkku uuniin klo 22, laatikot aamulla.|Joulupöytä tunneittain
23|puutarha|Omenapuiden suojaus|Verkot ovat viidessä puussa.
24|mökki|Vesipumpun talviohje|Ohje on yhdellä sivulla.|Pumpun talviohje
26|polkupyörät|Talvirenkaiden koko|Pyörään sopii 37-622, nastoja 160.
27|kotisivu|Sivun latausaika|Etusivu aukeaa nyt 1,1 sekunnissa.
29|kielikurssi|Kuuntelukokeen harjoitus|Kaksi heikkoa kohtaa: luvut ja kellonajat.
31|remontti|Räystään mitat|Pituus on 28,4 metriä.
33|valokuvat|Vanhat diat|Dioja on 640. Skannaus maksaisi 190 €.
35|kotitalous|Lokakuun sähkölasku|Lasku on 96 €.
36|yhdistys|Syyskokouksen pöytäkirja|Pöytäkirja on tarkastettu ja allekirjoitettu.|Pöytäkirja 11.11.
38|retket|Syysretken kulut|Jokaisen osuus on 43 €.
41|sukututkimus|Vanhojen kirjeiden puhtaaksikirjoitus|Yksitoista kirjettä on luettavissa.|Kirjeet 1942–1944
44|kirjahylly|Kirjojen luettelointi|Luettelossa on 412 kirjaa.|Kirjaluettelo
46|kirjanpito|Lokakuun arvonlisävero|Ilmoitus on lähetetty, maksettavaa 287 €.
48|puutarha|Kompostin siirto|Uusi paikka on varjossa ja kahden metrin päässä seinästä.
52|kotisivu|Kuvien tekstivastineet|Kaikilla 58 kuvalla on teksti.
55|remontti|Ikkunoiden tiivisteet|Tiivistettä tarvitaan 46 metriä.
59|harrastukset|Neuleen kaava|Kaava on laskettu kokoon M.|Neuleen kaava
62|mökki|Polttopuiden määrä|Puuta on kahdeksi talveksi.
66|kotitalous|Kotivakuutuksen ehdot|Omavastuu nousee, muut ehdot pysyvät.
70|yhdistys|Jäsenkysely|Vastauksia tuli 31. Moni toivoo retkiä.|Kyselyn tulokset
74|retket|Ruskaretken reitti|Reitti on 14 kilometriä, puolivälissä on tupa.|Ruskaretki
78|remontti|Sohvan kuljetus|Neljä tuntia riittää, hinta on 45 €.||said:Pakettiauto neljäksi tunniksi maksaa 45 €.
81|kirjanpito|Syyskuun arvonlisävero|Ilmoitus on lähetetty.
84|valokuvat|Kesän parhaat|Kuusikymmentä kuvaa 1 900:sta.
88|polkupyörät|Ketjun vaihto|Ketju ja takapakka vaihdettiin yhdessä.
93|kielikurssi|Kurssin aikataulu|Kurssi on maanantaisin klo 18.
97|puutarha|Omenasadon käyttö|Mehua tuli 38 litraa.
101|kotitalous|Vakuutusten yhdistäminen|Säästö olisi 74 € vuodessa.
105|sukututkimus|Sukupuun tulostus|Tuloste on neljä A3-arkkia.|Sukupuu
109|mökki|Laiturin mitat|Laituri on 6,2 metriä pitkä.|Laiturin piirros
113|kotisivu|Uusi yhteyslomake|Viestit tulevat yhteiseen postiin.
118|yhdistys|Kesäjuhlan ohjelma|Ohjelma on painettu.|Kesäjuhla
122|harrastukset|Lautapelien säännöt|Kuuden pelin säännöt ovat yhdellä sivulla.
127|retket|Melontareitti|Reitti on 22 kilometriä kahdessa päivässä.
131|reseptit|Marjojen pakastus|Mustikat kuivina, vadelmat yhtenä kerroksena.
136|remontti|Terassin öljyäminen|Öljyä kului viisi litraa.
141|puutarha|Kasteluaikataulu|Kastelu kahdesti viikossa aamulla.
147|valokuvat|Kameran asetukset|Kolme asetusta on tallessa muistipaikoissa.
152|kirjahylly|Kesän lukulista|Yhdeksän kirjaa, joista kuusi luettiin.
158|mökki|Käymälän korjaus|Ovi ja saranat vaihdettiin.
166|kotitalous|Kesäkuun sähkölasku|Lasku on 41 €.
172|polkupyörät|Pyörien huoltolista|Lista on tallin seinällä.|Huoltolista
22|joulu-2024|Kuusen paikka|Kuusi mahtuu, kun tuoli siirtyy.
171|joulu-2024|Vanhat joululahjat|Lista kahdelta vuodelta.
64|vanha-kotisivu|Sivujen siirto|Kaikki 34 sivua ovat uudessa osoitteessa.
69|vanha-kotisivu|Vanhat linkit|Linkit ohjautuvat uusille sivuille.
139|vanha-kotisivu|Varmuuskopio ennen siirtoa|Kopio on tallessa.
125|kesäpäivät|Leiripaikan varaus|Paikka on varattu 40 hengelle.
121|kesäpäivät|Ruokailun määrät|Ruokaa tilattiin 38 hengelle.
112|kesäpäivät|Kesäpäivien loppulaskelma|Ylijäämää jäi 64 €.|Loppulaskelma
`;
const slug = (t: string) => t.toLocaleLowerCase("fi").replace(/ä/g, "a").replace(/ö/g, "o").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const when = (d: number, n: number) => dayStart(NOW) - d * DAY + (d === 0 ? 8 * 3_600_000 + (n % 8) * 9 * 60_000 : 9 * 3_600_000 + ((n * 47) % 600) * 60_000);
const written: Old[] = WRITTEN.trim().split("\n").map((line, n) => {
  const [days, ws, title, gist, out, flags = ""] = line.split("|");
  const [d, u] = days.split("/").map(Number);
  const [flag, ...rest] = flags.split(":");
  const val = rest.join(":");
  return { id: `a-${slug(title)}`, title, ws, at: when(d, n % 8), used: when(u ?? d, n % 8) - 600_000, gist: gist || undefined, out: out || undefined, ...(flag === "handoff" ? { by: "handoff" as const, to: val } : flag === "left" ? { left: val } : flag === "said" ? { said: val } : {}) };
});
/** What comes back every week. The bookkeeping alone is over a third. */
const WEEKLY: [ws: string, title: (w: number) => string, day: number, gist?: (n: number) => string, by?: "agent"][] = [
  ["kirjanpito", (w) => `Viikon ${w} kuitit`, 1, (n) => `${8 + (n % 17)} kuittia, kaikilla on maksu.`],
  ["kirjanpito", (w) => `Viikon ${w} ostolaskut`, 1, (n) => `${2 + (n % 7)} laskua on maksussa.`],
  ["kirjanpito", (w) => `Viikon ${w} myyntilaskut`, 2, (n) => `${1 + (n % 5)} laskua on lähetetty.`],
  ["kirjanpito", (w) => `Tiliote, viikko ${w}`, 3, (n) => (n % 6 ? "Kaikki tapahtumat täsmäävät." : "Yksi tapahtuma jäi selvitettäväksi.")],
  ["kirjanpito", (w) => `Viikon ${w} matkakulut`, 2],
  ["kirjanpito", (w) => `Täsmäytys, viikko ${w}`, 4, () => "Saldot täsmäävät."],
  ["kielikurssi", (w) => `Viikon ${w} sanasto`, 4, (n) => `30 sanaa, joista ${3 + (n % 6)} kerrataan.`],
  ["kotitalous", (w) => `Viikon ${w} laskut`, 3, (n) => `${1 + (n % 4)} laskua on maksettu.`],
  ["reseptit", (w) => `Viikon ${w} ruokalista`, 5, (n) => `Seitsemän ruokaa, ostokset noin ${70 + (n % 30)} €.`],
  ["kotisivu", (w) => `Varmuuskopion tarkistus, viikko ${w}`, 0, (n) => `Kopio on ehjä, ${380 + (n % 40)} Mt.`, "agent"],
  ["yhdistys", (w) => `Viikkokirje ${w}`, 2, (n) => `Kirje lähti ${44 + (n % 5)} jäsenelle.`],
  ["valokuvat", (w) => `Viikon ${w} kuvat`, 4, (n) => `${20 + ((n * 7) % 90)} kuvaa nimetty.`],
];
const weekly: Old[] = Array.from({ length: 26 }, (_, k) => WEEKLY.map(([ws, title, day, gist, by], i): Old => {
  const t = title(51 - k), n = k * 11 + i * 5;
  return { id: `a-${slug(t)}`, title: t, ws, at: when(day + 7 * k, n), used: when(day + 7 * k, n) - 900_000, gist: k > 0 && n % 9 === 4 ? undefined : gist?.(n), by };
})).flat();
export const newestFirst = (a: Old, b: Old) => b.at - a.at;
const ALL = [...written, ...weekly].sort(newestFirst);

export const FOUND = "a-vuokrahintojen-vertailu", BACK = "a-nuohouksen-tilaus";
const FEW = ["a-pankin-uudet-ehdot", "a-joulukortin-teksti", "a-hiihtoreitit-lahella", "a-pikkujoulujen-tilavaraus"];
export function oldOf(m: Moment, spaces: string[]): Old[] {
  if (m === "none" || m === "one") return [];
  if (m === "three") return ALL.filter((o) => FEW.includes(o.id) && spaces.includes(o.ws));
  return ALL;
}
/** What could be read when the reading stopped half way. */
export const partly = (all: Old[]) => all.filter((o) => daysBack(o.at) < 60);

/* ---------- Days and stretches ---------- */

const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("fi", o);
const short = f({ weekday: "short", day: "numeric", month: "numeric" });
export function dayName(t: number) {
  const n = daysBack(t);
  return n <= 0 ? "Tänään" : n === 1 ? "Eilen" : short.format(t);
}
const monday = (t: number) => { const d = new Date(dayStart(t)); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
/** This week, last week, the rest of this month, then a month each. */
export function stretch(t: number): string {
  const w = Math.round((monday(NOW) - monday(t)) / (7 * DAY));
  if (w <= 0) return "Tällä viikolla";
  if (w === 1) return "Viime viikolla";
  const m = f({ month: "long" }).format(t);
  return new Date(t).getMonth() === new Date(NOW).getMonth() ? `Aiemmin ${m.replace(/kuu$/, "kuussa")}` : m[0].toLocaleUpperCase("fi") + m.slice(1);
}

/* ---------- The search ----------
   The product's own rule for names and its order (switcherModel.ts); the
   daemon's reply about the messages is made here. The page and Ctrl+K call
   this one function, so they cannot find different things. */

const plain = (t: string) => t.replace(/\*\*|`/g, "");
export const talkOf = (o: Old) => [o.gist, o.said, o.out ? `Tein sivun ${o.out}.` : ""].filter(Boolean).join("\n\n") || DONE;
const spoken = (r: Row) => plain([r.reply, r.ask?.text, r.recapIs ? "" : r.recap, r.recapIs ? "" : r.next].filter(Boolean).join("\n"));
export function searchAll(rows: Row[], old: Old[], q: string) {
  const conversations: SwitcherConversation[] = [
    ...rows.map((r) => ({ agentId: r.id, href: `/c/${r.id}`, title: r.title, workspaceName: r.ws, archived: false, changedAt: T0 - r.min * 60_000 })),
    ...old.filter((o) => !GONE.includes(o.ws)).map((o) => ({ agentId: o.id, href: `/c/${o.id}`, title: o.title, workspaceName: o.ws, archived: true, changedAt: T0 - (NOW - o.used) })),
  ];
  const stems = stemsOf(q);
  const reply: SearchReply = { schema_version: 1, terms: stems, index: { state: "ready", indexed: conversations.length, total: conversations.length }, conversations: [] };
  const look = (id: string, text: string, t: number) => {
    const hits = text.split(/\n|(?<=[.!?])\s+/).filter((s) => stems.every((x) => s.toLocaleLowerCase("fi").includes(x)));
    if (stems.length && hits.length) reply.conversations.push({ agent_id: id, hit_count: hits.length, hits: hits.map((snippet, i) => ({ entry_key: `${id}-${i}`, role: "assistant", at: new Date(t).toISOString(), snippet })) });
  };
  for (const r of rows) look(r.id, spoken(r), T0 - r.min * 60_000);
  for (const o of old) if (!GONE.includes(o.ws)) look(o.id, talkOf(o), T0 - (NOW - o.used));
  return { conversations, groups: rankGroups(conversations, q, reply), terms: stems };
}
