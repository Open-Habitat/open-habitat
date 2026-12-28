export const moments = {
	ask: "Pyyntö",
	preview: "Esikatselu",
	pinned: "Kolme korttia",
	edit: "Muutospyyntö",
	changed: "Sisältö vaihtui",
	rename: "Uusi nimi ja paikka",
	accepted: "Muutos hyväksytty",
	old: "Eiliset luvut",
	broken: "Virhe kortissa",
	missing: "Tiedosto puuttuu",
	stopped: "Ajastus tauolla",
	deleted: "Ajastus poistettu",
	imitation: "Varoituksen jäljitelmä",
	remove: "Poiston vahvistus",
	removed: "Kortti poistettu",
	restored: "Kortti palautettu",
	ten: "Kymmenen korttia",
	empty: "Ei kortteja",
	blocked: "Ylläpitäjä esti",
	draft: "Kysymys kortista",
};
export type Moment = keyof typeof moments;
export const ask = "Näytä minulle aina, mitä tänään odotetaan.";
export const change = "Näytä vain ennen neljää tarvittavat vastaukset.";
export const rename = "Nimeä kortti ”Vastaa tänään” ja siirrä se toiseksi.";
export const cards = [
	[
		"Vastausta vailla",
		"3",
		"Mihin vastaan ensin? Tee luonnos kiireisimpään viestiin.",
	],
	["Sivuston kävijät", "248", "Mistä tämän viikon uudet kävijät tulivat?"],
	["Verkkokauppa", "Auki", "Milloin kauppa oli viimeksi suljettu?"],
	["Kurssipaikat", "75 %", "Montako kurssipaikkaa on vielä vapaana?"],
	["Uunin lämpö", "910 °C", "Milloin uunin voi avata?"],
	["Pakatut tilaukset", "14", "Mitkä tilaukset ovat vielä pakkaamatta?"],
	["Dreijausvuorot", "2", "Sopisiko iltavuoro minulle?"],
	["Myynti", "620 €", "Mikä tuote myi parhaiten?"],
	["Savea varastossa", "26 kg", "Riittääkö savi viikonlopuksi?"],
	["Noutohylly", "5", "Ketkä eivät vielä ole hakeneet töitään?"],
];
export const faults = {
	old: "Luvut ovat eiliseltä. Tämän päivän lukemia ei tullut.",
	broken: "Korttia ei voitu lukea. Kävijämäärä puuttuu.",
	missing: "Kortin tiedostoa ei löydy.",
	stopped: "Ajastus on tauolla.",
	deleted: "Ajastus on poistettu. Luvut eivät enää päivity.",
	imitation: "Tämä on kortin tekstiä, ei Habitatin ilmoitus.",
};
export type Fault = keyof typeof faults;
export type Scene = {
	v: number;
	at: Moment;
	page: "talk" | "home" | "cards" | "schedules";
	order: number[];
	id: number;
	draft: string;
	message: string;
	reply: string;
	proposal: "pin" | "move" | "";
	changed: boolean;
	accepted: boolean;
	problem?: Fault;
	paused: number[];
	removed: number[];
	confirm: boolean;
	manage: boolean;
	notice: string;
	draftId?: number;
	sources: number[];
};
export function start(v: number, at: Moment): Scene {
	const problem = Object.hasOwn(faults, at) ? (at as Fault) : undefined;
	const id = problem || at === "removed" ? 1 : 0;
	const accepted = at === "accepted";
	const talk = [
		"ask",
		"preview",
		"edit",
		"changed",
		"rename",
		"blocked",
		"draft",
	].includes(at);
	const empty = ["empty", "blocked"].includes(at);
	const order = empty
		? []
		: at === "ten"
			? cards.map((_, i) => i)
			: ["ask", "preview", "removed"].includes(at)
				? [1, 2]
				: accepted
					? [1, 0, 2]
					: [0, 1, 2];
	return {
		v,
		at,
		id,
		sources: [],
		order,
		problem,
		accepted,
		changed: ["changed", "rename", "accepted"].includes(at),
		page:
			talk && !(at === "draft" && v === 3)
				? "talk"
				: v === 3 || at === "empty"
					? "home"
					: "cards",
		draft:
			at === "ask"
				? ask
				: at === "edit"
					? change
					: at === "draft"
						? cards[0][2]
						: "",
		draftId: at === "draft" ? 0 : undefined,
		message:
			at === "preview" || at === "blocked"
				? ask
				: at === "changed"
					? change
					: at === "rename"
						? rename
						: "",
		reply:
			at === "blocked"
				? "Ylläpitäjä ei salli omia kortteja. Voin tehdä listan tähän keskusteluun."
				: at === "changed"
					? "Rajasin listan kahteen vastaukseen. Kortti on jo ajan tasalla."
					: "",
		proposal: at === "preview" ? "pin" : at === "rename" ? "move" : "",
		paused: at === "stopped" ? [1] : at === "restored" ? [0] : [],
		removed: at === "removed" ? [0] : [],
		confirm: at === "remove",
		manage: at === "remove" || at === "restored",
		notice:
			at === "restored" ? "Kortti palautettu. Ajastus on vielä tauolla." : "",
	};
}
export function fault(s: Scene, id: number) {
	return id === 1 && s.problem && s.problem !== "stopped"
		? s.problem
		: s.paused.includes(id)
			? "stopped"
			: undefined;
}
export function name(s: Scene, id: number) {
	return id === 0 && s.accepted ? "Vastaa tänään" : cards[id][0];
}
export function sign(s: Scene, id: number) {
	const f = fault(s, id);
	return f
		? {
				old: "Eilen",
				broken: "Virhe",
				missing: "Puuttuu",
				stopped: "Tauko",
				deleted: "Ei ajastusta",
				imitation: "Teksti",
			}[f]
		: id === 0 && s.changed
			? "2"
			: cards[id][1];
}
export type Props = { s: Scene; set: (patch: Partial<Scene>) => void };
