import type {
	Account,
	IntegrationList,
	Level,
	LoginView,
	Provider,
} from "../../../../web/src/app/integrations";
import { microsoftConsentURL } from "../../../../web/src/app/microsoftOrganisations";

/** What the person's server and organisation are called here; all invented. */
export const host = "habitat.savipaja.example";
export const person = "kajo@savipaja.example";
/** The mailbox that is already connected, when one is. */
export const mailbox = "kajo@savikerho.example";
const tenant = "11111111-2222-4333-8444-555555555555";
export type Ms = "full" | "nosend" | "drafts" | "read";
export const levelNames: Record<Ms, string> = {
	full: "Täysi",
	nosend: "Ei lähetystä",
	drafts: "Luonnokset",
	read: "Vain luku",
};
/** Every level is an application of its own in Entra. */
export const client: Record<Ms, string> = {
	full: "aaaaaaaa-0001-4000-8000-000000000001",
	nosend: "aaaaaaaa-0002-4000-8000-000000000002",
	drafts: "aaaaaaaa-0003-4000-8000-000000000003",
	read: "aaaaaaaa-0004-4000-8000-000000000004",
};
/** The production link: exactly the chosen level's permissions. */
export const link = (level: Ms) =>
	microsoftConsentURL(tenant, client[level], level);
export const device = "https://login.microsoft.com/device";
export const code = "KAJO4XV7T";

const levels = (["full", "nosend", "drafts", "read"] as const).map((id) => ({
	id: id as Level,
	available: true,
}));
export const microsoft: Provider = {
	id: "microsoft",
	available: true,
	login: "device_code",
	services: ["mail", "calendar", "contacts", "onedrive", "sharepoint", "teams"],
	levels,
};
const others: Provider[] = [
	{
		id: "google",
		available: true,
		login: "pasted_redirect",
		services: ["mail", "calendar", "contacts", "drive"],
	},
	{
		id: "apple",
		available: true,
		login: "app_password",
		services: ["mail", "calendar", "contacts"],
	},
	{ id: "imap", available: true, login: "app_password", services: ["mail"] },
];
function account(level: Ms): Account {
	const edit = level === "full" || level === "nosend" ? "full" : "read";
	return {
		provider: "microsoft",
		address: person,
		checked_at: new Date().toISOString(),
		level,
		services: [
			{
				id: "mail",
				state: "ok",
				access: level === "full" || level === "read" ? edit : "drafts",
			},
			{ id: "calendar", state: "ok", access: edit },
			{ id: "contacts", state: "ok", access: edit },
			{ id: "onedrive", state: "ok", access: edit },
			{ id: "sharepoint", state: "ok", access: edit },
			{ id: "teams", state: "ok", access: level === "full" ? "full" : "read" },
		],
	};
}
export const list = (mail: boolean, connected?: Ms): IntegrationList => ({
	schema_version: 1,
	providers: [microsoft, ...others],
	skill: "current",
	accounts: [
		...(connected ? [account(connected)] : []),
		...(mail
			? [
					{
						provider: "imap",
						address: mailbox,
						checked_at: new Date().toISOString(),
						services: [{ id: "mail", state: "ok", access: "full" }],
					} as Account,
				]
			: []),
	],
});

export const cases = {
	start: "1. Kirjautuminen odottaa",
	microsoft: "2. Microsoft: hyväksyntä puuttuu",
	back: "3. Takaisin Habitatissa",
	ask: "4. Agentti kysyy, kuka on pääkäyttäjä",
	draft: "5. Viesti on luonnoksena",
	sent: "6. Viesti lähti, agentti palaa maanantaina",
	reply: "7. Maanantai: pääkäyttäjä hyväksyi",
	code: "8. Kirjaudutaan uudelleen",
	done: "9. Yhdistetty, työ jatkuu",
	expired: "Koodi vanheni, syytä ei tiedetä",
	nomail: "Ei postilaatikkoa: teksti keskustelussa",
	nomailback: "Ei postilaatikkoa: maanantai",
	noreply: "Pääkäyttäjä ei vastannut",
	question: "Pääkäyttäjä kysyy takaisin",
	narrow: "Pääkäyttäjä haluaa suppeamman tason",
	refused: "Pääkäyttäjä kieltäytyy",
	self: "Olen itse pääkäyttäjä",
	adminpage: "Microsoft: pääkäyttäjän sivu",
	manual: "Hoidan itse, ilman agenttia",
	noagent: "Agenttia ei ole käytössä",
};
export type At = keyof typeof cases;
/** How the administrator answers by Monday. */
export const answers = {
	reply: "hyväksyy",
	question: "kysyy takaisin",
	narrow: "haluaa suppeamman",
	refused: "kieltäytyy",
	noreply: "ei vastaa",
};
export type Answer = keyof typeof answers;
export type Options = {
	v: number;
	at: At;
	level: Ms;
	w: number;
	/** Round 1's Koodin alla, for comparison. */
	now: boolean;
	theme: string;
	/** Another mailbox is connected. */
	mail: boolean;
	answer: Answer;
	/** The open questions' panel is open beside the conversation. */
	panel: boolean;
};
export type Stage = "none" | "intro" | "starting" | "code" | "failed" | "done";
/** A text made to be sent elsewhere, its link apart so that it stays short. */
export type Letter = { head: string; url?: string; tail?: string };
export const whole = (l: Letter) => l.head + (l.url ?? "") + (l.tail ?? "");
export type Entry = {
	who: "me" | "agent" | "wake" | "habitat" | "peer";
	time: string;
	text: string;
	letter?: Letter;
	after?: string;
	/** The open question this answers. */
	quote?: string;
};
export type Q = {
	id: string;
	text: string;
	options: string[];
	effects?: string[];
	recommended?: number;
	details?: string;
};
export type Scene = Options & {
	/** The level and mailbox the moment was opened with. */
	chosen: Ms;
	wanted: boolean;
	page: "talk" | "settings";
	/** The conversation on screen: the one the need arose in, or the agent's. */
	current: "need" | "task" | string;
	/** The agent has a conversation of its own for this (1 and 3). */
	task: boolean;
	log: Entry[];
	/** What is said later in the conversation the need arose in (1 and 3). */
	need: Entry[];
	q?: Q;
	wake: boolean;
	day: "thursday" | "monday";
	busy: boolean;
	/** The agent waits for the sign-in and sees it finish. */
	signing: boolean;
	/** The administrator, in the nominative. */
	who: string;
	step: At;
	stage: Stage;
	failure: NonNullable<LoginView["failure"]>;
	message: boolean;
	copied: "" | "message" | "link";
	/** The person sends the draft oneself. */
	bySelf: boolean;
	left: boolean;
	approved: boolean;
	connected?: Ms;
	asked?: Ms;
	outside: "" | "person" | "admin";
	typed: string;
	open: boolean;
	expires: string;
	hint: string;
};
export type Set = (patch: Partial<Scene>) => void;
export type Act = {
	set: Set;
	/** Takes the story on; what the person said comes first. */
	go: (step: At, said?: Partial<Entry>, patch?: Partial<Scene>) => void;
	answer: (text: string) => void;
	say: (text: string) => void;
	later: (run: () => void) => void;
};
export type Props = { s: Scene; act: Act };
/** The title of the conversation the agent has for this. */
export const taskTitle = "Työtilin hyväksyntä";
export const needTitle = "Näyttelyn kuljetukset";

let asked = 0;
/** After the next drawing; a later call takes the place of an earlier one. */
export function focus(selector: string) {
	const mine = ++asked;
	requestAnimationFrame(() =>
		requestAnimationFrame(() => {
			if (mine === asked)
				document.querySelector<HTMLElement>(selector)?.focus();
		}),
	);
}
