// Every time and curve of the round, in milliseconds. The curves and the
// arrive/leave/room/travel lengths are the motion survey's.
export type Way = 0 | 1 | 2 | 3 | 4;
export const ways = [
	{ name: "Nykyinen", idea: "Kaikki vaihtuu kerralla." },
	{ name: "Kortti", idea: "Kortti avautuu uudeksi keskusteluksi. Aloitusviesti on luettavana jo odottaessa." },
	{ name: "Taitto", idea: "Vanha sivu taittuu yläreunan viivaksi. Viiva vie takaisin." },
	{ name: "Rivi", idea: "Rivi ja otsikko pysyvät, nimi vaihtuu niiden sisällä." },
	{ name: "Paperi", idea: "Keskustelu rullaa eteenpäin. Vanha on ylempänä samalla paperilla." },
] as const;
export const out = "cubic-bezier(.22,.7,.25,1)";
export const both = "cubic-bezier(.5,0,.2,1)";
export const close = "cubic-bezier(.6,0,.3,1)";
export type Span = readonly [delay: number, ms: number, ease?: string];
export type Act = "press" | "open" | "fail" | "back" | "forward";
/** The moving parts of each direction. A part without a time jumps. */
export const pace: Record<1 | 2 | 3 | 4, Record<Act, Record<string, Span>>> = {
	1: {
		press: { next: [0, 520, out], shade: [0, 360, "ease-out"], card: [0, 180], title: [0, 520, out], words: [140, 300], head: [300, 220] },
		open: { next: [0, 420, out], shade: [0, 420, "ease-out"] },
		fail: { next: [0, 320, close], shade: [0, 320, "ease-out"] },
		back: { next: [0, 400, close], shade: [0, 400, "ease-out"] },
		forward: { next: [0, 480, out], past: [0, 480], shade: [0, 480, "ease-out"] },
	},
	2: {
		press: { next: [0, 420, out], card: [0, 160] },
		open: { next: [0, 640, both], past: [0, 640, both], shade: [0, 640, both], line: [420, 300] },
		fail: { next: [0, 300, close] },
		back: { next: [0, 520, both], past: [0, 520, both], shade: [0, 520, both], line: [0, 160] },
		forward: { next: [0, 560, both], past: [0, 560, both], shade: [0, 560, both], line: [360, 260] },
	},
	3: {
		press: { card: [0, 160], row: [0, 620] },
		open: { pastText: [0, 220, "ease-out"], nextText: [140, 360, out], name: [0, 460, out], card: [0, 220] },
		fail: { row: [0, 400] },
		back: { pastText: [140, 360, out], nextText: [0, 220, "ease-out"], name: [0, 420, out] },
		forward: { pastText: [0, 220, "ease-out"], nextText: [140, 360, out], name: [0, 420, out] },
	},
	4: {
		press: { paper: [0, 160], card: [0, 160], rule: [60, 420, out], write: [200, 38] },
		open: { paper: [0, 820, both], rewrite: [300, 38], erase: [0, 260], words: [380, 360] },
		fail: { paper: [0, 300, close], card: [0, 160] },
		back: { paper: [0, 620, both] },
		forward: { paper: [0, 620, both] },
	},
};
/** The list beside the conversation, the same in directions 1, 2 and 4. */
export const rail = { room: 400, arrive: [130, 360], leave: 260, pause: 140, travel: 620 } as const;
/** A wait longer than this says what is still true. */
export const patience = 4000;
