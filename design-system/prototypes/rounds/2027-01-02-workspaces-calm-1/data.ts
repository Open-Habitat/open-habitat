// Invented people, workspaces and conversations. Nothing here is real.
import { workspaceAge } from "../../../../web/src/app/workspacesPageState";
import type { SearchReply } from "../../../../web/src/app/search";
import type { Agent, Snapshot, Workspace } from "../../../../web/src/app/snapshot";
import { stemsOf } from "../../../../web/src/app/switcherModel";
import { answer } from "./offline";

const MIN = 60_000;
const DAY = 86_400_000;
export type State = "yours" | "running" | "quiet" | "old";
/** One conversation. `min`: minutes since its last change. */
export type Talk = {
	id: string;
	title: string;
	ws: string;
	min: number;
	state: State;
	/** What the agent asks, when it asks. */
	ask?: string;
	options?: string[];
	recap?: string;
	next?: string;
	reply?: string;
	/** It stopped in an error nobody has looked at. */
	broken?: string;
	archivedAt?: number;
	/** More of what was said, for the search. */
	said?: string;
};
export type Space = { id: string; name: string; hidden?: boolean; emoji?: string };
export type Account = { spaces: Space[]; talks: Talk[]; partial: boolean };

const SPACES: [string, string?][] = [
	["harrastukset", "♟️"], ["kesäpäivät", "⛺"], ["kielikurssi"], ["kirjahylly", "📚"], ["kirjanpito", "🧾"],
	["kotisivu"], ["kotitalous", "🏠"], ["lasten-kuljetukset-ja-harrastukset", "🚌"], ["mökki", "🛶"], ["polkupyörät", "🚲"],
	["puutarha", "🌱"], ["remontti", "🔨"], ["reseptit", "🍲"], ["retket", "🥾"], ["sukututkimus"],
	["taloyhtiö"], ["työhakemukset"], ["valokuvat", "📷"], ["verkkokauppa"], ["yhdistys"],
];
const HIDDEN = ["joulu-2024", "vanha-kotisivu"];
const wsId = (name: string) => `ws_calm_${[...name].map((c) => c.charCodeAt(0).toString(36)).join("")}`.slice(0, 60);
const seen = new Map<string, number>();
/** The same conversation keeps its id from one moment to the next, so what
 * was opened before is still the same line later. */
const talkId = (name: string) => {
	const n = (seen.get(name) ?? 0) + 1;
	seen.set(name, n);
	let hash = 7;
	for (const c of `${name}#${n}`) hash = (hash * 131 + c.charCodeAt(0)) % 281_474_976_710_597;
	return `pi:00000000-0000-4000-8000-${hash.toString(16).padStart(12, "0")}`;
};
const space = (name: string, emoji?: string): Space => ({ id: wsId(name), name, emoji, hidden: HIDDEN.includes(name) });

type Seed = Omit<Talk, "id" | "ws"> & { ws: string };
const open: Seed[] = [
	{ title: "Kevätkokouksen esitys ja kutsu jäsenille", ws: "yhdistys", min: 25, state: "yours", ask: "Kumpi aika kevätkokoukselle merkitään esitykseen?", options: ["Tiistai 14.4. klo 18", "Torstai 16.4. klo 17.30"], recap: "Esityksessä on yhdeksän kalvoa. Vain kokouksen aika puuttuu.", reply: "Esitys on muuten valmis. Pöytäkirjassa on kaksi eri aikaa, tiistai 14.4. klo 18 ja torstai 16.4. klo 17.30." },
	{ title: "Kevään siementilaus ja kylvöaikataulu", ws: "puutarha", min: 95, state: "yours", ask: "Tilaanko tomaatteja samat kuin viime vuonna?", options: ["Kyllä, samat", "Ei, ehdota uusia"], reply: "Lista on muuten valmis, yhteensä 27 €." },
	{ title: "Uuden teltan vertailu neljälle hengelle", ws: "retket", min: 120, state: "yours", ask: "Saako teltta painaa yli neljä kiloa?", options: ["Saa", "Ei saa"], reply: "Löysin viisi telttaa. Kevyin maksaa kaksi kertaa niin paljon kuin painavin." },
	{ title: "Syyskuun sähkölasku", ws: "kotitalous", min: 4, state: "yours", reply: "Lisäsin syyskuun laskun, 84,20 €, taulukkoon. Se on 22 € enemmän kuin elokuussa." },
	{ title: "Vertaa kolmea kattotarjousta samoilla neliöillä", ws: "remontti", min: 70, state: "yours", recap: "Vertasin kolmea tarjousta. Halvin on 8 900 €, mutta siitä puuttuvat telineet.", next: "Päätä, pyydetäänkö halvimmasta uusi hinta telineineen.", reply: "Halvin tarjous on 8 900 €, mutta siitä puuttuvat telineet. Pyydänkö siitä uuden hinnan?" },
	{ title: "Syyskuun kirjanpito ja puuttuvat kuitit", ws: "kirjanpito", min: 48, state: "yours", recap: "Syyskuu täsmää yhtä tositetta lukuun ottamatta.", next: "Etsi 32,50 €:n kuitti 18. päivältä.", reply: "Syyskuu täsmää muuten, mutta 18. päivän 32,50 €:n maksulta puuttuu kuitti." },
	{ title: "Jäsenmaksujen seuranta ja muistutus seitsemälle", ws: "yhdistys", min: 130, state: "yours", recap: "41 jäsentä 48:sta on maksanut.", next: "Tarkista muistutus ennen kuin se lähtee.", reply: "Seitsemän maksua puuttuu. Kirjoitin muistutuksen valmiiksi, mutta en lähettänyt sitä." },
	{ title: "Kotisivun uudet värit", ws: "kotisivu", min: 35, state: "yours", recap: "Kaksi värivaihtoehtoa on valmiina katsottavaksi.", next: "Valitse vaihtoehdoista toinen.", reply: "Tein kaksi vaihtoehtoa, vihreän ja sinisen. Molemmissa teksti erottuu hyvin." },
	{ title: "Putkiremontin aikataulun kysymykset isännöitsijälle", ws: "taloyhtiö", min: 200, state: "yours", reply: "Kokosin yhdeksän kysymystä. Kolme niistä koskee väistöasuntoa." },
	{ title: "Viikon sanasto korteiksi", ws: "kielikurssi", min: 240, state: "yours", reply: "Viikon 30 sanaa ovat kortteina. Viime viikolta mukana on kuusi vaikeinta." },
	{ title: "Vertaa vakuutustarjoukset", ws: "kotitalous", min: 2, state: "running", reply: "Luen kolmatta tarjousta." },
	{ title: "Kirjoita joulukuun uutiskirje", ws: "yhdistys", min: 1, state: "running", reply: "Kirjoitan tapahtumaosiota." },
	{ title: "Tuotekuvien koot ja tiedostonimet", ws: "verkkokauppa", min: 6, state: "running", reply: "Käyn läpi kuvaa 14/21." },
	{ title: "Päivitä jäsenluettelo", ws: "yhdistys", min: 260, state: "quiet", recap: "Luettelossa on nyt 48 jäsentä. Kolmelta puuttuu osoite.", next: "Kysy puuttuvat osoitteet kokouksessa." },
	{ title: "Kesäretken budjetti", ws: "retket", min: 320, state: "quiet", reply: "Budjetti on 640 € neljälle hengelle." },
	{ title: "Tarkista seitsemän matkalaskua", ws: "yhdistys", min: 400, state: "quiet", recap: "Kuusi laskua seitsemästä on kunnossa.", next: "Pyydä yhteen laskuun kuitti junalipusta." },
	{ title: "Lisää lokakuun kuitit", ws: "kirjanpito", min: 500, state: "quiet", recap: "Kaikki 21 kuittia on lisätty." },
	{ title: "Marraskuun pankkitapahtumien luokittelu", ws: "kirjanpito", min: 1700, state: "quiet", recap: "Yksi tapahtuma jäi luokittelematta." },
	{ title: "Nimeä retken kuvat", ws: "retket", min: 1500, state: "quiet", reply: "Nimesin 214 kuvaa päivän ja paikan mukaan." },
	{ title: "Kotisivun yhteystiedot", ws: "kotisivu", min: 1600, state: "quiet", recap: "Uusi puhelinnumero on sivulla, mutta sivua ei ole vielä julkaistu.", next: "Katso sivu ja pyydä julkaisemaan se." },
	{ title: "Uimakoulun ja kuoron kyydit tammikuussa", ws: "lasten-kuljetukset-ja-harrastukset", min: 2000, state: "quiet", recap: "Kyydit on jaettu kolmen perheen kesken." },
	{ title: "Laiturin kunnostus", ws: "mökki", min: 2900, state: "quiet", recap: "Tarvikelista on valmis, yhteensä 310 €.", next: "Tilaa laudat ennen maaliskuuta." },
	{ title: "Hakemus projektikoordinaattorin tehtävään", ws: "työhakemukset", min: 3300, state: "quiet", recap: "Hakemus on lähetetty.", next: "Kysy tilannetta tammikuun lopussa." },
	{ title: "Kesän albumi", ws: "valokuvat", min: 4500, state: "quiet", reply: "Albumissa on 60 kuvaa kahdeksalla aukeamalla." },
];
const broken: Seed = { title: "Kotisivun varmuuskopio", ws: "kotisivu", min: 15, state: "yours", broken: "Pysähtyi virheeseen", reply: "Levy tuli täyteen kesken kopion." };
const arrived: Seed[] = [
	{ title: "Hissin huoltokatkon tiedote asukkaille", ws: "taloyhtiö", min: 3, state: "yours", ask: "Lähteekö tiedote myös sähköpostilla?", options: ["Kyllä", "Ei"], reply: "Tiedote on valmis." },
	{ title: "Palautusehdot kahdella kielellä", ws: "verkkokauppa", min: 8, state: "yours", reply: "Molemmat kieliversiot ovat valmiit." },
];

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
const MORE = `
5|taloyhtiö|Yhtiökokouksen päätökset vanhoista pöytäkirjoista kymmenen vuoden ajalta|Päätöksiä on 64, niistä viisi on yhä auki.
9|lasten-kuljetukset-ja-harrastukset|Kevään kerhojen ilmoittautumisajat|Kaksi ilmoittautumista avautuu samana aamuna.
12|työhakemukset|Ansioluettelon tiivistäminen kahteen sivuun|Luettelo on nyt kaksi sivua.
19|verkkokauppa|Toimituskulujen vertailu kolmella kuljetusyhtiöllä|Halvin riippuu paketin koosta.
25|taloyhtiö|Lämmityskulut asuntoa kohden|Kulut nousivat kahdeksan prosenttia.
40|verkkokauppa|Tuoterekisterin siivous|Kaksoiskappaleita oli 37.
57|työhakemukset|Haastattelun kysymyksiin valmistautuminen|Vastauksia on kaksitoista.
73|lasten-kuljetukset-ja-harrastukset|Syksyn lukujärjestykset samaan kalenteriin|Kolme lukujärjestystä on kalenterissa.
90|taloyhtiö|Pihatalkoiden työnjako|Tehtäviä on yksitoista.
`;
const WEEKLY: [string, (w: number) => string, number, ((n: number) => string)?][] = [
	["kirjanpito", (w) => `Viikon ${w} kuitit`, 1, (n) => `${8 + (n % 17)} kuittia, kaikilla on maksu.`],
	["kirjanpito", (w) => `Viikon ${w} ostolaskut`, 1, (n) => `${2 + (n % 7)} laskua on maksussa.`],
	["kirjanpito", (w) => `Viikon ${w} myyntilaskut`, 2, (n) => `${1 + (n % 5)} laskua on lähetetty.`],
	["kirjanpito", (w) => `Tiliote, viikko ${w}`, 3, () => "Kaikki tapahtumat täsmäävät."],
	["kirjanpito", (w) => `Viikon ${w} matkakulut`, 2],
	["kielikurssi", (w) => `Viikon ${w} sanasto`, 4, (n) => `30 sanaa, joista ${3 + (n % 6)} kerrataan.`],
	["kotitalous", (w) => `Viikon ${w} laskut`, 3, (n) => `${1 + (n % 4)} laskua on maksettu.`],
	["reseptit", (w) => `Viikon ${w} ruokalista ja ostokset`, 5, (n) => `Seitsemän ruokaa, ostokset noin ${70 + (n % 30)} €.`],
	["kotisivu", (w) => `Varmuuskopion tarkistus, viikko ${w}`, 0, (n) => `Kopio on ehjä, ${380 + (n % 40)} Mt.`],
	["yhdistys", (w) => `Viikkokirje ${w}`, 2, (n) => `Kirje lähti ${44 + (n % 5)} jäsenelle.`],
	["verkkokauppa", (w) => `Viikon ${w} tilaukset`, 4, (n) => `${20 + ((n * 7) % 90)} tilausta on lähetetty.`],
	["valokuvat", (w) => `Viikon ${w} kuvat`, 4, (n) => `${20 + ((n * 7) % 90)} kuvaa nimetty.`],
];
const startOfDay = (t: number) => new Date(t).setHours(0, 0, 0, 0);
const at = (days: number, n: number) =>
	startOfDay(Date.now()) - days * DAY + (days ? 9 * 60 + ((n * 47) % 600) : 480 + n * 9) * MIN;
type Old = Seed & { archivedAt: number };
const old = (days: number, n: number, ws: string, title: string, recap?: string, said?: string): Old => ({
	title, ws, recap, said, state: "old", archivedAt: at(days, n), min: Math.round((Date.now() - at(days, n)) / MIN),
});
const written = (WRITTEN + MORE).trim().split("\n").filter(Boolean).map((line, n) => {
	const [days, ws, title, gist, , flags = ""] = line.split("|");
	return old(Number(days.split("/")[0]), n % 8, ws, title, gist || undefined, flags.startsWith("said:") ? flags.slice(5) : undefined);
});
const weekly = Array.from({ length: 26 }, (_, k) =>
	WEEKLY.map(([ws, title, day, gist], i) => old(day + 7 * k, k * 11 + i * 5 + 1, ws, title(51 - k), gist?.(k * 11 + i * 5))),
).flat();
const archive = [...written, ...weekly];

const give = (list: Seed[]): Talk[] => list.map((t) => ({ ...t, id: talkId(`${t.ws}|${t.title}`), ws: wsId(t.ws) }));
export const FOUND = "Vuokrahintojen vertailu";

export function account(kind: "large" | "small", extra: { broken?: boolean; later?: boolean } = {}): Account {
	seen.clear();
	if (kind === "small") {
		const names = ["kotitalous", "retket"];
		return {
			spaces: SPACES.filter(([n]) => names.includes(n)).map(([n, e]) => space(n, e)),
			talks: give([
				...open.filter((t) => names.includes(t.ws) && t.state === "quiet"),
				{ title: "Vertaa vakuutustarjoukset", ws: "kotitalous", min: 1440, state: "quiet", recap: "Säästö olisi 74 € vuodessa." },
				...written.filter((t) => names.includes(t.ws)).slice(0, 5),
			]),
			partial: false,
		};
	}
	const now = extra.later ? [...arrived, ...open.filter((t) => t.title !== "Syyskuun sähkölasku")] : open;
	return {
		spaces: [...SPACES.map(([n, e]) => space(n, e)), ...HIDDEN.map((n) => space(n))],
		talks: give([...now, ...archive, ...(extra.broken ? [broken] : [])]),
		partial: !!extra.broken,
	};
}

/* ---------- The same account as the product's own page reads it ---------- */
const iso = (t: number) => new Date(t).toISOString();
export function snapshotOf(a: Account): Snapshot {
	const fact = (source: string, state = "confirmed") => ({ source, state, observed_at: iso(Date.now()) });
	return {
		schema_version: 1,
		event_cursor: "0",
		server_instance_id: "example",
		identity: { web_identity_id: "kajo", display_name: "Kajo" },
		sources: [fact("annotation"), fact("pi_history", a.partial ? "unavailable" : "confirmed")],
		write_state: "writable",
		workspaces: a.spaces.map((w) => ({
			workspace_id: w.id, name: w.name, path: `/home/kajo/src/${w.name}`, kind: "git_main_worktree", git_remote: "other",
			git_summary: { branch: "main", dirty_count: 4, upstream: "origin/main", ahead: 2, behind: 0 },
			visibility: w.hidden ? "hidden" : "visible", mutation_state: "allowed", presence: "present",
			facts: [fact("filesystem")],
		})) as unknown as Workspace[],
		agents: a.talks.map((t) => ({
			agent_id: t.id, workspace_id: t.ws, history: "readable", process: "confirmed_exited", control: "none", live_tail: [],
			title: { display: t.title, source: "native_session" }, archive: t.state === "old" ? "archived" : "active",
			archived_at: t.archivedAt && iso(t.archivedAt), changed_at: iso(Date.now() - t.min * MIN), native_bytes: 1,
			capabilities: { agent_resume: { state: "supported", reason_code: "" } },
			open_questions: t.ask ? [{ entry_key: "q", opened_at: iso(Date.now() - t.min * MIN), text: t.ask, options: t.options }] : undefined,
			last_reply: t.reply ? { id: "r", at: iso(Date.now() - t.min * MIN), first_line: t.reply } : undefined,
		})) as unknown as Agent[],
	};
}
export const ageOf = (min: number) => {
	const age = workspaceAge(Date.now() - min * MIN, Date.now());
	return age.unit === "new" ? "" : `${age.n} ${{ minutes: "min", hours: "t", days: "pv", weeks: "vk", months: "kk" }[age.unit]}`;
};

let current: Account = { spaces: [], talks: [], partial: false };
export const serve = (a: Account) => void (current = a);
export function searchReply(q: string): SearchReply {
	const terms = stemsOf(q);
	const hits = terms.length
		? current.talks.flatMap((t) => {
				const text = [t.said, t.ask, t.reply, t.recap].find((x) => x && terms.every((s) => x.toLocaleLowerCase("fi").includes(s)));
				return text ? [{ agent_id: t.id, hit_count: 1, hits: [{ entry_key: "0000abcd", role: "assistant" as const, at: iso(Date.now() - t.min * MIN), snippet: text }] }] : [];
			})
		: [];
	return { schema_version: 1, terms, index: { state: "ready", indexed: current.talks.length, total: current.talks.length }, conversations: hits.slice(0, 50) };
}
answer(/^\/api\/v1\/search$/, (u) => searchReply(u.searchParams.get("q") ?? ""));
answer(/^\/api\/v1\/agents\/.*\/recap$/, (u) => {
	const t = current.talks.find((x) => u.pathname.includes(encodeURIComponent(x.id).replace("%3A", ":")));
	return {
		schema_version: 1,
		recap: t?.recap ? { recap: t.recap, next: t.next ?? "Ei avoimia asioita.", through: "r", generated_at: Date.now() } : null,
		latest_message: "r",
		latest_message_at: t ? iso(Date.now() - t.min * MIN) : null,
	};
});

/* ---------- A workspace's own page ---------- */
export const INTRO = "Tässä työtilassa ovat yhdistyksen kokoukset, jäsenluettelo ja uutiskirjeet. Pöytäkirjat ovat vuodesta 2014 alkaen.";
export const GOALS: [string, string][] = [
	["Valmistele kokous", "Kun kokouksen aika on sovittu ja asialista puuttuu."],
	["Kirjoita uutiskirje", "Kun kuukauden tapahtumat ovat tiedossa."],
	["Päivitä jäsenluettelo", "Kun jäseniä liittyy tai eroaa."],
	["Tarkista matkalaskut", "Ennen kuin laskut maksetaan."],
	["Hae avustusta", "Kun avustuksen hakuaika avautuu."],
	["Kirjoita pöytäkirja", "Heti kokouksen jälkeen muistiinpanoista."],
];
export const CHANGES = ["jasenet-2026.xlsx", "kokous/asialista.md", "kokous/esitys.html", "uutiskirje/joulukuu.md"];
answer(/^\/api\/v1\/workspaces\/start_page$/, () => ({
	schema_version: 1,
	start_page: { title: "Yhdistyksen työtila", body: INTRO, goals: GOALS.map(([title, when]) => ({ title, when, what: title, steps: [title], prompt: title })) },
}));
answer(/^\/api\/v1\/workspaces\/git$/, (u) => ({
	schema_version: 1, workspace_id: u.searchParams.get("workspace_id"), branch: "main", dirty_count: 4, upstream: "origin/main", ahead: 2, behind: 0,
	files: CHANGES.map((path) => ({ path, status: " M" })), files_truncated: false, commits: [], commits_available: true,
}));
