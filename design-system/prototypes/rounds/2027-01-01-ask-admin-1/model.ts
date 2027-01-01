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
const tenant = "11111111-2222-4333-8444-555555555555";
export type Ms = "full" | "nosend" | "drafts" | "read";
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

/** What agents can do at the level, in the sender's own words. */
export const allows: Record<Ms, string> = {
	full: "Agentit voivat lukea ja muokata postiani, kalenteriani, yhteystietojani ja tiedostojani sekä lukea Teams-viestejäni. Ne voivat myös lähettää postia ja Teams-viestejä nimissäni. Hyväksyn jokaisen viestin ennen lähetystä.",
	nosend:
		"Agentit voivat lukea ja muokata postiani, kalenteriani, yhteystietojani ja tiedostojani sekä lukea Teams-viestejäni. Ne eivät voi lähettää postia eivätkä Teams-viestejä. Kalenterimuutos voi silti lähettää kutsun, ja tiedoston voi jakaa.",
	drafts:
		"Agentit voivat lukea postiani, kalenteriani, yhteystietojani, tiedostojani ja Teams-viestejäni. Ne voivat järjestellä postia ja kirjoittaa luonnoksia, mutta eivät lähettää mitään.",
	read: "Agentit voivat lukea postiani, kalenteriani, yhteystietojani, tiedostojani ja Teams-viestejäni. Ne eivät voi muuttaa eivätkä lähettää mitään.",
};
/** The message around its link, so that the view can keep the link short. */
export function message(level: Ms, name: string): [string, string, string] {
	return [
		`Hei! Haluaisin käyttää työtiliäni Open Habitatissa (${host}), jossa tekoälyagentit auttavat minua. Microsoft pyytää siihen pääkäyttäjän hyväksynnän. Voisitko antaa sen tästä linkistä?\n\n`,
		link(level),
		`\n\nTaso on ${name}. ${allows[level]} Hyväksyntä koskee koko organisaatiota, mutta agentti pääsee vain sen ihmisen tietoihin, joka itse kirjautuu.\n\nEnnen kuin valitset Accept:\n- Vertaa pyydettyjä oikeuksia tähän viestiin.\n- Varmista tarvittaessa Habitatin ylläpitäjältä, että linkin sovellustunnus ${client[level]} on oikea.\n- Unverified tarkoittaa, ettei Microsoft ole vahvistanut sovelluksen julkaisijaa.\n\nHyväksynnän jälkeen avautuva sivu voi varoittaa tietojenkalastelusta. Sulje se, äläkä jaa sen osoitetta.\n\nKerro, kun olet hyväksynyt tai jos taso on liian laaja. Kiitos!`,
	];
}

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
		id: "dropbox",
		available: true,
		login: "pasted_redirect",
		services: ["dropbox"],
	},
	{
		id: "apple",
		available: true,
		login: "app_password",
		services: ["mail", "calendar", "contacts"],
	},
	{
		id: "imap",
		available: true,
		login: "app_password",
		services: ["mail"],
	},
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
export const list = (connected?: Ms): IntegrationList => ({
	schema_version: 1,
	providers: [microsoft, ...others],
	skill: "current",
	accounts: connected ? [account(connected)] : [],
});

export const cases = {
	page: "Ennen yhdistämistä",
	level: "Tason valinta",
	code: "Kirjautuminen odottaa",
	microsoft: "Microsoftin sivu: hyväksyntä puuttuu",
	message: "Viesti näkyvissä",
	copied: "Viesti kopioitu",
	admin: "Olen itse pääkäyttäjä",
	expired: "Koodi vanheni, syytä ei tiedetä",
	failed: "Kirjautuminen päättyi, syytä ei tiedetä",
	known: "Microsoft kertoi syyn",
	closed: "Ikkuna suljettu kesken",
	later: "Kolme päivää myöhemmin",
	again: "Hyväksytty, jatketaan",
	connected: "Yhdistetty",
	refused: "Pääkäyttäjä kieltäytyi",
	changed: "Uusi viesti suppeammalle tasolle",
	talk: "Keskustelu",
};
export type At = keyof typeof cases;
export type Options = {
	v: number;
	at: At;
	/** The level asked for; "changed" goes on from it to the narrowest. */
	level: Ms;
	w: number;
	now: boolean;
	theme: string;
};
/** What the production dialog shows under the round's own message. */
export type Stage = "none" | "intro" | "starting" | "code" | "failed" | "done";
/** Nothing here is known to be sent: only the press of Copy is. */
export type Asked = { level: Ms; day: string };
export function start(o: Options) {
	const { v, now } = o;
	const at = o.at;
	const is = (...list: At[]) => list.includes(at);
	const late = is("later", "again", "refused", "changed");
	const asked: Asked | undefined =
		late || is("copied")
			? { level: o.level, day: late ? "1.1." : "tänään" }
			: undefined;
	let stage: Stage = "none";
	let message = false;
	if (is("level")) stage = "intro";
	if (is("code", "microsoft")) stage = "code";
	if (is("expired", "failed", "known")) stage = "failed";
	if (is("known")) message = !now;
	if (is("message", "copied", "admin")) {
		stage = now || v === 1 ? "code" : v === 2 ? "none" : "intro";
		message = !now;
	}
	// Coming back: 1 starts over, 2 continues from its card, 3 at the level.
	if (is("again")) stage = v === 2 && !now ? "code" : "intro";
	if (is("refused")) stage = v === 2 && !now ? "none" : "intro";
	if (is("changed")) {
		stage = now ? "intro" : v === 1 ? "code" : v === 2 ? "none" : "intro";
		message = !now;
	}
	return {
		...o,
		page: (is("talk") ? "talk" : "settings") as "talk" | "settings",
		stage,
		failure: (is("known")
			? "consent_required"
			: is("expired")
				? "expired"
				: "tool_failed") as NonNullable<LoginView["failure"]>,
		/** The round's own message covers the dialog, or is unfolded in 3. */
		message,
		/** Where the message was opened from, for the way back. */
		opened: (stage === "failed"
			? "failed"
			: stage === "code"
				? "code"
				: "page") as "failed" | "code" | "page",
		level: (at === "changed" ? "read" : o.level) as Ms,
		base: o.level,
		asked,
		copied: (is("copied") ? "message" : "") as "" | "message" | "link",
		/** 2: a sign-in that ended without a connection. */
		left:
			v === 2 &&
			!now &&
			(late || is("message", "copied", "admin", "closed")),
		approved: is("again", "connected"),
		connected: (is("connected") ? o.level : undefined) as Ms | undefined,
		outside: (is("microsoft") ? "person" : is("admin") ? "admin" : "") as
			| ""
			| "person"
			| "admin",
		expires: new Date(Date.now() + 15 * 60000 - 1000).toISOString(),
		hint: "",
	};
}
export type Scene = ReturnType<typeof start>;
export type Props = { s: Scene; set: (patch: Partial<Scene>) => void };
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
