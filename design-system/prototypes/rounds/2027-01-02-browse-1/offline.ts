// The page has no server and no storage of its own. Production components ask
// this small stand-in, which answers from data.ts. The day is always the same
// Tuesday, 5 January 2027, so last week crosses the year and the
// Tuesday in it is the last one.
const Real = Date;
const shift = new Real("2027-01-05T09:40:00").getTime() - Real.now();
class Day extends Real {
	constructor(...a: unknown[]) {
		// biome-ignore lint/suspicious/noExplicitAny: every Date signature.
		super(...((a.length ? a : [Real.now() + shift]) as [any]));
	}
	static now() {
		return Real.now() + shift;
	}
}
globalThis.Date = Day as DateConstructor;

if (!crypto.randomUUID)
	Object.defineProperty(crypto, "randomUUID", {
		value: () => "00000000-0000-4000-8000-000000000001",
	});
Object.defineProperty(window, "BroadcastChannel", { value: undefined });
Object.defineProperty(navigator, "clipboard", {
	value: { writeText: async () => {}, readText: async () => "" },
});
for (const name of ["sessionStorage", "localStorage"]) {
	const kept = new Map<string, string>();
	Object.defineProperty(window, name, {
		value: {
			get length() {
				return kept.size;
			},
			key: (i: number) => [...kept.keys()][i] ?? null,
			getItem: (k: string) => kept.get(k) ?? null,
			setItem: (k: string, v: string) => void kept.set(k, String(v)),
			removeItem: (k: string) => void kept.delete(k),
			clear: () => kept.clear(),
		},
	});
}

type Answer = (url: URL) => unknown;
const answers: [RegExp, Answer][] = [];
export const answer = (path: RegExp, give: Answer) =>
	void answers.push([path, give]);
window.fetch = async (input) => {
	const url = new URL(String(input), "http://x.test");
	const hit = answers.find(([path]) => path.test(url.pathname));
	return new Response(
		JSON.stringify(hit ? hit[1](url) : { error: "not_in_prototype" }),
		{
			status: hit ? 200 : 404,
			headers: { "Content-Type": "application/json" },
		},
	);
};
