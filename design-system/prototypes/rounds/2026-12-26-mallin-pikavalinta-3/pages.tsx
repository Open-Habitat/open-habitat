import { type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ControlButton, IconButton, Segmented } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { ModelGlyph } from "../../../../web/src/components/ModelGlyph";
import { thinkingDisplayName } from "../../../../web/src/components/modelPresentation";
import { Surface } from "../../../../web/src/components/Surface";
import { modelsText } from "../../../../web/src/text/models";
import { type Row, type Use, USES } from "./models";
import { arrows, Bars, DropButton, Facts, LevelTrack, ModelName, MoveButtons, NewsStrip, notes, RouteHead, SaidLine, useFollow, useOrder } from "./parts";
import type { World } from "./world";

/** The frame both pages share: where one is, what it is for, and the way back. */
function Page({ title, intro, onDone, wide, box, w, children }: { box?: RefObject<HTMLDivElement | null>; title: string; intro: string; onDone: () => void; wide?: boolean; w: World; children: ReactNode }) {
  const top = useRef<HTMLHeadingElement>(null);
  useEffect(() => top.current?.focus({ preventScroll: true }), []);
  return (
    <div ref={box} className="mo-page" data-wide={wide || undefined} data-testid="editor" data-scroll=""
      onKeyDown={(e) => {
        if (e.key === "Escape") onDone(); else arrows(e);
        if (!/^\d$/.test(e.key)) e.stopPropagation();
      }}>
      <header className="mo-page-head">
        <div>
          <p className="mo-crumb">Asetukset › Tekoäly</p>
          <h1 ref={top} tabIndex={-1}>{title}</h1>
        </div>
        <ControlButton size="row" variant="primary" data-testid="done" onPress={onDone}>Valmis</ControlButton>
        <p>{intro}</p>
      </header>
      {children}
      <SaidLine said={w.said} />
    </div>
  );
}

/* ---------- direction 2: the workshop ---------- */
function Detail({ w, model, onAdd, offer }: { w: World; model: string; onAdd: () => void; offer?: boolean }) {
  const { db } = w;
  const m = db.row(model);
  const on = w.has(model);
  const box = useRef<HTMLDivElement>(null);
  // Unfolded under its row on a phone, it may open below the edge.
  useLayoutEffect(() => { if (!offer) box.current?.scrollIntoView({ block: "nearest" }); }, []);
  return (
    <div ref={box} className="mo-detail" data-testid="detail">
      {/* On the bench the list stays as the picker shows it; the offer is here. */}
      {offer && w.news?.old === model ? <NewsStrip w={w} model={model} /> : (
        <>
          <p>{db.about(model)} <span className="mo-dim">{db.payer(model)}.</span></p>
          <Facts db={db} model={model} />
        </>
      )}
      {notes(w, model).map((n) => <p key={n} className="mo-note">{n}</p>)}
      {db.barred(model) && !on ? null : (
        <>
          <h4>{m.levels.length > 1 ? "Ajattelutaso, jolla malli alkaa" : "Ajattelutaso"}</h4>
          <LevelTrack db={db} model={model} level={w.levelOf(model)} onChange={(l) => w.setLevel(model, l)} />
          <div className="mo-acts">
            {on ? <><MoveButtons w={w} model={model} /><DropButton w={w} model={model} words /></> : <ControlButton size="row" variant="primary" data-testid={`put:${model}`} onPress={onAdd}><Icon name="plus" />Lisää listalle</ControlButton>}
          </div>
        </>
      )}
    </div>
  );
}

/** Side by side needs this much page; with less, names in the table break. */
const BENCH = 780;

export function Workshop({ w, onDone }: { w: World; onDone: () => void }) {
  const { db } = w;
  const page = useRef<HTMLDivElement>(null);
  // The page's own width decides, not the window's: the rail takes its share.
  const [narrow, setNarrow] = useState(true);
  const [at, setAt] = useState<string>();
  useLayoutEffect(() => {
    const size = () => setNarrow(page.current!.clientWidth < BENCH);
    size();
    const o = new ResizeObserver(size);
    o.observe(page.current!);
    return () => o.disconnect();
  }, []);
  useLayoutEffect(() => setAt(narrow ? undefined : (w.news?.old ?? w.list[0].model)), [narrow]);
  useFollow(w.list.map((e) => e.model), at, setAt);
  const [older, setOlder] = useState<string[]>([]);
  const [tab, setTab] = useState<"own" | "all">("own");
  const list = useRef<HTMLDivElement>(null);
  const order = useOrder(list, w.list.map((e) => e.model), w.move, (k) => db.row(k).label);
  const pick = (key: string) => setAt(narrow && at === key ? undefined : key);
  const shown = at && db.row(at);
  const add = (key: string) => { w.add(key); setAt(key); };
  const line = (m: Row) => {
    const reason = db.barred(m.key);
    const on = w.has(m.key);
    const f = db.facts(m.key);
    return (
      <div key={m.key} className="mo-cat" data-current={at === m.key || undefined} data-off={!!reason || undefined}>
        <button type="button" className="mo-cat-main" data-see={m.key} aria-pressed={at === m.key} onClick={() => pick(m.key)}>
          <ModelName w={w} model={m.key} level={w.levelOf(m.key)} sub={reason ?? (m.older ? "Vanhempi versio" : db.about(m.key))} />
          {f ? <><Bars quiet kind="Nopeus" n={f.speed} word={f.speedWord} /><Bars quiet kind="Kulutus" n={f.cost} word={f.costWord} /></> : <span className="mo-fact mo-unknown mo-dim">Ei tietoa</span>}
        </button>
        <IconButton size="row" variant={on ? "quiet" : "secondary"} data-testid={`toggle:${m.key}`} aria-pressed={on} aria-label={on ? `${m.label} on listalla. Ota pois` : `Lisää ${m.label} listalle`} isDisabled={(!!reason && !on) || (on && w.list.length < 2)} onPress={() => (on ? w.drop(m.key) : add(m.key))}><Icon name={on ? "check" : "plus"} /></IconButton>
        {narrow && at === m.key ? <Detail w={w} model={m.key} onAdd={() => add(m.key)} /> : null}
      </div>
    );
  };
  const own = (
    <div className="mo-side">
      <Surface pad="none" className="mo-own" aria-label="Oma lista" as="section">
        <header className="mo-own-head">{narrow ? null : <h2>Oma lista</h2>}<span className="mo-dim">Näin se on valitsimessa</span></header>
        {w.fresh ? <p className="mo-start">Aloitat näillä. Ota pois ne, joita et tarvitse. Mikään ei muutu listalla ilman sinua.</p> : null}
        <div ref={list} role="list" aria-label="Oma lista" className="mo-own-rows" data-scroll="">
          {w.list.map((e, i) => (
            <div key={e.model} role="listitem" className="mo-item" data-item={e.model} data-order="" data-unfolded={(narrow && at === e.model) || undefined} data-current={(!narrow && at === e.model) || undefined} data-drag={order.dragging === i || undefined} style={order.style(i)}>
              {order.handle(i)}
              <button type="button" className="mo-item-main" data-open-row={e.model} aria-pressed={at === e.model} onClick={() => pick(e.model)}>
                <ModelName w={w} model={e.model} level={e.level} sub={db.barred(e.model) ?? [!narrow && w.news?.old === e.model && <b key="n">Uusi versio</b>, db.row(e.model).levels.length > 1 && (narrow ? <b key="l" className="mo-lv">{thinkingDisplayName(e.level)}</b> : thinkingDisplayName(e.level)), db.payer(e.model)].filter(Boolean).flatMap((x, n, l) => (n ? [narrow && n === 1 && l.length > 1 ? " " : " · ", x] : [x]))} />
              </button>
              <DropButton w={w} model={e.model} />
              {narrow ? <NewsStrip w={w} model={e.model} /> : null}
              {narrow && at === e.model ? <Detail w={w} model={e.model} onAdd={() => {}} /> : null}
            </div>
          ))}
        </div>
        {order.told}
      </Surface>
      {!narrow && shown ? (
        <Surface as="section" level="sunken" aria-label={shown.label} className="mo-about">
          <h3><ModelGlyph model={shown.key} thinking={w.levelOf(shown.key)} size={20} />{shown.label}</h3>
          <Detail offer w={w} model={shown.key} onAdd={() => add(shown.key)} />
        </Surface>
      ) : null}
    </div>
  );
  const everything = (
    <section className="mo-catalog" aria-label="Kaikki mallit">
      {narrow ? null : <h2>Kaikki mallit</h2>}
      {db.sections.map((s) => {
        const old = s.models.filter((m) => m.older && !w.has(m.key));
        const all = older.includes(s.provider);
        return (
          <section key={s.provider}>
            <div className="mo-cat-head"><RouteHead db={db} provider={s.provider} />{db.paused(`${s.provider}/`) ? null : <><span aria-hidden="true">Nopeus</span><span aria-hidden="true">Kulutus</span></>}</div>
            <Surface pad="none" divided>
              {s.models.filter((m) => all || !m.older || w.has(m.key)).map(line)}
            </Surface>
            {old.length && !all ? <ControlButton size="inline" className="mo-older" data-testid={`older:${s.provider}`} onPress={() => setOlder([...older, s.provider])}>{modelsText.fi.older(old.length)}</ControlButton> : null}
          </section>
        );
      })}
    </section>
  );
  return (
    <Page w={w} box={page} wide title="Mallit" intro="Listasi näkyy kaikkialla, missä malli valitaan: viesteissä, ajastuksissa ja asetuksissa." onDone={onDone}>
      {narrow ? (
        <>
          <Segmented className="mo-tabs" label="Näytä" size="row" value={tab} onChange={(t) => { setTab(t); setAt(undefined); }} options={[{ id: "own", label: `Oma lista (${w.list.length})` }, { id: "all", label: "Kaikki mallit" }]} />
          {tab === "own" ? own : everything}
        </>
      ) : <div className="mo-bench">{own}{everything}</div>}
    </Page>
  );
}

/* ---------- direction 3: by what the work is ---------- */
function Candidates({ w, use, now, onPick, onClose }: { w: World; use: Use; now?: string; onPick: (key: string) => void; onClose: () => void }) {
  const { db } = w;
  const [rest, setRest] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    box.current?.querySelector<HTMLElement>("[data-take]:not(:disabled)")?.focus({ preventScroll: true });
    box.current?.scrollIntoView({ block: "nearest" });
  }, []);
  const all = db.all.filter((m) => m.key !== now && w.list.find((e) => e.model === m.key)?.use !== use);
  // The same model from a subscription already covers the paid key.
  const fit = all.filter((m) => !m.older && db.fits(m.key, use) && !(db.metered(m.key) && db.all.some((o) => o.id === m.id && !db.metered(o.key))));
  const row = (m: Row) => {
    const taken = w.list.find((e) => e.model === m.key);
    const reason = db.barred(m.key) ?? (taken && `Jo kohdassa ${USES[taken.use].name}`);
    const f = db.facts(m.key);
    return (
      <button key={m.key} type="button" className="mo-row mo-cand" data-take={m.key} disabled={!!reason} onClick={() => onPick(m.key)}>
        <ModelName w={w} model={m.key} level={w.levelOf(m.key)} sub={reason ?? `${m.older ? "Vanhempi versio" : db.about(m.key)} ${db.payer(m.key)}.`} />
        {f && !reason ? <><Bars kind="Nopeus" n={f.speed} word={f.speedWord} /><Bars kind="Kulutus" n={f.cost} word={f.costWord} /></> : null}
      </button>
    );
  };
  return (
    <div ref={box} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}>
      <Surface level="sunken" pad="none" className="mo-cands" role="group" aria-label={`Valitse malli: ${USES[use].name}`}>
        <header><h3>Sopii tähän</h3><IconButton size="row" variant="quiet" data-testid="cands-close" aria-label="Sulje" onPress={onClose}><Icon name="cross" /></IconButton></header>
        {fit.map(row)}
        {rest ? <><h3 className="mo-cands-rest">Muut</h3>{all.filter((m) => !fit.includes(m)).map(row)}</> : <ControlButton size="inline" className="mo-older" data-testid="cands-rest" onPress={() => setRest(true)}>{`Näytä muut (${all.length - fit.length})`}</ControlButton>}
      </Surface>
    </div>
  );
}

export function ByWork({ w, onDone }: { w: World; onDone: () => void }) {
  const { db } = w;
  /** The open chooser: a use's next model ("+use"), or the one it replaces. */
  const [open, setOpen] = useState<string>();
  const box = useRef<HTMLDivElement>(null);
  const back = useRef<string>(undefined);
  const order = useOrder(box, w.uses, w.moveUse, (u) => USES[u as Use].name);
  useEffect(() => {
    if (!back.current) return;
    box.current?.querySelector<HTMLElement>(`[data-testid="${back.current}"]`)?.focus();
    back.current = undefined;
  });
  const shut = (focus: string) => { back.current = focus; setOpen(undefined); };
  return (
    <Page w={w} title="Mitä käytät mihinkin" intro="Näistä valitset, kun kirjoitat viestiä tai teet ajastusta." onDone={onDone}>
      {w.fresh ? <p className="mo-start">Ehdotus tilauksistasi. Vaihda, mitä haluat. Mikään ei muutu ilman sinua.</p> : null}
      <div className="mo-uses" ref={box}>
        {w.uses.map((u, i) => {
          const own = w.list.filter((e) => e.use === u);
          return (
            <Surface key={u} as="section" pad="none" className="mo-use" aria-label={USES[u].name} data-order="" data-drag={order.dragging === i || undefined} style={order.style(i)}>
              <header>
                {order.handle(i)}
                <h2>{USES[u].name}<span className="mo-sub">{USES[u].about}</span></h2>
                {i ? <IconButton size="row" variant="quiet" data-testid={`up-use:${u}`} aria-label={`Siirrä ${USES[u].name} ylemmäs`} onPress={() => w.moveUse(i, i - 1)}><Icon name="arrowUp" /></IconButton> : null}
                {own.length && open !== `+${u}` ? <ControlButton size="row" variant="quiet" data-testid={`more:${u}`} aria-label={`Lisää toinen malli: ${USES[u].name}`} onPress={() => setOpen(`+${u}`)}><Icon name="plus" />Toinen malli</ControlButton> : null}
              </header>
              {own.map((e, j) => (
                <div key={e.model} className="mo-slot" data-item={e.model}>
                  <div className="mo-slot-head">
                    <ModelName w={w} model={e.model} level={e.level} size={24} sub={db.barred(e.model) ?? `${db.about(e.model)} ${db.payer(e.model)}.`} />
                    <div className="mo-acts">
                      {j ? <IconButton size="row" variant="quiet" data-testid={`first:${e.model}`} aria-label={`Nosta ${db.row(e.model).label} ensimmäiseksi`} onPress={() => { const at = w.list.findIndex((x) => x.model === e.model); w.move(at, at - 1); }}><Icon name="arrowUp" /></IconButton> : null}
                      <ControlButton size="row" data-testid={`change:${e.model}`} aria-expanded={open === e.model} aria-label={`Vaihda ${db.row(e.model).label}`} onPress={() => setOpen(open === e.model ? undefined : e.model)}>Vaihda</ControlButton>
                      <DropButton w={w} model={e.model} />
                    </div>
                  </div>
                  <NewsStrip w={w} model={e.model} />
                  {open === e.model ? <Candidates w={w} use={u} now={e.model} onPick={(k) => { w.replace(e.model, k); shut(`change:${k}`); }} onClose={() => shut(`change:${e.model}`)} /> : null}
                  <LevelTrack db={db} model={e.model} level={e.level} onChange={(l) => w.setLevel(e.model, l)} />
                  {notes(w, e.model).map((n) => <p key={n} className="mo-note">{n}</p>)}
                </div>
              ))}
              {open === `+${u}` ? <div className="mo-slot"><Candidates w={w} use={u} onPick={(k) => { w.add(k, u); shut(`change:${k}`); }} onClose={() => shut(`more:${u}`)} /></div> : own.length ? null : (
                <footer>
                  <span className="mo-dim">Ei mallia. Tämä kohta ei näy valitsimessa.</span>
                  <ControlButton size="row" data-testid={`more:${u}`} onPress={() => setOpen(`+${u}`)}><Icon name="plus" />Valitse malli</ControlButton>
                </footer>
              )}
            </Surface>
          );
        })}
      </div>
      {order.told}
      <p className="mo-dim mo-foot">Sama malli voi olla vain yhdessä kohdassa, koska sillä on yksi oletustaso.</p>
    </Page>
  );
}
