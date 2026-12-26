import { useLayoutEffect, useRef, useState } from "react";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { thinkingDisplayName } from "../../../../web/src/components/modelPresentation";
import { RadioGroup } from "../../../../web/src/components/Primitives";
import { modelsText } from "../../../../web/src/text/models";
import { LEVEL } from "./models";
import { DropButton, MoveButtons, ModelName, NewsStrip, notes, RouteHead, SaidLine, useFollow, useOrder } from "./parts";
import type { World } from "./world";

/** Direction 1: the picker itself opens for editing, where it stands. */
export function InPlace({ w, onDone }: { w: World; onDone: () => void }) {
  const { db } = w;
  const [open, setOpen] = useState<string>();
  const [older, setOlder] = useState<string[]>([]);
  const list = useRef<HTMLDivElement>(null);
  const added = useRef<string>(undefined);
  const order = useOrder(list, w.list.map((e) => e.model), w.move, (k) => db.row(k).label);
  useFollow(w.list.map((e) => e.model), open, setOpen);
  // A model just added opens at its place, so its level is the next thing at hand.
  useLayoutEffect(() => {
    if (!added.current) return;
    const row = list.current!.querySelector<HTMLElement>(`[data-item="${added.current}"]`);
    added.current = undefined;
    row?.scrollIntoView({ block: "nearest" });
    row?.querySelector<HTMLElement>("[data-open-row]")?.focus({ preventScroll: true });
  });
  return (
    <>
      <header className="mo-top">
        <h2>Oma lista</h2>
        <span className="mo-dim">{w.list.length}</span>
        <ControlButton size="row" variant="primary" className="mo-right" data-testid="done" onPress={onDone}>Valmis</ControlButton>
      </header>
      <div className="mo-scroll mo-edit" data-scroll="">
        {w.fresh ? <p className="mo-start">Aloitat näillä. Ota pois ne, joita et tarvitse. Mikään ei muutu listalla ilman sinua.</p> : null}
        <div ref={list} role="list" aria-label="Oma lista">
          {w.list.map((e, i) => {
            const m = db.row(e.model);
            const on = open === e.model;
            const about = notes(w, e.model);
            return (
              <div key={e.model} role="listitem" className="mo-item" data-item={e.model} data-order="" data-unfolded={on || undefined} data-drag={order.dragging === i || undefined} style={order.style(i)}>
                {order.handle(i)}
                <button type="button" className="mo-item-main" data-open-row={e.model} aria-expanded={on} onClick={() => setOpen(on ? undefined : e.model)}>
                  <ModelName w={w} model={e.model} level={e.level} sub={db.barred(e.model) ?? (m.levels.length > 1 ? <><b className="mo-lv">{thinkingDisplayName(e.level)}</b> {LEVEL[e.level][0]}</> : "yksi ajattelutaso")} />
                </button>
                <DropButton w={w} model={e.model} />
                <NewsStrip w={w} model={e.model} />
                {on ? (
                  <div className="mo-unfold">
                    <p>{db.about(e.model)} <span className="mo-dim">{db.payer(e.model)}.</span></p>
                    {about.map((n) => <p key={n} className="mo-note">{n}</p>)}
                    {m.levels.length > 1 ? (
                      <RadioGroup label="Ajattelutaso, jolla malli alkaa" value={e.level} onChange={(l) => w.setLevel(e.model, l)} options={m.levels.map((l) => ({ value: l, label: thinkingDisplayName(l), description: LEVEL[l][1] }))} />
                    ) : null}
                    <div className="mo-acts"><span className="mo-note">Paikka listalla</span><MoveButtons w={w} model={e.model} /></div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
        {order.told}
        <h2 className="mo-more-head">Lisää listalle</h2>
        {db.sections.map((s) => {
          const rest = s.models.filter((m) => !w.has(m.key));
          const old = rest.filter((m) => m.older);
          const all = older.includes(s.provider);
          if (!rest.length) return null;
          return (
            <section key={s.provider}>
              <RouteHead db={db} provider={s.provider} />
              {db.paused(`${s.provider}/`) ? null : rest.filter((m) => all || !m.older).map((m) => {
                const reason = db.barred(m.key);
                return (
                  <button key={m.key} type="button" className="mo-row mo-add" data-add={m.key} disabled={!!reason} aria-label={`Lisää ${m.label} listalle`} onClick={() => { added.current = m.key; setOpen(m.key); w.add(m.key); }}>
                    <ModelName w={w} model={m.key} level={w.levelOf(m.key)} sub={reason ?? (m.older ? "Vanhempi versio" : db.about(m.key))} />
                    {reason ? null : <Icon name="plus" />}
                  </button>
                );
              })}
              {old.length && !all && !db.paused(`${s.provider}/`) ? <ControlButton size="inline" className="mo-older" data-testid={`older:${s.provider}`} onPress={() => setOlder([...older, s.provider])}>{modelsText.fi.older(old.length)}</ControlButton> : null}
            </section>
          );
        })}
      </div>
      <SaidLine said={w.said} />
    </>
  );
}
