import { type CSSProperties, type KeyboardEvent, type PointerEvent as Press, type ReactNode, type RefObject, useLayoutEffect, useRef, useState } from "react";
import { ControlButton, controlClassName, IconButton, Segmented } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { ModelGlyph } from "../../../../web/src/components/ModelGlyph";
import { thinkingDisplayName } from "../../../../web/src/components/modelPresentation";
import { RouteProviderMark } from "../../../../web/src/components/ProviderMark";
import { type Db, LEVEL } from "./models";
import type { Said, World } from "./world";

const FOCUSABLE = "button:not(:disabled), input:not(:disabled)";
/** Arrows go to the nearest control that way; everything else stays Tab. */
export function arrows(e: KeyboardEvent<HTMLElement>) {
  const way = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
  const from = (e.target as HTMLElement).closest<HTMLElement>("button");
  if (!way || !from || e.defaultPrevented) return;
  e.preventDefault();
  const a = from.getBoundingClientRect();
  let best: HTMLElement | undefined;
  let score = Infinity;
  for (const el of e.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE)) {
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

/** Order by dragging the handle, or by arrows while the handle has focus.
 * Rows only shift while dragging; the list changes when the handle is let go. */
export function useOrder(box: RefObject<HTMLElement | null>, keys: string[], onMove: (from: number, to: number) => void, nameOf: (key: string) => string) {
  const [drag, setDrag] = useState<{ from: number; to: number; dy: number; h: number }>();
  const [told, setTold] = useState("");
  const refocus = useRef<string>(undefined);
  useLayoutEffect(() => {
    if (!refocus.current) return;
    box.current?.querySelector<HTMLElement>(`[data-handle="${refocus.current}"]`)?.focus();
    refocus.current = undefined;
  });
  const put = (from: number, to: number) => {
    if (to < 0 || to >= keys.length || to === from) return;
    refocus.current = keys[from];
    setTold(`${nameOf(keys[from])}, paikka ${to + 1}/${keys.length}`);
    onMove(from, to);
  };
  const start = (e: Press<HTMLElement>, from: number) => {
    if (e.button || keys.length < 2) return;
    const rows = [...box.current!.querySelectorAll<HTMLElement>("[data-order]")].map((r) => r.getBoundingClientRect());
    const pane = (e.currentTarget as HTMLElement).closest<HTMLElement>("[data-scroll]");
    const y = e.clientY, scroll = pane?.scrollTop ?? 0;
    const gap = rows.length > 1 ? rows[1].top - rows[0].bottom : 0;
    let last = { from, to: from, dy: 0, h: rows[from].height + gap };
    const move = (m: PointerEvent) => {
      m.preventDefault();
      if (pane) {
        const p = pane.getBoundingClientRect();
        if (m.clientY > p.bottom - 28) pane.scrollTop += 10;
        else if (m.clientY < p.top + 28) pane.scrollTop -= 10;
      }
      const dy = m.clientY - y + (pane?.scrollTop ?? 0) - scroll;
      const mid = rows[from].top + rows[from].height / 2 + dy;
      last = { ...last, dy, to: rows.filter((r, i) => i !== from && r.top + r.height / 2 < mid).length };
      setDrag(last);
    };
    const end = (drop: boolean) => () => {
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", up);
      document.removeEventListener("pointercancel", cancel);
      setDrag(undefined);
      if (drop) put(from, last.to);
    };
    const up = end(true), cancel = end(false);
    document.addEventListener("pointermove", move, { passive: false });
    document.addEventListener("pointerup", up);
    document.addEventListener("pointercancel", cancel);
  };
  const style = (i: number): CSSProperties | undefined => {
    if (!drag) return;
    if (i === drag.from) return { transform: `translateY(${drag.dy}px)`, zIndex: 2 };
    const by = i > drag.from && i <= drag.to ? -drag.h : i < drag.from && i >= drag.to ? drag.h : 0;
    return { transform: `translateY(${by}px)`, transition: "transform 140ms ease-out" };
  };
  const handle = (i: number) => (
    <button type="button" className={`${controlClassName({ variant: "quiet", size: "row", presentation: "icon" })} mo-handle`} data-handle={keys[i]} disabled={keys.length < 2}
      title="Siirrä vetämällä tai nuolilla" aria-label={`Siirrä ${nameOf(keys[i])}, paikka ${i + 1}/${keys.length}. Nuolet ylös ja alas siirtävät.`}
      onPointerDown={(e) => start(e, i)}
      onKeyDown={(e) => {
        const to = { ArrowUp: i - 1, ArrowDown: i + 1, Home: 0, End: keys.length - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        e.stopPropagation();
        put(i, to);
      }}>
      <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">{[4, 8, 12].flatMap((y) => [6, 10].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.2" />))}</svg>
    </button>
  );
  return { handle, style, put, dragging: drag?.from, told: <p className="ah-visually-hidden" role="status">{told}</p> };
}

/** The model in hand follows its place: when another takes it, that one is
 * shown instead, and Kumoa brings the first one back. */
export function useFollow(keys: string[], at: string | undefined, setAt: (key: string) => void) {
  const was = useRef(keys);
  useLayoutEffect(() => {
    const i = at ? was.current.indexOf(at) : -1;
    // A model only taken off leaves a shorter list, and stays shown.
    if (i >= 0 && !keys.includes(at!) && keys.length === was.current.length) setAt(keys[i]);
    was.current = keys;
  });
}

/** One track of levels and one sentence on what the chosen one does. */
export function LevelTrack({ db, model, level, onChange, note, size = "inline" }: { db: Db; model: string; level: string; onChange: (level: string) => void; note?: ReactNode; size?: "inline" | "row" }) {
  const m = db.row(model);
  if (m.levels.length < 2) return <p className="mo-level-line">Tällä mallilla on vain yksi ajattelutaso.</p>;
  return (
    <div className="mo-level" data-level={model}>
      <Segmented label={`Ajattelutaso: ${m.label}`} size={size} value={level} onChange={onChange} options={m.levels.map((id) => ({ id, label: thinkingDisplayName(id), title: LEVEL[id][1] }))} />
      <p className="mo-level-line" aria-live="polite">{LEVEL[level][1]}{note ? <> {note}</> : null}</p>
    </div>
  );
}

export function Bars({ kind, n, word, quiet }: { kind: string; n: number; word: string; quiet?: boolean }) {
  return (
    <span className="mo-fact">
      <span className={quiet ? "ah-visually-hidden" : "mo-fact-kind"}>{kind} </span>
      <span className="mo-bars" aria-hidden="true">{[1, 2, 3, 4].map((i) => <i key={i} data-on={i <= n || undefined} />)}</span>
      <span>{word}</span>
    </span>
  );
}
export function Facts({ db, model }: { db: Db; model: string }) {
  const f = db.facts(model);
  return f
    ? <span className="mo-facts"><Bars kind="Nopeus" n={f.speed} word={f.speedWord} /><Bars kind="Kulutus" n={f.cost} word={f.costWord} /></span>
    : <span className="mo-facts mo-dim">Nopeus ja kulutus eivät ole tiedossa</span>;
}

export function RouteHead({ db, provider }: { db: Db; provider: string }) {
  const key = `${provider}/`;
  const more = [db.metered(key) && "maksu käytön mukaan", db.chatOnly(key) && "vain keskusteluihin", db.paused(key) && "ylläpitäjä on keskeyttänyt"].filter(Boolean).join(" · ");
  return (
    <h3 className="mo-route">
      <RouteProviderMark route={provider} size={18} fallback={null} />
      <span>{db.routeName(key)}</span>
      {more ? <span className="mo-dim">{more}</span> : null}
    </h3>
  );
}

export function ModelName({ w, model, level, sub, size = 20 }: { w: World; model: string; level?: string; sub?: ReactNode; size?: number }) {
  return (
    <>
      <ModelGlyph model={model} thinking={level} size={size} />
      <span className="mo-name">{w.db.row(model).label}{sub ? <span className="mo-sub">{sub}</span> : null}</span>
    </>
  );
}

/** A new version waits at the one it could follow. Nothing changes unasked. */
export function NewsStrip({ w, model }: { w: World; model: string }) {
  const n = w.news;
  if (n?.old !== model) return null;
  const fresh = w.db.row(n.fresh).label;
  return (
    <div className="mo-news" role="group" aria-label={`Uusi versio: ${fresh}`}>
      <p><b>{fresh} on ilmestynyt.</b> Vaihto pitää tason ja paikan. Ajastukset ja oletukset eivät vaihdu.</p>
      <div className="mo-acts">
        <ControlButton size="row" variant="primary" data-testid="news-swap" onPress={n.swap}>Vaihda</ControlButton>
        <ControlButton size="row" data-testid="news-both" onPress={n.both}>Pidä molemmat</ControlButton>
        <ControlButton size="row" data-testid="news-keep" onPress={n.keep}>Pidä vanha</ControlButton>
      </div>
    </div>
  );
}

export const SaidLine = ({ said }: { said?: Said }) => (
  <p className="mo-said" role="status">{said ? <><span>{said.text}</span>{said.undo ? <ControlButton size="inline" data-testid="undo" onPress={said.undo}>Kumoa</ControlButton> : null}</> : null}</p>
);

/** The last one stays: an empty list would mean every model in Pi. */
export function DropButton({ w, model, words }: { w: World; model: string; words?: boolean }) {
  const only = w.list.length < 2;
  const label = only ? "Listalla on oltava ainakin yksi malli" : `Ota ${w.db.row(model).label} pois listalta`;
  const props = { "data-testid": `drop:${model}`, "aria-label": label, isDisabled: only, onPress: () => w.drop(model) };
  return words
    ? <ControlButton size="row" {...props}><Icon name="cross" />Ota pois</ControlButton>
    : <IconButton size="row" variant="quiet" {...props}><Icon name="cross" /></IconButton>;
}
export function MoveButtons({ w, model }: { w: World; model: string }) {
  const i = w.list.findIndex((e) => e.model === model);
  const name = w.db.row(model).label;
  return (
    <>
      <IconButton size="row" data-testid={`up:${model}`} aria-label={`Siirrä ${name} ylöspäin`} isDisabled={!i} onPress={() => w.move(i, i - 1)}><Icon name="arrowUp" /></IconButton>
      <IconButton size="row" data-testid={`down:${model}`} aria-label={`Siirrä ${name} alaspäin`} isDisabled={i === w.list.length - 1} onPress={() => w.move(i, i + 1)}><Icon name="arrowDown" /></IconButton>
    </>
  );
}
/** What is worth knowing about a listed model beside its own words. */
export const notes = (w: World, model: string) =>
  [w.db.barred(model) && `${w.db.barred(model)}. ${w.db.paused(model) ? "Malli palaa käyttöön, kun ylläpitäjä sallii sen." : ""}`, w.db.chatOnly(model) && "Käy vain keskusteluihin, ei ajastuksiin.", w.usedBy(model) && `Käytössä: ${w.usedBy(model)}.`].filter(Boolean) as string[];
