import { after, clear } from "./clock";
import { picture } from "./offline";

export type Said = { id: number; who: "me"; text: string; at: number };
export type Turn = {
	id: number;
	who: "agent";
	tools: number;
	card: boolean;
	text: string;
	state: "working" | "stopping" | "done" | "stopped";
	began: number;
	ended?: number;
};
export type Mode = "steer" | "follow_up";
export type Scene = {
	msgs: (Said | Turn)[];
	draft: string;
	queue: string[];
	steer: string[];
	mode: Mode;
	long: boolean;
	/** The reader stands at the end and is taken along. */
	follow: boolean;
	revision: number;
};
let id = 0;
const at = (minutes: number) => new Date(2027, 0, 9, 9, 40 + minutes).getTime();
let minute = 9;
const me = (text: string): Said => ({ id: ++id, who: "me", text, at: at(minute) });
const told = (text: string, m: number, more: Partial<Turn> = {}): Turn => ({
	id: ++id,
	who: "agent",
	tools: 0,
	card: false,
	text,
	state: "done",
	began: at(m),
	ended: at(m),
	...more,
});
export const title = "Metsäretken ohjelma";
export const space = "retki";
export const sample = "Tee ohjelmasta sivu, jonka voin jakaa.\nMerkitse kaivo ja laavu karttaan.";
export const second = "Lisää vielä, mitä pakataan mukaan.";
export const twenty = Array.from({ length: 20 }, (_, i) =>
	["Lähtö pysäköintialueelta", "Tauko näköalapaikalla", "Kaivo polun vasemmalla puolella", "Eväät laavulla", "Paluu lammen länsipuolta"][i % 5].replace(/^/, `${i + 1}. `),
).join("\n");
const history = () => [
	{ ...me("Suunnitellaan metsäretki lauantaille. Meitä on kahdeksan."), at: at(0) },
	told("Sopiva reitti on Lammenkierros, noin viisi kilometriä. Se lähtee pysäköintialueelta ja palaa samaan paikkaan. Puolivälissä on laavu, jossa voi syödä eväät.", 1, { tools: 3 }),
	{ ...me("Onko matkalla vettä?"), at: at(3) },
	told("On. Laavun vieressä on kaivo. Ottakaa silti puoli litraa jokaista kohti, koska ensimmäinen tunti on nousua.", 4, { tools: 1 }),
	{ ...me("Entä jos sataa?"), at: at(5) },
	told("Laavu pitää sateen, mutta pitkospuut ovat märkinä liukkaat. Silloin kiertäisin lammen itäpuolelta. Matka pitenee puoli kilometriä.", 6, { tools: 2 }),
	{ ...me("Milloin kannattaa lähteä?"), at: at(7) },
	told("Kello 10 on hyvä aika. Silloin olette laavulla puoleltapäivin ja takaisin ennen kolmea.", 8),
];
const short = [
	"Sivu on valmis. Kaivo ja laavu ovat kartassa, ja lähtöaika on heti otsikon alla.",
	"Päivitin sivun. Lisäys on omana kohtanaan aikataulun jälkeen, ja linkki pysyi samana.",
	"Tehty. Tarkistin samalla kellonajat, ja ne sopivat yhteen kartan kanssa.",
];
const long = `Sivu on valmis. Kaivo ja laavu ovat kartassa, ja lähtöaika on heti otsikon alla.

Päivä alkaa kello 10 pysäköintialueelta. Ensimmäinen osuus nousee harjulle, ja siihen menee noin tunti. Ylhäällä on näköalapaikka, jossa on hyvä pitää ensimmäinen tauko.

Harjulta polku laskeutuu lammen rantaan. Pitkospuut alkavat heti rannasta, ja ne ovat kapeat, joten jonossa kannattaa jättää väliä. Kaivo on polun vasemmalla puolella ennen laavua.

Laavulla olette noin kello 12. Eväille on varattu tunti. Polttopuut ovat liiterissä laavun takana, ja nuotiopaikalla on ritilä makkaroille.

Paluu kulkee lammen länsipuolta. Se on tasaisempi ja menee nopeammin. Takaisin autoilla olette viimeistään kello 15.

Sateen varalta sivulla on toinen reitti, joka kiertää pitkospuut. Jos sää näyttää epävarmalta, vaihda se näkyviin sivun yläreunasta ennen lähtöä.`;

export let scene: Scene = fresh();
function fresh(): Scene {
	minute = 9;
	return { msgs: history(), draft: "", queue: [], steer: [], mode: "follow_up", long: false, follow: true, revision: 0 };
}
let draw = () => {};
export const onDraw = (fn: () => void) => {
	draw = fn;
};
export function set(patch: Partial<Scene>) {
	scene = { ...scene, ...patch };
	draw();
}
const turn = () => {
	const t = scene.msgs.at(-1);
	return t?.who === "agent" && (t.state === "working" || t.state === "stopping") ? t : undefined;
};
export const working = () => !!turn();
function work(patch: Partial<Turn>) {
	const t = turn();
	if (t) set({ msgs: [...scene.msgs.slice(0, -1), { ...t, ...patch }] });
}

// ---- the stand-in agent --------------------------------------------------------
let run = 0;
const then = (mine: number, ms: number, fn: () => void) =>
	after(ms, () => {
		if (mine === run) fn();
	});
/** A steering message is heard between two steps. */
function hear() {
	const t = turn();
	if (!t || !scene.steer.length) return;
	const next: Turn = { ...told("", minute), state: "working", ended: undefined };
	set({
		msgs: [...scene.msgs.slice(0, -1), ...(t.tools || t.text ? [{ ...t, state: "done" as const, ended: at(minute) }] : []), ...scene.steer.map(me), next],
		steer: [],
	});
}
function answer(mine: number, text: string) {
	const parts = text.match(/\S+\s*/g) ?? [];
	const step = scene.long ? 3 : 1;
	let n = 0;
	const more = () => {
		n = Math.min(parts.length, n + step);
		work({ text: parts.slice(0, n).join("") });
		if (n < parts.length) then(mine, scene.long ? 70 : 55, more);
		else then(mine, 320, finish);
	};
	more();
}
function finish() {
	work({ state: "done", ended: at(minute) });
	minute++;
	if (scene.steer.length || scene.queue.length) then(run, 650, next);
}
function next() {
	const waiting = [...scene.steer, ...scene.queue];
	if (!waiting.length) return;
	set({ steer: [], queue: waiting.slice(1) });
	begin(waiting[0]);
}
function steps(mine: number) {
	then(mine, 800, () => (hear(), work({ tools: 1 })));
	then(mine, 1700, () => (hear(), work({ tools: 2 })));
	then(mine, 2300, () => (hear(), work({ card: true })));
	then(mine, 3300, () => {
		hear();
		const n = scene.msgs.filter((m) => m.who === "me").length;
		answer(mine, scene.long ? long : short[(n + 1) % short.length]);
	});
}
function begin(text: string) {
	const mine = ++run;
	set({
		msgs: [...scene.msgs, me(text), { ...told("", minute), state: "working", ended: undefined }],
		follow: true,
	});
	steps(mine);
}
export function send(how: Mode = scene.mode, text = scene.draft) {
	if (!text.trim()) return;
	scene = { ...scene, draft: "", follow: true };
	if (!turn()) return begin(text.trim());
	if (how === "steer") set({ steer: [...scene.steer, text.trim()] });
	else set({ queue: [...scene.queue, text.trim()] });
}
export function stop() {
	if (turn()?.state !== "working") return;
	const mine = ++run;
	work({ state: "stopping" });
	then(mine, 130, () => {
		work({ state: "stopped", ended: at(minute) });
		minute++;
		if (scene.steer.length || scene.queue.length) then(mine, 650, next);
	});
}
/** The queue goes back to the field to be edited. */
export function restore() {
	set({ draft: [...scene.steer, ...scene.queue, scene.draft].filter(Boolean).join("\n\n"), steer: [], queue: [] });
}

// ---- the places a replay starts from -----------------------------------------
export const places = {
	start: "Tyhjä kenttä",
	typed: "Viesti kirjoitettu",
	twenty: "20 riviä kirjoitettu",
	working: "Agentti työskentelee",
	queue: "Toinen viesti jonossa",
	card: "Kortti näkyvissä",
	reply: "Vastaus lähes valmis",
	done: "Valmis",
} as const;
export type Place = keyof typeof places;
export function open(place: Place, keep: Partial<Scene> = {}) {
	run++;
	clear();
	const s = { ...fresh(), long: scene.long, mode: scene.mode, revision: scene.revision + 1, ...keep };
	const said = (t: Partial<Turn>): Scene["msgs"] => [...s.msgs, me(sample), { ...told("", 9), state: "working", ended: undefined, ...t }];
	if (place === "typed") s.draft ||= sample;
	if (place === "twenty") s.draft = twenty;
	if (place === "working") s.msgs = said({ tools: 1 });
	if (place === "queue") Object.assign(s, { msgs: said({ tools: 1 }), queue: [second] });
	if (place === "card") s.msgs = said({ tools: 2, card: true });
	const text = s.long ? long : short[0];
	if (place === "reply") s.msgs = said({ tools: 2, card: true, text });
	if (place === "done") s.msgs = said({ tools: 2, card: true, text, state: "done", ended: at(10) });
	scene = s;
	draw();
}
/** The agent goes on from a place a replay opened. */
export const act = {
	card: () => work({ card: true }),
	ready: finish,
	goOn() {
		const mine = ++run;
		then(mine, 900, () => answer(mine, scene.long ? long : short[0]));
	},
	work() {
		steps(++run);
	},
};
export async function attach(file?: File) {
	const data = new DataTransfer();
	data.items.add(file ?? (await picture()));
	document.dispatchEvent(new DragEvent("drop", { dataTransfer: data, bubbles: true, cancelable: true }));
}
