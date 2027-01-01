export const workspaces = [
	"savipaja",
	"verkkokauppa",
	"kevätnäyttely",
	"kurssit",
	"talous",
	"varasto",
	"uutiskirje",
];
/** What gets cloned, in this order. */
export const repos = [
	"kellokerho",
	"pihakartta",
	"lintukirja",
	"reseptit",
	"retkireitit",
	"sanaristikko",
	"kasvihuone",
	"lautapelit",
	"valokuvat",
	"talkoot",
];
export type Chat = {
	id: string;
	title: string;
	space: string;
	activity: "waiting" | "working" | "idle";
	minutes: number;
	messages: string[];
};
const chats: Chat[] = [
	{
		id: "0",
		title: "Uunin huoltomuistio",
		space: "savipaja",
		activity: "idle",
		minutes: 6,
		messages: [
			"Milloin uuni pitää huoltaa?",
			"Viimeisestä huollosta on yhdeksän kuukautta. Vastukset kannattaa tarkistaa ennen kevään kursseja.",
			"Kirjoita siitä lyhyt muistio pajalle.",
			"Muistio on valmis tiedostossa huolto.md. Siinä on tarkistuslista ja huoltoliikkeen puhelinaika.",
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
		title: "Joulukuun kulut",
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
export const cases = {
	clone: "Kloonaus valmistui",
	before: "Ennen kloonausta",
	cloning: "Kloonaus kesken",
	back: "Myöhemmin uuteen keskusteluun",
	chosen: "Ensimmäinen viesti tekeillä",
	empty: "Ei vielä yhtään keskustelua",
	many: "Neljä kloonausta",
	ten: "Kymmenen kloonausta",
	started: "Keskustelu aloitettu",
	old: "Viikon päästä",
	menu: "Puhelimen valikko auki",
	fold: "Suppea sivupalkki",
};
export type At = keyof typeof cases;
export type Options = {
	v: number;
	at: At;
	/** Where the person is; each moment has a place of its own. */
	page?: "talk" | "new";
	w: number;
	now: boolean;
	theme: string;
};
export function start(o: Options) {
	const count = {
		before: 0,
		cloning: 0,
		started: 0,
		old: 0,
		many: 4,
		ten: 10,
	}[o.at as string];
	// Newest first. An earlier moment keeps its repositories as ordinary ones.
	const fresh = repos.slice(0, count ?? 1).reverse();
	const empty = o.at === "empty";
	const first: Chat = {
		id: "first",
		title: "Mitä tässä on?",
		space: repos[0],
		activity: "working",
		minutes: 0,
		messages: ["Mitä tässä on ja mistä aloittaisin?"],
	};
	const page =
		o.page ??
		(empty || o.at === "back" || o.at === "chosen" || o.at === "old"
			? "new"
			: (o.at === "many" || o.at === "ten") && o.v === 1 && !o.now
				? "new"
				: "talk");
	const list = empty ? [] : o.at === "started" ? [first, ...chats] : chats;
	return {
		v: o.v,
		at: o.at,
		w: o.w,
		now: o.now,
		theme: o.theme,
		// Without a conversation there is no conversation page to be on.
		page: empty ? "new" : page,
		current: o.at === "started" ? "first" : "0",
		space:
			o.at === "chosen" ? repos[0] : empty ? "muistiinpanot" : "savipaja",
		from: undefined as string | undefined,
		term:
			page === "talk" && o.at !== "started" && o.at !== "menu" && !empty,
		chats: list,
		spaces: [
			...(empty ? ["muistiinpanot"] : workspaces),
			...(o.at === "old" || o.at === "started" ? [repos[0]] : []),
		],
		fresh,
		/** In the order they were typed, for the terminal's own text. */
		cloned: o.at === "before" || o.at === "cloning" ? [] : empty ? [] : repos.slice(0, count || 1),
		cloning: o.at === "cloning" ? repos[0] : "",
		dismissed: [] as string[],
		unfolded: false,
		hint: "",
		drafts: {} as Record<string, string>,
	};
}
export type Scene = ReturnType<typeof start>;
export type Props = { s: Scene; set: (patch: Partial<Scene>) => void };
/** The workspaces the person can choose: the new ones are there at once. */
export const all = (s: Scene) => [
	...s.spaces,
	...s.fresh.filter((n) => !s.spaces.includes(n)),
];
const letters = (name: string) => name.slice(0, 2).toUpperCase();
export const icon = (name: string) => ({
	name,
	glyph: {
		letters: letters(name),
		hue: [...name].reduce((n, c) => n + c.charCodeAt(0), 0) % 6,
	},
	show: { kind: "glyph" as const },
	source: "Nimestä",
});
export const focus = (selector: string) =>
	requestAnimationFrame(() =>
		requestAnimationFrame(() =>
			document
				.querySelector<HTMLElement>(selector)
				?.focus({ preventScroll: true }),
		),
	);
/** One press on any of the three marks. Nothing is created before Send. */
export function begin({ s, set }: Props, name: string) {
	set({
		page: "new",
		from: undefined,
		space: name,
		current: s.page === "talk" ? s.current : s.current,
		hint: "",
	});
	focus(".ah-composer textarea");
}
