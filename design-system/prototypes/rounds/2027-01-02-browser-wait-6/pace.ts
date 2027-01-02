// Every time of a riff is here, in milliseconds from the moment the agent
// starts to wait. The icon, the label and the room for it read one table, and
// the way back is a table run backwards, so they cannot drift apart.
type Span = readonly [at: number, ms: number];
/** Strokes from the first key to the last. */
export type Typing = {
	at: number;
	ms: number;
	/** A person's hands: the relative wait before the 2nd, 3rd … stroke. */
	hands?: readonly number[];
};
export type Caret = {
	/** When it appears before the first key. */
	from: number;
	/** After the last stroke: on until, off until, … and then gone for good. */
	blink: readonly number[];
};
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
	/** The typed word, or round 5's word that fades in whole. */
	word: Typing | { fade: Span };
	caret?: Caret;
	/** The name is erased and typed again before the word. */
	name?: { erase: Typing; type: Typing };
	/** The whole way back. */
	back: number;
};
/** A long text takes longer rather than run faster than keys can go. */
const fastest = 45;
/** The moment of each stroke. However many there are, the word takes its time. */
export function strokes(t: Typing, n: number) {
	const gaps = Array.from({ length: Math.max(0, n - 1) }, (_, i) =>
		t.hands ? t.hands[i % t.hands.length] : 1,
	);
	const sum = gaps.reduce((a, b) => a + b, 0) || 1,
		ms = Math.max(t.ms, gaps.length * fastest);
	let at = t.at;
	return [at, ...gaps.map((g) => Math.round((at += (g / sum) * ms)))];
}

// Round 5's Seuraus, which the maintainer chose for the icon and its pace.
const icon = {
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
} satisfies Partial<Pace>;

export const paces: Pace[] = [
	// The mark stands, a caret waits beneath it, the word is typed evenly.
	{
		...icon,
		room: [1000, 300],
		caret: { from: 1300, blink: [120, 240, 400] },
		word: { at: 1420, ms: 400 },
		back: 640,
	},
	// One key after another while the dots fall; the last one as the mark is up.
	{
		...icon,
		room: [220, 300],
		caret: { from: 440, blink: [80] },
		word: { at: 560, ms: 840 },
		back: 640,
	},
	// Hands: a quick start, a thought, and the double letter in one go.
	{
		...icon,
		room: [1060, 300],
		word: { at: 1400, ms: 680, hands: [115, 70, 250, 62, 118, 65] },
		back: 640,
	},
	// The label is edited: the name away, the name and the word anew.
	{
		...icon,
		room: [350, 240],
		caret: { from: 20, blink: [120, 240, 400] },
		name: { erase: { at: 110, ms: 230 }, type: { at: 580, ms: 320 } },
		word: { at: 1050, ms: 380 },
		back: 640,
	},
];
/** Round 5's Seuraus as it was, for comparison. */
export const before: Pace = {
	...icon,
	room: [1400, 300],
	word: { fade: [1540, 320] },
	back: 640,
};
/** The way back from rest asks nothing, so it is the same in every riff that
 * can be: the word is erased evenly, 30 ms a letter, and the name stays. */
export const home = (p: Pace): Pace =>
	"fade" in p.word || p === paces[1]
		? p
		: {
				...icon,
				room: [1060, 300],
				caret: p.caret && { from: 1300, blink: [80] },
				word: { at: 1400, ms: 600 },
				back: p.back,
			};
export const paceOf = (s: { v: number; old: boolean }) =>
	s.old ? before : paces[s.v - 1];
/** When everything stands, for a word of `n` strokes. */
export function end(p: Pace, n = 7) {
	const over = ([at, ms]: Span) => at + ms;
	const word =
		"fade" in p.word
			? over(p.word.fade)
			: strokes(p.word, n).at(-1)! + (p.caret?.blink.at(-1) ?? 0);
	return Math.max(over(p.stand), over(p.room), word);
}
