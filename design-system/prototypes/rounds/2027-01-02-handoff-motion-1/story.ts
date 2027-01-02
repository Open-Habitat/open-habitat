import { after, clear } from "./clock";
import { patience, type Act } from "./pace";

export const past = "Kesäjuhlan ohjelma";
export const next = "Kesäjuhlan kutsut";
export const space = "kylätalo";
export const preview = "Ohjelma ja aikataulu ovat valmiit. Seuraavaksi kirjoitetaan kutsut ja sovitaan, kuka vie ne perille.";
export const opening = [
	"Kirjoita kutsut kylätalon kesäjuhlaan. Juhla on lauantaina 12.6. kello 14–20, ja ohjelma on tiedostossa ohjelma.md.",
	"Sovittu on, että kutsu mahtuu yhdelle sivulle ja että siitä tehdään tuloste ilmoitustaululle ja viesti naapureille. Kertaa ruokailun aika, koska se muuttui kello 16:een.",
	"Karttaa tehdään vielä. Kun se valmistuu, lisää se kutsun kääntöpuolelle.",
];
export const history = [
	["me", "Tehdään kylätalon kesäjuhlalle ohjelma. Juhla alkaa kahdelta."],
	["agent", "Tein ohjelman tiedostoon ohjelma.md. Alussa on tervetulosanat ja lasten pihapelit, sitten ruokailu, yhteislaulu ja tanssit."],
	["me", "Ruokailu voisi olla vasta neljältä."],
	["agent", "Siirsin ruokailun kello 16:een. Pihapelit jatkuvat siihen asti, ja laulu alkaa viideltä."],
	["me", "Hyvä. Tarvitaan vielä kartta ja kutsut."],
	["agent", "Kartta on tekeillä. Ohjelma on nyt valmis, ja kutsut ovat oma työnsä, joten ehdotan niille uutta keskustelua."],
] as const;
export const reply = "Kutsu on valmis tiedostossa kutsu.md. Se mahtuu yhdelle sivulle, ja ruokailun uusi aika on heti otsikon alla. Lisään kartan kääntöpuolelle, kun se valmistuu.";
export const failed = "Jatko ei käynnistynyt. Luonnos on ennallaan. Voit yrittää uudelleen.";
export const refused = "Tässä keskustelussa on herätys, jonka toimitus on jo alkanut. Anna sen valmistua tai peru se ennen vaihtoa.";

export type Mode = "offer" | "wait" | "open" | "back";
export const cases = {
	plain: "Käynnistyy",
	process: "Prosessi pysäytetään ensin",
	fails: "Käynnistys epäonnistuu",
	refused: "Vaihto torjutaan heti",
} as const;
export type Case = keyof typeof cases;
export type Scene = {
	mode: Mode;
	/** The server has made the new conversation and lists it. */
	made: boolean;
	/** The opening is stored: the previous one is archived, its work has moved. */
	stored: boolean;
	long: boolean;
	dialog: boolean;
	stopped: boolean;
	problem?: string;
	/** 0 starts, 1 and 2 read and write, 3 answers, 4 done. */
	turn: number;
	draft: string;
	queue: string[];
	sent: string[];
	case: Case;
	delay: number;
	revision: number;
};
export const fresh = (s?: Partial<Scene>): Scene => ({
	mode: "offer",
	made: false,
	stored: false,
	long: false,
	dialog: false,
	stopped: false,
	problem: undefined,
	turn: 0,
	draft: "Mainitse myös parkkipaikka",
	queue: [],
	sent: [],
	case: "plain",
	delay: 3000,
	revision: 0,
	...s,
});
export let scene = fresh();
type Draw = (act?: Act) => void;
let draw: Draw = () => {};
export const onDraw = (fn: Draw) => {
	draw = fn;
};
/** One change of state. The act names the movement; without one it is instant. */
export function set(patch: Partial<Scene>, act?: Act) {
	scene = { ...scene, ...patch };
	draw(act);
}
export function restart(patch: Partial<Scene> = {}) {
	clear();
	scene = fresh({ case: scene.case, delay: scene.delay, revision: scene.revision + 1, ...patch });
}

export function press() {
	if (scene.mode !== "offer") return;
	if (scene.case === "process" && !scene.stopped) {
		// The server answers with the question before anything has begun.
		after(180, () => set({ dialog: true, problem: undefined }));
		return;
	}
	set({ mode: "wait", problem: undefined, dialog: false, long: false }, "press");
	const d = scene.delay;
	if (scene.case === "refused") return after(420, () => fail(refused));
	after(patience, () => scene.mode === "wait" && set({ long: true }));
	if (scene.case === "fails") return after(d, () => fail(failed));
	after(Math.min(260, d * 0.6), () => set({ made: true }));
	after(d, start);
}
export function confirm() {
	set({ dialog: false, stopped: true });
	press();
}
function fail(problem: string) {
	clear();
	const draft = [scene.draft, ...scene.queue].filter(Boolean).join("\n\n");
	set({ mode: "offer", made: false, long: false, problem, draft, queue: [], case: "plain" }, "fail");
}
function start() {
	set({ mode: "open", made: true, long: false }, "open");
	after(900, () => set({ stored: true }));
	after(1500, () => set({ turn: 1 }));
	after(2600, () => set({ turn: 2 }));
	after(4000, () => set({ turn: 3 }));
	after(4700, finish);
}
function finish() {
	set({ turn: 4, sent: [...scene.sent, ...scene.queue], queue: [] });
}
/** A message written during the wait goes to the new conversation. */
export function send() {
	const text = scene.draft.trim();
	if (!text) return;
	if (scene.mode === "open" && scene.turn === 4) set({ draft: "", sent: [...scene.sent, text] });
	else set({ draft: "", queue: [...scene.queue, text] });
}
export const unqueue = () => set({ draft: [...scene.queue, scene.draft].filter(Boolean).join("\n\n"), queue: [] });
export const back = () => scene.mode === "open" && scene.stored && set({ mode: "back" }, "back");
export const forward = () => scene.mode === "back" && set({ mode: "open" }, "forward");

/** The moments that can be opened as they stand, without the way there. */
export const places = {
	offer: "Ehdotus",
	wait: "Odotus",
	long: "Pitkä odotus",
	question: "Kysymys prosessista",
	failed: "Ei käynnistynyt",
	refused: "Torjuttu",
	opened: "Juuri avautunut",
	done: "Agentti vastannut",
	back: "Takaisin vanhassa",
} as const;
export type Place = keyof typeof places;
export function open(place: Place, keep: Partial<Scene> = {}) {
	const at: Record<Place, Partial<Scene>> = {
		offer: {},
		wait: { mode: "wait" },
		long: { mode: "wait", long: true, made: true },
		question: { dialog: true, case: "process" },
		failed: { problem: failed },
		refused: { problem: refused },
		opened: { mode: "open", made: true },
		done: { mode: "open", made: true, stored: true, turn: 4 },
		back: { mode: "back", made: true, stored: true, turn: 4 },
	};
	restart({ ...at[place], ...keep });
	draw();
}
