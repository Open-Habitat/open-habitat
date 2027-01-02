// Every time and curve of the four directions, in milliseconds.
export const kinds = {
	P: "Paneeli",
	K: "Kysymykset",
	T: "Pääte",
	V: "Valikko",
	I: "Ikkuna",
	F: "Puhelin",
} as const;
export type Kind = keyof typeof kinds;
/** 0 is today's behaviour. */
export type Way = 0 | 1 | 2 | 3 | 4;
export type Mix = Record<Kind, Way>;
export const order = Object.keys(kinds) as Kind[];
export const ways = [
	{ name: "Nykyinen", idea: "Kaikki vaihtuu kerralla." },
	{ name: "Reunasta", idea: "Jokaisella pinnalla on oma reunansa. Sieltä se tulee ja sinne se menee." },
	{ name: "Avaajasta", idea: "Pinta kasvaa siitä, mistä se avattiin, ja pysyy siinä kiinni." },
	{ name: "Väistyen", idea: "Keskustelu väistyy, ja uusi on jo paikallaan sen takana." },
	{ name: "Pinoon", idea: "Avattu lasketaan päälle. Alla oleva näkyy reunana, josta pääsee takaisin." },
];

/** The survey's arrival, a room that moves as one, and a fall that stops. */
export const out = "cubic-bezier(.22,.7,.25,1)";
export const calm = "cubic-bezier(.4,0,.15,1)";
export const fall = "cubic-bezier(.3,0,.2,1)";
export const away = "cubic-bezier(.4,0,.6,1)";

export type Pace = {
	/** In and out. */
	in: number;
	out: number;
	ease: string;
	back: string;
	/** When the old line breaks give way to the new ones: delay and length. */
	swap: [number, number];
};
const p = (i: number, o: number, ease = out, back = away, swap: [number, number] = [30, 130]): Pace => ({ in: i, out: o, ease, back, swap });
const none = p(0, 0);
export const pace: Record<Kind, Record<Way, Pace>> = {
	P: { 0: none, 1: p(300, 220), 2: p(320, 240), 3: p(360, 300, calm, calm, [100, 130]), 4: p(240, 150, fall) },
	K: { 0: none, 1: p(260, 190), 2: p(260, 190), 3: p(300, 240, calm, calm, [80, 130]), 4: p(220, 140, fall) },
	T: { 0: none, 1: p(260, 190), 2: p(260, 190), 3: p(300, 240, calm, calm), 4: p(220, 140, fall) },
	V: { 0: none, 1: p(110, 70), 2: p(120, 70), 3: p(0, 80), 4: p(110, 70, fall) },
	I: { 0: none, 1: p(220, 150), 2: p(220, 150), 3: p(200, 120, "ease-out", "ease-in"), 4: p(220, 130, fall) },
	F: { 0: none, 1: p(300, 220), 2: p(300, 220), 3: p(320, 260, calm, calm), 4: p(240, 160, fall) },
};
/** An answer: the chosen word settles, then its question leaves. */
export const answer = { settle: 180, stay: 800, leave: 150, close: 220 };

export const same = (w: Way) => Object.fromEntries(order.map((k) => [k, w])) as Mix;
export const recommended: Mix = { P: 1, K: 2, T: 1, V: 2, I: 4, F: 1 };
export const code = (mix: Mix) => order.map((k) => mix[k]).join("-");
export function parse(text: string | null | undefined): Mix | undefined {
	const digits = text?.match(/[0-4]/g);
	return digits?.length === 6 ? (Object.fromEntries(order.map((k, i) => [k, +digits[i]])) as Mix) : undefined;
}
