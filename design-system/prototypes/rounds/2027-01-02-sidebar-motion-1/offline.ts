// What the host would answer: the page is one file without a network.
let n = 0;
Object.defineProperty(crypto, "randomUUID", { value: () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}` });
Object.defineProperty(window, "BroadcastChannel", { value: undefined });
Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => {}, readText: async () => "" } });
window.fetch = async () => new Response("{}", { status: 404 });
// A sandboxed frame has no storage of its own.
for (const name of ["localStorage", "sessionStorage"] as const) {
	try {
		window[name].getItem("x");
	} catch {
		const kept = new Map<string, string>();
		Object.defineProperty(window, name, {
			value: {
				getItem: (k: string) => kept.get(k) ?? null,
				setItem: (k: string, v: string) => void kept.set(k, String(v)),
				removeItem: (k: string) => void kept.delete(k),
				clear: () => kept.clear(),
				key: (i: number) => [...kept.keys()][i] ?? null,
				get length() {
					return kept.size;
				},
			},
		});
	}
}
