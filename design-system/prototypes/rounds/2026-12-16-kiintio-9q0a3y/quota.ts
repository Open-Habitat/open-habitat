// Fictional quota facts for the round. Numbers, times and prices are made up;
// the shapes follow what each provider can actually give (NOTES.md).

export type SubId = "claude" | "codex" | "gemini";
export type Win = {
  id: "five_hour" | "weekly_all" | "weekly_scoped";
  label: string;
  short: string;
  /** The window inside a sentence. */
  phrase: string;
  pct: number;
  reset: string;
};
export type Extra = { on: boolean; used: number; limit: number };
export type Sub = {
  id: SubId;
  name: string;
  /** Where the figure comes from and how old it is, in the product's words. */
  source: string;
  stale?: boolean;
  unknown?: boolean;
  windows: Win[];
  scoped?: Win;
  extra?: Extra;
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

export const models: Model[] = [
  { provider: "claude-bridge", id: "claude-fable-5", name: "Claude Fable 5", short: "Fable 5", sub: "claude", scoped: true },
  { provider: "claude-bridge", id: "claude-sonnet-5", name: "Claude Sonnet 5", short: "Sonnet 5", sub: "claude" },
  { provider: "openai-codex", id: "gpt-6-astra", name: "GPT-6 Astra", short: "Astra", sub: "codex" },
  { provider: "google-ai-ultra", id: "gemini-3-pro", name: "Gemini 3 Pro", short: "Gemini 3 Pro", sub: "gemini" },
].map((m) => ({ ...m, thinking_levels: ["off", "low", "medium", "high"] }));

export const scenarios = [
  ["plenty", "Runsaasti"],
  ["fable", "Fable lähes täynnä"],
  ["five", "5 h täynnä"],
  ["stale", "Vanha tieto"],
  ["unknown", "Ei tietoa"],
  ["extra-on", "Lisäkäyttö"],
  ["extra-out", "Lisäkäyttö loppu"],
] as const;
export type ScenarioId = (typeof scenarios)[number][0];

const W = (id: Win["id"], pct: number, reset: string): Win => ({
  id,
  pct,
  reset,
  label:
    id === "five_hour"
      ? "5 tunnin jakso"
      : id === "weekly_all"
        ? "Viikko · kaikki mallit"
        : "Viikko · Fable",
  short: id === "five_hour" ? "5 h" : id === "weekly_all" ? "viikko" : "Fable-viikko",
  phrase: id === "five_hour" ? "5 tunnin jakso" : id === "weekly_all" ? "kaikkien mallien viikkoraja" : "Fable-mallien viikkoraja",
});
const FIVE_RESET = "tänään klo 14.20";
const WEEK_RESET = "ma 21.12. klo 7.00";

export function scenario(id: ScenarioId): {
  subs: Record<SubId, Sub>;
  hit: boolean;
  model: Model["id"];
} {
  const claude = (five: number, week: number, fable: number, extra: Extra, source = "Päivitetty klo 11.55", stale = false): Sub => ({
    id: "claude",
    name: "Claude-tilaus",
    source,
    stale,
    windows: [W("five_hour", five, FIVE_RESET), W("weekly_all", week, WEEK_RESET)],
    scoped: W("weekly_scoped", fable, WEEK_RESET),
    extra,
  });
  const off: Extra = { on: false, used: 0, limit: 50 };
  const subs = {
    claude: claude(12, 23, 18, off),
    codex: {
      id: "codex",
      name: "ChatGPT-tilaus",
      source: "Viimeisimmästä vastauksesta klo 9.20",
      windows: [W("five_hour", 8, "tänään klo 15.40"), W("weekly_all", 31, "la 19.12. klo 9.10")],
    } as Sub,
    gemini: {
      id: "gemini",
      name: "Google AI Ultra",
      source: "Google ei kerro käyttöä etukäteen",
      unknown: true,
      windows: [],
    } as Sub,
  };
  const at = (c: Sub, hit = false, model = "claude-fable-5") => ({ subs: { ...subs, claude: c }, hit, model });
  switch (id) {
    case "plenty":
      return at(subs.claude);
    case "fable":
      return at(claude(30, 40, 85, off));
    case "five":
      return at(claude(100, 52, 61, off), true);
    case "stale":
      return at(claude(12, 23, 18, off, "Tieto klo 8.50 · 3 t sitten", true));
    case "unknown":
      return at(subs.claude, false, "gemini-3-pro");
    case "extra-on":
      return at(claude(100, 52, 61, { on: true, used: 12.4, limit: 50 }));
    case "extra-out":
      return at(claude(100, 52, 61, { on: true, used: 50, limit: 50 }), true);
  }
}

export type Standing =
  | { kind: "unknown" }
  | { kind: "ok" | "near"; pct: number; win: Win; stale?: boolean }
  | { kind: "full"; win: Win }
  | { kind: "extra"; win: Win; left: number };

/** The window that decides whether the model can work now. */
export function standing(m: Model, subs: Record<SubId, Sub>): Standing {
  const sub = subs[m.sub];
  if (sub.unknown) return { kind: "unknown" };
  const wins = [...sub.windows, ...(m.scoped && sub.scoped ? [sub.scoped] : [])];
  const full = wins.find((w) => w.pct >= 100);
  if (full) {
    const ex = sub.extra;
    if (ex?.on && ex.used < ex.limit) return { kind: "extra", win: full, left: ex.limit - ex.used };
    return { kind: "full", win: full };
  }
  const win = wins.reduce((a, b) => (b.pct > a.pct ? b : a));
  return { kind: win.pct >= 80 ? "near" : "ok", pct: win.pct, win, stale: sub.stale };
}

export const euros = (n: number) => `${n.toFixed(2).replace(".", ",").replace(/,00$/, "")} €`;
export const winsFor = (m: Model, sub: Sub) => [...sub.windows, ...(m.scoped && sub.scoped ? [sub.scoped] : [])];
export function extraLine(ex?: Extra) {
  if (!ex) return undefined;
  if (!ex.on) return "Lisäkäyttö ei ole päällä. Kun jakso täyttyy, työ odottaa sen uusiutumista.";
  if (ex.used >= ex.limit) return `Lisäkäyttö on käytetty tältä kuulta: ${euros(ex.used)} / ${euros(ex.limit)}.`;
  return `Lisäkäyttö päällä: ${euros(ex.used)} / ${euros(ex.limit)} käytetty tässä kuussa. Kun jakso täyttyy, työ jatkuu ja Anthropic laskuttaa sen.`;
}
