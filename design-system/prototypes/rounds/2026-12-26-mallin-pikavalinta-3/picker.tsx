import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { modelDescription, thinkingDisplayName } from "../../../../web/src/components/modelPresentation";
import { modelsText } from "../../../../web/src/text/models";
import { InPlace } from "./inplace";
import { type Pair, USES } from "./models";
import { arrows, LevelTrack, ModelName, RouteHead } from "./parts";
import type { World } from "./world";

const words = modelsText.fi;
export type Auto = { label: string; detail?: string; chosen: boolean; onPick: () => void };
export type Where = "message" | "schedule" | "fallback";
export type ChooseProps = {
  w: World;
  where: Where;
  value?: Pair;
  phone: boolean;
  auto?: Auto;
  /** Why this model cannot be chosen here, beyond what holds everywhere. */
  blocked?: (key: string) => string | undefined;
  onPick: (p: Pair) => void;
};
const HERE: Record<Where, string> = { message: "Vain tähän keskusteluun", schedule: "Vain tähän ajastukseen", fallback: "Vain tähän varamalliin" };
const reasonOf = ({ w, where, blocked }: ChooseProps, key: string) =>
  w.db.barred(key) ?? (where !== "message" && w.db.chatOnly(key) ? "Vain keskusteluihin" : blocked?.(key));

/** A row is a model, and a press takes it with the level its line names. */
function PickRow({ p, model, level, lead }: { p: ChooseProps; model: string; level: string; lead?: string }) {
  const { db } = p.w;
  const reason = reasonOf(p, model);
  const current = p.value?.model === model;
  const sub = reason ? [reason, db.routeName(model)] : [lead, db.row(model).levels.length > 1 ? thinkingDisplayName(level) : undefined, db.payer(model)];
  return (
    <button type="button" className="mo-row" data-pick={model} data-initial={current || undefined} data-current={current || undefined} aria-pressed={current} disabled={!!reason} onClick={() => p.onPick({ model, level })}>
      <ModelName w={p.w} model={model} level={level} sub={sub.filter(Boolean).join(" · ")} />
      {current ? <Icon name="check" /> : null}
    </button>
  );
}

function Short(p: ChooseProps & { onAll: () => void; onEdit: () => void }) {
  const { w, value } = p;
  const own = value && w.levelOf(value.model);
  const outside = value && !w.has(value.model);
  return (
    <>
      <div className="mo-scroll" data-scroll="">
        {p.auto ? (
          <button type="button" className="mo-row" data-pick="auto" data-current={p.auto.chosen || undefined} data-initial={p.auto.chosen || undefined} aria-pressed={p.auto.chosen} onClick={p.auto.onPick}>
            <span className="mo-name">{p.auto.label}{p.auto.detail ? <span className="mo-sub">{p.auto.detail}</span> : null}</span>
            {p.auto.chosen ? <Icon name="check" /> : null}
          </button>
        ) : null}
        {outside ? <PickRow p={p} model={value.model} level={value.level} lead="Nyt, ei listalla" /> : null}
        {p.auto || outside ? <hr className="mo-rule" /> : null}
        {w.list.map((e) => <PickRow key={e.model} p={p} model={e.model} level={e.model === value?.model ? value.level : e.level} lead={w.direction === 2 ? USES[e.use].name : undefined} />)}
      </div>
      {w.news ? (
        <p className="mo-tell"><span>Uusi versio: <b>{w.db.row(w.news.fresh).label}</b></span><ControlButton size="inline" data-testid="news-look" onPress={p.onEdit}>Katso</ControlButton></p>
      ) : null}
      {value && w.db.row(value.model).levels.length > 1 ? (
        <section className="mo-now" aria-label={`Ajattelutaso: ${w.db.row(value.model).label}`}>
          <h3>Ajattelutaso <span className="mo-dim">{w.db.row(value.model).label}</span></h3>
          <LevelTrack db={w.db} model={value.model} level={value.level} onChange={(level) => p.onPick({ model: value.model, level })}
            note={value.level === own ? null : <b>{HERE[p.where]}, oletus on {thinkingDisplayName(own!)}.</b>} />
        </section>
      ) : null}
      <div className="mo-end">
        <ControlButton size="row" variant="quiet" data-testid="all" onPress={p.onAll}>Kaikki mallit</ControlButton>
        <ControlButton size="row" variant="quiet" data-testid="edit" onPress={p.onEdit}><Icon name="pencil" />Muokkaa listaa</ControlButton>
      </div>
    </>
  );
}

function Whole(p: ChooseProps & { onBack: () => void }) {
  const { db } = p.w;
  const [older, setOlder] = useState<string[]>([]);
  return (
    <>
      <header className="mo-top">
        <ControlButton size="row" variant="quiet" data-testid="back" onPress={p.onBack}><Icon name="back" />Takaisin</ControlButton>
        <h2>Kaikki mallit</h2>
      </header>
      <div className="mo-scroll" data-scroll="">
        {db.sections.map((s) => {
          const old = s.models.filter((m) => m.older);
          const all = older.includes(s.provider);
          return (
            <section key={s.provider}>
              <RouteHead db={db} provider={s.provider} />
              {db.paused(`${s.provider}/`) ? null : s.models.filter((m) => all || !m.older).map((m) => {
                const reason = reasonOf(p, m.key);
                return (
                  <button key={m.key} type="button" className="mo-row" data-pick={m.key} data-current={p.value?.model === m.key || undefined} disabled={!!reason} onClick={() => p.onPick({ model: m.key, level: p.w.levelOf(m.key) })}>
                    <ModelName w={p.w} model={m.key} level={p.w.levelOf(m.key)} sub={reason ?? [m.levels.length > 1 ? thinkingDisplayName(p.w.levelOf(m.key)) : null, modelDescription(m.id) ?? (m.older ? "Vanhempi versio" : null)].filter(Boolean).join(" · ")} />
                  </button>
                );
              })}
              {old.length && !all && !db.paused(`${s.provider}/`) ? <ControlButton size="inline" className="mo-older" data-testid={`older:${s.provider}`} onPress={() => setOlder([...older, s.provider])}>{words.older(old.length)}</ControlButton> : null}
            </section>
          );
        })}
      </div>
    </>
  );
}

type Face = "short" | "all" | "edit";
/** The one panel every place opens. Direction 1 edits the list in it. */
export function Choose({ label, trigger, triggerClass, testId, up, intro, start, stay, ...p }: ChooseProps & {
  label: string;
  trigger: ReactNode;
  triggerClass?: string;
  testId: string;
  up?: boolean;
  intro?: ReactNode;
  start?: Face;
  /** The second phone of the review page stays open beside the first. */
  stay?: boolean;
}) {
  const [face, setFace] = useState<Face>();
  const [room, setRoom] = useState<{ maxHeight: number; maxWidth: number; marginTop?: number }>();
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const was = useRef<Face>(undefined);
  const close = (focus: boolean) => { setFace(undefined); if (focus) button.current?.focus(); };
  const onEdit = () => { if (p.w.direction === 0) setFace("edit"); else { setFace(undefined); p.w.edit(); } };
  // The review strip sizes itself first; the panel's room depends on it.
  useEffect(() => { if (start) { const f = requestAnimationFrame(() => setFace(start)); return () => cancelAnimationFrame(f); } }, []);
  useLayoutEffect(() => {
    if (!face || p.phone || !panel.current || !button.current) return;
    const measure = () => {
      const stage = button.current!.closest("[data-stage]")!.getBoundingClientRect();
      const b = button.current!.getBoundingClientRect();
      const main = (button.current!.closest("main") ?? button.current!.closest("[data-stage]")!).getBoundingClientRect();
      const maxWidth = b.right - main.left - 16;
      if (up) { setRoom({ maxHeight: Math.max(260, b.top - stage.top - 16), maxWidth }); return; }
      const below = stage.bottom - box.current!.closest(".sc-models")!.getBoundingClientRect().bottom - 16;
      const list = panel.current!.querySelector(".mo-scroll")!;
      const wants = panel.current!.offsetHeight - list.clientHeight + list.scrollHeight;
      const raise = Math.max(0, Math.min(wants - below, stage.height - below - 24));
      setRoom({ maxHeight: below + raise, maxWidth, marginTop: -raise });
    };
    measure();
    addEventListener("resize", measure);
    return () => removeEventListener("resize", measure);
  }, [face]);
  useLayoutEffect(() => {
    const before = was.current;
    was.current = face;
    if (!face) return;
    const news = face === "edit" ? panel.current!.querySelector<HTMLElement>("[data-testid=news-swap]") : null;
    const at = face === "all" ? "[data-testid=back]" : face === "edit" ? "[data-open-row]" : before === "all" ? "[data-testid=all]" : "[data-initial]";
    const first = news ?? panel.current!.querySelector<HTMLElement>(at) ?? panel.current!.querySelector<HTMLElement>("button:not(:disabled)");
    first?.focus({ preventScroll: true });
    first?.scrollIntoView({ block: "nearest" });
  }, [face]);
  // A pressed control that leaves the panel must not drop the keyboard's place.
  useEffect(() => { if (face && document.activeElement === document.body) panel.current?.querySelector<HTMLElement>("[data-testid=undo], [data-initial], button:not(:disabled)")?.focus({ preventScroll: true }); });
  useEffect(() => {
    if (!face || stay) return;
    const outside = (e: PointerEvent) => { if (!e.composedPath().includes(box.current!)) close(false); };
    document.addEventListener("pointerdown", outside, true);
    return () => document.removeEventListener("pointerdown", outside, true);
  }, [face]);
  const inner = { ...p, auto: p.auto && { ...p.auto, onPick: () => { p.auto!.onPick(); close(true); } }, onPick: (v: Pair) => { p.onPick(v); close(true); } };
  return (
    <div className="mo-pick" ref={box} data-open={face || undefined} data-phone={p.phone || undefined}
      onKeyDown={(e) => {
        if (!face) return;
        if (e.key === "Escape") { if (face === "short") close(true); else setFace("short"); } else arrows(e);
        // The review picker listens for arrows on the document; digits may pass.
        if (!/^\d$/.test(e.key)) e.stopPropagation();
      }}>
      <button type="button" ref={button} className={triggerClass} data-testid={testId} aria-haspopup="dialog" aria-expanded={!!face} aria-label={label} onClick={() => (face ? close(true) : setFace("short"))}>{trigger}</button>
      {face ? (
        <div className="mo-panel" ref={panel} role="dialog" aria-label={face === "edit" ? "Muokkaa listaa" : label} data-face={face} data-up={up || undefined} data-testid="mo-panel" style={p.phone ? undefined : room}>
          {intro && face === "short" ? <p className="mo-intro">{intro}</p> : null}
          {face === "all" ? <Whole {...inner} onBack={() => setFace("short")} /> : face === "edit" ? <InPlace w={p.w} onDone={() => setFace("short")} /> : <Short {...inner} onAll={() => setFace("all")} onEdit={onEdit} />}
        </div>
      ) : null}
    </div>
  );
}
