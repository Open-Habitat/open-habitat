// The truth: what the host knows. It changes at once; the list (list.ts)
// decides only when the rows are moved.
import { after } from "./clock";

export type Section = "yours" | "running" | "quiet";
export type Said = { who: "me" | "agent"; text: string; at: number };
export type Conv = {
	id: string;
	/** Absent until the agent or the person gives one. */
	name?: string;
	space: string;
	section: Section;
	minutes: number;
	archived?: boolean;
	/** Not sent yet: today no row shows it, only the plus button. */
	draft?: boolean;
	said: Said[];
	replies: number;
};
export type Scene = { convs: Conv[]; open: string; draft: string; notice?: string; revision: number };
export const spaces = ["koti", "retki", "yhdistys", "puutarha"];
export const newName = "Uusi keskustelu";
export const first = "Kokoa talkoopäivän tehtävät listaksi ja jaa ne kuudelle.";
export const firstName = "Talkoopäivän tehtävät";

const ten: [string, string, Section, number][] = [
	["Ruokalista viikolle", "koti", "yours", 6],
	["Jäsenkirjeen luonnos", "yhdistys", "yours", 24],
	["Retkireitin kartta", "retki", "running", 2],
	["Siementilauksen vertailu", "puutarha", "running", 9],
	["Kirjahyllyn mitat", "koti", "quiet", 50],
	["Kuvien nimeäminen", "retki", "quiet", 180],
	["Kasvimaan kierto", "puutarha", "quiet", 400],
	["Kokouksen muistio", "yhdistys", "quiet", 1500],
	["Polkupyörän huolto", "koti", "quiet", 2900],
	["Eväslista lauantaille", "retki", "quiet", 4400],
];
const more = ["Kesämökin katto", "Pihan istutukset", "Kirpputoripäivä", "Kuoron kevätkonsertti", "Saunan remontti", "Partioretki", "Sukututkimus", "Reseptikirja", "Lumityövuorot", "Veneen kunnostus"];
const parts = ["aikataulu", "kustannukset", "ostoslista", "kuvat", "muistiinpanot"];
const coming = ["Viikon sää retkelle", "Laskujen yhteenveto", "Kasvihuoneen mittaukset", "Vuokratilan varaus", "Perunan kylvöaika"];
const now = Date.now();
const talk = (title: string): Said[] => [
	{ who: "me", text: `${title}: mistä aloitetaan?`, at: now - 4 * 60000 },
	{ who: "agent", text: "Kävin aiemmat muistiinpanot läpi. Tein niistä luonnoksen, jossa on kolme kohtaa. Keskimmäinen tarvitsee vielä päivämäärän.", at: now - 3 * 60000 },
	{ who: "me", text: "Hyvä. Lisää päivämääräksi ensi lauantai.", at: now - 2 * 60000 },
	{ who: "agent", text: "Lisäsin. Luonnos on nyt valmis luettavaksi.", at: now - 60000 },
];
let serial = 0,
	arrivals = 0;
const conv = (name: string, space: string, section: Section, minutes: number): Conv => ({ id: `k${++serial}`, name, space, section, minutes, said: talk(name), replies: 1 });
export let size: 10 | 60 = 10;
function fresh(): Scene {
	serial = arrivals = 0;
	const convs = ten.map((x) => conv(...x));
	if (size === 60) {
		for (let i = 0; i < 50; i++)
			convs.push(conv(`${more[i % 10]}: ${parts[Math.floor(i / 10)]}`, spaces[i % 4], i % 9 === 0 ? "yours" : "quiet", 4500 + i * 700));
	}
	return { convs, open: convs[2].id, draft: "", revision: 0 };
}
export let scene: Scene = fresh();
/** What a change is about, for the movement that follows it. */
export type Cue = { sent?: string; named?: string[]; restored?: string; archived?: string };
let changed = (_: Cue) => {};
export const onChange = (fn: typeof changed) => {
	changed = fn;
};
function set(patch: Partial<Scene>, cue: Cue = {}) {
	scene = { ...scene, ...patch };
	changed(cue);
}
const patchConv = (id: string, patch: Partial<Conv>, front = false) => {
	const old = scene.convs.find((c) => c.id === id)!,
		next = { ...old, ...patch };
	return front ? [next, ...scene.convs.filter((c) => c.id !== id)] : scene.convs.map((c) => (c.id === id ? next : c));
};
export const get = (id: string) => scene.convs.find((c) => c.id === id);
export const words = (text: string) => {
	const line = text.trim().replace(/\s+/g, " ");
	return line.length > 60 ? `${line.slice(0, 60)}…` : line;
};
const without = (convs: Conv[], drop: boolean) => (drop ? convs.filter((c) => !c.draft) : convs);

export function begin(place: "list" | "new" | "typed", keep?: 10 | 60) {
	if (keep) size = keep;
	run++;
	const revision = scene.revision + 1;
	scene = { ...fresh(), revision };
	if (place !== "list") startNew(place === "typed" ? first : "", true);
	else changed({});
}
let run = 0;
const later = (ms: number, fn: () => void) => {
	const mine = run;
	after(ms, () => mine === run && fn());
};
export const draftOf = () => scene.convs.find((c) => c.draft);
export function open(id: string) {
	if (id === scene.open || !get(id)) return;
	set({ open: id, convs: without(scene.convs, !scene.draft && !get(id)?.draft) });
}
export function startNew(draft = scene.draft, quiet = false) {
	const old = draftOf();
	const mine = old ?? { id: `n${++serial}`, space: "yhdistys", section: "running" as const, minutes: 0, draft: true, said: [], replies: 0 };
	const patch = { convs: old ? scene.convs : [mine, ...scene.convs], open: mine.id, draft };
	if (quiet) scene = { ...scene, ...patch };
	else set(patch);
	if (quiet) changed({});
}
export const write = (draft: string) => set({ draft });
export const place = (space: string) => {
	const d = draftOf();
	if (d) set({ convs: patchConv(d.id, { space }) });
};
export let nameAfter = 2400;
export const setNameAfter = (ms: number) => {
	nameAfter = ms;
};
const nameFor = (text: string) => {
	if (text.trim() === first) return firstName;
	const w = text.trim().replace(/[.,!?:;]+/g, "").split(/\s+/).filter((x) => x.length > 2).slice(0, 3).join(" ");
	return w ? w[0].toUpperCase() + w.slice(1, 42) : "Lyhyt kysymys";
};
export function send(text = scene.draft) {
	const c = get(scene.open);
	if (!text.trim() || !c || c.archived) return;
	const said: Said[] = [...c.said, { who: "me", text: text.trim(), at: Date.now() }];
	const born = !!c.draft;
	set({ convs: patchConv(c.id, { draft: undefined, section: "running", minutes: 0, said }, true), draft: "" }, { sent: born ? c.id : undefined });
	if (born) later(nameAfter, () => name(c.id, nameFor(text)));
	later(born ? nameAfter + 2200 : 2600, () => {
		if (get(c.id)?.section === "running") finish(c.id);
	});
}
export function name(id = scene.open, title?: string) {
	const c = get(id);
	if (!c || c.draft) return;
	const next = title ?? (c.name?.endsWith(", tarkennettu") ? c.name.slice(0, -13) : `${c.name ?? "Keskustelu"}, tarkennettu`);
	set({ convs: patchConv(id, { name: next }) }, { named: [id] });
}
/** The agent's turn ends: the row becomes the person's turn. */
export function finish(id?: string) {
	const c = id ? get(id) : scene.convs.filter((x) => x.section === "running" && !x.archived && !x.draft).at(-1);
	if (!c || c.archived) return;
	const n = c.replies + 1;
	set({ convs: patchConv(c.id, { section: "yours", minutes: 0, replies: n, said: [...c.said, { who: "agent", text: n === 1 ? "Valmis. Tehtäviä on kaksitoista, ja jokaiselle tuli kaksi." : "Valmis. Päivitin luonnoksen.", at: Date.now() }] }, true) });
}
/** Work starts somewhere else: a quiet row begins to run. */
export function wake(id?: string) {
	const c = id ? get(id) : scene.convs.find((x) => x.section === "quiet" && !x.archived && x.id !== scene.open);
	if (c) set({ convs: patchConv(c.id, { section: "running", minutes: 0 }, true) });
}
/** A conversation that someone else started: a schedule, a phone. */
export function arrive() {
	const title = coming[arrivals % coming.length] + (arrivals >= coming.length ? ` ${Math.floor(arrivals / coming.length) + 1}` : "");
	arrivals++;
	const c = conv(title, spaces[arrivals % 4], "running", 0);
	set({ convs: [c, ...scene.convs] });
	return c.id;
}
export function archive(id: string) {
	const c = get(id);
	if (!c || c.archived) return;
	if (c.draft) {
		// An unwritten conversation closes instead.
		const rest = scene.convs.filter((x) => x.id !== id);
		set({ convs: rest, draft: "", open: rest.find((x) => !x.archived)!.id });
		return;
	}
	const convs = patchConv(id, { archived: true });
	if (scene.open === id) {
		scene = { ...scene, convs, notice: id };
		startNew(scene.draft, true);
		changed({ archived: id });
	} else set({ convs, notice: id }, { archived: id });
}
export function restore(id = scene.notice) {
	if (!id || !get(id)?.archived) return;
	set({ convs: patchConv(id, { archived: undefined }), notice: scene.notice === id ? undefined : scene.notice }, { restored: id });
}
export const closeNotice = () => set({ notice: undefined });
export const rename = (id: string, title: string) => set({ convs: patchConv(id, { name: title }) });
