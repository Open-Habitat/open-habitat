import { type KeyboardEvent, type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import registry from "../../../../runtime/core/providerregistry/routes.json";
import { pickerRoutes } from "../../../../web/src/app/modelPickerRoutes";
import type { ServerAIView } from "../../../../web/src/app/serverAI";
import { routePresentation } from "../../../../web/src/components/aiRoutePresentation";
import { providerRoute } from "../../../../web/src/components/ModelField";
import { ModelGlyph } from "../../../../web/src/components/ModelGlyph";
import { type ModelChoice, refused } from "../../../../web/src/components/ModelPicker";
import { modelCapabilityRank, modelDescription, modelDisplayName, thinkingDisplayName } from "../../../../web/src/components/modelPresentation";
import { RouteProviderMark } from "../../../../web/src/components/ProviderMark";
import { modelListPickerText } from "../../../../web/src/text/modelListPicker";
import { modelsText } from "../../../../web/src/text/models";
import catalogFile from "./catalog.json";

// A refusal counts for a week, so the sample's one is always from today.
export const catalog = (catalogFile as ModelChoice[]).map((m) => (m.outcome ? { ...m, observed_at: new Date().toISOString() } : m));
const words = modelsText.fi;
export const LEVELS = ["off", "low", "medium", "high", "xhigh", "max"];
const SHORT: Record<string, string> = { medium: "med" };
export type Pair = { model: string; level: string };
export type Own = Pair & { pinned?: boolean };
/** The first row where not choosing a model is a choice too. */
export type Auto = { label: string; detail?: string; chosen: boolean; onPick: () => void };

type Row = ModelChoice & { key: string; provider: string; levels: string[]; label: string };
export const routes = pickerRoutes({
  schema_version: 1,
  region: "global",
  world: "both",
  routes: (registry as ServerAIView["routes"]).filter((r) => catalog.some((m) => m.provider === r.provider)),
} as ServerAIView);
export const all: Row[] = routes.flatMap((r) =>
  catalog
    .filter((m) => m.provider === r.provider)
    .sort((a, b) => Number(!!a.older) - Number(!!b.older) || modelCapabilityRank(a) - modelCapabilityRank(b))
    .map((m) => ({ ...m, provider: r.provider, key: `${r.provider}/${m.id}`, levels: m.thinking_levels ?? [], label: modelDisplayName(`${r.provider}/${m.id}`, catalog) })),
);
export const rowOf = (key: string) => all.find((m) => m.key === key)!;
export const routeName = (key: string) => {
  const provider = key.split("/")[0];
  const known = routes.find((r) => r.provider === provider)?.registered;
  return providerRoute(provider) ?? (known ? routePresentation(known)[0] : provider);
};
export const metered = (key: string) => routes.find((r) => r.provider === key.split("/")[0])?.group === "key";
const chatOnly = (key: string) => !!routes.find((r) => r.provider === key.split("/")[0])?.registered?.interactive_only;
export const routeLine = (key: string) => (metered(key) ? `${routeName(key)} · maksu käytön mukaan` : routeName(key));
export const pairName = (p: Pair) => (rowOf(p.model).levels.length > 1 ? `${rowOf(p.model).label} · ${thinkingDisplayName(p.level)}` : rowOf(p.model).label);
const samePair = (a?: Pair, b?: Pair) => a?.model === b?.model && a?.level === b?.level;
/** The model's own level closest to the wanted one; the lower wins a tie. */
export const nearest = (m: Row, level: string) =>
  [...m.levels].sort((a, b) => Math.abs(LEVELS.indexOf(a) - LEVELS.indexOf(level)) - Math.abs(LEVELS.indexOf(b) - LEVELS.indexOf(level)))[0] ?? "off";

export type ChooseProps = {
  direction: number;
  where: "message" | "schedule" | "fallback";
  value?: Pair;
  own: Own[];
  phone: boolean;
  auto?: Auto;
  /** Why this model cannot be chosen here, beyond what the catalog says. */
  blocked?: (key: string) => string | undefined;
  onPick: (p: Pair) => void;
  onPin: (p: Pair) => void;
};

const reasonOf = (p: ChooseProps, key: string) =>
  refused(rowOf(key)) ? "Palveluntarjoaja torjui mallin" : p.where !== "message" && chatOnly(key) ? "Vain keskusteluihin" : p.blocked?.(key);

/** Arrows go to the nearest control that way, in a list and in a table. */
function arrows(e: KeyboardEvent<HTMLElement>) {
  const way = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
  const from = (e.target as HTMLElement).closest<HTMLElement>("[data-nav]");
  if (!way || !from) return;
  e.preventDefault();
  e.stopPropagation();
  const a = from.getBoundingClientRect();
  let best: HTMLElement | undefined;
  let score = Infinity;
  for (const el of e.currentTarget.querySelectorAll<HTMLElement>("[data-nav]:not(:disabled)")) {
    const b = el.getBoundingClientRect();
    if (el === from || !b.width) continue;
    const dx = way[0] ? (way[0] > 0 ? b.left - a.right : a.left - b.right) : Math.abs(b.left + b.width / 2 - a.left - a.width / 2);
    const dy = way[1] ? (way[1] > 0 ? b.top - a.bottom : a.top - b.bottom) : Math.abs(b.top + b.height / 2 - a.top - a.height / 2);
    if ((way[0] && (dx < -2 || dy > 8)) || (way[1] && dy < -2)) continue;
    const s = way[0] ? dx : dy * 6 + dx;
    if (s < score) { score = s; best = el; }
  }
  best?.focus();
  best?.scrollIntoView({ block: "nearest" });
}

function Pin({ on }: { on?: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <path d="M5.5 2h5l-.6 4.2 2.1 2.3H4l2.1-2.3zM8 8.5V14" />
    </svg>
  );
}

function Levels({ p, model, chosen, prefix = "level" }: { p: ChooseProps; model: Row; chosen?: string; prefix?: string }) {
  return (
    <span className="qm-levels" role="group" aria-label={`${words.thinking}: ${model.label}`}>
      {model.levels.map((level) => (
        <button key={level} type="button" className="qm-level" data-nav="" data-pick={`${prefix}:${model.key}:${level}`} aria-pressed={level === chosen} aria-label={`${model.label}, ${words.thinking.toLowerCase()} ${level}`} onClick={() => p.onPick({ model: model.key, level })}>
          {level}
        </button>
      ))}
    </span>
  );
}

function AutoRow({ auto }: { auto?: Auto }) {
  return auto ? (
    <button type="button" className="qm-row qm-auto" data-nav="" data-pick="auto" data-current={auto.chosen || undefined} aria-pressed={auto.chosen} onClick={auto.onPick}>
      <span className="qm-name">{auto.label}</span>
      {auto.detail ? <span className="qm-meta">{auto.detail}</span> : null}
    </button>
  ) : null;
}

function RouteHead({ provider, where }: { provider: string; where: ChooseProps["where"] }) {
  return (
    <h2 className="qm-route">
      <RouteProviderMark route={provider} size={18} fallback={null} />
      <span>{routeName(`${provider}/`)}</span>
      {metered(`${provider}/`) ? <span className="qm-meter">maksu käytön mukaan</span> : null}
      {where === "message" && chatOnly(`${provider}/`) ? <span className="qm-meter">vain keskusteluihin</span> : null}
    </h2>
  );
}

const sections = routes.map((r) => ({ provider: r.provider, models: all.filter((m) => m.provider === r.provider) }));

/* ---------- 1 Omat ---------- */
function OwnFew(p: ChooseProps) {
  const [whole, setWhole] = useState(false);
  const [open, setOpen] = useState<string>();
  const top = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    top.current?.querySelector<HTMLElement>(whole ? "[data-back]" : "[data-all]")?.focus();
  }, [whole]);
  const here = p.value;
  if (whole)
    return (
      <div className="qm-body" ref={top}>
        <div className="qm-top">
          <button type="button" className="qm-link" data-back="" data-nav="" onClick={() => setWhole(false)}>‹ Omat</button>
          <strong>Kaikki mallit</strong>
        </div>
        <div className="qm-scroll" data-testid="qm-list">
          {sections.map((s) => (
            <section key={s.provider}>
              <RouteHead provider={s.provider} where={p.where} />
              <div className="qm-card">
                {s.models.map((m) => {
                  const reason = reasonOf(p, m.key);
                  const one = m.levels.length < 2;
                  return (
                    <div key={m.key} className="qm-fold" data-open={open === m.key || undefined}>
                      <button type="button" className="qm-row" data-nav="" data-model={m.key} disabled={!!reason} data-current={here?.model === m.key || undefined} aria-expanded={one || reason ? undefined : open === m.key} onClick={() => (one ? p.onPick({ model: m.key, level: nearest(m, "off") }) : setOpen(open === m.key ? undefined : m.key))}>
                        <span className="qm-name">{m.label}{m.older ? <small>vanhempi</small> : null}<span className="qm-desc">{modelDescription(m.id)}</span></span>
                        <span className="qm-meta">{reason ?? (one ? "" : open === m.key ? "" : "Taso ›")}</span>
                      </button>
                      {open === m.key ? <Levels p={p} model={m} chosen={here?.model === m.key ? here.level : undefined} /> : null}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>
    );
  const listed = here && !p.own.some((o) => samePair(o, here)) ? [here as Own, ...p.own] : p.own;
  return (
    <div className="qm-body" ref={top}>
      <div className="qm-scroll" data-testid="qm-list">
        <AutoRow auto={p.auto} />
        {listed.map((o) => {
          const reason = reasonOf(p, o.model);
          const current = samePair(o, here);
          const m = rowOf(o.model);
          return (
            <div key={`${o.model}:${o.level}`} className="qm-own" data-current={current || undefined}>
              <button type="button" className="qm-row" data-nav="" data-initial={current || undefined} data-pick={`own:${o.model}:${o.level}`} disabled={!!reason} aria-pressed={current} onClick={() => p.onPick({ model: o.model, level: o.level })}>
                <ModelGlyph model={o.model} size={20} />
                <span className="qm-name">{pairName(o)}<span className="qm-desc">{routeLine(o.model)}{p.where === "message" && chatOnly(o.model) ? " · vain keskusteluihin" : null}</span></span>
                {reason ? <span className="qm-meta">{reason}</span> : null}
              </button>
              <button type="button" className="qm-pin" data-nav="" data-pin={`${o.model}:${o.level}`} aria-pressed={!!o.pinned} aria-label={`${o.pinned ? "Irrota" : "Kiinnitä"}: ${pairName(o)}`} title={o.pinned ? "Irrota" : "Kiinnitä alkuun"} onClick={() => p.onPin(o)}><Pin on={o.pinned} /></button>
              {current && m.levels.length > 1 ? <Levels p={p} model={m} chosen={o.level} /> : null}
            </div>
          );
        })}
      </div>
      <button type="button" className="qm-row qm-all" data-all="" data-nav="" onClick={() => setWhole(true)}><span className="qm-name">Kaikki mallit</span><span className="qm-meta">{all.length} ›</span></button>
    </div>
  );
}

/* ---------- 2 Taulukko ---------- */
function Table(p: ChooseProps) {
  const [older, setOlder] = useState(!p.phone);
  const want = p.value?.level ?? "medium";
  const tab = p.value?.model ?? sections[0].models[0].key;
  const row = (m: Row) => {
    const reason = reasonOf(p, m.key);
    const here = p.value?.model === m.key;
    const to = here ? p.value!.level : nearest(m, want);
    return (
      <div key={m.key} className="qm-tr" data-current={here || undefined} data-older={m.older || undefined}>
        <button type="button" className="qm-tn" data-nav="" data-pick={`name:${m.key}`} tabIndex={-1} disabled={!!reason} title={modelDescription(m.id)} aria-label={`${pairName({ model: m.key, level: to })}, ${routeLine(m.key)}`} onClick={() => p.onPick({ model: m.key, level: to })}>{m.label}</button>
        {reason ? <span className="qm-why">{reason}</span> : LEVELS.map((level) =>
          m.levels.includes(level) ? (
            <button key={level} type="button" className="qm-td" data-nav="" data-pick={`cell:${m.key}:${level}`} data-initial={(here && level === p.value?.level) || undefined} tabIndex={tab === m.key && level === (here ? p.value?.level : m.levels[0]) ? 0 : -1} aria-pressed={here && level === p.value?.level} aria-label={`${m.label}, ${words.thinking.toLowerCase()} ${level}, ${routeLine(m.key)}`} title={`${m.label} · ${level}`} onClick={() => p.onPick({ model: m.key, level })}>{SHORT[level] ?? level}</button>
          ) : <span key={level} aria-hidden="true" />,
        )}
      </div>
    );
  };
  const count = all.filter((m) => m.older).length;
  return (
    <div className="qm-body">
      <div className="qm-scroll" data-testid="qm-list">
        <AutoRow auto={p.auto} />
        <div className="qm-table">
          {sections.map((s) => (
            <section key={s.provider}>
              <RouteHead provider={s.provider} where={p.where} />
              {s.models.filter((m) => older || !m.older || m.key === p.value?.model).map(row)}
            </section>
          ))}
        </div>
        {older ? null : <button type="button" className="qm-link" data-older="" data-nav="" onClick={() => setOlder(true)}>{words.older(count)}</button>}
      </div>
    </div>
  );
}

/* ---------- 3 Kirjoita ---------- */
type Hit = { model: Row; level: string; note?: string };
/** Every word begins a word of the model's or its service's name, or a level. */
function search(p: ChooseProps, query: string): Hit[] {
  const tokens = query.toLowerCase().split(/[\s·,]+/).filter(Boolean);
  const hits: (Hit & { rank: number })[] = [];
  for (const m of all) {
    const names = `${m.label} ${m.label.replace(/^GPT-/, "")} ${routeName(m.key)}`.toLowerCase().split(/[\s-]+/).concat(m.label.toLowerCase().split(/\s+/));
    let asked: string | undefined;
    let named = 0;
    const ok = tokens.every((t) => {
      if (names.some((n) => n.startsWith(t))) return !!++named;
      const levels = LEVELS.filter((l) => l.startsWith(t));
      asked = levels.find((l) => m.levels.includes(l)) ?? levels[0];
      return !!asked;
    });
    if (!ok) continue;
    const used = p.own.find((o) => o.model === m.key);
    const level = asked ?? (p.value?.model === m.key ? p.value.level : used?.level) ?? p.value?.level ?? "medium";
    const to = nearest(m, level);
    // A bare level lists only the models that have it.
    if (asked && !named && to !== asked) continue;
    hits.push({ model: m, level: to, note: asked && to !== asked ? `tasoa ${asked} ei ole` : undefined, rank: (reasonOf(p, m.key) ? 10 : 0) + (used ? 0 : m.older ? 2 : 1) + (asked && to !== asked ? 4 : 0) });
  }
  return hits.sort((a, b) => a.rank - b.rank);
}

function Write(p: ChooseProps) {
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(p.value ? 0 : -1);
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const typed = !!query.trim();
  const here = p.value && rowOf(p.value.model);
  const found = typed ? search(p, query) : [];
  const want = p.value?.level ?? "medium";
  const options: Hit[] = typed ? found.filter((h) => !reasonOf(p, h.model.key)) : [
    ...(here ? [{ model: here, level: p.value!.level }] : []),
    ...all.filter((m) => m !== here && !reasonOf(p, m.key)).map((m) => ({ model: m, level: nearest(m, want) })),
  ];
  // With nothing chosen and nothing typed, Enter must not pick a model.
  const active = at < 0 ? undefined : options[Math.min(at, options.length - 1)];
  useEffect(() => {
    list.current?.querySelector("[data-active]")?.scrollIntoView({ block: "nearest" });
  }, [at, query]);
  const take = (h: Hit) => p.onPick({ model: h.model.key, level: h.level });
  const line = (h: Hit, big: boolean) => {
    const reason = reasonOf(p, h.model.key);
    const on = active?.model === h.model;
    return (
      <div key={h.model.key} className={big ? "qm-hit" : undefined} data-active={on || undefined}>
        <button type="button" className="qm-row" id={`${id}-${h.model.key}`} role="option" aria-selected={on} tabIndex={-1} data-pick={`hit:${h.model.key}`} disabled={!!reason} onClick={() => take(h)}>
          {big ? <ModelGlyph model={h.model.key} size={20} /> : null}
          <span className="qm-name">{h.model.label}{big && h.model.levels.length > 1 ? ` · ${thinkingDisplayName(h.level)}` : null}
            <span className="qm-desc">{big ? <>{!typed ? "Nykyinen · " : null}{routeLine(h.model.key)}{h.note ? ` · ${h.note}` : null}</> : modelDescription(h.model.id)}</span>
          </span>
          <span className="qm-meta">{reason ?? (big ? (on && typed ? <kbd>Enter</kbd> : null) : h.model.levels.length > 1 ? thinkingDisplayName(h.level) : null)}</span>
        </button>
        {big && !reason && h.model.levels.length > 1 ? <Levels p={p} model={h.model} chosen={h.level} prefix="hit" /> : null}
      </div>
    );
  };
  return (
    <div className="qm-body">
      <input className="qm-field" data-initial="" data-testid="qm-field" type="text" enterKeyHint="done" autoComplete="off" autoCapitalize="off" spellCheck={false} role="combobox" aria-expanded="true" aria-controls={`${id}-list`} aria-activedescendant={active ? `${id}-${active.model.key}` : undefined} aria-label="Malli ja ajattelutaso" placeholder="Malli ja taso, esim. op high" value={query}
        onChange={(e) => { setQuery(e.target.value); setAt(e.target.value.trim() || here ? 0 : -1); }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setAt(Math.max(0, Math.min(options.length - 1, at + (e.key === "ArrowDown" ? 1 : -1))));
          } else if (e.key === "Enter") {
            e.preventDefault();
            if (active) take(active);
          }
        }} />
      <div className="qm-scroll" data-testid="qm-list" ref={list} id={`${id}-list`} role="listbox" aria-label="Mallit">
        {typed ? (
          found.length ? found.map((h) => line(h, true)) : <p className="qm-none">Hakua ”{query.trim()}” vastaavaa mallia ei ole.</p>
        ) : (
          <>
            {here ? line(options[0], true) : null}
            <AutoRow auto={p.auto} />
            {sections.map((s) => (
              <section key={s.provider}>
                <RouteHead provider={s.provider} where={p.where} />
                {s.models.filter((m) => m !== here).map((m) => line({ model: m, level: nearest(m, want) }, false))}
              </section>
            ))}
          </>
        )}
      </div>
    </div>
  );
}

/* ---------- The one panel every place opens ---------- */
export type Tally = { presses: number; keys: number; scrolled: boolean };
export function Choose({ label, trigger, triggerClass, testId, up, onTally, intro, ...p }: ChooseProps & {
  label: string;
  trigger: ReactNode;
  triggerClass?: string;
  testId: string;
  up?: boolean;
  intro?: ReactNode;
  onTally: (t: Tally) => void;
}) {
  const [open, setOpen] = useState(false);
  const [said, setSaid] = useState("");
  const [room, setRoom] = useState<{ maxHeight: number; maxWidth: number }>();
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const tally = useRef<Tally>({ presses: 0, keys: 0, scrolled: false });
  const close = (focus: boolean) => { setOpen(false); setSaid(""); if (focus) button.current?.focus(); };
  const settle = (act: () => void) => { onTally({ ...tally.current }); act(); close(true); };
  useLayoutEffect(() => {
    if (!open || !panel.current || !button.current) return;
    if (!p.phone) {
      const stage = button.current.closest("[data-stage]")!.getBoundingClientRect();
      const b = button.current.getBoundingClientRect();
      const main = (button.current.closest("main") ?? button.current.closest("[data-stage]")!).getBoundingClientRect();
      setRoom({ maxHeight: Math.max(260, up ? b.top - stage.top - 16 : stage.bottom - box.current!.closest(".sc-models")!.getBoundingClientRect().bottom - 16), maxWidth: b.right - main.left - 16 });
    }
    const first = panel.current.querySelector<HTMLElement>("[data-initial]") ?? panel.current.querySelector<HTMLElement>("[data-nav]:not(:disabled)");
    first?.focus({ preventScroll: true });
    first?.scrollIntoView({ block: "nearest" });
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!e.composedPath().includes(box.current!)) close(false); };
    document.addEventListener("pointerdown", outside, true);
    return () => document.removeEventListener("pointerdown", outside, true);
  }, [open]);
  const View = [OwnFew, Table, Write][p.direction];
  const scrolls = () => { const l = panel.current?.querySelector(".qm-scroll"); if (l && l.scrollHeight > l.clientHeight + 1) tally.current.scrolled = true; };
  return (
    <div className="qm-pick" ref={box} data-open={open || undefined} data-phone={p.phone || undefined}
      onKeyDown={(e) => {
        if (!open) return;
        if (e.key === "Escape") { e.stopPropagation(); close(true); return; }
        if (!["Shift", "Control", "Alt", "Meta"].includes(e.key) && panel.current?.contains(e.target as Node)) tally.current.keys++;
        arrows(e);
        // The review picker listens for digits and arrows on the document.
        e.stopPropagation();
      }}>
      <button type="button" ref={button} className={triggerClass} data-testid={testId} aria-haspopup="dialog" aria-expanded={open} aria-label={label}
        onClick={() => { if (open) close(true); else { tally.current = { presses: 1, keys: 0, scrolled: false }; setOpen(true); } }}>{trigger}</button>
      {open ? (
        <div className="qm-panel" ref={panel} role="dialog" aria-label={label} data-d={p.direction + 1} data-up={up || undefined} data-testid="qm-panel" style={p.phone ? undefined : room}
          onClickCapture={(e) => { if (e.detail > 0 && (e.target as HTMLElement).closest("button")) tally.current.presses++; }} onWheel={scrolls} onTouchMove={scrolls}>
          {intro ? <p className="qm-intro">{intro}</p> : null}
          <View {...p} auto={p.auto && { ...p.auto, onPick: () => settle(p.auto!.onPick) }} onPick={(v) => settle(() => p.onPick(v))} />
          {p.where === "message" || p.phone ? (
            <p className="qm-foot">
              {p.where === "message" ? (
                <>
                  <button type="button" className="qm-link" data-nav="" data-default="" onClick={() => setSaid("Tästä pääsisi oletusmallin asetukseen.")}>{words.changeDefault}</button>
                  <button type="button" className="qm-link" data-nav="" data-add="" onClick={() => setSaid("Tästä pääsisi Tekoäly-asetuksiin.")}>{modelListPickerText.fi.addMore}</button>
                </>
              ) : null}
              {/* A sheet may fill the phone, which has no Escape and then no outside. */}
              {p.phone ? <button type="button" className="qm-link qm-close" data-nav="" data-close="" onClick={() => close(true)}>{words.close}</button> : null}
              {said ? <span className="qm-said" role="status">{said}</span> : null}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
