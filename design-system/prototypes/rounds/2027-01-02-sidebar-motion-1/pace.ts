// Every time and curve of the round, in milliseconds.
export type Moment = 1 | 2 | 14;
/** 0 is today's behaviour, 4 the handoff round's "same row": both only to compare. */
export type Way = 0 | 1 | 2 | 3 | 4;
export type Mix = Record<Moment, Way>;
export const order = [1, 2, 14] as const;
export const moments: Record<Moment, string> = { 1: "Uusi rivi", 2: "Arkistointi", 14: "Ensiviesti" };
export const ways = [
	{ name: "Nykyinen", idea: "Lista vaihtuu kerralla." },
	{ name: "Nosto", idea: "Pois lähtevä nostetaan pöydältä, palaava lasketaan omalle paikalleen." },
	{ name: "Paikka", idea: "Lista avaa ensin paikan. Rivi laskeutuu siihen." },
	{ name: "Rivillään", idea: "Muutos pysyy rivillään. Lista asettuu, kun käsi on lähtenyt." },
	{ name: "Sama rivi", idea: "Jatkumon kierroksesta: rivi liukuu ja nimi vaihtuu sen sisällä." },
] as const;
export const out = "cubic-bezier(.22,.7,.25,1)";
export const fall = "cubic-bezier(.45,0,.35,1)";

type Span = readonly [delay: number, ms: number];
/** The chosen direction of the message round; the same in every riff. */
export const message = { send: [130, 340] as Span, strip: [270, 280] as Span, field: 220 };

/** The list makes room or closes, and its curve. */
export const room: Record<Way, readonly [number, string]> = {
	0: [0, out],
	1: [220, out],
	2: [240, out],
	3: [220, out],
	4: [400, out],
};
/** How long the list stands still after the hand's last move in it. */
export const patience: Record<Way, { mouse: number; touch: number; keys: number }> = {
	0: { mouse: 0, touch: 0, keys: 0 },
	1: { mouse: 600, touch: 600, keys: 170 },
	2: { mouse: 1400, touch: 1400, keys: 400 },
	// The mouse has to leave the list.
	3: { mouse: Number.POSITIVE_INFINITY, touch: 2500, keys: 2500 },
	4: { mouse: 140, touch: 140, keys: 140 },
};
export const pace = {
	/** The list waits for a row that is picked up to change its section. */
	clear: 110,
	1: {
		arrive: [130, 340] as Span,
		lift: 170,
		back: [40, 300] as Span,
		backNew: [60, 320] as Span,
		move: [190, 320] as Span,
		first: [130, 340] as Span,
		name: { off: 120, on: [60, 260] as Span },
	},
	2: {
		place: 180,
		arrive: [280, 320] as Span,
		lift: 150,
		back: [0, 320] as Span,
		backNew: [240, 320] as Span,
		move: [380, 320] as Span,
		first: [430, 320] as Span,
		name: { key: 38, most: 900 },
	},
	3: {
		arrive: [130, 340] as Span,
		dim: 160,
		undo: [60, 220] as Span,
		lift: 150,
		back: [0, 200] as Span,
		backNew: [60, 320] as Span,
		move: [190, 320] as Span,
		first: [0, 300] as Span,
		name: { key: 30, most: 750 },
	},
	4: {
		arrive: [130, 360] as Span,
		leave: 260,
		back: [0, 300] as Span,
		backNew: [130, 360] as Span,
		move: 620,
		first: [130, 360] as Span,
		name: 460,
	},
} as const;
export const swipe = { from: 10, done: 88, fling: 0.5, back: 180 };

/** The maker's own pick for 1, 2 and 14. */
export const recommended: Mix = { 1: 1, 2: 3, 14: 2 };
export const same = (w: Way): Mix => ({ 1: w, 2: w, 14: w });
export const code = (m: Mix) => order.map((k) => m[k]).join("-");
export function parse(text: string | null | undefined): Mix | undefined {
	const d = text?.replace(/\D/g, "");
	if (!d || !/^[0-4]{3}$/.test(d)) return;
	return Object.fromEntries(order.map((k, i) => [k, +d[i]])) as Mix;
}
