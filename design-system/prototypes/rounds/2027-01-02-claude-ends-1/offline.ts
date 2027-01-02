// The page has no server. Production components ask this small stand-in, which
// knows one person's Claude sign-in and schedules and nothing else.
import { scheduleList } from "./model";

if (!crypto.randomUUID)
	Object.defineProperty(crypto, "randomUUID", {
		value: () => "00000000-0000-4000-8000-000000000001",
	});
Object.defineProperty(window, "BroadcastChannel", { value: undefined });
Object.defineProperty(navigator, "clipboard", {
	value: { writeText: async () => {}, readText: async () => "" },
});
// A sandboxed view has no storage of its own.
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

export const CODE = "esimerkki-koodi-2027";
const attempt_id = "20270310T090000.000000000";
type State = "completed" | "ended" | "pending" | "code" | "checking";
let base: "completed" | "ended" = "completed";
let state: State = "completed";
let since = 0;
export function resetServer(ended: boolean) {
	base = ended ? "ended" : "completed";
	state = base;
}
function login() {
	// Claude Code takes a moment to give its link and to check the code.
	if (state === "pending" && performance.now() - since > 300) state = "code";
	if (state === "checking" && performance.now() - since > 300)
		state = base = "completed";
	if (state === "ended")
		return { schema_version: 1, state: "missing", reason: "login_ended" };
	if (state === "code")
		return {
			schema_version: 1,
			state: "code",
			attempt_id,
			verification_uri:
				"https://claude.ai/oauth/authorize?esimerkki_kirjautuminen",
		};
	if (state === "completed")
		return { schema_version: 1, state: "completed", attempt_id };
	return { schema_version: 1, state: "pending", attempt_id };
}
const reply = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { "Content-Type": "application/json" },
	});
window.fetch = async (input, init) => {
	const url = String(input);
	const method = init?.method ?? "GET";
	if (url === "/api/v1/pi/claude-login") {
		if (method === "POST") state = "pending";
		if (method === "PUT") state = "checking";
		if (method === "DELETE") state = base;
		if (method !== "GET") since = performance.now();
		return reply(login());
	}
	if (url === "/api/v1/schedules")
		return reply({ schema_version: 1, ...scheduleList });
	return reply({ error: "not_in_prototype" }, 404);
};
// Habitat's view may not submit forms, and the browser then never tells the
// form about it. The production form still gets its event, as in the product.
document.addEventListener(
	"click",
	(e) => {
		const button =
			e.target instanceof Element
				? e.target.closest<HTMLButtonElement>("button[type=submit]")
				: null;
		if (!button?.form || button.disabled) return;
		e.preventDefault();
		button.form.dispatchEvent(
			new Event("submit", { bubbles: true, cancelable: true }),
		);
	},
	true,
);
