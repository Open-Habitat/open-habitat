// Renders a source template such as `Näet klo ${at} …` with synthetic values.
// The inventory quotes TypeScript template expressions; they are parsed here
// as data (identifier, `a ?? "x"`, `c ? "x" : "y"`) and never evaluated, so a
// quoted string can only ever print text.

export type Part =
	| { kind: "text"; text: string }
	| { kind: "sub"; text: string; expr: string; open?: boolean };

export type Env = Record<string, string | boolean | undefined>;

/** Synthetic values only: no real account, host, person or time. */
export const SYNTHETIC: Env = {
	service: "Google Drive",
	host: "forge.example.invalid",
	name: "Esimerkkikone",
	route: "ChatGPT-tilaus",
	title: "Asiakaspäivän järjestelyt",
	time: "10.42",
	at: "10.42",
	seconds: "20",
	attempt: "2",
	attempts: "3",
	code: "WDJB-MJHT",
	day: "17.12.",
	dest: "esimerkki-oy/asiakaspaiva",
	gen: "2",
	link: "Asetukset › Tekoäly",
	owner: "esimerkki-oy",
	percent: "80",
	site: "www.example.invalid",
	user: "aino-esimerkki",
	login: "aino-esimerkki",
	when: "17.12. klo 9.00",
	window: "5 tunnin jakso",
	zone: "Europe/Helsinki",
	signIn: true,
	google: true,
	// `why` and `reason` are open text from the service; show them as such.
	why: undefined,
	reason: undefined,
};

/** Values the inventory calls genuinely open: rendered as a marked gap. */
const OPEN: Record<string, string> = {
	why: "palvelun oma syyteksti",
	reason: "palvelun oma syyteksti",
};

function closeOf(s: string, from: number): number {
	let depth = 1;
	let quote = "";
	for (let i = from; i < s.length; i++) {
		const ch = s[i];
		if (quote) {
			if (ch === "\\") i++;
			else if (quote === "`" && ch === "$" && s[i + 1] === "{") {
				const end = closeOf(s, i + 2);
				if (end < 0) return -1;
				i = end;
			} else if (ch === quote) quote = "";
			continue;
		}
		if (ch === '"' || ch === "'" || ch === "`") quote = ch;
		else if (ch === "{") depth++;
		else if (ch === "}" && --depth === 0) return i;
	}
	return -1;
}

/** Index of a top-level operator, outside quotes and braces. */
function topLevel(s: string, op: string): number {
	let quote = "";
	let depth = 0;
	for (let i = 0; i < s.length; i++) {
		const ch = s[i];
		if (quote) {
			if (ch === "\\") i++;
			else if (quote === "`" && ch === "$" && s[i + 1] === "{") {
				const end = closeOf(s, i + 2);
				if (end < 0) return -1;
				i = end;
			} else if (ch === quote) quote = "";
			continue;
		}
		if (ch === '"' || ch === "'" || ch === "`") quote = ch;
		else if (ch === "{" || ch === "(") depth++;
		else if (ch === "}" || ch === ")") depth--;
		else if (depth === 0 && s.startsWith(op, i)) {
			if (op === "?" && (s[i + 1] === "?" || s[i - 1] === "?")) continue;
			return i;
		}
	}
	return -1;
}

function literal(s: string, env: Env, expr: string): Part[] | null {
	const t = s.trim();
	if (t.length < 2) return null;
	const q = t[0];
	if ((q === '"' || q === "'") && t.endsWith(q))
		return [{ kind: "text", text: t.slice(1, -1) }];
	if (q === "`" && t.endsWith("`")) return parse(t.slice(1, -1), env);
	if (/^[A-Za-z_][\w.]*$/.test(t)) return [value(t, env, expr)];
	return null;
}

function value(id: string, env: Env, expr: string): Part {
	const v = env[id];
	if (typeof v === "string" && v) return { kind: "sub", text: v, expr };
	return {
		kind: "sub",
		text: OPEN[id] ?? id,
		expr,
		open: true,
	};
}

function truthy(id: string, env: Env) {
	const v = env[id.trim()];
	return v === true || (typeof v === "string" && v !== "");
}

function expression(e: string, env: Env): Part[] {
	const raw = "${" + e + "}";
	const id = e.trim();
	if (/^[A-Za-z_][\w.]*$/.test(id)) return [value(id, env, raw)];
	const nullish = topLevel(e, "??");
	if (nullish > 0) {
		const left = e.slice(0, nullish).trim();
		if (truthy(left, env)) return [value(left, env, raw)];
		const right = literal(e.slice(nullish + 2), env, raw);
		if (right) return right.map((p) => mark(p, raw));
	}
	const q = topLevel(e, "?");
	if (q > 0) {
		const rest = e.slice(q + 1);
		const c = topLevel(rest, ":");
		if (c > 0) {
			const pick = truthy(e.slice(0, q), env) ? rest.slice(0, c) : rest.slice(c + 1);
			const out = literal(pick, env, raw);
			if (out) return out.map((p) => mark(p, raw));
		}
	}
	return [{ kind: "sub", text: id, expr: raw, open: true }];
}

/** Plain text chosen by a condition is still a substitution of that slot. */
function mark(p: Part, expr: string): Part {
	return p.kind === "text" ? { kind: "sub", text: p.text, expr } : p;
}

export function parse(s: string, env: Env): Part[] {
	const out: Part[] = [];
	let i = 0;
	while (i < s.length) {
		const j = s.indexOf("${", i);
		if (j < 0) break;
		const end = closeOf(s, j + 2);
		if (end < 0) break;
		if (j > i) out.push({ kind: "text", text: s.slice(i, j) });
		out.push(...expression(s.slice(j + 2, end), env));
		i = end + 1;
	}
	if (i < s.length) out.push({ kind: "text", text: s.slice(i) });
	return out;
}

export const plain = (parts: Part[]) => parts.map((p) => p.text).join("");
