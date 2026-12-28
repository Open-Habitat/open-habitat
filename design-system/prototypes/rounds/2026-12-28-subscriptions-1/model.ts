export const moments = {
	add: "Lisää toinen tilaus",
	single: "Vain yksi tilaus",
	assign: "Jaa työtilat",
	review: "Tarkista valinnat",
	chat: "Asiakkaan keskustelu",
	personal: "Oma keskustelu",
	schedule: "Ajastus",
	worker: "Työntekijä",
	quota: "Käyttö loppui",
	expired: "Kirjautuminen vanheni",
	wrong: "Väärä tili",
	change: "Vaihda tilausta",
	confirm: "Ennen vaihtoa",
	archive: "Vaihdon jälkeen",
	fresh: "Uusi keskustelu",
	create: "Uusi työtila",
	clone: "Klooni",
	many: "Neljä tilausta",
};
export type Moment = keyof typeof moments;
export const work = ["lipunmyynti", "oviskanneri", "kasvimaa"];
export const titles = [
	"Perhelipun hinta",
	"Lukijan äänimerkki",
	"Kevään kylvöt",
];
export const accounts = [
	"Oma tili · verso@example.org",
	"Kuutamolava · verso@lava.example",
	"Kuusilta · verso@silta.example",
	"Kivipolku · verso@polku.example",
];
export type Page =
	| Moment
	| "login"
	| "renew"
	| "ai"
	| "spaces"
	| "model"
	| "detail"
	| "choose"
	| "resume";
export function start(v: number, at: Moment) {
	const index = at === "personal" ? 2 : 0;
	const changed = ["archive", "fresh"].includes(at);
	const adding = ["add", "single", "assign", "review"].includes(at);
	return {
		v,
		at,
		page: (at === "change"
			? ["change", "ai", "model"][v - 1]
			: at === "single" || at === "personal"
				? "chat"
				: at) as Page,
		index,
		step: 0,
		single: adding,
		archivedFresh: {} as Record<number, boolean>,
		archivedMessages: {} as Record<number, string[]>,
		workerOwner: adding ? -1 : 1,
		name: "Lava",
		names: ["Oma", "Lava", "Silta", "Polku"],
		spaces: [...work],
		owners: adding ? [0, 0, 0] : [changed ? 0 : 1, 1, 0],
		proposed: at === "assign" ? [0, 0, 0] : [1, 1, 0],
		target: at === "change" ? 1 : 0,
		fault: (at === "quota"
			? "quota"
			: ["expired", "wrong"].includes(at)
				? "expired"
				: "") as "" | "expired" | "quota",
		paused: changed || ["quota", "expired", "wrong"].includes(at),
		stopped: changed || ["quota", "expired", "wrong"].includes(at),
		archives: changed
			? ({ 0: 1 } as Record<number, number>)
			: ({} as Record<number, number>),
		drafts: {} as Record<number, string>,
		threads: {} as Record<number, string[]>,
		draft:
			at === "quota" || at === "expired" || at === "wrong"
				? "Tarkista myös sunnuntain hinnat."
				: "",
		sent: [] as string[],
		copy: "",
		model: "gpt-5-codex",
		newName: at === "clone" ? "lipunmyynti-kopio" : "kesäkiertue",
		clone: at === "clone",
		many: at === "many",
	};
}
export type Scene = ReturnType<typeof start>;
export type Props = { s: Scene; set: (change: Partial<Scene>) => void };
export const inChat = (s: Scene) =>
	["chat", "fresh", "archive", "quota", "expired"].includes(s.page);
export function remaining(s: Scene, i: number) {
	return i === 1 && s.fault === "expired"
		? "Ei tietoa"
		: i === 1 && s.fault === "quota"
			? "0 %"
			: ["74 %", "28 %", "56 %", "12 %"][i];
}
export const resetTime = (i: number) => ["16.30", "15.20", "17.10", "14.40"][i];
export const current = (s: Scene) =>
	s.page === "archive" ? s.archives[s.index] : s.owners[s.index];
export const back = (s: Scene): Page =>
	s.index in s.archives || s.index >= 3 ? "fresh" : "chat";
export const openSpace = (s: Scene, index: number) => ({
	index,
	page: back({ ...s, index }),
});
