import { type KeyboardEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ModelGlyph } from "../../../../web/src/components/ModelGlyph";
import { refused } from "../../../../web/src/components/ModelPicker";
import { modelDescription, thinkingDisplayName } from "../../../../web/src/components/modelPresentation";
import { RouteProviderMark } from "../../../../web/src/components/ProviderMark";
import { modelListPickerText } from "../../../../web/src/text/modelListPicker";
import { modelsText } from "../../../../web/src/text/models";
import { type Db, type Entry, nearest, type Pair, samePair } from "./models";

const words = modelsText.fi;
/** The first row where not choosing a model is a choice too. */
export type Auto = { label: string; detail?: string; chosen: boolean; onPick: () => void };
export type Said = { text: string; undo?: () => void };
/** The one short list, shared by every place, and what each direction can do to it. */
export type World = {
  direction: number;
  db: Db;
  list: Entry[];
  levelOf: (key: string) => string;
  /** What uses the model now, whatever the list says. */
  usedBy: (key: string) => string | undefined;
  add: (key: string) => void;
  drop: (e: Pair) => void;
  pin: (e: Pair) => void;
  picked: (p: Pair, where: Where) => void;
  /** Direction 1 tells of a version that came; direction 2 asks. */
  news?: { fresh: string; old: string; swap: () => void; both: () => void };
  said?: Said;
  settings: () => void;
};
export type Where = "message" | "schedule" | "fallback";
export type ChooseProps = {
  w: World;
  where: Where;
  value?: Pair;
  phone: boolean;
  auto?: Auto;
  /** Why this model cannot be chosen here, beyond what the catalog says. */
  blocked?: (key: string) => string | undefined;
  onPick: (p: Pair) => void;
};

const reasonOf = ({ w, where, blocked }: ChooseProps, key: string) =>
  w.db.paused(key) ? "Ylläpitäjä on keskeyttänyt" : refused(w.db.row(key)) ? "Palveluntarjoaja torjui mallin" : where !== "message" && w.db.chatOnly(key) ? "Vain keskusteluihin" : blocked?.(key);

/** Arrows go to the nearest control that way. */
function arrows(e: KeyboardEvent<HTMLElement>) {
  const way = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
  const from = (e.target as HTMLElement).closest<HTMLElement>("[data-nav]");
  if (!way || !from) return;
  e.preventDefault();
  const a = from.getBoundingClientRect();
  let best: HTMLElement | undefined;
  let score = Infinity;
  for (const el of e.currentTarget.querySelectorAll<HTMLElement>("[data-nav]:not(:disabled)")) {
    const b = el.getBoundingClientRect();
    if (el === from || !b.width) continue;
    const dx = way[0] ? (way[0] > 0 ? b.left - a.right : a.left - b.right) : Math.abs(b.left - a.left);
    const dy = way[1] ? (way[1] > 0 ? b.top - a.bottom : a.top - b.bottom) : Math.abs(b.top + b.height / 2 - a.top - a.height / 2);
    if ((way[0] && (dx < -2 || dy > 14)) || (way[1] && dy < -2)) continue;
    const s = way[0] ? dx : dy * 6 + dx;
    if (s < score) { score = s; best = el; }
  }
  best?.focus();
  best?.scrollIntoView({ block: "nearest" });
}

const Glyph = ({ d, on }: { d: string; on?: boolean }) => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={d} /></svg>
);
const PIN = "M5.5 2h5l-.6 4.2 2.1 2.3H4l2.1-2.3zM8 8.5V14";

export function RouteHead({ db, provider }: { db: Db; provider: string }) {
  const key = `${provider}/`;
  return (
    <h2 className="qm-route">
      <RouteProviderMark route={provider} size={18} fallback={null} />
      <span>{db.routeName(key)}</span>
      {db.metered(key) ? <span className="qm-meter">maksu käytön mukaan</span> : null}
      {db.paused(key) ? <span className="qm-meter">ylläpitäjä on keskeyttänyt</span> : null}
    </h2>
  );
}

function Levels({ p, model, chosen }: { p: ChooseProps; model: string; chosen?: string }) {
  const m = p.w.db.row(model);
  return (
    <span className="qm-levels" role="group" aria-label={`${words.thinking}: ${m.label}`}>
      {m.levels.map((level) => (
        <button key={level} type="button" className="qm-level" data-nav="" data-pick={`level:${model}:${level}`} aria-pressed={level === chosen} aria-label={`${m.label}, ${words.thinking.toLowerCase()} ${level}`} onClick={() => p.onPick({ model, level })}>{thinkingDisplayName(level)}</button>
      ))}
    </span>
  );
}

/* ---------- the short list ---------- */
const heads: Record<Entry["group"], string> = { basic: "Perusmallit", own: "Itse lisätyt", pin: "Kiinnitetyt", recent: "Viimeksi käytetyt", seed: "Aluksi" };

function Short(p: ChooseProps & { onAll: () => void }) {
  const { w } = p;
  const { db } = w;
  const [open, setOpen] = useState<string>();
  const pairs = w.direction === 2;
  const here = p.value;
  const isHere = (e: Pair) => (pairs ? samePair(e, here) : e.model === here?.model);
  const outside = here && !w.list.some(isHere);
  const line = (e: Entry, out = false) => {
    const reason = reasonOf(p, e.model);
    const current = isHere(e);
    const level = current ? here!.level : e.level;
    const m = db.row(e.model);
    const many = m.levels.length > 1;
    const sub = [
      out ? (pairs ? "Nykyinen" : "Nykyinen, ei listalla") : null,
      e.group === "basic" && !out ? db.role(e.model) : null,
      db.routeLine(e.model),
      pairs && !out ? e.when : null,
    ].filter(Boolean).join(" · ");
    const id = `${e.model}:${e.level}`;
    return (
      <div key={id} className="qm-own" data-current={current || undefined} data-open={open === e.model || undefined}>
        <button type="button" className="qm-row" data-nav="" data-initial={current || undefined} data-pick={`own:${id}`} disabled={!!reason} aria-pressed={current} onClick={() => p.onPick({ model: e.model, level })}>
          <ModelGlyph model={e.model} size={20} />
          <span className="qm-name">{pairs ? db.pairName({ model: e.model, level }) : m.label}<span className="qm-desc">{reason ? `${reason} · ${db.routeName(e.model)}` : sub}</span></span>
        </button>
        {!pairs && !current && many && !reason ? (
          <button type="button" className="qm-lv" data-nav="" data-levels={e.model} aria-expanded={open === e.model} aria-label={`${m.label}, ${words.thinking.toLowerCase()}: ${level}. Vaihda taso`} onClick={() => setOpen(open === e.model ? undefined : e.model)}>{thinkingDisplayName(level)}<Glyph d="M5 6.5 8 9.5l3-3" /></button>
        ) : null}
        {out && w.direction === 0 ? <button type="button" className="qm-keep" data-nav="" data-keep={e.model} onClick={() => w.add(e.model)}>+ Listalle</button> : null}
        {pairs && !out && e.group !== "seed" ? (
          <span className="qm-tools">
            <button type="button" className="qm-pin" data-nav="" data-pin={id} aria-pressed={e.group === "pin"} aria-label={`${e.group === "pin" ? "Irrota" : "Kiinnitä"}: ${db.pairName(e)}`} title={e.group === "pin" ? "Irrota" : "Kiinnitä"} onClick={() => w.pin(e)}><Glyph d={PIN} on={e.group === "pin"} /></button>
            <button type="button" className="qm-pin" data-nav="" data-drop={id} aria-label={`Poista listalta: ${db.pairName(e)}`} title="Poista listalta" onClick={() => w.drop(e)}><Glyph d="M4.5 4.5l7 7m0-7l-7 7" /></button>
          </span>
        ) : null}
        {(current || open === e.model) && many && !reason ? <Levels p={p} model={e.model} chosen={level} /> : null}
      </div>
    );
  };
  const groups = (w.direction === 1 ? ["own"] : ["basic", "seed", "pin", "own", "recent"]) as Entry["group"][];
  const shown = groups.map((g) => [g, w.list.filter((e) => e.group === g)] as const).filter(([, l]) => l.length);
  const news = w.news;
  return (
    <>
      <div className="qm-scroll" data-testid="qm-list">
        {p.auto ? (
          <button type="button" className="qm-row qm-auto" data-nav="" data-pick="auto" data-current={p.auto.chosen || undefined} aria-pressed={p.auto.chosen} onClick={p.auto.onPick}>
            <span className="qm-name">{p.auto.label}<span className="qm-desc">{p.auto.detail}</span></span>
          </button>
        ) : null}
        {outside ? line({ ...here, group: "own" }, true) : null}
        {shown.map(([g, l]) => (
          <section key={g} aria-label={w.direction === 1 ? "Oma lista" : heads[g]}>
            <h2 className="qm-head">{w.direction === 1 ? "Oma lista" : heads[g]}</h2>
            {l.map((e) => line(e))}
          </section>
        ))}
        {shown.length ? null : <p className="qm-none">Lista on tyhjä. Mallit löytyvät kohdasta Kaikki mallit.</p>}
      </div>
      {news && w.direction < 2 ? (
        <div className="qm-news" role="note">
          {w.direction === 0 ? (
            <>
              <p><b>{db.row(news.fresh).label}</b> tuli {db.row(news.old).label}:n tilalle. Ajastukset ja oletukset pysyvät vanhassa.</p>
              <button type="button" className="qm-link" data-nav="" data-news="both" onClick={news.both}>Pidä myös {db.row(news.old).label}</button>
            </>
          ) : (
            <>
              <p>Uusi versio: <b>{db.row(news.fresh).label}</b>. Listallasi on {db.row(news.old).label}.</p>
              <button type="button" className="qm-link" data-nav="" data-news="swap" onClick={news.swap}>Vaihda tilalle</button>
              <button type="button" className="qm-link" data-nav="" data-news="both" onClick={news.both}>Lisää rinnalle</button>
            </>
          )}
        </div>
      ) : null}
      <SaidLine said={w.said} />
      <div className="qm-end">
        <button type="button" className="qm-row qm-all" data-all="" data-nav="" onClick={p.onAll}><span className="qm-name">Kaikki mallit</span><span className="qm-meta">{db.all.length} ›</span></button>
        {w.direction === 1 ? <button type="button" className="qm-link qm-edit" data-nav="" data-edit="" onClick={w.settings}>Muokkaa listaa</button> : null}
      </div>
    </>
  );
}

export const SaidLine = ({ said }: { said?: Said }) => (
  <p className="qm-said" role="status">{said ? <>{said.text} {said.undo ? <button type="button" className="qm-link" data-nav="" data-undo="" onClick={said.undo}>Kumoa</button> : null}</> : null}</p>
);

/* ---------- all models: behind one press ---------- */
function Whole(p: ChooseProps & { onBack: () => void; onSay: (s: string) => void }) {
  const { w } = p;
  const { db } = w;
  const [older, setOlder] = useState<string[]>([]);
  return (
    <>
      <div className="qm-top">
        <button type="button" className="qm-link" data-back="" data-nav="" onClick={p.onBack}>‹ Takaisin</button>
        <strong>Kaikki mallit</strong>
        {w.direction === 1 ? <button type="button" className="qm-link qm-right" data-nav="" data-edit="" onClick={w.settings}>Muokkaa listaa</button> : null}
      </div>
      <div className="qm-scroll" data-testid="qm-list">
        {db.sections.map((s) => {
          const old = s.models.filter((m) => m.older);
          const all = older.includes(s.provider);
          return (
            <section key={s.provider}>
              <RouteHead db={db} provider={s.provider} />
              {db.paused(`${s.provider}/`) ? null : s.models.filter((m) => all || !m.older).map((m) => {
                const reason = reasonOf(p, m.key);
                const on = w.list.some((e) => e.model === m.key);
                return (
                  <div key={m.key} className="qm-own" data-current={p.value?.model === m.key || undefined}>
                    <button type="button" className="qm-row" data-nav="" data-model={m.key} disabled={!!reason} onClick={() => p.onPick({ model: m.key, level: nearest(m, w.levelOf(m.key)) })}>
                      <span className="qm-name">{m.label}<span className="qm-desc">{reason ?? modelDescription(m.id) ?? (m.older ? "Vanhempi versio" : null)}</span></span>
                    </button>
                    {w.direction === 0 && !refused(m) ? (
                      <button type="button" className="qm-keep" data-nav="" data-toggle={m.key} aria-pressed={on} aria-label={`${m.label}: ${on ? "poista listalta" : "lisää listalle"}`} onClick={() => (on ? w.drop({ model: m.key, level: "" }) : w.add(m.key))}>{on ? "✓ Listalla" : "+ Listalle"}</button>
                    ) : on ? <span className="qm-meta qm-on">Listalla</span> : null}
                  </div>
                );
              })}
              {old.length && !all && !db.paused(`${s.provider}/`) ? <button type="button" className="qm-link qm-older" data-nav="" data-older={s.provider} onClick={() => setOlder([...older, s.provider])}>{words.older(old.length)}</button> : null}
            </section>
          );
        })}
      </div>
      <SaidLine said={w.said} />
      {p.where === "message" ? (
        <p className="qm-foot">
          <button type="button" className="qm-link" data-nav="" data-default="" onClick={() => p.onSay("Tästä pääsisi oletusmallin asetukseen.")}>{words.changeDefault}</button>
          <button type="button" className="qm-link" data-nav="" data-connect="" onClick={() => p.onSay("Tästä pääsisi Tekoäly-asetuksiin.")}>{modelListPickerText.fi.addMore}</button>
        </p>
      ) : null}
    </>
  );
}

/* ---------- the one panel every place opens ---------- */
export function Choose({ label, trigger, triggerClass, testId, up, intro, startOpen, ...p }: ChooseProps & {
  label: string;
  trigger: ReactNode;
  triggerClass?: string;
  testId: string;
  up?: boolean;
  intro?: ReactNode;
  startOpen?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [whole, setWhole] = useState(false);
  const [note, setNote] = useState("");
  const [room, setRoom] = useState<{ maxHeight: number; maxWidth: number; marginTop?: number }>();
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const was = useRef(false);
  const close = (focus: boolean) => { setOpen(false); setWhole(false); setNote(""); if (focus) button.current?.focus(); };
  const settle = (act: () => void) => { act(); close(true); };
  // The round's strip sizes itself first; the panel's room depends on it.
  useEffect(() => { if (startOpen) { const f = requestAnimationFrame(() => setOpen(true)); return () => cancelAnimationFrame(f); } }, []);
  useLayoutEffect(() => {
    if (!open || !panel.current || !button.current) return;
    if (!p.phone) {
      const measure = () => {
        const stage = button.current!.closest("[data-stage]")!.getBoundingClientRect();
        const b = button.current!.getBoundingClientRect();
        const main = (button.current!.closest("main") ?? button.current!.closest("[data-stage]")!).getBoundingClientRect();
        const maxWidth = b.right - main.left - 16;
        if (up) { setRoom({ maxHeight: Math.max(260, b.top - stage.top - 16), maxWidth }); return; }
        // Below the rows if it fits there; otherwise raised over them, because
        // a short list that scrolls is not short.
        const below = stage.bottom - box.current!.closest(".sc-models")!.getBoundingClientRect().bottom - 16;
        const list = panel.current!.querySelector(".qm-scroll")!;
        const wants = panel.current!.offsetHeight - list.clientHeight + list.scrollHeight;
        const raise = Math.max(0, Math.min(wants - below, stage.height - below - 24));
        setRoom({ maxHeight: below + raise, maxWidth, marginTop: -raise });
      };
      measure();
      addEventListener("resize", measure);
      return () => removeEventListener("resize", measure);
    }
  }, [open, whole]);
  useLayoutEffect(() => {
    if (!open) { was.current = false; return; }
    const at = whole ? "[data-back]" : was.current ? "[data-all]" : "[data-initial]";
    was.current = true;
    const first = panel.current!.querySelector<HTMLElement>(at) ?? panel.current!.querySelector<HTMLElement>("[data-nav]:not(:disabled)");
    first?.focus({ preventScroll: true });
    first?.scrollIntoView({ block: "nearest" });
  }, [open, whole]);
  // A pressed control that leaves the panel must not drop the keyboard's place.
  useEffect(() => { if (open && document.activeElement === document.body) panel.current?.querySelector<HTMLElement>("[data-undo], [data-initial], [data-nav]:not(:disabled)")?.focus({ preventScroll: true }); });
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!e.composedPath().includes(box.current!)) close(false); };
    document.addEventListener("pointerdown", outside, true);
    return () => document.removeEventListener("pointerdown", outside, true);
  }, [open]);
  const inner = { ...p, auto: p.auto && { ...p.auto, onPick: () => settle(p.auto!.onPick) }, onPick: (v: Pair) => settle(() => { p.onPick(v); p.w.picked(v, p.where); }) };
  return (
    <div className="qm-pick" ref={box} data-open={open || undefined} data-phone={p.phone || undefined}
      onKeyDown={(e) => {
        if (!open) return;
        if (e.key === "Escape") { if (whole) setWhole(false); else close(true); } else arrows(e);
        // The review picker listens for arrows on the document; digits may pass.
        if (!/^\d$/.test(e.key)) e.stopPropagation();
      }}>
      <button type="button" ref={button} className={triggerClass} data-testid={testId} aria-haspopup="dialog" aria-expanded={open} aria-label={label} onClick={() => (open ? close(true) : setOpen(true))}>{trigger}</button>
      {open ? (
        <div className="qm-panel" ref={panel} role="dialog" aria-label={label} data-d={p.w.direction + 1} data-up={up || undefined} data-testid="qm-panel" style={p.phone ? undefined : room}>
          {intro && !whole ? <p className="qm-intro">{intro}</p> : null}
          {whole ? <Whole {...inner} onBack={() => setWhole(false)} onSay={setNote} /> : <Short {...inner} onAll={() => setWhole(true)} />}
          {note ? <p className="qm-said" role="status">{note}</p> : null}
          {p.phone ? <p className="qm-foot"><button type="button" className="qm-link qm-right" data-nav="" data-close="" onClick={() => close(true)}>{words.close}</button></p> : null}
        </div>
      ) : null}
    </div>
  );
}
