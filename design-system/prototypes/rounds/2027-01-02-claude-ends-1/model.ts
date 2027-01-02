import type { GitHubWarning } from "../../../../web/src/app/githubConnection";
import type { Schedule, ScheduleList } from "../../../../web/src/app/schedules";
import { aiSignInText } from "../../../../web/src/text/aiSignIn";

/* The story's days, March 2027. Claude says the sign-in ends "between 12.3.
   and 15.3."; the last day that is surely inside it is 11.3., and that is the
   only day the product says. */
export const LAST = "to 11.3.";
export const stages = {
	week: "pe 5.3.",
	days: "ke 10.3.",
	last: "to 11.3.",
	range: "la 13.3.",
	ended: "ma 15.3.",
};
export type Stage = keyof typeof stages;
/** The new period's own last sure day: four weeks less the range. */
const next: Record<Stage, string> = {
	week: "ma 29.3.",
	days: "la 3.4.",
	last: "su 4.4.",
	range: "ti 6.4.",
	ended: "to 8.4.",
};

export const cases = {
	week: "Noin viikko ennen",
	days: "Päivä tai kaksi ennen",
	last: "Viimeinen varma päivä",
	range: "Voi päättyä milloin tahansa",
	ended: "Kirjautuminen on päättynyt",
	later: "Siirretty myöhemmäksi",
	next: "Muistutus palaa",
	signing: "Kirjautuminen auki",
	claude: "Clauden sivulla (kuvitus)",
	renewed: "Juuri uusittu",
	schedule: "Ajastus osuu päättymisen jälkeen",
	schedules: "Ajastukset-sivu",
	settings: "Asetukset › Tekoäly",
	both: "Käyttää myös toista mallia",
	rare: "Käyttää Claudea tuskin lainkaan",
	paused: "Ylläpitäjä on keskeyttänyt Clauden",
	unknown: "Päättymispäivä ei ole tiedossa",
	github: "Yhtä aikaa GitHub-varoitus",
	question: "Yhtä aikaa avoin kysymys",
	many: "Yhtä aikaa GitHub, kysymys ja päivitys",
};
export type At = keyof typeof cases;
export const uses = {
	main: "Claude on päämalli",
	side: "Claude on toinen malli",
	none: "Claudea ei juuri käytetä",
};
export type Use = keyof typeof uses;
export const pages = {
	talk: "Keskustelu",
	schedules: "Ajastukset",
	settings: "Asetukset",
};
export type Page = keyof typeof pages;
export const others = {
	none: "Ei muuta",
	github: "GitHub-varoitus",
	question: "Avoin kysymys",
	many: "GitHub, kysymys, päivitys",
};
export type Other = keyof typeof others;

export type Options = {
	v: number;
	at: At;
	/** These follow the moment unless they are given. */
	stage?: Stage;
	page?: Page;
	use?: Use;
	other?: Other;
	runs?: boolean;
	w: number;
	theme: string;
};
export function start(o: Options) {
	const { at } = o;
	const is = (...list: At[]) => list.includes(at);
	const use = o.use ?? (is("both") ? "side" : is("rare") ? "none" : "main");
	return {
		...o,
		stage: (o.stage ??
			(is("week", "days", "last", "range", "ended")
				? at
				: is("later")
					? "week"
					: "days")) as Stage,
		/** The reminder came back on 9.3., a day before the other scenes. */
		today: is("next") ? "ti 9.3." : "",
		page: (o.page ??
			(is("schedules")
				? "schedules"
				: is("settings", "paused", "unknown")
					? "settings"
					: "talk")) as Page,
		use: use as Use,
		other: (o.other ??
			(is("github", "question", "many") ? at : "none")) as Other,
		runs: o.runs ?? is("schedule", "schedules"),
		paused: is("paused"),
		unknown: is("unknown"),
		/** Put off by the person: until the day the button named. */
		put: is("later"),
		renewed: is("renewed"),
		/** The new period is told once; then nothing is left to say. */
		told: !is("renewed"),
		window: is("signing", "claude"),
		outside: is("claude"),
		/** Claude's own conversation, or one on the other model. */
		chat: use === "main" ? "0" : "2",
		hint: "",
	};
}
export type Scene = ReturnType<typeof start>;
export type Props = { s: Scene; set: (patch: Partial<Scene>) => void };

export const usesClaude = (id: string) => id !== "2" && id !== "4";

/** Whether anything about the end is known, due and the person's to do. */
const due = (s: Scene) =>
	!s.paused && !s.unknown && !s.renewed && s.stage !== "ended";
/** Each direction's own rule for speaking up. */
export function speaks(s: Scene, where: "bell" | "field" | "schedule" | "site") {
	if (!due(s)) return false;
	if (where === "schedule") return s.runs;
	if (where === "bell")
		return s.use === "main" || (s.use === "side" && s.stage !== "week");
	if (s.put) return false;
	if (where === "field") return usesClaude(s.chat);
	return s.use === "main" || (s.use === "side" && s.stage !== "week");
}
export const ended = (s: Scene) =>
	s.stage === "ended" && !s.renewed && !s.paused && !s.unknown;

const RUN = "Kuukausikooste (ma 15.3.)";
export function words(s: Scene) {
	const run = s.runs;
	const near = s.stage === "last" || s.stage === "range";
	return {
		title:
			s.stage === "range"
				? "Claude-kirjautuminen voi päättyä milloin tahansa"
				: s.stage === "last"
					? "Kirjaudu Claudeen uudelleen viimeistään tänään"
					: `Kirjaudu Claudeen uudelleen viimeistään ${s.stage === "days" && !s.today ? "huomenna" : LAST}`,
		text:
			s.stage === "range"
				? `Kun se päättyy, Claude ei vastaa${run ? ` eikä ajastus ${RUN} käynnisty` : ""}.`
				: `Sen jälkeen Claude ei välttämättä vastaa${run ? ` eikä ajastus ${RUN} käynnisty` : ""}.`,
		/** The bell's words, from two days before. */
		bell: "Kirjaudu Claudeen",
		near,
		later:
			s.stage === "week"
				? "Muistuta ti 9.3."
				: near
					? "Piilota täksi päiväksi"
					: "Muistuta huomenna",
	};
}
export const fix = aiSignInText.fi.services["claude-bridge"].fix;
export const renewedLine = (s: Scene) =>
	`Claude on kirjautunut. Seuraava kerta on viimeistään ${next[s.stage]}`;
export const settingsLine = (s: Scene) =>
	s.unknown || s.paused
		? ""
		: s.renewed
			? `Kirjaudu uudelleen viimeistään ${next[s.stage]}`
			: s.stage === "range"
				? "Kirjautuminen voi päättyä milloin tahansa. Kirjaudu uudelleen nyt."
				: s.stage === "ended"
					? ""
					: `Kirjaudu uudelleen viimeistään ${LAST}`;

/** What the review says about the moment, outside the product. */
export function about(s: Scene): string {
	if (s.paused)
		return "Claude on keskeytetty koko sivustolla. Uusittavaa ei ole, joten mitään ei näytetä.";
	if (s.unknown)
		return "Claude ei kerro päättymispäivää. Mitään ei näytetä, eikä asetuksissa väitetä kirjautumisen kestävän.";
	if (s.renewed)
		return s.told
			? "Uusittu. Varoitusta ei ole enää missään."
			: "Uusi jakso kerrotaan kerran siinä, missä varoitus oli.";
	if (s.stage === "ended")
		return "Tästä eteenpäin näkyy nykyinen ilmoitus päättyneestä kirjautumisesta.";
	const v = s.v;
	if (s.outside) return "Clauden oma sivu avautuu tuotteessa uuteen välilehteen.";
	if (s.window)
		return "Nykyinen kirjautuminen avautuu sen päälle, mitä ihminen oli tekemässä.";
	if (s.page === "settings")
		return s.v === 3 && speaks(s, "site")
			? "Päivä näkyy Clauden rivillä. Sama rivi on myös täällä ylhäällä."
			: "Päivä näkyy Clauden rivillä kaikissa suunnissa.";
	if (s.use === "none" && !(v === 2 && (usesClaude(s.chat) || s.runs)))
		return "Claudea ei ole käytetty neljään viikkoon, joten ennakkoon ei varoiteta. Päivä näkyy asetuksissa.";
	if (s.put && v !== 1)
		return `Siirretty. Mitään ei näytetä ennen päivää ti 9.3.${v === 2 && s.runs ? " Ajastuksen merkintä pysyy." : ""}`;
	if (v === 1) {
		if (!speaks(s, "bell"))
			return "Toinen malli on päämalli: kello tulee vasta kaksi päivää ennen.";
		if (s.use === "side")
			return "Toinen malli on päämalli: kello tulee vasta kaksi päivää ennen, ilman sanoja.";
		return s.stage !== "week"
			? "Kello sanoo asian nyt sanoina, puhelimella yhdellä sanalla."
			: "Yläpalkkiin tuli kello. Se ei vaadi kuittausta, joten siirtämistä ei tarvita.";
	}
	if (v === 2) {
		if (s.page === "schedules")
			return s.runs
				? "Ajastus kertoo itse, jos sen seuraava ajo osuu päättymisen jälkeen."
				: "Mikään ajastus ei ole vaarassa.";
		return usesClaude(s.chat)
			? "Tämä keskustelu käyttää Claudea, joten asia kerrotaan kentän yllä."
			: "Tämä keskustelu käyttää toista mallia, joten tässä ei sanota mitään. Avaa Claude-keskustelu sivupalkista.";
	}
	if (s.other === "many")
		return "Päivitysilmoitus on samassa paikassa ja menee edelle. Claude-rivi tulee sen jälkeen.";
	if (!speaks(s, "site"))
		return "Toinen malli on päämalli: rivi tulee vasta kaksi päivää ennen, yhden kerran.";
	return s.use === "side"
		? "Toinen malli on päämalli: rivi näytetään yhden kerran, ja sen voi kuitata pois kokonaan."
		: "Sama rivi näkyy joka sivulla, kunnes kirjaudut tai siirrät sen.";
}

const month = (day: number, hour = 7) =>
	new Date(2027, 2, day, hour).toISOString();
const made = { agent_id: null, at: month(1), what: "created" as const };
const common = {
	zone: "Europe/Helsinki",
	notify: "attention" as const,
	state: "active" as const,
	new: false,
	run_count: 0,
	created_by: made,
	attention_run: null,
};
export const schedules: Schedule[] = [
	{
		...common,
		id: "sch_0000000000000001",
		name: "Kuukausikooste",
		workspace_id: "ws_talous01",
		prompt: "Kokoa kuukauden myynti ja kulut yhdelle sivulle.",
		cadence_text: "monthly",
		every: "monthly",
		day: 15,
		time: "07:00",
		model: "claude-bridge/claude-opus-5-6",
		next_run_at: month(15),
	},
	{
		...common,
		id: "sch_0000000000000002",
		name: "Uutiskirjeen luonnos",
		workspace_id: "ws_verkko01",
		prompt: "Kirjoita luonnos seuraavasta uutiskirjeestä.",
		cadence_text: "monthly",
		every: "monthly",
		day: 16,
		time: "09:00",
		model: "claude-bridge/claude-opus-5-6",
		fallback_model: "openai-codex/gpt-5-codex",
		next_run_at: month(16, 9),
	},
	{
		...common,
		id: "sch_0000000000000003",
		name: "Varaston tarkistus",
		workspace_id: "ws_varasto1",
		prompt: "Katso, mitä lasitteita pitää tilata.",
		cadence_text: "monthly",
		every: "monthly",
		day: 17,
		time: "18:00",
		model: "openai-codex/gpt-5-codex",
		next_run_at: month(17, 18),
	},
];
export const workspaces = [
	{ workspace_id: "ws_talous01", name: "talous" },
	{ workspace_id: "ws_verkko01", name: "verkkokauppa" },
	{ workspace_id: "ws_varasto1", name: "varasto" },
];
export const scheduleList: ScheduleList = {
	schedules,
	enabled: true,
	limits: { active: 3, max_active: 20 },
};

export const github: GitHubWarning = {
	fault: "expired",
	tone: "danger",
	title: "GitHub-yhteys on vanhentunut",
	text: "Agentit eivät voi hakea eivätkä lähettää koodia ennen kuin yhdistät sen uudelleen.",
	short: "Koodin haku ja lähetys eivät toimi.",
	place: "",
	fix: "Yhdistä uudelleen",
};

export type Chat = {
	id: string;
	title: string;
	space: string;
	activity: "waiting" | "working" | "idle";
	minutes: number;
	messages: string[];
};
export const chats: Chat[] = [
	{
		id: "0",
		title: "Näyttelyn kuljetukset",
		space: "kevätnäyttely",
		activity: "idle",
		minutes: 4,
		messages: [
			"Milloin lainatyöt haetaan?",
			"Muistiossa lukee, että kuljetusliike hakee työt tiistaina kello 9.",
			"Kirjoita siitä lyhyt ohje pakkaajille.",
			"Ohje on tiedostossa pakkausohje.md. Siinä on kolme kohtaa: mitat, suojat ja noutopaikka.",
		],
	},
	{
		id: "1",
		title: "Avajaisten kutsu",
		space: "kevätnäyttely",
		activity: "waiting",
		minutes: 12,
		messages: [
			"Tee luonnos avajaisten kutsusta.",
			"Luonnos on valmis. Alkaako tilaisuus kello 14 vai 15?",
		],
	},
	{
		id: "2",
		title: "Tuotekuvien rajaus",
		space: "verkkokauppa",
		activity: "working",
		minutes: 2,
		messages: [
			"Rajaa kevään tuotekuvat neliöiksi.",
			"Käyn kuvat läpi yksi kerrallaan. Kuusi on valmiina.",
		],
	},
	{
		id: "3",
		title: "Jatkokurssin ilmoittautumiset",
		space: "kurssit",
		activity: "idle",
		minutes: 95,
		messages: ["Montako ilmoittautui?", "Yhdeksän. Kolme paikkaa on vapaana."],
	},
	{
		id: "4",
		title: "Helmikuun kulut",
		space: "talous",
		activity: "idle",
		minutes: 1500,
		messages: ["Mikä oli suurin kulu?", "Savi ja lasitteet, 312 euroa."],
	},
	{
		id: "5",
		title: "Lasitteiden täydennys",
		space: "varasto",
		activity: "idle",
		minutes: 2900,
		messages: [
			"Mitä lasitteita puuttuu?",
			"Valkoista ja kuparinvihreää on jäljellä vain yksi purkki.",
		],
	},
];

/** Focus after React has drawn the next state. */
export function focus(...selectors: string[]) {
	let tries = 0;
	const go = () => {
		for (const selector of selectors) {
			const e = [
				...document.querySelectorAll<HTMLElement>(`.product ${selector}`),
			].find((x) => x.getClientRects().length);
			e?.focus();
			if (e && document.activeElement === e) return;
		}
		if (tries++ < 20) requestAnimationFrame(go);
	};
	requestAnimationFrame(() => requestAnimationFrame(go));
}
