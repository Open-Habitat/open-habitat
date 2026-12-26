import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ControlButton, IconButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import type { Pair } from "../2026-12-26-mallin-pikavalinta-3/models";
import { arrows } from "../2026-12-26-mallin-pikavalinta-3/parts";
import { barred, goodFor, type List } from "./list";
import { Hidden, Level, lineFor, Mark, Name, News, Said, Supplier } from "./parts";

type Props = { l: List; value: Pair; phone: boolean; onPick: (p: Pair) => void; onEdit: () => void; start?: boolean; stay?: boolean };

/** The panel over the message field: a row is a model, a press takes it. */
export function Picker({ l, value, phone, onPick, onEdit, start, stay }: Props) {
  const { db, t, q } = l;
  const [face, setFace] = useState<"short" | "all">();
  const [older, setOlder] = useState<string[]>([]);
  const [room, setRoom] = useState<{ maxHeight: number; maxWidth: number }>();
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const was = useRef<string>(undefined);
  const close = (focus: boolean) => { setFace(undefined); if (focus) button.current?.focus(); };
  const take = (p: Pair) => { onPick(p); close(true); };
  // The review strip sizes itself first; the panel's room depends on it.
  useEffect(() => { if (start) { const f = requestAnimationFrame(() => setFace("short")); return () => cancelAnimationFrame(f); } }, []);
  useLayoutEffect(() => {
    if (!face || phone) return;
    const size = () => {
      const stage = button.current!.closest("[data-stage]")!.getBoundingClientRect(), b = button.current!.getBoundingClientRect();
      setRoom({ maxHeight: Math.max(260, b.top - stage.top - 16), maxWidth: b.right - button.current!.closest("main")!.getBoundingClientRect().left - 16 });
    };
    size();
    addEventListener("resize", size);
    return () => removeEventListener("resize", size);
  }, [face]);
  useLayoutEffect(() => {
    const before = was.current;
    was.current = face;
    if (!face) return;
    const el = panel.current!.querySelector<HTMLElement>(face === "all" ? "[data-testid=back]" : before === "all" ? "[data-testid=all]" : "[data-initial]");
    el?.focus({ preventScroll: true });
    if (face === "short") el?.scrollIntoView({ block: "nearest" });
  }, [face]);
  useEffect(() => { if (face && document.activeElement === document.body) panel.current?.querySelector<HTMLElement>("[data-testid=undo], [data-initial], button:not(:disabled)")?.focus({ preventScroll: true }); });
  useEffect(() => {
    if (!face || stay) return;
    const outside = (e: PointerEvent) => { if (!e.composedPath().includes(box.current!)) close(false); };
    document.addEventListener("pointerdown", outside, true);
    return () => document.removeEventListener("pointerdown", outside, true);
  }, [face]);

  const row = (model: string, level: string, lead?: string) => {
    const now = value.model === model;
    return (
      <button key={model} type="button" className="ml-row" data-pick={model} data-initial={now || undefined} data-current={now || undefined} aria-pressed={now} disabled={!!barred(l, model)} onClick={() => take({ model, level })}>
        <Name l={l} model={model} level={level} lead={lead} />{now ? <Icon name="check" /> : null}
      </button>
    );
  };
  const outside = !l.has(value.model);
  const other = value.level !== l.levelOf(value.model);
  const swap = () => { if (l.news!.old === value.model) onPick({ ...value, model: l.news!.fresh }); };
  const label = `${t.title}: ${db.pairName(value)}`;
  return (
    <div className="mo-pick" ref={box} data-open={face || undefined} data-phone={phone || undefined}
      onKeyDown={(e) => {
        if (!face) return;
        if (e.key === "Escape") { if (face === "all") setFace("short"); else close(true); } else arrows(e);
        if (!/^\d$/.test(e.key)) e.stopPropagation();
      }}>
      <button type="button" ref={button} className="mo-chip" data-testid="chip" aria-haspopup="dialog" aria-expanded={!!face} aria-label={label} onClick={() => (face ? close(true) : setFace("short"))}><ModelChip model={value.model} thinking={value.level} models={db.catalog} className="md-pill" /></button>
      {face ? (
        <div className="ml-panel" ref={panel} role="dialog" aria-label={label} data-q={q} data-face={face} data-testid="ml-panel" style={phone ? undefined : room}>
          {face === "short" ? (
            <>
              <div className="ml-scroll" data-scroll="">
                {outside ? <>{row(value.model, value.level, q === 1 ? undefined : t.outside)}<hr /></> : null}
                {l.list.map((e) => row(e.model, e.model === value.model ? value.level : e.level))}
              </div>
              {l.news ? <div className="ml-foot"><News l={l} onSwap={swap} /></div> : null}
              <Said l={l} />
              {db.row(value.model).levels.length > 1 ? (
                <div className="ml-foot"><Level l={l} model={value.model} level={value.level} onChange={(level) => take({ model: value.model, level })} say={q !== 2} note={other ? t.onlyHere : undefined} /></div>
              ) : null}
              <div className="ml-end">
                <ControlButton size="row" variant="quiet" data-testid="all" onPress={() => setFace("all")}>{t.all}</ControlButton>
                <IconButton size="row" variant="quiet" data-testid="edit" aria-label={t.edit} onPress={() => { close(false); onEdit(); }}><Icon name="pencil" /></IconButton>
              </div>
            </>
          ) : (
            <>
              <header className="ml-top"><IconButton size="row" variant="quiet" data-testid="back" aria-label={t.back} onPress={() => setFace("short")}><Icon name="back" /></IconButton><h2>{t.all}</h2></header>
              <div className="ml-scroll" data-scroll="">
                {db.sections.map((s) => {
                  const paused = db.paused(`${s.provider}/`), old = s.models.filter((m) => m.older), open = older.includes(s.provider);
                  return (
                    <section key={s.provider}>
                      <header className="ml-sect"><Supplier l={l} provider={s.provider} /></header>
                      {paused ? null : s.models.filter((m) => open || !m.older).map((m) => {
                        const reason = barred(l, m.key), sub = q === 0 ? (reason ?? goodFor(l, m.key)) : q === 2 ? lineFor(l, m.key) : undefined, now = value.model === m.key;
                        return (
                          <button key={m.key} type="button" className="ml-row" data-pick={m.key} data-current={now || undefined} aria-pressed={now} disabled={!!reason} onClick={() => take({ model: m.key, level: l.levelOf(m.key) })}>
                            <span className="ml-name"><span>{m.label}</span>{sub ? <span className="ml-sub">{sub}</span> : null}{q === 1 && !reason ? <Hidden>{`, ${goodFor(l, m.key) ?? t.unknown}`}</Hidden> : null}</span>
                            {q === 1 && reason ? <Mark icon="blocked" name={reason} /> : null}{now ? <Icon name="check" /> : null}
                          </button>
                        );
                      })}
                      {old.length && !open && !paused ? <button type="button" className="ml-older" data-testid={`older:${s.provider}`} onClick={() => setOlder([...older, s.provider])}>{t.older(old.length)}<Icon name="down" /></button> : null}
                    </section>
                  );
                })}
              </div>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
