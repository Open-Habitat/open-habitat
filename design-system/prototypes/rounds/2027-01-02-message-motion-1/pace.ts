// Every time and curve of the four directions, in milliseconds.
export type Moment = 3 | 4 | 5 | 6 | 7;
/** 0 is today's behaviour. */
export type Way = 0 | 1 | 2 | 3 | 4;
export type Mix = Record<Moment, Way>;
export const moments: Record<Moment, string> = {
	3: "Lähetys",
	4: "Pysäytä",
	5: "Liite",
	6: "Kortti",
	7: "Valmis",
};
export const ways = [
	{ name: "Nykyinen", idea: "Kaikki vaihtuu kerralla." },
	{ name: "Kentästä", idea: "Kenttä on kaiken lähde: se irtoaa viestiksi, synnyttää muut ja saa valmiin takaisin." },
	{ name: "Laskeutuu", idea: "Asiat lasketaan pöydälle: lyhyt pudotus, selvä kosketus, ei matkaa." },
	{ name: "Kirjoittuu", idea: "Tila kirjoitetaan kohdistimella; rivi siirtyy kuin paperi koneessa." },
	{ name: "Paikallaan", idea: "Vain hyppy tasoittuu. Uusi häivähtää paikalleen ja katse pysyy tekstissä." },
];
/** Survey's arrival, and a fall that stops at the table. */
export const out = "cubic-bezier(.22,.7,.25,1)";
export const fall = "cubic-bezier(.45,0,.35,1)";
export const both = "cubic-bezier(.5,0,.2,1)";

/** How long the conversation takes to make room, and its curve. */
export const room: Record<Way, [number, string]> = {
	0: [0, out],
	1: [440, out],
	2: [220, out],
	3: [130, "steps(4)"],
	4: [200, out],
};
export const pace = {
	1: {
		send: 440, field: 260, head: [300, 160], strip: [180, 300],
		stop: 380, stopBack: 260, mode: [170, 220],
		chip: 440, chipBack: 300,
		card: 440, mark: [240, 260],
		light: 520, ring: [430, 620], row: [120, 220], label: 240, tick: [200, 300],
	},
	2: {
		send: [130, 340], field: 120, strip: [270, 280],
		stop: 280, stopBack: 160, mode: [160, 240],
		chip: [40, 300], chipBack: 150, dip: 120,
		card: [60, 400], mark: [300, 240],
		away: 120, row: [60, 260], label: 120, tick: [120, 320],
	},
	3: {
		send: [150, 90, 9, 360], field: 110, strip: [260, 180],
		stop: 330, stopBack: 200,
		chip: [50, 240], chipBack: 140,
		card: [60, 260], facts: [360, 160], mark: 540,
		erase: 150, row: [170, 240], label: [300, 260], tick: [580, 180],
	},
	4: {
		send: [110, 140], strip: [150, 140],
		stop: 120, stopBack: 100, mode: [110, 120],
		chip: 140, chipBack: 100,
		card: 180,
		ready: 160,
	},
} as const;
/** The maker's own pick, one way for each moment from 3 to 7. */
export const recommended: Mix = { 3: 1, 4: 1, 5: 2, 6: 2, 7: 3 };
export const same = (w: Way): Mix => ({ 3: w, 4: w, 5: w, 6: w, 7: w });
export const code = (m: Mix) => [3, 4, 5, 6, 7].map((k) => m[k as Moment]).join("-");
export function parse(text: string | null | undefined): Mix | undefined {
	const d = text?.replace(/\D/g, "");
	if (!d || !/^[0-4]{5}$/.test(d)) return;
	return Object.fromEntries([3, 4, 5, 6, 7].map((k, i) => [k, +d[i]])) as Mix;
}
