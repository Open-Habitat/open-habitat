import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ControlButton, IconButton, Segmented } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { ModelGlyph } from "../../../../web/src/components/ModelGlyph";
import { Surface } from "../../../../web/src/components/Surface";
import type { Row } from "../2026-12-26-mallin-pikavalinta-3/models";
import { arrows } from "../2026-12-26-mallin-pikavalinta-3/parts";
import { barred, cap, goodFor, type List } from "./list";
import { Bars, facts, Hidden, Level, lineFor, Mark, Name, News, Said, Supplier, useOrder } from "./parts";

/** The two lists stand side by side when the page has this much room, which a
 * 900 px window beside its rail still leaves. Round 3's words needed 780. */
const BENCH = [586, 560, 560];

export function Page({ l, onDone }: { l: List; onDone: () => void }) {
  const { db, t, q } = l;
  const page = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLHeadingElement>(null);
  const [narrow, setNarrow] = useState<boolean>();
  const [at, setAt] = useState<string>();
  const [tab, setTab] = useState<"own" | "all">("own");
  const [older, setOlder] = useState<string[]>([]);
  const rows = useRef<HTMLDivElement>(null);
  const order = useOrder(rows, l);
  const focus = useRef<string>(undefined);
  useEffect(() => top.current?.focus({ preventScroll: true }), []);
  useLayoutEffect(() => {
    const size = () => setNarrow(page.current!.clientWidth < BENCH[q]);
    size();
    const o = new ResizeObserver(size);
    o.observe(page.current!);
    return () => o.disconnect();
  }, []);
  useLayoutEffect(() => { if (narrow !== undefined) setAt(narrow ? undefined : (l.news?.old ?? l.list[0].model)); }, [narrow]);
  // The model in hand follows its place: a new version, or Kumoa, takes it.
  const keys = l.list.map((e) => e.model);
  const was = useRef(keys);
  useLayoutEffect(() => {
    const i = at ? was.current.indexOf(at) : -1;
    if (i >= 0 && !keys.includes(at!)) {
      if (keys.length === was.current.length) setAt(keys[i]);
      else if (q !== 1) setAt(narrow ? undefined : keys[Math.min(i, keys.length - 1)]);
    }
    was.current = keys;
  });
  // A control that a press takes away hands the keyboard its successor.
  useEffect(() => {
    if (!focus.current) return;
    const el = page.current?.querySelector<HTMLElement>(focus.current);
    focus.current = undefined;
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: "nearest" });
  });
  const see = (key: string) => setAt(narrow && at === key ? undefined : key);
  const add = (key: string) => {
    l.add(key);
    setAt(key);
    if (q !== 1) focus.current = db.row(key).levels.length > 1 ? `[data-level="${key}"] button[aria-pressed=true]` : narrow ? "[data-testid=segment-all]" : `[data-open-row="${key}"]`;
  };
  const drop = (key: string) => {
    const i = keys.indexOf(key), next = keys[i + 1] ?? keys[i - 1];
    if (l.drop(key) && q !== 1) focus.current = `[data-open-row="${next}"]`;
  };
  const level = (key: string) => (l.has(key) && !barred(l, key) ? <Level l={l} model={key} level={l.levelOf(key)} onChange={(v) => l.setLevel(key, v)} say={q !== 2 || !l.usual(key, l.levelOf(key))} /> : null);

  /** Version 2 says everything of one model here, and changes it here. */
  const all = (key: string) => {
    const reason = barred(l, key), on = l.has(key);
    const odd = [db.metered(key) && t.perUse, db.chatOnly(key) && t.chatOnly].filter(Boolean).join(" · ");
    return (
      <div className="ml-about-all">
        {reason ? <p className="ml-reason">{reason}</p> : <p>{goodFor(l, key) ?? t.unknown}{odd ? <span className="ml-dim"> · {odd}</span> : null}</p>}
        {reason || !db.facts(key) ? null : <p className="ml-facts">{facts(l, key).map((f) => <span key={f.kind}><span aria-hidden="true">{f.kind}</span><Bars {...f} /></span>)}</p>}
        {l.news?.old === key ? <News l={l} keep /> : null}
        {level(key)}
        {reason && !on ? null : <ControlButton size="row" variant={on ? "secondary" : "primary"} data-testid={on ? `drop:${key}` : `add:${key}`} aria-label={on ? t.dropName(db.row(key).label) : t.addName(db.row(key).label)} onPress={() => (on ? drop(key) : add(key))}><Icon name={on ? "cross" : "plus"} />{on ? t.drop : t.add}</ControlButton>}
      </div>
    );
  };

  const own = (
    <section className="ml-side" aria-label={t.own}>
      {narrow ? null : <h2 className={q === 2 ? "ah-visually-hidden" : undefined}>{t.own}</h2>}
      <Surface pad="none" className="ml-own">
        <div ref={rows} role="list" aria-label={t.own} data-scroll="" className="ml-rows">
          {l.list.map((e, i) => {
            const here = at === e.model, unfold = here && (narrow || q === 2);
            const under = unfold ? (q === 1 ? all(e.model) : level(e.model)) : null;
            const news = q !== 1 && l.news?.old === e.model ? <News l={l} keep /> : null;
            return (
              <div key={e.model} role="listitem" className="ml-item" data-item={e.model} data-current={here || undefined} data-drag={order.dragging === i || undefined} style={order.style(i)}>
                {order.handle(i)}
                <button type="button" className="ml-main" data-open-row={e.model} data-off={!!barred(l, e.model) || undefined} aria-pressed={here} onClick={() => see(e.model)}><Name l={l} model={e.model} level={e.level} news={l.news?.old === e.model} /></button>
                {order.arrows(i) ?? (q === 1 ? null : <IconButton size="row" variant="quiet" className="ml-drop" data-testid={`drop:${e.model}`} aria-label={t.dropName(db.row(e.model).label)} onPress={() => drop(e.model)}><Icon name="cross" /></IconButton>)}
                {news || under ? <div className="ml-under">{news}{under}</div> : null}
              </div>
            );
          })}
        </div>
        {order.told}
      </Surface>
      {narrow || q === 2 || !at || (q === 0 && !level(at)) ? null : (
        <Surface as="section" level="sunken" className="ml-about" aria-label={db.row(at).label}>
          <h2><ModelGlyph model={at} size={20} />{db.row(at).label}</h2>
          {q === 1 ? all(at) : level(at)}
        </Surface>
      )}
    </section>
  );

  const line = (m: Row) => {
    const on = l.has(m.key), reason = barred(l, m.key), here = at === m.key, name = m.label;
    const text = (
      <>
        <span className="ml-name"><span>{name}</span>{q !== 1 && lineFor(l, m.key) ? <span className="ml-sub">{lineFor(l, m.key)}</span> : null}</span>
        {q === 0 && !reason ? <><span className="ml-for">{goodFor(l, m.key)}</span>{facts(l, m.key).map((f) => <Bars key={f.kind} {...f} />)}</> : null}
        {q === 1 && reason ? <Mark icon="blocked" name={reason} /> : null}
      </>
    );
    const tick = <span className="ml-tick" title={cap(t.listed)}><Icon name="check" /><Hidden>{`, ${t.listed}`}</Hidden></span>;
    return (
      <div key={m.key} className="ml-line" data-current={(here && (q === 1 || (narrow && on))) || undefined} data-off={!!reason || undefined}>
        {q === 1
          ? <button type="button" className="ml-text" data-see={m.key} aria-pressed={here} onClick={() => see(m.key)}>{text}{on ? tick : null}</button>
          : <div className="ml-text">{text}</div>}
        {q === 1 ? null : on ? tick : reason ? <span /> : <IconButton size="row" variant="quiet" data-testid={`add:${m.key}`} aria-label={t.addName(name)} onPress={() => add(m.key)}><Icon name="plus" /></IconButton>}
        {narrow && here && (q === 1 || on) ? <div className="ml-under">{q === 1 ? all(m.key) : level(m.key)}</div> : null}
      </div>
    );
  };
  let said = "";
  const everything = (
    <section className="ml-all" aria-label={t.all}>
      {narrow ? null : <h2 className={q === 2 ? "ah-visually-hidden" : undefined}>{t.all}</h2>}
      <Surface pad="none" className="ml-table">
        {db.sections.map((s) => {
          const paused = db.paused(`${s.provider}/`);
          const old = s.models.filter((m) => m.older && !l.has(m.key)), open = older.includes(s.provider);
          // The column's name is said where it begins and where it changes.
          const cost = db.metered(`${s.provider}/`) ? t.price : t.use, heads = q === 0 && !paused && cost !== said;
          if (heads) said = cost;
          return (
            <section key={s.provider}>
              <header className="ml-sect"><Supplier l={l} provider={s.provider} />{heads ? <><span aria-hidden="true">{t.speed}</span><span aria-hidden="true">{cost}</span></> : null}</header>
              {paused ? null : s.models.filter((m) => open || !m.older || l.has(m.key)).map(line)}
              {old.length && !open && !paused ? <button type="button" className="ml-older" data-testid={`older:${s.provider}`} onClick={() => setOlder([...older, s.provider])}>{t.older(old.length)}<Icon name="down" /></button> : null}
            </section>
          );
        })}
      </Surface>
    </section>
  );
  return (
    <div ref={page} className="ml-page" data-q={q} data-narrow={narrow || undefined} data-testid="editor" data-scroll=""
      onKeyDown={(e) => {
        if (e.key === "Escape") { if (!order.stop()) onDone(); } else arrows(e);
        if (!/^\d$/.test(e.key)) e.stopPropagation();
      }}>
      <header className="ml-head">
        <IconButton size="row" variant="quiet" data-testid="done" aria-label={t.back} onPress={onDone}><Icon name="back" /></IconButton>
        <h1 ref={top} tabIndex={-1}>{t.title}</h1>
      </header>
      {narrow === undefined ? null : narrow ? (
        <>
          <Segmented className="ml-tabs" label={t.title} size="row" value={tab} onChange={(v) => { setTab(v); setAt(undefined); }} options={[{ id: "own", label: t.ownTab(l.list.length) }, { id: "all", label: t.all }]} />
          {tab === "own" ? own : everything}
        </>
      ) : <div className="ml-bench">{own}{everything}</div>}
      <Said l={l} />
    </div>
  );
}
