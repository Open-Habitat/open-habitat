export const tasks = [
	{
		title: "Kevätnäyttelyn avajaiskutsu ja saapumisohje vieraille",
		space: "kevätnäyttely",
		messages: [
			"Tee kutsusta lyhyempi. Säilytä saapumisohje.",
			"Kevätnäyttely aukeaa lauantaina klo 14. Tervetuloa katsomaan uusia teoksia ja tapaamaan tekijöitä kahvin äärellä.",
			"Miten neuvoisit tulijat perille?",
			"Lisäisin ajan alle oman rivin: Tule sisään sisäpihan puolelta. Esteetön sisäänkäynti on portin vieressä.",
		],
	},
	{
		title: "Painon tarjous",
		space: "kevätnäyttely",
		site: "Vedosta",
		verb: "Kirjaudu",
		ask: "Kirjaudu Vedostaan, niin voin hakea tarjouksen.",
		action: "Kirjaudu",
		done: "Olet kirjautunut.",
		messages: [
			"Hae painon tarjous näyttelyluettelosta.",
			"Tarkistan hinnan sadalle kappaleelle.",
		],
	},
	{
		title: "Salin varaus",
		space: "yhdistys",
		site: "Salikko",
		verb: "Valitse",
		ask: "Valitse sali lauantain kokoukseen. En lähetä varausta vielä.",
		action: "Valitse pieni sali",
		done: "Pieni sali valittu.",
		messages: [
			"Etsi lauantaille vapaa kokoustila.",
			"Katson, mitkä salit ovat vapaina klo 10–12.",
		],
	},
	{
		title: "Kuvien käsittely",
		space: "kevätnäyttely",
		messages: [
			"Rajaa kuvat luetteloon.",
			"Pystykuvia on neljä. Jätän niiden ympärille valkoisen reunan.",
		],
	},
	{
		title: "Kokouksen muistio",
		space: "yhdistys",
		messages: ["Mitä päätimme?", "Kesän retki järjestetään kesäkuun alussa."],
	},
	{
		title: "Tarjoilun ostoslista",
		space: "kevätnäyttely",
		messages: [
			"Paljonko kahvia tarvitaan?",
			"Kaksi pakettia riittää noin sadalle vieraalle.",
		],
	},
	{
		title: "Syyskauden kulut",
		space: "yhdistys",
		messages: ["Mikä oli suurin meno?", "Tilavuokrat, yhteensä 480 euroa."],
	},
];
export const cases = {
	other: "Luen toista keskustelua",
	same: "Luen samaa keskustelua",
	open: "Selain on jo auki",
	quiet: "Hiljaisista omaan vuoroon",
	busy: "Listalla on jo kysymys",
	two: "Pyyntö vaihtuu",
	fold: "Suppea sivupalkki",
	menu: "Puhelimen valikko auki",
	before: "Ennen pyyntöä",
	take: "Ohjaan itse",
	finished: "Tehtävä hoidettu",
	back: "Annoin takaisin",
	gone: "Agentti jatkoi itse",
};
export const langs = {
	fi: "Suomi",
	"en-US": "English",
	ja: "日本語",
	"zh-CN": "简体中文",
	"zh-TW": "繁體中文",
};
export type Lang = keyof typeof langs;
export type At = keyof typeof cases;
export type Options = {
	v: number;
	at: At;
	w: number;
	place: "all" | "strip" | "row" | "header";
	/** Round 5's word that fades in, for comparison. */
	old: boolean;
	lang: Lang;
	reduce: boolean;
	theme: string;
};
export function start(opts: Options) {
	const { at } = opts;
	const mine = at === "take" || at === "finished";
	const visible = mine || at === "open";
	return {
		...opts,
		current: Number(at === "same" || visible || at === "back"),
		page: visible ? 1 : 0,
		waits:
			at === "two"
				? [2]
				: ["other", "same", "open", "quiet", "busy", "menu", "fold"].includes(
							at,
						)
					? [1]
					: [],
		mine,
		finished: at === "finished",
		returned: at === "back" ? [1] : ([] as number[]),
		gone: at === "gone" ? [1] : ([] as number[]),
		hint: "",

		rate: 1,
		drafts: {} as Record<number, string>,
		sent: {} as Record<number, string[]>,
	};
}
export type Scene = ReturnType<typeof start>;
export type Props = { s: Scene; set: (patch: Partial<Scene>) => void };
export function status(s: Scene, i: number) {
	if (!tasks[i].site || s.gone.includes(i) || s.returned.includes(i)) return;
	if (s.mine && i === s.page) return "control";
	if (s.waits.includes(i)) return "ask";
	if ((i === 1 && s.at !== "quiet") || s.page === i) return "working";
}
// What the strip says of the browser beside its name, and its dot with it.
export function railKind(s: Scene) {
	if (s.mine) return "person" as const;
	if (s.waits.length) return "ask" as const;
	return s.gone.length || s.returned.length
		? ("idle" as const)
		: ("agent" as const);
}
/** The dot the running browser had, or gets back, around a wait. */
export function railDot(s: Scene) {
	const kind = railKind(s);
	return kind === "idle" ? undefined : kind === "person" ? kind : "agent";
}
export function next(s: Scene) {
	return s.waits.find((i) => i !== s.page) ?? s.waits[0] ?? 1;
}
export const focus = (selector: string) =>
	requestAnimationFrame(() => {
		document
			.querySelector<HTMLElement>(selector)
			?.focus({ preventScroll: true });
	});
export function actions({ s, set }: Props) {
	const close = () => {
		set({ page: 0, mine: false, finished: false });
		requestAnimationFrame(() => {
			const target = [
				".sb-wait-header",
				"[data-testid=place-browser]",
				".ah-composer textarea",
			]
				.map((selector) => document.querySelector<HTMLElement>(selector))
				.find(
					(el) =>
						el?.getClientRects().length &&
						!el.closest("[inert]") &&
						el.getBoundingClientRect().right > 0,
				);
			target?.focus({ preventScroll: true });
		});
	};
	function open(id = next(s), take = false) {
		if (s.mine && id !== s.page) {
			set({ hint: "Anna selain ensin takaisin painamalla Valmis." });
			return;
		}
		const mine = s.mine || take;
		set({
			page: id,
			place: "all",
			at: mine ? "take" : s.at,
			mine,
			waits: mine ? [] : s.waits,
		});
		focus(mine ? "#do" : "[data-testid=browser-bar-title]");
	}
	function give() {
		set({ returned: [...s.returned, s.page] });
		close();
	}
	return { open, close, give };
}
