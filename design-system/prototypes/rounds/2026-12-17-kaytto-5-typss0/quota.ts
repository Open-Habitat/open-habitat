// Fictional usage facts (round 4's, unchanged: copied from round 3, with a signed-out
// subscription). Numbers, times, euros and dollars are
// made up; the shapes follow what each route can give (NOTES.md). "Now" is
// Thursday 17.12. at 12.00, so every window knows how much of it has passed.

export type SrcId = "claude" | "codex" | "gemini" | "opencode" | "anthropic-key" | "openrouter-key";
export type Win = {
  id: string;
  /** Row label on a card. */
  label: string;
  /** The window as the subject of a sentence: "Fablen viikkokiintiöstä". */
  of: string;
  /** Short name in a verdict. */
  short: string;
  pct: number;
  reset: string;
  /** Hours until reset, and the window's length in hours. */
  left: number;
  len: number;
  /** Binds only these models (Claude's per-model weekly window). */
  only?: string[];
};
export type Carry =
  | { unit: "eur"; on: boolean; used: number; limit: number }
  | { unit: "credits"; on: boolean; left: number };
export type Spend = {
  /** Who counted it: the provider's own figure or Habitat's sum of its own conversations. */
  basis: "provider" | "habitat";
  used: string;
  limit?: string;
  pct?: number;
  period: string;
};
export type Src = {
  id: SrcId;
  kind: "sub" | "key";
  name: string;
  plan: string;
  /** Where the figure comes from, in words a person can check. */
  route: string;
  fetched?: string;
  stale?: boolean;
  unknown?: boolean;
  /** The sign-in has expired: Habitat cannot ask, and agents cannot use it. */
  signedOut?: boolean;
  /** What is not known, said plainly. */
  gap?: string;
  lastHit?: string;
  windows: Win[];
  carry?: Carry;
  spend?: Spend;
};
export type Model = { id: string; name: string; short: string; src: SrcId; dflt?: boolean };

export const models: Model[] = [
  { id: "claude-fable-5", name: "Claude Fable 5", short: "Fable 5", src: "claude", dflt: true },
  { id: "claude-sonnet-5", name: "Claude Sonnet 5", short: "Sonnet 5", src: "claude" },
  { id: "gpt-6-astra", name: "GPT-6 Astra", short: "Astra", src: "codex" },
  { id: "gemini-3-pro", name: "Gemini 3 Pro", short: "Gemini 3 Pro", src: "gemini" },
  { id: "kimi-k3", name: "Kimi K3", short: "Kimi K3", src: "opencode" },
  { id: "claude-haiku-5", name: "Claude Haiku 5", short: "Haiku 5", src: "anthropic-key" },
  { id: "deepseek-v4", name: "DeepSeek V4", short: "DeepSeek V4", src: "openrouter-key" },
];

export const order: SrcId[] = ["claude", "codex", "gemini", "opencode", "anthropic-key", "openrouter-key"];
export const connections = [
  ["all", "Kaikki liitetyt", order],
  ["claude", "Vain Claude", ["claude"]],
] as const;
export type ConnId = (typeof connections)[number][0];

export const scenarios = [
  ["plenty", "Tilaa on"],
  ["fable", "Lähellä rajaa"],
  ["five", "Täynnä"],
  ["extra", "Lisäkäyttö kantaa"],
  ["stale", "Vanha tieto"],
  ["signedout", "Kirjautunut ulos"],
] as const;
export type ScenarioId = (typeof scenarios)[number][0];

const NOW = new Date(2026, 11, 17, 12, 0);
const DAYS = ["su", "ma", "ti", "ke", "to", "pe", "la"];
/** A moment some hours from now, in the product's words. */
export function at(hours: number, clock = true) {
  const d = new Date(NOW.getTime() + Math.round((hours * 60) / 10) * 10 * 60000);
  const time = `klo ${d.getHours()}.${String(d.getMinutes()).padStart(2, "0")}`;
  const today = d.getDate() === NOW.getDate();
  const tomorrow = d.getDate() === NOW.getDate() + 1;
  const day = today ? "tänään" : tomorrow ? "huomenna" : `${DAYS[d.getDay()]} ${d.getDate()}.${d.getMonth() + 1}.`;
  return clock ? `${day} ${time}` : day;
}

const W = (id: string, label: string, of: string, short: string, len: number, only?: string[]) =>
  (pct: number, left: number): Win => ({ id, label, of, short, pct, left, len, reset: at(left), only });
const five = W("five_hour", "5 tunnin jakso", "5 tunnin jaksosta", "5 h", 5);
const week = W("weekly_all", "Viikko, kaikki mallit", "viikkokiintiöstä", "viikko", 168);
const fable = W("weekly_fable", "Viikko, Fable", "Fablen viikkokiintiöstä", "Fable-viikko", 168, ["claude-fable-5"]);
const cfive = W("primary", "5 tunnin jakso", "5 tunnin jaksosta", "5 h", 5);
const cweek = W("secondary", "Viikko", "viikkokiintiöstä", "viikko", 168);
const gmonth = W("month", "Kuukausi", "kuukausikiintiöstä", "kuukausi", 744);

export function scenario(id: ScenarioId): { srcs: Record<SrcId, Src>; hit: boolean } {
  const off: Carry = { unit: "eur", on: false, used: 0, limit: 50 };
  const claude = (f: number, w: number, s: number, carry: Carry = off, fetched = "klo 11.55", stale = false): Src => ({
    id: "claude",
    kind: "sub",
    name: "Claude",
    plan: "Max-tilaus",
    route: "Claude Agent SDK:n käyttöraportti (sama kuin Claude Coden /usage)",
    fetched,
    stale,
    windows: [five(f, 2.33), week(w, 91), fable(s, 91)],
    carry,
  });
  const base: Record<SrcId, Src> = {
    claude: claude(12, 22, 30),
    codex: {
      id: "codex",
      kind: "sub",
      name: "ChatGPT",
      plan: "Pro-tilaus (Codex)",
      route: "Codexin app-server, account/rateLimits/read",
      fetched: "klo 11.50",
      windows: [cfive(8, 3.67), cweek(31, 45.2)],
      carry: { unit: "credits", on: true, left: 180 },
    },
    gemini: {
      id: "gemini",
      kind: "sub",
      name: "Google AI Ultra",
      plan: "Tilaus",
      route: "Ei reittiä: Google ei kerro kuluttajatilauksen käyttöä ulkopuolisille",
      unknown: true,
      gap: "Google kertoo rajasta vasta, kun se tulee vastaan. Silloin Habitat näyttää keskustelussa, milloin raja aukeaa.",
      lastHit: "Raja tuli viimeksi vastaan ma 14.12. ja aukesi 4 tunnissa.",
      windows: [],
    },
    opencode: {
      id: "opencode",
      kind: "sub",
      name: "OpenCode Go",
      plan: "Tilaus",
      route: "OpenCode Go -rajapinta, /inference/go/v1/usage",
      fetched: "klo 11.40",
      windows: [cfive(22, 1.08), W("weekly", "Viikko", "viikkokiintiöstä", "viikko", 168)(47, 84), gmonth(64, 348)],
    },
    "anthropic-key": {
      id: "anthropic-key",
      kind: "key",
      name: "Anthropic",
      plan: "API-avain",
      route: "Habitatin omat keskustelut: agentin kirjaamat tokenit ja hinnat",
      fetched: "klo 12.00",
      gap: "Anthropic ei kerro tavallisen avaimen kulutusta. Luku kattaa vain Habitatissa käydyt keskustelut, ei avaimen muuta käyttöä, eikä avaimen rajaa tiedetä.",
      windows: [],
      spend: { basis: "habitat", used: "18,40 €", period: "joulukuussa" },
    },
    "openrouter-key": {
      id: "openrouter-key",
      kind: "key",
      name: "OpenRouter",
      plan: "API-avain",
      route: "OpenRouterin avainrajapinta, /api/v1/key",
      fetched: "klo 11.58",
      windows: [],
      spend: { basis: "provider", used: "7,20 $", limit: "20 $", pct: 36, period: "avaimen rajasta" },
    },
  };
  const with_ = (patch: Partial<Record<SrcId, Src>>, hit = false) => ({ srcs: { ...base, ...patch }, hit });
  switch (id) {
    case "plenty":
      return with_({});
    case "fable":
      return with_({ claude: claude(34, 52, 85) });
    case "five":
      return with_({ claude: claude(100, 58, 61) }, true);
    case "extra":
      return with_({ claude: claude(100, 58, 61, { unit: "eur", on: true, used: 12.4, limit: 50 }) });
    case "stale":
      return with_({ claude: claude(12, 22, 30, off, "klo 8.50", true) });
    case "signedout":
      return with_({
        codex: {
          ...base.codex,
          signedOut: true,
          windows: [],
          fetched: undefined,
          gap: "Kirjautuminen ChatGPT:hen on vanhentunut. Habitat ei voi kysyä käyttöä, eivätkä agentit voi käyttää tilausta ennen uutta kirjautumista.",
        },
      });
  }
}

export const euros = (n: number) => `${n.toFixed(2).replace(".", ",").replace(/,00$/, "")} €`;
export const winsFor = (m: Model, s: Src) => s.windows.filter((w) => !w.only || w.only.includes(m.id));
const carries = (c?: Carry) => !!c?.on && (c.unit === "credits" ? c.left > 0 : c.used < c.limit);
export const carryLeft = (c: Carry) => (c.unit === "credits" ? `${c.left} krediittiä` : euros(c.limit - c.used));

export type Standing =
  | { kind: "unknown" }
  | { kind: "out" }
  | { kind: "spend"; spend: Spend }
  | { kind: "ok" | "near"; pct: number; win: Win }
  | { kind: "full"; win: Win }
  | { kind: "carry"; win: Win; left: string; unit: Carry["unit"] };

export function judge(s: Src, wins: Win[]): Standing {
  if (s.spend) return { kind: "spend", spend: s.spend };
  if (s.signedOut) return { kind: "out" };
  if (s.unknown || !wins.length) return { kind: "unknown" };
  const full = wins.find((w) => w.pct >= 100);
  if (full) return carries(s.carry) ? { kind: "carry", win: full, left: carryLeft(s.carry!), unit: s.carry!.unit } : { kind: "full", win: full };
  const win = wins.reduce((a, b) => (b.pct > a.pct ? b : a));
  return { kind: win.pct >= 80 ? "near" : "ok", pct: win.pct, win };
}
export const forModel = (m: Model, srcs: Record<SrcId, Src>) => judge(srcs[m.src], winsFor(m, srcs[m.src]));
export const forSrc = (s: Src) => judge(s, s.windows);
export const tone = (s: Standing) =>
  s.kind === "full" ? "full" : s.kind === "near" || s.kind === "carry" ? "near" : s.kind === "unknown" ? "unknown" : s.kind === "out" ? "out" : "ok";

/** Pace: how much of the window has passed against how much is used. A
 * straight line from the window's start; said as "at this pace", never as a
 * forecast of a task. */
export function pace(w: Win) {
  const passed = Math.max(0.02, 1 - w.left / w.len);
  const passedPct = Math.round(passed * 100);
  if (w.pct >= 100) return { passedPct, kind: "full" as const };
  const rate = w.pct / (passed * w.len);
  const toFull = rate > 0 ? (100 - w.pct) / rate : Infinity;
  if (toFull < w.left) return { passedPct, kind: "ahead" as const, when: at(toFull, w.len <= 24), early: w.left - toFull };
  return { passedPct, kind: "fits" as const };
}

export function carryLine(s: Src) {
  const c = s.carry;
  if (!c) return undefined;
  if (c.unit === "credits")
    return c.left > 0
      ? `Krediittejä ${c.left} jäljellä. Kun jakso täyttyy, työ jatkuu krediiteillä.`
      : "Krediitit ovat lopussa. Kun jakso täyttyy, työ odottaa sen uusiutumista.";
  if (!c.on) return "Lisäkäyttö ei ole päällä. Kun jakso täyttyy, työ odottaa sen uusiutumista.";
  if (c.used >= c.limit) return `Lisäkäyttö on käytetty tältä kuulta: ${euros(c.used)} / ${euros(c.limit)}.`;
  return `Lisäkäyttö päällä: ${euros(c.used)} / ${euros(c.limit)} käytetty tässä kuussa. Kun jakso on täynnä, työ jatkuu ja Anthropic laskuttaa sen.`;
}
