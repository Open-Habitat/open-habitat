import { message, start, lines } from "../2027-01-01-teams-line-1/model";

export const names = ["Paikallaan", "Oma oletus", "Valikoima"];
export const labels = [
	"Agentin allekirjoitus",
	"Teams-allekirjoitus",
	"Omat allekirjoitukset",
];
export const axes = [
	"Kirjoita suoraan viestin loppuun.",
	"Muuta tilin oletusta ja katso, miltä viesti näyttää.",
	"Valitse tuttu allekirjoitus tai kirjoita uusi.",
];
export const cases = {
	first: "Ensimmäinen viesti",
	chat: "Tavallinen viesti",
	dictated: "Saneltu",
	long: "Pitkä viesti",
	multi: "Monta riviä",
	english: "Erikielinen viesti",
	huge: "Pitkä allekirjoitus",
	off: "Pois käytöstä",
	required: "Aina mukana",
	channel: "Kanava",
	reply: "Vastaus ketjuun",
};
export const ready = lines[0][1][0];
const own = "Lähetin viestin tekoälyagenttini avulla.\nAnna";
export type Scene = {
	v: number;
	at: keyof typeof cases;
	theme: "dark" | "light";
	old: boolean;
	enabled: boolean;
	required: boolean;
	saved: string;
	once?: string;
	choices: string[];
	panel?: "settings" | "edit" | "list";
	draft: string;
	permanent: boolean;
	decision?: "allow" | "deny" | "stop";
};
export function initial(input: Partial<Scene>, theme: Scene["theme"]): Scene {
	const at = input.at ?? "first";
	const saved =
		input.saved ??
		(at === "first"
			? ready
			: at === "huge"
				? `${own}
Kevätnäyttelyn ripustustiimi
anna@example.org

Näyttelysali ja grafiikan paja
Ke–pe 12–18, la–su 10–16
Ryhmille muina aikoina sopimuksesta.

Teosten tuonti ja nouto sisäpihan kautta.
Soitathan ovikelloa, jos portti on kiinni.
Esteetön sisäänkäynti on kahvilan puolella.

Työvuorot ja kulkuohjeet:
https://example.org/kevatnayttely/tekijapalvelut/ripustus-ja-purku/tyovuorot-ja-kulkuohjeet`
				: at === "multi"
					? `${own}\nKevätnäyttely • Ripustus\nanna@example.org`
					: own);
	const s: Scene = {
		v: 1,
		theme,
		at,
		saved,
		old: false,
		enabled: at !== "off",
		required: at === "required",
		choices: [saved, ready, lines[0][1][1]],
		draft: "",
		permanent:
			input.v === 2 &&
			input.once === undefined &&
			(input.enabled ?? at !== "off"),
		...input,
	};
	s.choices = [...new Set(s.choices)];
	s.draft = input.draft ?? (s.panel === "settings" ? saved : s.once || saved);
	if (s.panel === "settings") s.permanent = true;
	return s;
}
export function proposal(s: Scene) {
	const at =
		s.at === "long" ||
		s.at === "dictated" ||
		s.at === "channel" ||
		s.at === "reply"
			? s.at
			: "chat";
	const m = message(start({ v: 2, at, en: s.at === "english" }));
	const signature = s.old
		? s.required || (s.once === undefined ? s.enabled : !!s.once)
			? m.line
			: ""
		: s.once !== undefined && (!s.required || s.once)
			? s.once
			: s.enabled || s.required
				? s.saved
				: "";
	const content = m.body + (signature ? "\n\n" + signature : "");
	const args = JSON.parse(m.call.arguments);
	args.body.body.content = content;
	return {
		action: m.action,
		stake: m.stake,
		prompt: m.prompt,
		body: m.body,
		signature,
		content,
		call: { ...m.call, arguments: JSON.stringify(args, null, 2) },
	};
}
