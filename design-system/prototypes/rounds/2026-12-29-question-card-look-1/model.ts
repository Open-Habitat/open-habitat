// Made-up content: a small exhibition and its invitations. No real people.
export type View = { title: string; gone?: boolean };
export type Question = {
	id: string;
	text: string;
	options: { label: string; effect?: string }[];
	recommended?: number;
	views?: View[];
	details: string;
	ready?: { question: string; answer: string }[];
};
const store: Question = {
	id: "store",
	text: "Minne tallennan kuvien painokelpoiset versiot?",
	options: [
		{ label: "Kansioon", effect: "Näyttelyn muiden kuvien viereen" },
		{ label: "Pilveen", effect: "Painotalo hakee ne linkistä" },
		{ label: "Levylle", effect: "Viet ne painoon itse" },
	],
	recommended: 1,
	views: [{ title: "Kuvat rinnakkain" }],
	details:
		"Painokelpoisia kuvia on 24, ja yhdessä ne vievät 3,1 Gt. Painotalo ottaa ne vastaan linkkinä tai muistitikulla, ei sähköpostilla.\n\nTallentaisin ne pilveen, koska painotalo saa silloin myös korjatut kuvat samasta linkistä. Linkin voi poistaa painatuksen jälkeen.",
	ready: [
		{
			question: "Näkeekö kuvat joku muu?",
			answer: "Vain se, jolla on linkki. Linkki ei näy hakukoneissa.",
		},
	],
};
const two: Question = {
	id: "send",
	text: "Lähetänkö kutsun tänään?",
	options: [{ label: "Kyllä" }, { label: "Ei vielä" }],
	recommended: 0,
	details:
		"Kutsu on valmis ja vastaanottajia on 86. Avajaisiin on kolme viikkoa.\n\nLähettäisin sen tänään, jotta vieraat ehtivät vastata ennen tarjoilun tilaamista.",
};
const six: Question = {
	id: "place",
	text: "Mihin tilaan avajaisten tarjoilu tulee?",
	options: [
		{ label: "Aula", effect: "Vieraat näkevät sen heti ovelta" },
		{ label: "Kahvio", effect: "Pöydät ovat valmiina" },
		{ label: "Iso sali", effect: "Kuvat ja tarjoilu samassa tilassa" },
		{ label: "Pikkusali", effect: "Mahtuu 30 vierasta kerrallaan" },
		{ label: "Piha", effect: "Vaatii sateen varalta katoksen" },
		{ label: "Yläkerta", effect: "Esteetön reitti vain hissillä" },
	],
	recommended: 1,
	details:
		"Vieraita on tulossa noin 60. Jokainen tila on vapaana avajaispäivänä.\n\nValitsisin kahvion, koska siellä on pöydät ja vesipiste.",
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
	details:
		"Kolmen kuvan tarkkuus on alle 150 pistettä tuumalla. A4-koossa ne näyttävät pehmeiltä jo parin metrin päästä.\n\nPyytäisin alkuperäiset, koska avajaisiin on vielä kolme viikkoa.",
};
const plain: Question = {
	id: "language",
	text: "Millä kielellä kirjoitan kuvatekstit?",
	options: [
		{ label: "Suomeksi" },
		{ label: "Ruotsiksi" },
		{ label: "Molemmilla" },
	],
	recommended: 2,
	details:
		"Kuvatekstejä on 24, ja jokaisessa on kaksi virkettä.\n\nKirjoittaisin ne molemmilla kielillä, koska seinällä on tilaa.",
};
const open: Question = {
	id: "cover",
	text: "Mikä kuva tulee kutsun kanteen?",
	options: [
		{ label: "Järvi", effect: "Rauhallinen, tekstille on tilaa" },
		{ label: "Tori", effect: "Ihmisiä ja väriä, teksti tulee reunaan" },
		{ label: "Portaat", effect: "Mustavalkoinen, sopii julisteeseen" },
	],
	details:
		"Kaikki kolme ovat riittävän tarkkoja painettavaksi. Tämä on makuasia, joten en suosittele mitään.",
};
const own: Question = {
	id: "guests",
	text: "Kuinka monelle vieraalle tilaan tarjoilun?",
	options: [],
	details:
		"Kutsuja lähtee 86. Viime vuonna noin kaksi kolmasosaa kutsutuista tuli paikalle.\n\nVoit vastata luvulla tai kertoa, milloin tiedät sen.",
};
const drafts: Question = {
	id: "draft",
	text: "Kumman kutsun lähetän painoon?",
	options: [
		{ label: "Pysty", effect: "Mahtuu tavalliseen kirjekuoreen" },
		{ label: "Vaaka", effect: "Kuva näkyy kokonaan" },
	],
	recommended: 1,
	views: [{ title: "Pystykutsu" }, { title: "Vaakakutsu" }],
	details:
		"Molemmissa on sama teksti. Painos on 100 kappaletta, ja hinta on sama.\n\nLähettäisin vaakakutsun, koska kansikuva on vaakakuva.",
};
const three: Question = {
	...drafts,
	id: "draft3",
	views: [
		...drafts.views!,
		{ title: "Kutsun ensimmäinen luonnos", gone: true },
	],
};

export const cases = {
	picture: "Kuten kuvassa",
	two: "Kaksi lyhyttä",
	six: "Kuusi vastausta",
	long: "Pitkät vastaukset",
	noeffects: "Ei seurauksia",
	norec: "Ei suositusta",
	own: "Vain omin sanoin",
	links2: "Kaksi näkymää",
	links3: "Kolme näkymää, yksi poistettu",
	several: "Neljä kysymystä",
	answered: "Vastattu, agentti työskentelee",
	draft: "Oma vastaus kesken",
};
export type Case = keyof typeof cases;
const sets: Record<Case, Question[]> = {
	picture: [store],
	two: [two],
	six: [six],
	long: [long],
	noeffects: [plain],
	norec: [open],
	own: [own],
	links2: [drafts],
	links3: [three],
	several: [store, two, long, own],
	answered: [store, two, open],
	draft: [store],
};

export type Scene = {
	v: number;
	at: Case;
	/** Today's look, drawn by the production component, to compare with. */
	now: boolean;
	/** The panel beside the conversation (over it when narrow). */
	open: boolean;
	/** The question whose own page is shown. */
	page?: string;
	/** Unsent answers in the person's own words, by question. */
	drafts: Record<string, string>;
	/** The page's own-answer field is open. */
	field: boolean;
	answers: Record<string, string>;
	message: string;
	sent: string[];
	hint: string;
};
export type Props = { s: Scene; set: (change: Partial<Scene>) => void };
export type Request = Partial<Omit<Scene, "page">> & {
	page?: string | boolean;
};
export const questionsOf = (s: Pick<Scene, "at">) => sets[s.at];
export function start(change: Request = {}): Scene {
	const at = change.at && change.at in cases ? change.at : "picture";
	const { page, ...rest } = change;
	const draft =
		at === "draft"
			? { store: "Pilveen, mutta poista linkki avajaisten jälkeen." }
			: {};
	return {
		v: 1,
		now: false,
		open: true,
		drafts: draft,
		answers: at === "answered" ? { store: "Pilveen" } : {},
		message: "",
		sent: [],
		hint: "",
		...rest,
		at,
		page: page === true ? sets[at][0].id : page || undefined,
		field: change.field ?? (at === "draft" || at === "own"),
	} as Scene;
}
