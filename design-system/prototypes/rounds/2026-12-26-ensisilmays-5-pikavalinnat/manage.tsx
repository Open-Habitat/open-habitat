import { type KeyboardEvent, type PointerEvent as Press, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { add, type Choice, first, listed, move } from "./choice";
import { ABOUT, lastUsed, nameOf, seen, titleOf, useOf, type World } from "./data";
import { cycle, Name, PlaceDialog, PlaceIcon, usePlacement } from "./places";

// The three ways to have a say: a button's own menu, a list of one's own,
// and the workspace's own page. Each only asks; the scene keeps the choice.

const usedLine = (world: World, id: string) => {
  const u = useOf(world, id);
  return u.days ? `Käytössä ${u.days} päivänä 4 viikon aikana` : `Käytetty viimeksi: ${lastUsed(u)}`;
};

/* ---------- 1: the button's menu ---------- */

type Item = { id: string; word: ReactNode; sub?: ReactNode; checked?: boolean; line?: boolean; run: () => void };
export function PlaceMenu({ world, id, anchor, held, home, comes, touched, onClose, act }: {
  world: World; id: string; anchor: HTMLElement; held: boolean; home: boolean; comes?: string; touched: boolean; onClose: () => void;
  act: { hold: () => void; home: () => void; replace: () => void; out: () => void; reset: () => void };
}) {
  const box = usePlacement(anchor, 316, true);
  const menu = useRef<HTMLDivElement>(null);
  const placed = !!box;
  useEffect(() => { if (placed) menu.current?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true }); }, [placed]);
  const items: Item[] = [
    { id: "pida", word: "Pidä tässä", sub: held ? "Käyttö ei vaihda tätä nappia" : "Nyt käyttö voi vaihtaa tämän", checked: held, run: act.hold },
    { id: "oletus", word: "Oletus", sub: home ? "Ehdotetaan, kun mikään työtila ei ole auki" : "Ehdota tätä, kun mikään työtila ei ole auki", checked: home, run: act.home },
    { id: "vaihda", word: "Vaihda tähän toinen…", line: true, run: act.replace },
    { id: "pois", word: "Ota pois napeista", sub: comes ? <>Tilalle tulee <Name world={world} id={comes} /></> : "Löytyy yhä kohdasta Muut", run: act.out },
    ...(touched ? [{ id: "palauta", word: "Palauta käytetyimmät", sub: "Kaikki napit käytön mukaan", line: true, run: act.reset }] : []),
  ];
  const keys = (e: KeyboardEvent) => {
    e.stopPropagation();
    const all = [...(menu.current?.querySelectorAll<HTMLElement>("button") ?? [])], at = all.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1 + all.length, Home: 0, End: all.length - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); all[to % all.length]?.focus(); }
    else if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); onClose(); }
  };
  return (
    <>
      <div className="ws-veil" data-clear="" onPointerDown={(e) => { e.preventDefault(); onClose(); }} onContextMenu={(e) => { e.preventDefault(); onClose(); }} />
      <div ref={menu} className="tp-list tp-menu" role="menu" aria-label={titleOf(world, id)} style={box ? { left: box.left, width: box.width, top: box.top, bottom: box.bottom, maxHeight: box.max } : { visibility: "hidden" }} onKeyDown={keys}>
        <p className="tm-head"><PlaceIcon world={world} id={id} size="m" /><Name world={world} id={id} /><small>{usedLine(world, id)}</small></p>
        {items.map((x) => (
          <button key={x.id} id={x.id} type="button" role={x.checked === undefined ? "menuitem" : "menuitemcheckbox"} aria-checked={x.checked} className="tm-item" data-line={x.line || undefined} onClick={x.run}>
            <span className="tm-check">{x.checked ? <Icon name="check" /> : null}</span><span>{x.word}</span>{x.sub ? <small>{x.sub}</small> : null}
          </button>
        ))}
      </div>
    </>
  );
}

/** Every button is held, so the person says which one gives way. */
export function WhoseDialog({ world, pins, id, anchor, onPick, onClose }: { world: World; pins: string[]; id: string; anchor: HTMLElement; onPick: (slot: string) => void; onClose: () => void }) {
  return <PlaceDialog world={world} current={id} skip={seen(world).filter((x) => !pins.includes(x))} first={pins} anchor={anchor} heading={<>Kaikki viisi pysyvät paikoillaan. Minkä kohdalle <Name world={world} id={id} /> tulee?</>} onPick={onPick} onClose={onClose} />;
}

/* ---------- 2: a list of one's own ---------- */

/** Rows that move by dragging and by arrow keys, as in the list of models
 * (rounds/2026-12-26-mallin-pikavalinta-3). */
function useOrder(count: number, onMove: (from: number, to: number) => void, said: (i: number) => string) {
  const box = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ from: number; to: number; dy: number; h: number }>();
  const again = useRef<number>(undefined);
  useLayoutEffect(() => { if (again.current === undefined) return; box.current?.querySelectorAll<HTMLElement>(".te-handle")[again.current]?.focus(); again.current = undefined; });
  const put = (from: number, to: number) => { if (to < 0 || to >= count || to === from) return; again.current = to; onMove(from, to); };
  const start = (e: Press<HTMLElement>, from: number) => {
    if (e.button || count < 2) return;
    const rows = [...(box.current?.querySelectorAll<HTMLElement>(".te-row") ?? [])].map((r) => r.getBoundingClientRect());
    const y = e.clientY;
    let last = { from, to: from, dy: 0, h: rows[from].height };
    const moved = (m: PointerEvent) => {
      m.preventDefault();
      const dy = m.clientY - y, mid = rows[from].top + rows[from].height / 2 + dy;
      last = { ...last, dy, to: rows.filter((r, i) => i !== from && r.top + r.height / 2 < mid).length };
      setDrag(last);
    };
    const end = (drop: boolean) => () => {
      document.removeEventListener("pointermove", moved);
      document.removeEventListener("pointerup", up);
      document.removeEventListener("pointercancel", cancel);
      setDrag(undefined);
      if (drop) put(from, last.to);
    };
    const up = end(true), cancel = end(false);
    document.addEventListener("pointermove", moved, { passive: false });
    document.addEventListener("pointerup", up);
    document.addEventListener("pointercancel", cancel);
  };
  const style = (i: number) => {
    if (!drag) return;
    if (i === drag.from) return { transform: `translateY(${drag.dy}px)`, zIndex: 2, position: "relative" as const, background: "var(--ah-surface-2)" };
    return { transform: `translateY(${i > drag.from && i <= drag.to ? -drag.h : i < drag.from && i >= drag.to ? drag.h : 0}px)`, transition: "transform 140ms ease-out" };
  };
  const handle = (i: number) => (
    <button type="button" className="te-handle" title="Siirrä vetämällä tai nuolilla" aria-label={`Siirrä ${said(i)}, paikka ${i + 1}/${count}. Nuolet ylös ja alas siirtävät.`} onPointerDown={(e) => start(e, i)}
      onKeyDown={(e) => { const to = { ArrowUp: i - 1, ArrowDown: i + 1, Home: 0, End: count - 1 }[e.key]; if (to !== undefined) { e.preventDefault(); put(i, to); } }}>
      <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">{[4, 8, 12].flatMap((y) => [6, 10].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.2" />))}</svg>
    </button>
  );
  return { box, style, handle };
}

export function ListEditor({ world, choice, anchor, adding = false, onAdding, onList, onReset, onClose }: {
  world: World; choice: Choice; anchor: HTMLElement; adding?: boolean; onAdding: (on: boolean) => void; onList: (next: string[]) => void; onReset: () => void; onClose: () => void;
}) {
  const box = usePlacement(anchor, 560, false, true);
  const panel = useRef<HTMLDivElement>(null);
  const [before, setBefore] = useState<Choice>();
  const [said, setSaid] = useState("");
  const list = listed(world, choice);
  const fits = list.filter((id) => seen(world).includes(id));
  const name = (id: string) => titleOf(world, id);
  const change = (next: string[], text: string) => { setBefore(choice); setSaid(text); onList(next); };
  const order = useOrder(list.length, (from, to) => change(move(list, from, to), to === 0 ? `${name(list[from])} on nyt oletus.` : `${name(list[from])}, paikka ${to + 1}/${list.length}.`), (i) => name(list[i]));
  const placed = !!box;
  useEffect(() => { if (placed && !adding) panel.current?.querySelector<HTMLElement>("#valmis")?.focus({ preventScroll: true }); }, [placed, adding]);
  const keys = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); }
    else if (e.key === "Tab") cycle(e);
  };
  if (adding) return <PlaceDialog world={world} current="" skip={list} anchor={anchor} heading="Mikä työtila lisätään nappeihin?" onClose={() => onAdding(false)} onPick={(id) => { const next = add(list, id); change(next, list.length < 5 ? `${name(id)} lisättiin.` : `${name(id)} lisättiin. ${name(next[5])} siirtyi viivan alle.`); onAdding(false); }} />;
  return (
    <>
      <div className="ws-veil" onPointerDown={(e) => { e.preventDefault(); onClose(); }} />
      <div ref={panel} className="tp-list te" role="dialog" aria-modal="true" aria-labelledby="te-title" style={box ? { left: box.left, width: box.width, top: box.top, bottom: box.bottom, maxHeight: box.max } : { visibility: "hidden" }} onKeyDown={keys}>
        <header className="te-head"><div><h2 id="te-title">Omat napit</h2><p>{choice.list ? "Ensimmäinen on oletus, kun mikään työtila ei ole auki." : "Nyt käytön mukaan. Kun muutat jotain, tämä on oma listasi."}</p></div>
          <ControlButton id="valmis" size="row" variant="primary" onPress={onClose}>Valmis</ControlButton></header>
        <div ref={order.box} className="te-rows" role="list" aria-label="Omat napit">
          {list.map((id, i) => {
            const away = !seen(world).includes(id);
            return (
              <div key={id} role="listitem" className="te-item">
                {fits.length > 5 && id === fits[5] ? <p className="tp-group te-rule">Ei mahdu nappeihin, on ensimmäisenä kohdassa Muut</p> : null}
                <div className="te-row" data-row={nameOf(id)} data-away={away || undefined} style={order.style(i)}>
                  {order.handle(i)}
                  <PlaceIcon world={world} id={id} size="m" /><Name world={world} id={id} />
                  <small>{away ? whereIs(world, id) : lastUsed(useOf(world, id))}</small>
                  {i === 0 ? <b className="te-home">Oletus</b> : away ? <span /> : <button id={`oletus-${nameOf(id)}`} type="button" className="tp-keep" aria-label={`${name(id)} oletukseksi`} onClick={() => change(first(list, id), `${name(id)} on nyt oletus. Se vaihtoi paikkaa: ${name(list[0])}.`)}>Oletukseksi</button>}
                  <button id={`pois-${nameOf(id)}`} type="button" className="te-x" aria-label={`Ota pois ${name(id)}`} title="Ota pois" disabled={list.length < 2} onClick={() => change(list.filter((x) => x !== id), `${name(id)} otettiin pois.`)}><Icon name="cross" /></button>
                </div>
              </div>
            );
          })}
        </div>
        <div className="te-said" role="status">{said ? <p>{said}</p> : null}{before ? <button id="te-kumoa" type="button" className="tp-undo" onClick={() => { if (before.list) onList(before.list); else onReset(); setBefore(undefined); setSaid("Kumottu."); }}>Kumoa</button> : null}</div>
        <footer className="te-foot">
          <button id="lisaa" type="button" className="ws-btn" onClick={() => onAdding(true)}><Icon name="plus" />Lisää…</button>
          <button id="palauta" type="button" className="ws-btn" disabled={!choice.list} onClick={() => { setBefore(choice); setSaid("Napit ovat taas käytön mukaan."); onReset(); }}>Palauta käytetyimmät</button>
        </footer>
      </div>
    </>
  );
}
export const whereIs = (world: World, id: string) => ({ trash: "roskakorissa", missing: "kansiota ei löydy", hidden: "piilotettu" })[world.gone?.[id] ?? "hidden"];

/* ---------- 3: the workspace's own page ---------- */

const MODES = [["always", "Aina"], ["use", "Käytön mukaan"], ["never", "Ei"]] as const;
export type Mode = (typeof MODES)[number][0];
export function SpaceSettings({ world, id, mode, home, shows, full, told, touched, onMode, onHome, onHide, onReset, onSay }: {
  world: World; id: string; mode: Mode; home: boolean; shows: boolean; full: boolean; told?: ReactNode; touched: boolean; onMode: (m: Mode) => void; onHome: () => void; onHide: () => void; onReset: () => void; onSay: (text: string) => void;
}) {
  const hiddenNow = !seen(world).includes(id);
  const why = mode === "always" ? "Nappi pysyy, vaikka et käyttäisi tätä." : mode === "never" ? "Löytyy kohdasta Muut." : shows ? "Nyt nappina, koska käytät tätä usein." : "Ei nyt nappina. Tulee, jos alat käyttää tätä usein.";
  return (
    <section className="sp" aria-label="Työtilan asetukset">
      <h2>Työtilan asetukset</h2>
      <div className="sp-row"><div><b>Näyttönimi</b><small className="ws-name">{titleOf(world, id)}</small></div><button type="button" className="ws-btn" onClick={() => onSay("Tuotteessa tästä vaihdetaan näyttönimi.")}>Muuta…</button></div>
      <div className="sp-row"><div><b>Näkyvyys</b><small>{hiddenNow ? "Piilotettu luetteloista" : ABOUT[nameOf(id)] ? "Näkyy luetteloissa" : "Näkyy luetteloissa, ei kuvausta"}</small></div><button id="piilota" type="button" className="ws-btn" onClick={onHide}>{hiddenNow ? "Näytä taas" : "Piilota"}</button></div>
      <div className="sp-row"><div><b id="sp-quick">Pikavalinnoissa</b><small>{why}{full && mode !== "always" ? " Kaikki viisi nappia ovat varattuja." : ""}</small></div>
        <div className="sp-modes" role="radiogroup" aria-labelledby="sp-quick" onKeyDown={(e) => {
          const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
          if (!by) return;
          e.preventDefault();
          const all = [...e.currentTarget.querySelectorAll<HTMLElement>("button")];
          all[(all.indexOf(document.activeElement as HTMLElement) + by + all.length) % all.length]?.focus();
        }}>
          {MODES.map(([m, word]) => <button key={m} id={`tapa-${m}`} type="button" role="radio" aria-checked={m === mode} tabIndex={m === mode ? 0 : -1} disabled={hiddenNow} className="ws-btn" onClick={() => onMode(m)}>{word}</button>)}
        </div></div>
      <div className="sp-row"><div><b id="sp-home">Oletus</b><small>Uusi keskustelu alkaa täällä, kun mikään työtila ei ole auki.</small></div>
        <button id="oletus" type="button" role="switch" aria-checked={home} aria-labelledby="sp-home" disabled={hiddenNow} className="sp-switch" onClick={onHome}><i aria-hidden="true" /><span aria-hidden="true">{home ? "Päällä" : "Pois"}</span></button></div>
      {told}
      {touched ? <button id="palauta" type="button" className="tp-undo sp-reset" onClick={onReset}>Palauta kaikkiin työtiloihin käytetyimmät</button> : null}
    </section>
  );
}
