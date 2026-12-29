// Made-up content: a small exhibition and its catalogue. No real people.
export type View = { title: string; gone?: boolean };
export type Exchange = {
	text: string;
	state: "queued" | "working" | "replied";
	reply?: string;
};
export type Question = {
	id: string;
	text: string;
	options: { label: string; effect?: string }[];
	recommended?: number;
	/** The recommendation before a clarification moved it. */
	prior?: number;
	views?: View[];
	details?: string;
	thread?: Exchange[];
	withdrawn?: string;
	/** What the agent says when a clarification sent here is answered. */
	reply: { text: string; recommended?: number };
};

const catalog: Question = {
	id: "catalog",
	text: "Millainen näyttelyluettelo tehdään?",
	options: [
		{
			label: "Seinällä kuten Kortti, myynnissä kuten Vihko",
			effect: "Taitan molemmat",
		},
		{
			label: "Seinällä kuten Kortti, myynnissä kuten Kirja",
			effect: "Taitan molemmat",
		},
		{ label: "Vihko molemmissa", effect: "Taitan vihkon" },
		{ label: "Kirja molemmissa", effect: "Painatus maksaa eniten" },
		{ label: "Uusi kierros", effect: "Kerro, mikä ei toiminut" },
	],
	recommended: 0,
	views: [{ title: "Näyttelyluettelo, kierros 1: Kortti, Vihko, Kirja" }],
	details: `Kolme taittoa on näkymässä **Näyttelyluettelo, kierros 1**. Kuvan ja kielen voi vaihtaa sivun yläreunasta. Katso ainakin leveä maisemakuva ja pisin kuvateksti, koska niissä taitot eroavat eniten.

- **Kortti:** yksi kuva ja sen teksti sivulla, isolla kirjasimella. Luettavissa parin metrin päästä. Ei kerro näyttelystä kokonaisuutena mitään.
- **Vihko:** kuva vasemmalla ja teksti oikealla, 28 sivua. Halvin painaa. Leveät maisemakuvat jäävät pieniksi.
- **Kirja:** johdanto, kuvat koko aukeamalla ja tekijän haastattelu lopussa. Näyttävin, mutta haastattelu pitää vielä kirjoittaa ja painatus kestää kaksi viikkoa.

**Suositus on yhdistelmä.** Seinälle tulee Kortti, koska kävijä lukee sen seisten. Myyntiin tulee Vihko, koska se ehtii painosta ennen avajaisia ja sen voi hinnoitella edulliseksi.

Kuvien tekijätiedot tulisivat vihkon viimeiselle sivulle eivätkä kuvien alle, jotta kuvatekstit pysyvät lyhyinä.

Valinta ei sido myöhempiä näyttelyitä: taiton voi vaihtaa siihen asti, kun vihko lähtee painoon.`,
	reply: {
		text: "Vihkon painaminen maksaa noin kolmanneksen kirjan hinnasta. Kortit voi tulostaa omalla tulostimella.",
	},
};
const brief: Question = {
	id: "language",
	text: "Millä kielellä kirjoitan kuvatekstit?",
	options: [
		{ label: "Suomeksi" },
		{ label: "Ruotsiksi" },
		{ label: "Molemmilla" },
	],
	recommended: 2,
	reply: {
		text: "Molemmat kielet mahtuvat kylttiin, jos kumpikin teksti on enintään kaksi virkettä.",
	},
};
const two: Question = {
	id: "send",
	text: "Lähetänkö kutsun tänään?",
	options: [
		{ label: "Kyllä", effect: "Kutsu lähtee 86 vastaanottajalle" },
		{ label: "Ei vielä", effect: "Kysyn uudelleen huomenna" },
	],
	recommended: 0,
	details:
		"Kutsu on valmis ja vastaanottajia on 86. Avajaisiin on kolme viikkoa.\n\nLähettäisin sen tänään, jotta vieraat ehtivät vastata ennen tarjoilun tilaamista.",
	reply: {
		text: "Kutsua ei voi perua lähettämisen jälkeen, mutta voin lähettää korjauksen samoille vastaanottajille.",
	},
};
const long: Question = {
	id: "blurry",
	text: "Mitä teen kolmelle kuvalle, joiden tarkkuus ei riitä A4-kokoon?",
	options: [
		{
			label:
				"Painan ne pienempinä ja jätän ympärille leveämmän valkoisen reunan",
			effect:
				"Kuvat ovat teräviä, mutta ne erottuvat muista samassa rivissä olevista kehyksistä.",
		},
		{
			label:
				"Pyydän kuvaajalta alkuperäiset tiedostot ja odotan niitä ennen painamista",
			effect:
				"Painatus siirtyy todennäköisesti ensi viikkoon, mutta kaikista kuvista tulee samankokoisia.",
		},
		{
			label: "Jätän kuvat pois ja ripustan muut väljemmin",
			effect:
				"Näyttelyyn jää 21 kuvaa, ja näyttelyluettelo pitää taittaa uudelleen.",
		},
	],
	recommended: 1,
	views: [{ title: "Kolme epätarkkaa kuvaa" }],
	details:
		"Kolmen kuvan tarkkuus on alle 150 pistettä tuumalla. A4-koossa ne näyttävät pehmeiltä jo parin metrin päästä.\n\nPyytäisin alkuperäiset, koska avajaisiin on vielä kolme viikkoa.",
	reply: {
		text: "Kuvat ovat Järvi aamulla, Tori ja Portaat. Ne ovat samassa rivissä ovea vastapäätä.",
	},
};
const own: Question = {
	id: "guests",
	text: "Kuinka monelle vieraalle tilaan tarjoilun?",
	options: [],
	details:
		"Kutsuja lähtee 86. Viime vuonna noin kaksi kolmasosaa kutsutuista tuli paikalle.\n\nVoit vastata luvulla tai kertoa, milloin tiedät sen.",
	reply: {
		text: "Tilausta voi muuttaa viikkoa ennen avajaisia ilman lisämaksua.",
	},
};
const lists: Question = {
	id: "fixes",
	text: "Otanko nämä yksitoista pientä korjausta työlistalle?",
	options: [
		{ label: "Kyllä, kaikki", effect: "Saman kehyksen saa käyttää" },
		{
			label: "Kyllä, mutta samaa kehystä ei saa käyttää",
			effect: "Tilaan toisen kehyksen",
		},
		{ label: "Ei nyt", effect: "Kysyn uudelleen ripustuksen jälkeen" },
	],
	recommended: 0,
	details: `Ilman päätöstä nämä jäävät tekemättä. Suosittelen kaikkia. Tekisin ne pienissä erissä ripustuksen lomassa.

**Kuvat**

- \`jarvi-aamulla-rajaus\`: horisontti on asteen vinossa
- \`tori-varit-painoon\`: punainen painuu liian tummana
- \`portaat-kehyksen-koko\`: saako Portaat käyttää samaa kehystä kuin Tori? **Ehdotan: saa.** Kuvat ovat eri seinillä, ja toinen samanlainen kehys pitäisi tilata erikseen.

**Kuvatekstit**

- \`tekstit-vuosiluvut\`: kahdesta tekstistä puuttuu vuosi
- \`tekstit-kirjasin-pieni\`: alin rivi ei erotu metrin päästä

**Kutsu**

- \`kutsu-kartta-vanha\`: kartassa on väärä sisäänkäynti
- \`kutsu-vastausosoite\`: vastaukset menevät vanhaan osoitteeseen

**Valaistus**

- \`valot-kolmas-kisko\`: yksi kohdevalo osoittaa oveen
- \`valot-ajastin\`: valot sammuvat ennen sulkemisaikaa

**Avajaiset** (vasta kun tila on varmistunut)

- \`avajaiset-tuolit\`: tuoleja on kymmenen liian vähän
- \`avajaiset-kaiutin-varalle\`: lainattavassa kaiuttimessa ei ole akkua

Lisäksi \`seinatekstin-oikoluku\` poistuu listalta, koska se on jo tehty.`,
	reply: {
		text: "Kaikki yhdessä vievät arviolta puoli päivää. Kutsun korjaukset tekisin ensin.",
	},
};
const asked: Exchange[] = [
	{
		text: "Paljonko vihkon painaminen maksaa?",
		state: "replied",
		reply:
			"Sata kappaletta maksaa noin kolmanneksen siitä, mitä kirja maksaisi. Hinta kappaletta kohden laskee vielä vähän, jos painos on 200.",
	},
	{
		text: "Mahtuuko maisemakuva vihkoon käännettynä?",
		state: "replied",
		reply:
			"Mahtuu. Silloin lukija kääntää vihkon kahdessa kohdassa, koska maisemakuvia on kaksi.",
	},
	{
		text: "Kuka kirjoittaisi kirjan haastattelun?",
		state: "replied",
		reply:
			"Voin kirjoittaa kysymykset ja muokata vastaukset tekstiksi. Tekijän pitää vastata itse, ja siihen menee luultavasti viikko.",
	},
	{
		text: "Näkyykö kortin teksti myös pyörätuolista?",
		state: "replied",
		reply:
			"Näkyy, kun kortin keskikohta on 120 senttimetrin korkeudella. Kirjasin on 24 pistettä.\n\n- Pisin teksti on kuusi riviä.\n- Teksti on tumma ja tausta vaalea.",
	},
	{
		text: "Voiko vihkon tilata lisää kesken näyttelyn?",
		state: "replied",
		reply:
			"Voi. Toinen erä tulee painosta neljässä arkipäivässä, ja hinta on sama.",
	},
];
const thread: Question = {
	...catalog,
	thread: [
		...asked,
		{
			text: "Tuleeko kortteihin myös ruotsinkielinen teksti?",
			state: "queued",
		},
	],
	reply: {
		text: "Tulee, jos valitset kuvateksteihin molemmat kielet. Kortissa on tilaa kummallekin.",
	},
};
const changed: Question = {
	...catalog,
	recommended: 2,
	prior: 0,
	thread: [
		{
			text: "Ehdimmekö tehdä kaksi eri taittoa ennen avajaisia?",
			state: "replied",
			reply:
				"Emme varmasti. Kortit ja vihko vievät yhdessä neljä päivää, ja painon aikaraja on perjantaina. Siksi suosittelen nyt samaa vihkoa molempiin: siitä irrotetut sivut toimivat seinällä.",
		},
	],
};
const withdrawn: Question = {
	...catalog,
	thread: asked.slice(0, 1),
	withdrawn:
		"Painotalo lahjoittaa vihkon painamisen, joten teen vihkon. Valintaa ei enää tarvita.",
};

export type Case = keyof typeof cases;
export const cases = {
	picture: "Kuten kuvassa",
	lists: "Pitkä luettelo, oma kesken",
	short: "Lyhyt, ei selitystä",
	two: "Kaksi vastausta",
	long: "Pitkät vastaukset",
	own: "Vain omin sanoin",
	draft: "Oma vastaus kesken",
	left: "Oma kesken, rivi painettu",
	thread: "Pitkä selvennysketju",
	changed: "Suositus muuttui",
	withdrawn: "Kysymys peruttu",
	answered: "Vastattu",
	dictate: "Kenttä: sanelu käynnissä",
	attach: "Kenttä: kuva liitteenä",
	slash: "Kenttä: taitolista auki",
	files: "Kenttä: tiedostolista auki",
	mention: "Kenttä: taito mainittu",
	writing: "Kenttä: pitkä teksti",
};
/** Cases that are about the field; the round plays them once drawn. */
export const fieldCases: Partial<Record<Case, string>> = {
	dictate: "",
	attach: "Kyllä, mutta horisontti kuten tässä kuvassa",
	slash: "Kyllä. Tarkista tekstit ensin /",
	files: "Kyllä, kartta on tiedostossa @kart",
	mention: "Kyllä. Tarkista tekstit ensin /skill:oikoluku ja tilaa kehys",
	writing: `Kyllä kaikki, mutta tässä järjestyksessä.

Kutsu ensin, koska se lähtee torstaina. Karttaan oikea sisäänkäynti ja vastauksille uusi osoite. Näytä kutsu minulle ennen lähettämistä.

Sitten kuvat. Horisontin saa oikaista, mutta älä rajaa rantaa pois. Torin punaisesta haluan nähdä koevedoksen ennen kuin koko sarja painetaan.

Portaat saa käyttää samaa kehystä kuin Tori. Jos kehys on naarmuuntunut, tilaa uusi samalla kertaa.

Valaistuksen voi jättää viimeiseksi, koska kiskoihin tarvitaan tikkaat ja ne tulevat vasta maanantaina.`,
};
const sets: Record<Case, Question[]> = {
	picture: [catalog, two, brief],
	lists: [lists, two, brief],
	short: [brief, two, own],
	two: [two, brief, own],
	long: [long, two, brief],
	own: [own, two, brief],
	draft: [catalog, two, brief],
	left: [catalog, two, brief],
	thread: [thread, two, brief],
	changed: [changed, two, brief],
	withdrawn: [withdrawn, two, brief],
	answered: [catalog, two, brief],
	dictate: [lists, two, brief],
	attach: [lists, two, brief],
	slash: [lists, two, brief],
	files: [lists, two, brief],
	mention: [lists, two, brief],
	writing: [lists, two, brief],
};
const half = "Seinälle kortit, mutta myyntiin vihko vain suomeksi";
export const widths = [390, 420, 600, 900, 1200];

export type Writing = "own" | "ask";
export type Scene = {
	/** The page's direction, and separately the field's: Kenttä 1, 2 or 3. */
	v: number;
	f: number;
	at: Case;
	/** The panel's width; `base` is the choice the window was arranged for. */
	w: number;
	base: number;
	/** The panel covers the conversation (the panel header's own button). */
	full: boolean;
	/** Today's page, drawn by the production component, to compare with. */
	now: boolean;
	open: boolean;
	/** The question whose page is shown; without one, the list. */
	page?: string;
	field?: Writing;
	/** Unsent answers and unsent clarifications, by question. */
	drafts: Record<string, string>;
	asks: Record<string, string>;
	/** Clarifications sent here, by question. */
	asked: Record<string, Exchange[]>;
	/** Questions whose waiting clarification has been answered here. */
	told: Record<string, boolean>;
	/** Recommendations moved by a reply here. */
	moved: Record<string, number>;
	answers: Record<string, string>;
	/** Unsent own words that a pressed row left behind. */
	left: Record<string, string>;
	message: string;
	sent: string[];
	hint: string;
};
export type Props = { s: Scene; set: (change: Partial<Scene>) => void };
export type Request = Partial<Omit<Scene, "page" | "base" | "drafts" | "asks">> & {
	page?: string | boolean;
	/** Text already in the own-answer field or in the clarification field. */
	own?: string;
	ask?: string;
	theme?: "light" | "dark";
	/** Where the page is scrolled: its end, or the answers. */
	scroll?: "end" | "answers";
};
export const questionsOf = (s: Pick<Scene, "at">) => sets[s.at];
/** The question with what has happened to it here. */
export function live(s: Scene, q: Question): Question {
	const moved = s.moved[q.id];
	return {
		...q,
		thread: [
			...(q.thread ?? []).map((x) =>
				s.told[q.id] && !x.reply
					? { ...x, state: "replied" as const, reply: q.reply.text }
					: x,
			),
			...(s.asked[q.id] ?? []),
		],
		...(moved !== undefined && { recommended: moved, prior: q.recommended }),
	};
}
export function start(change: Request = {}): Scene {
	const at = change.at && change.at in cases ? change.at : "picture";
	const { page, own: words, ask, theme: _t, scroll: _s, ...rest } = change;
	const first = sets[at][0];
	const id = typeof page === "string" ? page : first.id;
	const text =
		words ??
		fieldCases[at] ??
		(at === "lists"
			? "Kyllä, mutta kutsu ensin"
			: at === "draft" || at === "withdrawn"
				? half
				: "");
	const w = Number(change.w) || 900;
	return {
		v: 1,
		full: false,
		now: false,
		open: true,
		asked: {},
		told: {},
		moved: {},
		answers:
			at === "answered" || at === "left"
				? { [first.id]: first.options[2].label }
				: {},
		left: at === "left" ? { [first.id]: half } : {},
		message: "",
		sent: [],
		hint: "",
		...rest,
		drafts: text ? { [id]: text } : {},
		asks: ask ? { [id]: ask } : {},
		field:
			change.field ??
			(ask !== undefined
				? "ask"
				: words !== undefined || ["draft", "lists"].includes(at) || at in fieldCases
					? "own"
					: undefined),
		at,
		f: Number(change.f) || 2,
		w,
		base: w,
		page: page === false ? undefined : id,
	};
}
