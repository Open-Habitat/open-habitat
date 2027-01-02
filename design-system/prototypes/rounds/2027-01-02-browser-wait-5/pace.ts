// Every time of a riff is here, in milliseconds from the moment the agent
// starts to wait. The icon, the label and the room for it read one table, and
// the way back is the same table run backwards, so they cannot drift apart.
type Span = readonly [at: number, ms: number];
export type Pace = {
	colour: Span;
	/** The window grows around its middle to make the mark legible. */
	grow: Span;
	/** The line under the title bar closes the room that the dots left. */
	bar: Span;
	/** The right dot leads and the left one follows; so in `drop`. */
	roll: readonly [Span, Span];
	drop: readonly [Span, Span];
	stand: Span;
	/** The button makes room for the second line. */
	room: Span;
	word: Span;
	/** How the word arrives. `swap` is round 4: the whole label fades over. */
	how: "appear" | "fall" | "letters" | "quiet" | "swap";
	/** The places below give way, instead of the button finding the room. */
	push?: true;
	/** The whole way back. */
	back: number;
};
/** From one letter to the next within a beat. */
export const letter = 45;

export const paces: Pace[] = [
	{
		colour: [0, 300],
		grow: [0, 460],
		roll: [
			[80, 420],
			[320, 440],
		],
		drop: [
			[560, 260],
			[820, 260],
		],
		bar: [860, 260],
		stand: [1080, 320],
		room: [1400, 300],
		word: [1540, 320],
		how: "appear",
		back: 640,
	},
	{
		colour: [0, 240],
		grow: [0, 320],
		roll: [
			[40, 320],
			[200, 340],
		],
		drop: [
			[360, 230],
			[540, 230],
		],
		bar: [580, 220],
		stand: [770, 240],
		room: [470, 300],
		word: [540, 320],
		how: "fall",
		push: true,
		back: 480,
	},
	{
		colour: [0, 280],
		grow: [0, 420],
		roll: [
			[60, 480],
			[440, 540],
		],
		drop: [
			[540, 260],
			[980, 260],
		],
		bar: [1020, 260],
		stand: [1240, 300],
		room: [220, 320],
		word: [540, 260],
		how: "letters",
		back: 640,
	},
	{
		colour: [0, 320],
		grow: [380, 640],
		roll: [
			[440, 700],
			[840, 720],
		],
		drop: [
			[1260, 360],
			[1680, 360],
		],
		bar: [1740, 340],
		stand: [2040, 460],
		room: [0, 320],
		word: [60, 300],
		how: "quiet",
		back: 800,
	},
];
/** Round 4's Pudotus as it was, with the 110 ms before it. */
export const before: Pace = {
	colour: [110, 220],
	grow: [110, 200],
	roll: [
		[140, 100],
		[200, 112],
	],
	drop: [
		[240, 105],
		[312, 93],
	],
	bar: [260, 150],
	stand: [405, 125],
	room: [110, 280],
	word: [110, 180],
	how: "swap",
	push: true,
	back: 200,
};
export const paceOf = (s: { v: number; old: boolean }) =>
	s.old ? before : paces[s.v - 1];
export const end = (p: Pace) =>
	Math.max(
		...[p.stand, p.room, p.word, p.colour].map(([at, ms]) => at + ms),
	);
