// Invented people, workspaces and conversations. Nothing here is real.
import type { SearchReply } from "../../../../web/src/app/search";
import type { Agent, Snapshot, Workspace } from "../../../../web/src/app/snapshot";
import { stemsOf } from "../../../../web/src/app/switcherModel";
import { answer } from "./offline";

const MIN = 60_000;
export type State = "yours" | "running" | "quiet" | "old";
export type Kind = "page" | "file" | "image";
/** What the agent made and gave. `link`: open by an address now. */
export type Output = { id: string; kind: Kind; title: string; link?: boolean };
/** One conversation. `min`: minutes since its last change. */
export type Talk = {
	id: string;
	title: string;
	ws: string;
	min: number;
	state: State;
	ask?: string;
	recap?: string;
	reply?: string;
	broken?: string;
	archivedAt?: number;
	/** More of what was said, for the search. */
	said?: string;
	outs?: Output[];
};
export type Space = { id: string; name: string; hidden?: boolean; emoji?: string };
export type Account = { spaces: Space[]; talks: Talk[] };

const SPACES: [string, string?][] = [
	["harrastukset", "♟️"], ["kesäpäivät", "⛺"], ["kielikurssi"], ["kirjahylly", "📚"], ["kirjanpito", "🧾"],
	["kotisivu"], ["kotitalous", "🏠"], ["lasten-kuljetukset-ja-harrastukset", "🚌"], ["mökki", "🛶"], ["polkupyörät", "🚲"],
	["puutarha", "🌱"], ["remontti", "🔨"], ["reseptit", "🍲"], ["retket", "🥾"], ["sukututkimus"],
	["taloyhtiö"], ["työhakemukset"], ["valokuvat", "📷"], ["verkkokauppa"], ["yhdistys"],
];
const wsId = (name: string) => `ws_all_${[...name].map((c) => c.charCodeAt(0).toString(36)).join("")}`.slice(0, 60);

type Seed = Omit<Talk, "id" | "ws"> & { ws: string };
const open: Seed[] = [
	{ title: "Kevätkokouksen esitys ja kutsu jäsenille", ws: "yhdistys", min: 25, state: "yours", ask: "Kumpi aika kevätkokoukselle merkitään esitykseen?", reply: "Esitys on muuten valmis. Pöytäkirjassa on kaksi eri aikaa." },
	{ title: "Kevään siementilaus ja kylvöaikataulu", ws: "puutarha", min: 95, state: "yours", ask: "Tilaanko tomaatteja samat kuin viime vuonna?", reply: "Lista on muuten valmis, yhteensä 27 €." },
	{ title: "Joulukuun sähkölasku", ws: "kotitalous", min: 4, state: "yours", reply: "Lisäsin joulukuun laskun, 134,20 €, taulukkoon." },
	{ title: "Vertaa kolmea kattotarjousta samoilla neliöillä", ws: "remontti", min: 70, state: "yours", reply: "Halvin tarjous on 8 900 €, mutta siitä puuttuvat telineet. Pyydänkö siitä uuden hinnan?" },
	{ title: "Joulukuun kirjanpito ja puuttuvat kuitit", ws: "kirjanpito", min: 48, state: "yours", reply: "Joulukuu täsmää muuten, mutta 18. päivän 32,50 €:n maksulta puuttuu kuitti." },
	{ title: "Kotisivun uudet värit", ws: "kotisivu", min: 35, state: "yours", reply: "Tein kaksi vaihtoehtoa, vihreän ja sinisen. Molemmissa teksti erottuu hyvin.", outs: [{ id: "", kind: "page", title: "Kotisivun väriehdotukset" }] },
	{ title: "Vertaa vakuutustarjoukset", ws: "kotitalous", min: 2, state: "running", reply: "Luen kolmatta tarjousta." },
	{ title: "Kirjoita tammikuun uutiskirje", ws: "yhdistys", min: 1, state: "running", reply: "Kirjoitan tapahtumaosiota." },
	{ title: "Päivitä jäsenluettelo", ws: "yhdistys", min: 260, state: "quiet", recap: "Luettelossa on nyt 48 jäsentä." },
	{ title: "Kesäretken budjetti", ws: "retket", min: 320, state: "quiet", reply: "Budjetti on 640 € neljälle hengelle." },
	{ title: "Uuden auton takuuehdot", ws: "kotitalous", min: 500, state: "quiet", reply: "Takuu on viisi vuotta tai 150 000 kilometriä." },
	{ title: "Laiturin kunnostus", ws: "mökki", min: 2900, state: "quiet", recap: "Tarvikelista on valmis, yhteensä 310 €." },
	{ title: "Lisää tammikuun kuitit", ws: "kirjanpito", min: 1700, state: "quiet", recap: "Kaikki kuitit on lisätty." },
	{ title: "Kesän albumi", ws: "valokuvat", min: 4500, state: "quiet", reply: "Albumissa on 60 kuvaa kahdeksalla aukeamalla." },
];

/* ---------- Two and a half years of finished work ---------- */
// What a workspace's projects are called: [whose], [what].
const PROJECTS: Record<string, [string[], string[]]> = {
	remontti: [["Kylpyhuoneen", "Keittiön", "Eteisen", "Saunan", "Terassin", "Kellarin", "Olohuoneen", "Makuuhuoneen", "Portaikon", "Autotallin"], ["mitat", "ostoslista", "kustannusarvio", "sähköpisteet", "lattian valinta", "tarjousten vertailu", "maalin sävyt", "valaistus", "työjärjestys", "jätteiden kuljetus", "kosteusmittaus", "listojen tarve"]],
	verkkokauppa: [["Kynttilöiden", "Villasukkien", "Korttien", "Saippuoiden", "Kassien", "Huivien", "Mukien", "Lahjakorien", "Lapasten", "Julisteiden"], ["tuotetekstit", "hinnoittelu", "varastotilanne", "toimituskulut", "kuvien rajaus", "palautusehdot", "hakusanat", "alennuskoodi", "pakkausohje", "reklamaatio", "kampanjasivu"]],
	yhdistys: [["Hallituksen kokouksen", "Kesäjuhlan", "Talkoiden", "Retkipäivän", "Syyskokouksen", "Myyjäisten", "Luentoillan", "Kirpputorin", "Vuosikertomuksen", "Avustushakemuksen"], ["asialista", "muistio", "kutsu", "budjetti", "osallistujat", "aikataulu", "tehtävälista", "tilavaraus", "tiedote", "palautteen yhteenveto"]],
	kotisivu: [["Etusivun", "Yhteystietosivun", "Kuvagallerian", "Lomakkeen", "Hakutoiminnon", "Uutissivun", "Alatunnisteen", "Valikon", "Tapahtumasivun", "Englanninkielisen sivun"], ["tekstit", "latausaika", "virheilmoitus", "ulkoasu puhelimessa", "saavutettavuus", "rikkinäiset linkit", "kuvien koot", "päivitys", "varmuuskopio"]],
	kotitalous: [["Pesukoneen", "Jääkaapin", "Kotivakuutuksen", "Sähkösopimuksen", "Nettiliittymän", "Lämmityksen", "Auton", "Siivouksen", "Ruokabudjetin", "Lahjojen"], ["vertailu", "huolto", "kulut", "ehdot", "aikataulu", "käyttöohje", "vikakoodi", "lista", "irtisanominen"]],
	retket: [["Kansallispuiston", "Saaristoretken", "Hiihtoloman", "Ruskaretken", "Melontaretken", "Yöretken", "Syysloman", "Junamatkan", "Leirintäalueen", "Pyöräretken"], ["reitti", "pakkauslista", "aikataulu", "majoitus", "kulut", "ruokalista", "sääennuste", "kuvat"]],
	puutarha: [["Kasvihuoneen", "Ruusupenkin", "Omenapuiden", "Perunamaan", "Nurmikon", "Marjapensaiden", "Kompostin", "Yrttimaan", "Pensasaidan"], ["hoito-ohje", "kastelu", "istutuskartta", "lannoitus", "leikkaus", "tuholaiset", "siemenlista"]],
	taloyhtiö: [["Putkiremontin", "Julkisivun", "Hissin", "Pihan", "Saunavuorojen", "Katon", "Lämmönjaon", "Pysäköinnin"], ["tarjoukset", "kysymykset", "aikataulu", "kustannusjako", "tiedote", "pöytäkirjat", "huoltohistoria"]],
	työhakemukset: [["Koordinaattorin", "Tiedottajan", "Kirjastonhoitajan", "Suunnittelijan", "Ohjaajan", "Toimittajan"], ["hakemus", "haastattelun kysymykset", "ansioluettelo", "palkkatoive", "työnäytteet", "ilmoituksen tiivistelmä"]],
	valokuvat: [["Juhannuksen", "Hiihtoloman", "Syntymäpäivien", "Joulun", "Mökkiviikon", "Kevätjuhlan", "Mummon albumin", "Pihan"], ["kuvien valinta", "kuvien rajaus", "albumi", "nimeäminen", "kaksoiskappaleet", "tulostus"]],
	sukututkimus: [["Isoisän", "Isoäidin", "Kantatilan", "Siirtolaisten", "Sotilaspassin", "Kirkonkirjojen", "Vanhojen kirjeiden"], ["syntymäpaikka", "muuttovuodet", "sukupuu", "puhtaaksikirjoitus", "lähteet", "nimimuodot"]],
	reseptit: [["Ruisleivän", "Karjalanpaistin", "Juhannuksen", "Joulupöydän", "Kalakeiton", "Marjapiirakan", "Koululaisten välipalojen", "Juhlakakun"], ["ohje", "määrät kahdeksalle", "ostoslista", "gluteeniton versio", "säilytys"]],
	polkupyörät: [["Maastopyörän", "Työmatkapyörän", "Lasten pyörän", "Sähköpyörän"], ["huolto", "ketjun vaihto", "rengaskoko", "jarrut", "valojen vertailu", "varaosat"]],
	kirjahylly: [["Kesän", "Talven", "Lastenkirjojen", "Dekkarien", "Lukupiirin", "Matkakirjojen"], ["lukulista", "luettelo", "lainat", "arviot", "järjestys"]],
	harrastukset: [["Kuoron", "Shakkikerhon", "Keramiikkakurssin", "Lautapeli-illan", "Neuleen"], ["aikataulu", "nuotit", "ottelut", "tarvikkeet", "säännöt", "kaava"]],
	"lasten-kuljetukset-ja-harrastukset": [["Uimakoulun", "Kuoron", "Jalkapallon", "Musiikkikoulun", "Partion"], ["kyydit", "aikataulu", "ilmoittautuminen", "varusteet", "turnaus"]],
	kesäpäivät: [["Leiripaikan", "Ruokailun", "Ohjelman", "Kuljetusten", "Majoituksen", "Ilmoittautumisen"], ["varaus", "määrät", "aikataulu", "vastuut", "kulut", "tiedote"]],
	kielikurssi: [["Matkailun", "Ruokasanojen", "Menneen ajan", "Kellonaikojen", "Työelämän", "Lukusanojen"], ["sanasto", "harjoitukset", "kuuntelu", "kertaus"]],
};
// The same small jobs every week, in the order they fall on the week.
const ROUTINE: [string, string, number][] = [
	["kirjanpito", "Kuitit", 1], ["kirjanpito", "Ostolaskut", 2], ["kirjanpito", "Tiliotteen täsmäytys", 4], ["kirjanpito", "Myyntilaskut", 5],
	["reseptit", "Viikon ruokalista", 0], ["kotisivu", "Varmuuskopion tarkistus", 1], ["kielikurssi", "Viikon sanasto", 3],
];
/** How busy each month was, from July 2024 to December 2026: holidays are
 * quiet, and the kitchen of spring 2025 and the shop of autumn 2026 are not. */
const BUSY = [18, 31, 49, 58, 66, 41, 63, 57, 84, 116, 138, 45, 11, 52, 97, 108, 93, 61, 95, 87, 117, 104, 139, 68, 9, 88, 134, 149, 119, 86];
const HOT: Record<string, [number, number, number]> = { remontti: [8, 10, 13], verkkokauppa: [25, 29, 9], kesäpäivät: [22, 24, 9], työhakemukset: [13, 16, 6], retket: [0, 2, 4] };
const WEIGHT: Record<string, number> = { yhdistys: 5, kotisivu: 3, kotitalous: 5, verkkokauppa: 2, retket: 2, puutarha: 2, taloyhtiö: 2, valokuvat: 2, sukututkimus: 1.5, remontti: 1, reseptit: 1, polkupyörät: 1, kirjahylly: 1, harrastukset: 1, "lasten-kuljetukset-ja-harrastukset": 1.5, kielikurssi: 0.6 };

/** Always the same numbers, so that a moment is the same each time. */
function dice(seed: number) {
	let s = seed;
	return () => {
		s = (s + 0x6d2b79f5) | 0;
		let t = Math.imul(s ^ (s >>> 15), 1 | s);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
const out = (kind: Kind, title: string, link = false): Output => ({ id: "", kind, title, link });
const iso = (t: number) => new Date(t).toISOString();
const when = (y: number, m: number, d: number, h: number, min = 0) => new Date(y, m, d, h, min).getTime();
type Old = Seed & { archivedAt: number };
const old = (t: number, ws: string, title: string, recap?: string, said?: string, _size = 3, outs?: Output[]): Old => ({ title, ws, recap, said, outs, state: "old", archivedAt: t, min: Math.round((Date.now() - t) / MIN) });

/** What the round looks for, and others worth reading. */
export const TUESDAY = "Korvaus myöhästyneestä junasta";
export const NOVEMBER = "Pakettiauton vuokrahintojen vertailu";
export const SPRING = "Kylpyhuoneen vesieristeen takuu";
/** Named as badly as in life: what it was about is only in what was said. */
export const KAYAKS = "Kumpi näistä";
export const CAMPAIGN = "Tee tästä sivu";
export const CAMPAIGN_PAGE = "Kynttilöiden joulukampanja";
export const PIER = "Laiturin mitat";
const written = (): Old[] => [
	old(when(2027, 0, 5, 8, 50), "kotitalous", "Pankin uudet ehdot", "Vain kortin kuukausimaksu muuttuu, 2,50 eurosta 2,90 euroon."),
	old(when(2027, 0, 5, 8, 20), "kirjanpito", "Kuitit 4.1.", "Neljä kuittia, kaikilla on maksu.", undefined, 1),
	old(when(2027, 0, 4, 16, 30), "yhdistys", "Talkoolista tammikuulle", "Kaikilla seitsemällä vuorolla on tekijä.", undefined, 7, [out("page", "Tammikuun talkoovuorot", true)]),
	old(when(2027, 0, 4, 14, 5), "remontti", "Sokkelin halkeama", "Halkeama on pinnassa, eikä sitä tarvitse korjata talvella.", undefined, 6),
	old(when(2027, 0, 4, 10, 15), "reseptit", "Viikon ruokalista 4.1.", "Seitsemän ruokaa, ostokset noin 84 €.", undefined, 1),
	old(when(2027, 0, 3, 18, 40), "valokuvat", "Joulun kuvien valinta", "Kuvia on 64, niistä 12 albumiin.", undefined, 6, [out("image", "joulu-kansikuva.jpg"), out("page", "Joulun albumi")]),
	old(when(2027, 0, 2, 15, 10), "retket", "Hiihtoreitit lähellä", "Kolme alle 12 kilometrin reittiä, joissa on laavu.", undefined, 8),
	old(when(2027, 0, 2, 11, 30), "kirjahylly", "Lainassa olevat kirjat", "Neljä kirjaa on lainassa.", undefined, 3),
	old(when(2027, 0, 1, 13, 20), "kotitalous", "Uudenvuoden ruokien säilytys", "Salaatti kestää kaksi päivää.", undefined, 2),
	old(when(2026, 11, 31, 14, 0), "kirjanpito", "Tilikauden viimeiset laskut", "Kaikki joulukuun laskut on kirjattu.", undefined, 9, [out("file", "ostolaskut-2026.xlsx")]),
	old(when(2026, 11, 31, 10, 40), "reseptit", "Uudenvuoden pöytä kahdeksalle", "Ostoslista on neljässä osassa.", undefined, 4),
	old(when(2026, 11, 30, 17, 15), "verkkokauppa", "Joulumyynnin yhteenveto", "Tilauksia oli 214, eniten kynttilöitä.", undefined, 11, [out("page", "Joulumyynti lukuina")]),
	old(when(2026, 11, 30, 12, 5), "kotisivu", "Varmuuskopion tarkistus 30.12.", "Kopio on ehjä.", undefined, 1),
	old(when(2026, 11, 30, 9, 30), "sukututkimus", "Isoisän muuttokirja", "Muutto tapahtui 1931, ei 1933.", undefined, 6),
	old(when(2026, 11, 29, 16, 45), "taloyhtiö", "Hissin huoltokatkon tiedote", "Tiedote on ilmoitustaululla.", undefined, 3),
	old(when(2026, 11, 29, 13, 20), "retket", TUESDAY, "Korvaus on 25 prosenttia lipun hinnasta. Hakemus on lähetetty.", undefined, 7, [out("file", "korvaushakemus.pdf")]),
	old(when(2026, 11, 29, 9, 10), "kirjanpito", "Kuitit 28.12.", "Yhdeksän kuittia, kaikilla on maksu.", undefined, 1),
	old(when(2026, 11, 28, 15, 30), "yhdistys", "Pikkujoulujen palautteen yhteenveto", "Vastauksia tuli 31.", undefined, 5, [out("page", "Pikkujoulujen palaute")]),
	old(when(2026, 11, 28, 11, 0), "kotitalous", "Pesukoneen vikakoodi", "Poistoletku oli mutkalla.", undefined, 4),
];
const fixed = (): Old[] => [
	old(when(2026, 10, 18, 13, 40), "remontti", NOVEMBER, "Halvin on 69 € päivältä, jos sen hakee itse.", "Pakettiauto lauantaiksi maksaa 69 €, kun hakee ja palauttaa itse.", 14),
	old(when(2025, 3, 15, 14, 25), "remontti", SPRING, "Takuu on kymmenen vuotta, kun työstä on pöytäkirja.", undefined, 18, [out("file", "vesieriste-takuuehdot.pdf")]),
	old(when(2026, 9, 14, 15, 20), "verkkokauppa", CAMPAIGN, "Sivulla on seitsemän tuotetta ja tilausohje.", undefined, 9, [out("page", CAMPAIGN_PAGE, true), out("image", "kynttilat-kansi.png")]),
	old(when(2025, 5, 12, 18, 30), "retket", KAYAKS, "Jälkimmäinen sopii paremmin.", "Pakettiautoon mahtuu neljä kajakkia, peräkärryyn kolme.", 3),
	old(when(2026, 4, 7, 17, 0), "yhdistys", "Talkoiden kuljetukset", "Kaksi autoa riittää.", "Pakettiauto haetaan perjantaina kello 17.", 4),
	old(when(2026, 7, 27, 12, 0), "kotitalous", "Auton vaihto", "Nykyinen kannattaa pitää vuoden.", "Pakettiauto kuluttaisi kaksi litraa enemmän.", 4),
	old(when(2025, 9, 9, 12, 10), "remontti", "Sohvan kuljetus", "Neljä tuntia riittää, hinta on 45 €.", "Pakettiauto neljäksi tunniksi maksaa 45 €.", 4),
	old(when(2026, 7, 20, 10, 0), "kotitalous", "Jääkaapin takuu", "Takuuta on jäljellä neljä kuukautta.", undefined, 5),
	old(when(2026, 1, 12, 10, 0), "polkupyörät", "Sähköpyörän akun takuu", "Akulla on kahden vuoden takuu.", undefined, 6),
	old(when(2025, 4, 6, 10, 0), "remontti", "Keittiön hanan takuu", "Hanan voi vaihtaa liikkeessä.", undefined, 4),
	old(when(2024, 9, 22, 10, 0), "kotitalous", "Imurin takuukorjaus", "Korjaus oli maksuton.", undefined, 4),
	...[[2024, 7, 3, "Nuohouksen tilaus"], [2024, 9, 12, "Veneen talvisäilytys"], [2025, 1, 8, "Lumikuorma katolla"], [2025, 4, 24, "Vesipumpun käyttöönotto"], [2025, 6, 14, "Laiturin mitat"], [2025, 8, 20, "Polttopuiden määrä"], [2026, 2, 7, "Sähkökatkon jäljet"], [2026, 5, 13, "Käymälän korjaus"], [2026, 7, 2, "Terassin öljyäminen"], [2026, 9, 17, "Vesipumpun talviohje"], [2026, 10, 7, "Hiirien tukkiminen"], [2026, 11, 12, "Talvitarkastus"]].map(
		([y, m, d, title]) => old(when(y as number, m as number, d as number, 12), "mökki", title as string, `${title}: tiedot on koottu ensi vuotta varten.`, undefined, 5)),
];

const POOR = ["Jatka tästä", "Korjaa tämä", "Katso liite", "Hei", "Voitko vielä tarkistaa", "Uusi versio", "Kumpi on parempi", "testi", "Auta tässä", "Sama kuin viimeksi", "Hei, katsoisitko tämän kun ehdit, siinä on pari kohtaa joista en ole varma", "Tiivistä", "Onko tämä oikein", "Lisää nämä", "Moi, sain tänään tällaisen viestin ja pitäisi vastata siihen vielä illalla"];
const RESULTS = ["valmis ja tallennettu.", "kolmesta vaihtoehdosta keskimmäinen valittiin.", "puuttuvat kohdat on täydennetty.", "luvut täsmäävät.", "jäi yksi avoin kohta, josta sovitaan erikseen.", "teksti lyheni puoleen.", "virhe löytyi ja on korjattu.", "tiedot ovat yhdessä taulukossa.", "viesti on lähetetty."];

function grown(): Old[] {
	const roll = dice(20270105);
	const pick = <T,>(list: T[]) => list[Math.floor(roll() * list.length)];
	const used = new Map<string, number>();
	const project = (ws: string, t: number) => {
		const [whose, what] = PROJECTS[ws];
		// The same pair comes again only when the pairs are out, and then says its year.
		let best = "", least = Infinity;
		for (let i = 0; i < 14 && least > 0; i++) {
			const title = `${pick(whose)} ${pick(what)}`, n = used.get(`${ws}|${title}`) ?? 0;
			if (n < least) { best = title; least = n; }
		}
		used.set(`${ws}|${best}`, least + 1);
		return least ? `${best} ${least > 1 ? `${new Date(t).getMonth() + 1}/` : ""}${new Date(t).getFullYear()}` : best;
	};
	const list: Old[] = [];
	/** As many a conversation is named in life: by its first words. */
	const spoilt = (t: Old): Old => {
		const topic = t.title, [whose] = PROJECTS[t.ws][0].filter((x) => topic.startsWith(x));
		const made: Output[] = [], page = ["verkkokauppa", "yhdistys", "kotisivu", "retket", "kesäpäivät", "taloyhtiö"].includes(t.ws);
		const slug = topic.toLocaleLowerCase("fi").replace(/[^a-zäö0-9]+/g, "-");
		if (roll() < (page ? 0.24 : 0.07)) made.push(out("page", roll() < 0.8 ? topic : `${whose ?? topic} yhteenveto`, roll() < 0.03));
		if (roll() < 0.1) made.push(out("file", `${slug}.${pick(["pdf", "xlsx", "docx", "csv"])}`, roll() < 0.02));
		if (roll() < (t.ws === "valokuvat" ? 0.5 : 0.05)) made.push(out("image", `${slug}.${pick(["png", "jpg"])}`));
		const recap = `${topic}: ${pick(RESULTS)}`;
		return { ...t, title: roll() < 0.24 ? pick(made[0]?.kind === "page" ? [...POOR, "Tee tästä sivu", "Tästä sivu kiitos"] : POOR) : topic, recap, outs: made.length ? made : undefined };
	};
	const end = when(2026, 11, 28, 0);
	BUSY.forEach((count, k) => {
		const y = 2024 + Math.floor((6 + k) / 12), m = (6 + k) % 12;
		const days: number[] = [];
		for (let d = 1; d <= new Date(y, m + 1, 0).getDate(); d++) if (when(y, m, d, 0) < end) days.push(d);
		let left = count;
		if (count > 30)
			for (const d of days)
				for (const [ws, title, day] of ROUTINE)
					if ((new Date(y, m, d).getDay() + 6) % 7 === day && left > count * 0.45) {
						list.push(old(when(y, m, d, 9, Math.floor(roll() * 59)), ws, `${title} ${d}.${m + 1}.`, undefined, undefined, 1));
						left--;
					}
		const names = Object.keys(WEIGHT).concat("kesäpäivät", "työhakemukset");
		const share = names.map((n) => { const h = HOT[n]; return (WEIGHT[n] ?? 0) + (h && k >= h[0] && k <= h[1] ? h[2] : 0); });
		const sum = share.reduce((a, b) => a + b, 0);
		const workdays = days.flatMap((d) => ([0, 6].includes(new Date(y, m, d).getDay()) ? [d] : [d, d, d]));
		while (left-- > 0) {
			let r = roll() * sum, i = 0;
			while ((r -= share[i]) > 0 && i < share.length - 1) i++;
			const t = when(y, m, pick(workdays), 8 + Math.floor(roll() * 11), Math.floor(roll() * 59));
			list.push(spoilt(old(t, names[i], project(names[i], t))));
		}
	});
	return [...list, ...fixed()];
}
const young = (): Old[] => {
	const roll = dice(7);
	const titles = ["Pesukoneen vertailu", "Jouluruokien ostoslista", "Sähkösopimuksen ehdot", "Lahjojen lista", "Kotivakuutuksen kulut", "Nettiliittymän irtisanominen", "Siivouksen aikataulu", "Joulukortin teksti", "Auton huolto", "Lämmityksen kulut", "Kuusen paikka", "Ruokabudjetti", "Kaukolämmön lasku", "Pakastimen sulatus"];
	const trips = ["Hiihtoloman majoitus", "Yöretken pakkauslista", "Junamatkan aikataulu", "Saaristoretken reitti", "Retken ruokalista", "Hiihtoloman kulut", "Rinkan paino", "Laavujen kartta", "Eväiden määrät"];
	return [...titles.map((t) => ["kotitalous", t]), ...trips.map((t) => ["retket", t])].map(([ws, t]) => old(when(2026, 11, 16 + Math.floor(roll() * 12), 9 + Math.floor(roll() * 9)), ws, t, `${t}: ${RESULTS[Math.floor(roll() * RESULTS.length)]}`, undefined, 3, roll() < 0.2 ? [out(roll() < 0.6 ? "page" : "file", roll() < 0.6 ? t : `${t}.pdf`)] : undefined));
};

let archive: Talk[] | undefined, fresh: Talk[] | undefined;
const give = (list: Seed[], tag: string): Talk[] => list.map((t, i) => {
	let hash = 7;
	for (const c of `${tag}${t.ws}|${t.title}|${t.archivedAt ?? ""}|${i}`) hash = (hash * 131 + c.charCodeAt(0)) % 281_474_976_710_597;
	const id = `pi:00000000-0000-4000-8000-${hash.toString(16).padStart(12, "0")}`;
	return { ...t, id, ws: wsId(t.ws), outs: t.outs?.map((o, k) => ({ ...o, id: `o${hash.toString(36)}${k}` })) };
});
export function account(kind: "large" | "small"): Account {
	const space = ([name, emoji]: [string, string?]): Space => ({ id: wsId(name), name, emoji });
	if (kind === "small") {
		const names = ["kotitalous", "retket"];
		fresh ??= give([...written().filter((t) => names.includes(t.ws) || t.ws === "reseptit").map((t) => ({ ...t, ws: names.includes(t.ws) ? t.ws : "kotitalous" })).slice(0, 10), ...young()], "y");
		return { spaces: SPACES.filter(([n]) => names.includes(n)).map(space), talks: [...give(open.filter((t) => names.includes(t.ws) && t.state === "quiet"), "y"), ...fresh] };
	}
	archive ??= give([...written(), ...grown()], "a");
	return { spaces: SPACES.map(space), talks: [...give(open, "o"), ...archive] };
}

/* ---------- The same account as the product's own page reads it ---------- */
export function snapshotOf(a: Account): Snapshot {
	const fact = (source: string) => ({ source, state: "confirmed", observed_at: iso(Date.now()) }) as unknown as Snapshot["sources"][number];
	return {
		schema_version: 1, event_cursor: "0", server_instance_id: "example", identity: { web_identity_id: "kajo", display_name: "Kajo" },
		sources: [fact("annotation"), fact("pi_history")], write_state: "writable",
		workspaces: a.spaces.map((w) => ({
			workspace_id: w.id, name: w.name, path: `/home/kajo/src/${w.name}`, kind: "git_main_worktree", git_remote: "other",
			git_summary: { branch: "main", dirty_count: 4, upstream: "origin/main", ahead: 2, behind: 0 }, visibility: "visible", mutation_state: "allowed", presence: "present", facts: [fact("filesystem")],
		})) as unknown as Workspace[],
		agents: a.talks.map((t) => ({
			agent_id: t.id, workspace_id: t.ws, history: "readable", process: "confirmed_exited", control: "none", live_tail: [], title: { display: t.title, source: "native_session" }, archive: t.state === "old" ? "archived" : "active",
			archived_at: t.archivedAt && iso(t.archivedAt), changed_at: iso(Date.now() - t.min * MIN), native_bytes: 1, capabilities: { agent_resume: { state: "supported", reason_code: "" } },
			open_questions: t.ask ? [{ entry_key: "q", opened_at: iso(Date.now() - t.min * MIN), text: t.ask }] : undefined,
			last_reply: t.reply ? { id: "r", at: iso(Date.now() - t.min * MIN), first_line: t.reply } : undefined,
		})) as unknown as Agent[],
	};
}

let current: Account = { spaces: [], talks: [] };
export const serve = (a: Account) => void (current = a);
export function searchReply(q: string): SearchReply {
	const terms = stemsOf(q);
	const hits = terms.length
		? current.talks.flatMap((t) => {
				const text = [t.said, t.ask, t.reply, t.recap].find((x) => x && terms.every((s) => x.toLocaleLowerCase("fi").includes(s)));
				return text ? [{ agent_id: t.id, hit_count: 1, hits: [{ entry_key: "0000abcd", role: "assistant" as const, at: iso(Date.now() - t.min * MIN), snippet: text }] }] : [];
			})
		: [];
	return { schema_version: 1, terms, index: { state: "ready", indexed: current.talks.length, total: current.talks.length }, conversations: hits };
}
answer(/^\/api\/v1\/search$/, (u) => searchReply(u.searchParams.get("q") ?? ""));
answer(/^\/api\/v1\/agents\/.*\/recap$/, (u) => {
	const t = current.talks.find((x) => u.pathname.includes(encodeURIComponent(x.id).replace("%3A", ":")));
	return {
		schema_version: 1, recap: t?.recap ? { recap: t.recap, next: "Ei avoimia asioita.", through: "r", generated_at: Date.now() } : null,
		latest_message: "r", latest_message_at: t ? iso(Date.now() - t.min * MIN) : null,
	};
});
