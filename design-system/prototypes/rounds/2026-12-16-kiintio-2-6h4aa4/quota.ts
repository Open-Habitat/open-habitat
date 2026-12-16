// Fictional quota facts for round 2. Numbers, times and prices are made up;
// the shapes follow what each provider can give (NOTES.md).

export type SubId = "claude" | "codex" | "gemini" | "opencode";
export type Win = {
  id: string;
  label: string;
  short: string;
  /** The window inside a sentence. */
  phrase: string;
  pct: number;
  reset: string;
};
/** What carries work past a full window: Claude's extra usage in euros or
 * ChatGPT's credits. */
export type Carry =
  | { unit: "eur"; on: boolean; used: number; limit: number }
  | { unit: "credits"; on: boolean; left: number };
export type Sub = {
  id: SubId;
  name: string;
  /** Where the figure comes from and how old it is, in the product's words. */
  source: string;
  stale?: boolean;
  unknown?: boolean;
  /** The only thing known about a provider without data: its last limit. */
  lastHit?: string;
  windows: Win[];
  scoped?: Win;
  carry?: Carry;
};
export type Model = {
  provider: string;
  id: string;
  name: string;
  short: string;
  sub: SubId;
  scoped?: boolean;
  thinking_levels: string[];
};

export const allModels: Model[] = [
  { provider: "claude-bridge", id: "claude-fable-5", name: "Claude Fable 5", short: "Fable 5", sub: "claude", scoped: true },
  { provider: "claude-bridge", id: "claude-sonnet-5", name: "Claude Sonnet 5", short: "Sonnet 5", sub: "claude" },
  { provider: "openai-codex", id: "gpt-6-astra", name: "GPT-6 Astra", short: "Astra", sub: "codex" },
  { provider: "google-ai-ultra", id: "gemini-3-pro", name: "Gemini 3 Pro", short: "Gemini 3 Pro", sub: "gemini" },
  { provider: "opencode-go", id: "kimi-k3", name: "Kimi K3 (OpenCode Go)", short: "Kimi K3", sub: "opencode" },
].map((m) => ({ ...m, thinking_levels: ["off", "low", "medium", "high"] }));

export const order: SubId[] = ["claude", "codex", "gemini", "opencode"];
export const connections = [
  ["1", "Yksi tilaus", ["claude"]],
  ["3", "Kolme", ["claude", "codex", "gemini"]],
  ["4", "Neljä", ["claude", "codex", "gemini", "opencode"]],
] as const;
export type ConnId = (typeof connections)[number][0];

export const scenarios = [
  ["plenty", "Runsaasti"],
  ["fable", "Fable lähes täynnä"],
  ["five", "Claude täynnä"],
  ["codex", "ChatGPT krediiteillä"],
  ["stale", "Vanha tieto"],
  ["extra", "Lisäkäyttö"],
] as const;
export type ScenarioId = (typeof scenarios)[number][0];

const W = (id: string, label: string, short: string, phrase: string) => (pct: number, reset: string): Win => ({ id, label, short, phrase, pct, reset });
const five = W("five_hour", "5 tunnin jakso", "5 h", "5 tunnin jakso");
const week = W("weekly_all", "Viikko · kaikki mallit", "viikko", "kaikkien mallien viikkoraja");
const fable = W("weekly_scoped", "Viikko · Fable", "Fable-viikko", "Fable-mallien viikkoraja");
const primary = W("primary", "5 tunnin jakso", "5 h", "5 tunnin jakso");
const secondary = W("secondary", "Viikko", "viikko", "viikkoraja");
const month = W("month", "Kuukausi", "kuukausi", "kuukausiraja");
const FIVE_RESET = "tänään klo 14.20";
const WEEK_RESET = "ma 21.12. klo 7.00";

export function scenario(id: ScenarioId): { subs: Record<SubId, Sub>; hit: boolean } {
  const off: Carry = { unit: "eur", on: false, used: 0, limit: 50 };
  const claude = (f: number, w: number, s: number, carry = off, source = "Päivitetty klo 11.55", stale = false): Sub => ({
    id: "claude",
    name: "Claude",
    source,
    stale,
    windows: [five(f, FIVE_RESET), week(w, WEEK_RESET)],
    scoped: fable(s, WEEK_RESET),
    carry,
  });
  const codex = (p: number, s: number, credits: Carry = { unit: "credits", on: true, left: 180 }): Sub => ({
    id: "codex",
    name: "ChatGPT",
    source: "Päivitetty klo 11.50",
    windows: [primary(p, "tänään klo 15.40"), secondary(s, "la 19.12. klo 9.10")],
    carry: credits,
  });
  const base: Record<SubId, Sub> = {
    claude: claude(12, 23, 18),
    codex: codex(8, 31),
    gemini: {
      id: "gemini",
      name: "Google AI Ultra",
      source: "Google ei kerro käyttöä etukäteen",
      unknown: true,
      lastHit: "Raja tuli viimeksi vastaan ma 14.12. ja aukesi 4 tunnissa.",
      windows: [],
    },
    opencode: {
      id: "opencode",
      name: "OpenCode Go",
      source: "Päivitetty klo 11.40",
      windows: [primary(22, "tänään klo 13.05"), secondary(47, "to 17.12. klo 0.00"), month(64, "1.1.2027")],
    },
  };
  const at = (patch: Partial<Record<SubId, Sub>>, hit = false) => ({ subs: { ...base, ...patch }, hit });
  switch (id) {
    case "plenty":
      return at({});
    case "fable":
      return at({ claude: claude(30, 40, 85), codex: codex(20, 62) });
    case "five":
      return at({ claude: claude(100, 52, 61) }, true);
    case "codex":
      return at({ codex: codex(41, 100, { unit: "credits", on: true, left: 35 }) });
    case "stale":
      return at({ claude: claude(12, 23, 18, off, "Tieto klo 8.50 · 3 t sitten", true) });
    case "extra":
      return at({ claude: claude(100, 52, 61, { unit: "eur", on: true, used: 12.4, limit: 50 }) });
  }
}

export const euros = (n: number) => `${n.toFixed(2).replace(".", ",").replace(/,00$/, "")} €`;
export const allWins = (sub: Sub) => [...sub.windows, ...(sub.scoped ? [sub.scoped] : [])];
export const winsFor = (m: Model, sub: Sub) => [...sub.windows, ...(m.scoped && sub.scoped ? [sub.scoped] : [])];
const carries = (c?: Carry) => !!c?.on && (c.unit === "credits" ? c.left > 0 : c.used < c.limit);
export const carryLeft = (c: Carry) => (c.unit === "credits" ? `${c.left} krediittiä` : euros(c.limit - c.used));

export type Standing =
  | { kind: "unknown" }
  | { kind: "ok" | "near"; pct: number; win: Win; stale?: boolean }
  | { kind: "full"; win: Win }
  | { kind: "carry"; win: Win; left: string };

function judge(sub: Sub, wins: Win[]): Standing {
  if (sub.unknown || !wins.length) return { kind: "unknown" };
  const full = wins.find((w) => w.pct >= 100);
  if (full) return carries(sub.carry) ? { kind: "carry", win: full, left: carryLeft(sub.carry!) } : { kind: "full", win: full };
  const win = wins.reduce((a, b) => (b.pct > a.pct ? b : a));
  return { kind: win.pct >= 80 ? "near" : "ok", pct: win.pct, win, stale: sub.stale };
}
/** The window that decides whether this model can work now. */
export const standing = (m: Model, subs: Record<SubId, Sub>) => judge(subs[m.sub], winsFor(m, subs[m.sub]));
/** The subscription's tightest window, whichever model it binds. */
export const subStanding = (sub: Sub) => judge(sub, allWins(sub));

const rank = (s: Standing) =>
  s.kind === "full" ? 300 : s.kind === "carry" ? 200 : s.kind === "unknown" ? -1 : s.pct;
/** The first glance: which connected subscription is closest to a limit. */
export function closest(subs: Sub[]) {
  const known = subs.map((sub) => ({ sub, s: subStanding(sub) })).filter((x) => x.s.kind !== "unknown");
  if (!known.length) return undefined;
  return known.reduce((a, b) => (rank(b.s) > rank(a.s) ? b : a));
}
export const tone = (s: Standing) =>
  s.kind === "full" ? "full" : s.kind === "near" || s.kind === "carry" ? "near" : s.kind === "unknown" ? "unknown" : "ok";

export function carryLine(sub: Sub) {
  const c = sub.carry;
  if (!c) return undefined;
  if (c.unit === "credits")
    return c.left > 0
      ? `Krediittejä ${c.left} jäljellä. Kun jakso täyttyy, ChatGPT jatkaa krediiteillä.`
      : "Krediitit ovat lopussa. Kun jakso täyttyy, työ odottaa sen uusiutumista.";
  if (!c.on) return "Lisäkäyttö ei ole päällä. Kun jakso täyttyy, työ odottaa sen uusiutumista.";
  if (c.used >= c.limit) return `Lisäkäyttö on käytetty tältä kuulta: ${euros(c.used)} / ${euros(c.limit)}.`;
  return `Lisäkäyttö päällä: ${euros(c.used)} / ${euros(c.limit)} käytetty tässä kuussa. Kun jakso täyttyy, työ jatkuu ja Anthropic laskuttaa sen.`;
}
