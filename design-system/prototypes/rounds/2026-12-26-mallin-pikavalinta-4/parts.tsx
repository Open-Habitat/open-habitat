import { type CSSProperties, type PointerEvent as Press, type ReactNode, type RefObject, useLayoutEffect, useRef, useState } from "react";
import { ControlButton, IconButton, Segmented } from "../../../../web/src/components/ControlElements";
import { Icon, type IconName } from "../../../../web/src/components/Icon";
import { ModelGlyph } from "../../../../web/src/components/ModelGlyph";
import { thinkingDisplayName } from "../../../../web/src/components/modelPresentation";
import { barred, cap, extreme, type List, supplier } from "./list";

export const Hidden = ({ children }: { children: ReactNode }) => <span className="ah-visually-hidden">{children}</span>;
/** A mark in place of a word: the word is its name and its tooltip. */
export const Mark = ({ icon, name, tone }: { icon: IconName; name: string; tone?: "new" }) => (
  <span className="ml-mark" data-tone={tone} title={name}><Icon name={icon} /><Hidden>{`, ${name}`}</Hidden></span>
);

/** A listed model as the list and the picker show it. The words differ by
 * version; what a mark or a silence stands for is always read out. */
export function Name({ l, model, level, lead, news }: { l: List; model: string; level: string; lead?: string; news?: boolean }) {
  const { db, t, q } = l;
  const reason = barred(l, model);
  const many = db.row(model).levels.length > 1;
  const shown = many && (q === 0 || (q === 2 && !l.usual(model, level)));
  const sub = q === 1 ? [] : [reason ?? lead, !reason && shown ? thinkingDisplayName(level) : undefined, !reason && db.metered(model) ? t.perUse : undefined].filter(Boolean);
  return (
    <>
      <ModelGlyph model={model} thinking={level} size={20} />
      <span className="ml-name">
        <span>{db.row(model).label}</span>
        {sub.length ? <span className="ml-sub">{cap(sub.join(" · "))}</span> : null}
        <Hidden>{`, ${supplier(l, model)}${many && !shown && !reason ? `, ${t.level} ${thinkingDisplayName(level)}` : ""}`}</Hidden>
      </span>
      {q === 1 ? (
        <>
          {news ? <Mark icon="spark" name={t.isNew} tone="new" /> : null}
          {reason ? <Mark icon="blocked" name={reason} /> : db.metered(model) ? <Mark icon="key" name={t.perUse} /> : null}
        </>
      ) : null}
    </>
  );
}

/** The levels keep their suppliers' names; the sentence says what one is for. */
export function Level({ l, model, level, onChange, say, note }: { l: List; model: string; level: string; onChange: (level: string) => void; say: boolean; note?: string }) {
  const { t } = l;
  const levels = l.db.row(model).levels;
  // One level is nothing to choose, so there is nothing to say either.
  if (levels.length < 2) return null;
  const about = t.levels[level];
  return (
    <div className="ml-level" data-level={model}>
      {l.q === 2 ? <span className="ml-level-icon" title={t.level}><Icon name="thinking" /></span> : <h3 aria-hidden="true">{t.level}</h3>}
      <Segmented label={`${t.level}, ${l.db.row(model).label}`} size="inline" value={level} onChange={onChange} options={levels.map((id) => ({ id, label: thinkingDisplayName(id), title: t.levels[id] }))} />
      <p aria-live="polite">{say ? about : <Hidden>{about}</Hidden>}{note ? <b>{say ? " " : ""}{note}</b> : null}</p>
    </div>
  );
}

export function Bars({ kind, n, word }: { kind: string; n?: number; word: string }) {
  return (
    <span className="ml-fact">
      <Hidden>{`, ${kind} ${word}`}</Hidden>
      {n ? <span className="ml-bars" aria-hidden="true">{[1, 2, 3, 4].map((i) => <i key={i} data-on={i <= n || undefined} />)}</span> : <span aria-hidden="true">–</span>}
    </span>
  );
}
export function facts(l: List, key: string) {
  const f = l.db.facts(key), paid = l.db.metered(key), { t } = l;
  return [
    { kind: t.speed, n: f?.speed, word: f ? t.speeds[f.speed] : t.unknown },
    { kind: paid ? t.price : t.use, n: f?.cost, word: f ? (paid ? t.prices : t.uses)[f.cost] : t.unknown },
  ];
}
/** What sets a supplier apart; a subscription open to everything is silent. */
export function Supplier({ l, provider }: { l: List; provider: string }) {
  const key = `${provider}/`, { db, t, q } = l;
  const paused = db.paused(key);
  const more = paused ? t.paused : q === 1 ? "" : [db.metered(key) && t.perUse, db.chatOnly(key) && t.chatOnly].filter(Boolean).join(" · ");
  return (
    <h3 className="ml-supplier">
      <ModelGlyph model={l.db.all.find((m) => m.provider === provider)!.key} size={18} />
      <span>{supplier(l, key)}{more ? <span className="ml-sub">{more}</span> : null}</span>
      {q === 1 && db.metered(key) && !paused ? <Mark icon="key" name={t.perUse} /> : null}
    </h3>
  );
}
export const lineFor = (l: List, key: string) => barred(l, key) ?? (l.q === 2 ? extreme(l, key) : undefined);

export const Said = ({ l }: { l: List }) => (
  <p className="ml-said" role="status">{l.said ? <><span>{l.said.text}</span>{l.said.undo ? <ControlButton size="inline" data-testid="undo" onPress={l.said.undo}>{l.t.undo}</ControlButton> : null}</> : null}</p>
);
/** One line and one press. What the change keeps needs no words: it can be
 * seen in the row, and Kumoa is there. */
export function News({ l, onSwap, keep }: { l: List; onSwap?: () => void; keep?: boolean }) {
  const n = l.news;
  if (!n) return null;
  return (
    <div className="ml-news">
      <span>{l.t.fresh(l.db.row(n.fresh).label)}</span>
      <ControlButton size="inline" variant="primary" data-testid="news-swap" onPress={() => { n.swap(); onSwap?.(); }}>{l.t.swap}</ControlButton>
      {keep ? <ControlButton size="inline" variant="quiet" data-testid="news-keep" onPress={n.keep}>{l.t.keepOld}</ControlButton> : null}
    </div>
  );
}

/** Order by dragging the handle or by arrow keys on it. A press without a
 * drag shows two arrows in the row, for a hand that does neither. */
export function useOrder(box: RefObject<HTMLElement | null>, l: List) {
  const { t } = l, keys = l.list.map((e) => e.model);
  const nameOf = (key: string) => l.db.row(key).label;
  const [drag, setDrag] = useState<{ from: number; to: number; dy: number; h: number }>();
  const [arrowsAt, setArrowsAt] = useState<string>();
  const [told, setTold] = useState("");
  const dragged = useRef(false);
  const refocus = useRef<string>(undefined);
  useLayoutEffect(() => {
    if (!refocus.current) return;
    const el = box.current?.querySelector<HTMLButtonElement>(refocus.current);
    // At either end the pressed arrow is spent; the other one takes over.
    (el?.disabled ? el.closest(".ml-item")?.querySelector<HTMLElement>(".ml-arrows button:not(:disabled)") : el)?.focus();
    refocus.current = undefined;
  });
  const put = (from: number, to: number, focus: string) => {
    if (to < 0 || to >= keys.length || to === from) return;
    refocus.current = focus;
    setTold(t.at(nameOf(keys[from]), to + 1, keys.length));
    l.move(from, to);
  };
  const start = (e: Press<HTMLElement>, from: number) => {
    dragged.current = false;
    if (e.button || keys.length < 2) return;
    const rows = [...box.current!.querySelectorAll<HTMLElement>("[data-item]")].map((r) => r.getBoundingClientRect());
    const pane = (e.currentTarget as HTMLElement).closest<HTMLElement>("[data-scroll]");
    const y = e.clientY, scroll = pane?.scrollTop ?? 0;
    let last: { from: number; to: number; dy: number; h: number } | undefined;
    const move = (m: PointerEvent) => {
      if (!last && Math.abs(m.clientY - y) < 4) return;
      m.preventDefault();
      dragged.current = true;
      if (pane) {
        const p = pane.getBoundingClientRect();
        if (m.clientY > p.bottom - 28) pane.scrollTop += 10;
        else if (m.clientY < p.top + 28) pane.scrollTop -= 10;
      }
      const dy = m.clientY - y + (pane?.scrollTop ?? 0) - scroll;
      const mid = rows[from].top + rows[from].height / 2 + dy;
      last = { from, dy, h: rows[from].height, to: rows.filter((r, i) => i !== from && r.top + r.height / 2 < mid).length };
      setDrag(last);
    };
    const end = (drop: boolean) => () => {
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", up);
      document.removeEventListener("pointercancel", cancel);
      setDrag(undefined);
      if (drop && last) put(from, last.to, `[data-handle="${keys[from]}"]`);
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
  const handle = (i: number) => {
    const key = keys[i], at = `[data-handle="${key}"]`;
    return (
      <button type="button" className="ml-handle" data-handle={key} disabled={keys.length < 2} aria-expanded={arrowsAt === key} aria-label={t.move(nameOf(key), i + 1, keys.length)}
        onPointerDown={(e) => start(e, i)}
        onClick={() => { if (!dragged.current) setArrowsAt(arrowsAt === key ? undefined : key); dragged.current = false; }}
        onKeyDown={(e) => {
          const to = { ArrowUp: i - 1, ArrowDown: i + 1, Home: 0, End: keys.length - 1 }[e.key];
          if (to === undefined) return;
          e.preventDefault();
          e.stopPropagation();
          put(i, to, at);
        }}>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">{[4, 8, 12].flatMap((y) => [6, 10].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.2" />))}</svg>
      </button>
    );
  };
  const arrows = (i: number) => (keys[i] !== arrowsAt ? null : (
    <span className="ml-arrows">
      <IconButton size="row" variant="quiet" data-testid={`up:${keys[i]}`} aria-label={t.up(nameOf(keys[i]))} isDisabled={!i} onPress={() => put(i, i - 1, `[data-testid="up:${keys[i]}"]`)}><Icon name="arrowUp" /></IconButton>
      <IconButton size="row" variant="quiet" data-testid={`down:${keys[i]}`} aria-label={t.down(nameOf(keys[i]))} isDisabled={i === keys.length - 1} onPress={() => put(i, i + 1, `[data-testid="down:${keys[i]}"]`)}><Icon name="arrowDown" /></IconButton>
    </span>
  ));
  return { handle, arrows, style, dragging: drag?.from, stop: () => { const was = !!arrowsAt; setArrowsAt(undefined); return was; }, told: <p className="ah-visually-hidden" role="status">{told}</p> };
}
