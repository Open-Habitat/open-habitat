import { type KeyboardEvent, type ReactNode, type RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { workspaceIcons } from "../../../../web/src/app/workspaceIcons";
import { altKey } from "../../../../web/src/components/altKey";
import { Composer, type ComposerSources } from "../../../../web/src/components/composer/Composer";
import { Icon } from "../../../../web/src/components/Icon";
import { WorkspaceIcon } from "../../../../web/src/components/WorkspaceIcon";
import { BUTTONS, type Choice, homeOf, LIST, SPACE } from "./choice";
import { ABOUT, filesIn, find, type Found, fold, lastUsed, nameOf, seen, slug, titleOf, useOf, type World } from "./data";

// The place above a field, its five buttons (chosen in round 4) and the list
// of all workspaces. The same pieces serve a new conversation, the front
// page's field and a schedule; the last two show the name alone (`compact`).

export type Why = "only" | "here" | "home" | "usual" | "press";
export type Draft = { ws: string; why: Why; text: string; was?: string; resumed?: boolean };
const noop = () => {};
const KEY = altKey("N");

export const Name = ({ world, id }: { world: World; id: string }) => <span className="ws-name">{titleOf(world, id)}</span>;
/** Cut in the middle: two long names often differ only at the end. */
const ShortName = ({ world, id }: { world: World; id: string }) => {
  const name = titleOf(world, id);
  return name.length < 11 ? <Name world={world} id={id} /> : <span className="ws-name tp-short" title={name}><span>{name.slice(0, -5)}</span><span>{name.slice(-5)}</span></span>;
};
export const PlaceIcon = ({ world, id, size = "s" }: { world: World; id: string; size?: "s" | "m" | "l" }) => {
  const icons = useMemo(() => workspaceIcons(world.workspaces), [world.workspaces]);
  const icon = icons.get(id);
  return icon ? <WorkspaceIcon icon={icon} size={size} /> : null;
};

/* ---------- The list ---------- */

type Box = { left: number; width: number; max: number; top?: number; bottom?: number };
/** Over the page beside its anchor: above it when there is room, as the
 * field is usually at the bottom. The drawn keyboard takes its own share. */
export function usePlacement(anchor: HTMLElement, wide: number, own = false, sheet = false): Box | undefined {
  const [box, setBox] = useState<Box>();
  useLayoutEffect(() => {
    const scene = anchor.closest<HTMLElement>(".fl-scene");
    if (!scene) return;
    const measure = () => {
      const s = scene.getBoundingClientRect(), a = anchor.getBoundingClientRect();
      const end = scene.querySelector(".sf-kb")?.getBoundingClientRect().top ?? s.bottom;
      const phone = scene.hasAttribute("data-phone") && (!own || s.width < 500);
      const whole = (own ? anchor : anchor.closest(".tp-field")?.querySelector(".tp") ?? anchor).getBoundingClientRect();
      const width = phone ? s.width - 16 : own ? wide : Math.min(wide, whole.width);
      const left = phone ? 8 : own ? Math.max(8, Math.min(whole.right - s.left - width, s.width - width - 8)) : whole.left - s.left;
      // On a phone a taller panel takes the page, as nothing is typed in it.
      if (sheet && s.width < 500) { const next: Box = { left: 8, width: s.width - 16, max: s.height - 16, bottom: 8 }; return setBox((was) => (was?.max === next.max && was.width === next.width ? was : next)); }
      const above = a.top - s.top - 14, below = end - a.bottom - 14;
      const next: Box = above > 330 || above > below ? { left, width, max: Math.min(above, 450), bottom: s.bottom - a.top + 6 } : { left, width, max: Math.min(below, 450), top: a.bottom - s.top + 6 };
      setBox((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next));
    };
    measure();
    // The anchor also moves without changing its size, when a line comes
    // above it or the drawn keyboard goes away.
    const watch = window.setInterval(measure, 60);
    return () => clearInterval(watch);
  }, [anchor, wide, own, sheet]);
  return box;
}

const headings = { quick: "Pikavalinnat", usual: "Käytät usein", other: "Muut", found: "" };
/** What a row offers besides going there, by direction. */
export type RowAction = { word: string; said: (name: string) => string; skip: string[]; run: (id: string) => void };
function Rows({ world, rows, sel, current, term, onPick, onCreate, extra }: {
  world: World; rows: Found[]; sel: number; current: string; term: string; onPick: (id: string) => void; onCreate?: (name: string) => void; extra?: RowAction;
}) {
  const box = useRef<HTMLDivElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: follows the choice.
  useEffect(() => { box.current?.querySelector("[data-on]")?.scrollIntoView({ block: "nearest" }); }, [sel, term]);
  const made = onCreate ? newName(world, term) : "";
  return (
    <div ref={box} className="tp-rows" role="listbox" aria-label="Työtilat">
      {rows.map((r, i) => (
        <div key={r.id} className="tp-item">
          {headings[r.group] && rows[i - 1]?.group !== r.group ? <p className="tp-group">{headings[r.group]}</p> : null}
          <div className="tp-line" data-on={i === sel || undefined}>
            <button id={`rivi-${nameOf(r.id)}`} type="button" role="option" aria-selected={i === sel} tabIndex={-1} className="tp-row" onClick={() => onPick(r.id)}>
              <PlaceIcon world={world} id={r.id} size="m" /><Name world={world} id={r.id} />
              <small className="tp-about">{ABOUT[nameOf(r.id)]}</small>
              <small className="tp-last">{r.id === current ? "nyt valittu" : r.hidden ? "piilotettu" : lastUsed(useOf(world, r.id))}</small>
            </button>
            {extra && !r.hidden && !extra.skip.includes(r.id) ? <button id={`esille-${nameOf(r.id)}`} type="button" className="tp-keep" title={extra.said(titleOf(world, r.id))} aria-label={extra.said(titleOf(world, r.id))} onClick={() => extra.run(r.id)}>{extra.word}</button> : null}
          </div>
        </div>
      ))}
      {term && !rows.length ? <p className="tp-none">Tällä nimellä ei ole työtilaa.</p> : null}
      {made ? (
        <div className="tp-line tp-make" data-on={sel === rows.length || undefined}>
          <button id="luo" type="button" role="option" aria-selected={sel === rows.length} tabIndex={-1} className="tp-row" onClick={() => onCreate?.(made)}><Icon name="folder" /><span className="tp-new">Uusi työtila <span className="ws-name">{made}</span></span></button>
        </div>
      ) : null}
    </div>
  );
}
/** The name a new workspace would get, when no workspace has it. */
const newName = (world: World, term: string) => { const made = slug(term); return world.workspaces.some((w) => w.name === made) ? "" : made; };
/** A new workspace is never what the first Enter takes: a mistyped name
 * would make one. Without matches nothing is chosen until an arrow says so. */
const chosen = (sel: number | undefined, rows: Found[]) => sel ?? (rows.length ? 0 : -1);
const stepped = (on: number, by: number, count: number) => (count ? (Math.max(on, by > 0 ? -1 : 0) + by + count) % count : -1);

/** The list with a field of its own. */
export function PlaceDialog({ world, current, skip, first, anchor, begin = "", heading, foot, extra, onPick, onCreate, onClose }: {
  world: World; current: string; skip?: string[]; first?: string[]; anchor: HTMLElement; begin?: string; heading?: ReactNode; foot?: ReactNode; extra?: RowAction; onPick: (id: string) => void; onCreate?: (name: string) => void; onClose: () => void;
}) {
  const [term, setTerm] = useState(begin);
  const rows = find(world, term, { current, skip, first }).filter((r) => !heading || !skip?.includes(r.id));
  const [sel, setSel] = useState<number>();
  const on = chosen(sel, rows);
  const made = onCreate ? newName(world, term) : "";
  const box = usePlacement(anchor, 560);
  const input = useRef<HTMLInputElement>(null);
  const placed = !!box;
  useEffect(() => { if (placed) input.current?.focus({ preventScroll: true }); }, [placed]);
  const keys = (e: KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); return onClose(); }
    if (e.key === "Tab") return cycle(e);
    if (e.target !== input.current) return;
    const by = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (by) { e.preventDefault(); setSel(stepped(on, by, rows.length + (made ? 1 : 0))); }
    else if (e.key === "Enter") {
      e.preventDefault();
      if (rows[on]) onPick(rows[on].id);
      else if (made && on === rows.length) onCreate?.(made);
      else if (made) setSel(rows.length);
    }
  };
  return (
    <>
      <div className="ws-veil" onPointerDown={(e) => { e.preventDefault(); onClose(); }} />
      <div className="tp-list" role="dialog" aria-modal="true" aria-label={heading ? undefined : "Valitse työtila"} aria-labelledby={heading ? "tp-heading" : undefined} data-below={box?.top !== undefined || undefined} style={box ? { left: box.left, width: box.width, top: box.top, bottom: box.bottom, maxHeight: box.max } : { visibility: "hidden" }} onKeyDown={keys}>
        {heading ? <p id="tp-heading" className="tp-heading">{heading}</p> : null}
        <Rows world={world} rows={rows} sel={on} current={current} term={term} onPick={onPick} onCreate={onCreate} extra={extra} />
        {foot}
        <label className="tp-find"><Icon name="search" /><input ref={input} id="hae" autoComplete="off" spellCheck={false} aria-label={onCreate ? "Etsi työtilaa tai anna uuden nimi" : "Etsi työtilaa"} placeholder={onCreate ? "Etsi, tai kirjoita uuden työtilan nimi" : "Etsi nimellä"} value={term} onChange={(e) => { setTerm(e.target.value); setSel(undefined); }} /></label>
      </div>
    </>
  );
}
/** Tab stays inside an open window. */
export function cycle(e: KeyboardEvent<HTMLElement>) {
  const all = [...e.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled), input")].filter((x) => x.tabIndex >= 0);
  const at = all.indexOf(document.activeElement as HTMLElement);
  e.preventDefault();
  all[(at + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus();
}

export const Top = ({ from, children }: { from: HTMLElement; children: ReactNode }) => {
  const [host] = useState(() => from.closest<HTMLElement>(".fl-scene"));
  return host ? createPortal(children, host) : null;
};

/* ---------- A place written in the message ---------- */

type Token = { start: number; end: number; term: string };
/** `#` and letters as the very first thing in the message, the caret right
 * after them. Anywhere else a # is text, and so are "# " and "#12". */
function tokenAt(el: HTMLTextAreaElement): Token | undefined {
  if (el.selectionStart !== el.selectionEnd) return;
  const before = el.value.slice(0, el.selectionStart);
  const m = /^(\s*)#(\p{L}[\p{L}\p{N}-]*)?$/u.exec(before);
  return m ? { start: m[1].length, end: before.length, term: m[2] ?? "" } : undefined;
}

/** The box the text is in, with its row of buttons. */
const writing = (root: HTMLElement | null) => { const el = root?.querySelector<HTMLElement>("textarea"); return el?.closest<HTMLElement>(".ah-cbox") ?? el ?? null; };

/* ---------- The field with its place ---------- */

const sourcesOf = (ws: string): ComposerSources => ({
  workspaceName: nameOf(ws),
  commands: async () => ({ answered_by: "helper", commands: [{ name: "skill:tiivista", description: "Tee pitkästä tekstistä lyhyt", source: "skill", scope: "user", terminal_only: false }] as never }),
  files: async (query) => { const files = filesIn(ws).filter((f) => f.includes(query.toLowerCase())).map((path) => ({ path })); return { files, matched: files.length, truncated: false }; },
});

/** What the page tells above the buttons, with the one thing to do about it. */
export type Told = { key: string; text: ReactNode; act?: { id: string; word: string; run: () => void }[] };

export type PlaceProps = {
  v: number; world: World; choice: Choice; pins: string[]; firsts: string[]; told?: Told; phone: boolean;
  draft: Draft; setText: (text: string) => void; setPlace: (id: string, text?: string) => void; undo: () => void; create: (name: string, text?: string) => void; clear: () => void;
  extra: RowAction; foot?: ReactNode;
  /** Direction 1: opens a button's own menu. Direction 2: opens the editor.
   * Direction 3: goes to the workspace's page. */
  onManage: (anchor: HTMLElement, id: string) => void; managing?: string;
  /** Goes to the places: Alt+N in the field, and the addresses. */
  chooser: RefObject<(begin?: string) => void>;
};
export function PlacedField({ lead, plain, compact, action, onSend, placeholder, children, ...p }: PlaceProps & {
  lead: string; plain?: boolean; compact?: boolean; action?: string; onSend: (text: string) => void; placeholder?: string; children?: ReactNode;
}) {
  const { v, world, draft, phone, pins, choice } = p;
  const root = useRef<HTMLDivElement>(null);
  const block = useRef<HTMLDivElement>(null);
  const one = seen(world).length === 1;
  const field = () => root.current?.querySelector<HTMLTextAreaElement>("textarea") ?? null;
  // The caret goes back to where the writing was left.
  const caret = useRef<number | undefined>(undefined);
  const back = (at?: number) => requestAnimationFrame(() => requestAnimationFrame(() => {
    const el = field();
    if (!el) return;
    el.focus({ preventScroll: true });
    const to = at ?? caret.current ?? el.value.length;
    el.setSelectionRange(to, to);
  }));

  const [asking, setAsking] = useState<{ begin?: string } | undefined>();
  const [token, setToken] = useState<Token>();
  const [sel, setSel] = useState<number>();
  const passed = useRef(false);
  const rows = token ? find(world, token.term, { current: draft.ws, first: p.firsts }) : [];
  const on = chosen(sel, rows);
  const made = token ? newName(world, token.term) : "";
  const listed = !!token && (rows.length > 0 || !!made);

  const without = (t: Token) => draft.text.slice(0, t.start) + draft.text.slice(t.end).replace(/^ /, "");
  const take = (id: string) => {
    if (token) { const at = token.start; p.setPlace(id, without(token)); setToken(undefined); back(at); }
    else { setAsking(undefined); p.setPlace(id); back(); }
  };
  const make = (name: string) => {
    if (token) { const at = token.start; p.create(name, without(token)); setToken(undefined); back(at); }
    else { setAsking(undefined); p.create(name); back(); }
  };
  const look = () => {
    const el = field();
    if (!el || one || document.activeElement !== el) return;
    const next = tokenAt(el);
    if (!next) {
      setToken(undefined);
      passed.current = false;
      // A whole name and a space is a choice too: the sign already said so.
      const done = /^(\s*)#([\p{L}][\p{L}\p{N}-]*)\s$/u.exec(el.value.slice(0, el.selectionStart));
      const id = done && seen(world).find((x) => fold(titleOf(world, x)) === fold(done[2]));
      if (done && id && el.value === draft.text) {
        p.setPlace(id, done[1] + draft.text.slice(el.selectionStart));
        back(done[1].length);
      }
      return;
    }
    if (passed.current) return;
    setToken((t) => { if (t?.term !== next.term) setSel(undefined); return next; });
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: reads the caret after each change.
  useEffect(look, [draft.text]);

  p.chooser.current = (begin) => {
    if (one) return back();
    if (compact || begin !== undefined) return setAsking((a) => (a ? undefined : { begin }));
    const five = [...(block.current?.querySelectorAll<HTMLElement>(".tp-go") ?? [])];
    if (asking || five.includes(document.activeElement as HTMLElement)) { setAsking(undefined); return back(); }
    (five.find((b) => b.getAttribute("aria-pressed") !== "true") ?? five[0])?.focus();
  };
  const fieldKeys = (e: KeyboardEvent) => {
    if (!token || !listed || e.nativeEvent.isComposing) return;
    const by = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    const stop = () => { e.preventDefault(); e.stopPropagation(); };
    if (by) { stop(); setSel(stepped(on, by, rows.length + (made ? 1 : 0))); }
    else if (e.key === "Enter" || e.key === "Tab") {
      if (e.shiftKey) return;
      if (rows[on]) { stop(); take(rows[on].id); }
      else if (made && on === rows.length) { stop(); make(made); }
      // "#jotain" that names nothing stays in the message, and Enter sends it.
    } else if (e.key === "Escape") { stop(); passed.current = true; setToken(undefined); }
  };

  /* The buttons in their places. */
  const rest = seen(world).filter((id) => !pins.includes(id));
  const fiveKeys = (e: KeyboardEvent<HTMLDivElement>) => {
    const all = [...e.currentTarget.querySelectorAll<HTMLElement>(".tp-go")];
    const at = all.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); return back(); }
    if (at < 0) return;
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (by) { e.preventDefault(); all[(at + by + all.length) % all.length]?.focus(); }
    else if (e.altKey || e.ctrlKey || e.metaKey) return;
    else if (/^[1-9]$/.test(e.key)) { e.preventDefault(); if (pins[Number(e.key) - 1]) take(pins[Number(e.key) - 1]); }
    else if (/^\p{L}$/u.test(e.key)) { e.preventDefault(); setAsking({ begin: e.key }); }
  };

  // A file of the first workspace is named in the text but is not here.
  const lost = [...draft.text.matchAll(/(^|\s)@([\w./-]+\w)/g)].map((m) => m[2]).find((f) => !filesIn(draft.ws).includes(f) && seen(world).some((id) => filesIn(id).includes(f)));
  const owner = lost && seen(world).find((id) => filesIn(id).includes(lost));
  const because = { here: "olit juuri täällä", home: "oletuksesi", usual: useOf(world, draft.ws).days ? "käytät tätä eniten" : "", only: "", press: "" }[draft.why];
  const why = draft.was ? <>Vaihdettu, oli <Name world={world} id={draft.was} /></> : [phone && because ? "" : ABOUT[nameOf(draft.ws)], because].filter(Boolean).join(" · ").replace(/^./, (c) => c.toUpperCase());
  const home = homeOf(world, choice, v);

  const place = one ? null : (
    <div ref={block} className="tp" data-testid="place">
      <p className="tp-lead">{lead}</p>
      {compact ? (
        <button id="nimi" type="button" key={draft.ws} className="tp-name" data-changed={!!draft.was || undefined} aria-haspopup="listbox" aria-expanded={!!asking || listed} aria-label={`Työtila ${titleOf(world, draft.ws)}, vaihda`} onClick={() => p.chooser.current?.()}>
          <PlaceIcon world={world} id={draft.ws} size="l" /><Name world={world} id={draft.ws} /><Icon name="down" />
        </button>
      ) : <div className="tp-name" key={draft.ws} data-changed={!!draft.was || undefined}><PlaceIcon world={world} id={draft.ws} size="l" /><h2 className="ws-name">{titleOf(world, draft.ws)}</h2></div>}
      <div className="tp-why">
        <p role="status">{why}</p>
        {draft.was ? <button id="kumoa" type="button" className="tp-undo" onClick={() => { p.undo(); back(); }}>Kumoa</button> : null}
        {phone ? null : <span className="tp-key">Vaihda: {KEY} tai #</span>}
      </div>
      {lost && owner ? (
        <div className="tp-lost" role="status"><Icon name="warning" /><p>Tiedosto <span className="ws-name">@{lost}</span> on työtilassa <Name world={world} id={owner} />, ei täällä.</p>
          <button id="poista-tiedosto" type="button" className="ws-btn" onClick={() => { p.setText(draft.text.replace(new RegExp(`(^|\\s)@${lost.replace(/[.]/g, "\\.")}`), "$1").replace(/ {2,}/g, " ")); back(); }}>Poista viestistä</button></div>
      ) : null}
      {p.told ? <ToldLine told={p.told} after={() => back()} /> : null}
      {compact ? null : (
        <div className="tp-five" role="group" aria-label="Vaihda työtila" onKeyDown={fiveKeys}>
          {pins.map((id, i) => {
            const name = titleOf(world, id), held = choice.held.includes(id), mine = home.own && home.id === id;
            return (
              <span key={id} className="tp-cell" data-on={id === draft.ws || undefined} onContextMenu={v === BUTTONS ? (e) => { e.preventDefault(); p.onManage(e.currentTarget.querySelector<HTMLElement>(".tp-dots") ?? e.currentTarget, id); } : undefined}>
                <button id={`paikka-${nameOf(id)}`} type="button" className="ws-btn tp-go" aria-pressed={id === draft.ws} aria-label={mine ? `${name}, oletus` : name} onClick={() => take(id)}>
                  <span className="tp-mark"><PlaceIcon world={world} id={id} /><b aria-hidden="true">{i + 1}</b></span><ShortName world={world} id={id} />
                </button>
                {v === BUTTONS ? (
                  <button id={`valikko-${nameOf(id)}`} type="button" className="tp-dots" aria-haspopup="menu" aria-expanded={p.managing === id} data-held={held || undefined} title={held ? `${name} pysyy tässä` : `Mitä tässä on: ${name}`} aria-label={`${name}: ${mine ? "oletus, " : ""}${held ? "pysyy tässä" : "käytön mukaan"}. Muuta`} onClick={(e) => p.onManage(e.currentTarget, id)}>
                    {held ? <Pin /> : <Dots />}
                  </button>
                ) : null}
              </span>
            );
          })}
          <button id="muut" type="button" className="ws-btn tp-more tp-go" aria-haspopup="dialog" onClick={() => setAsking({})}>{rest.length ? `Muut ${rest.length}…` : "Uusi…"}</button>
        </div>
      )}
      {compact || (v === BUTTONS && !home.own) ? null : (
        <div className="tp-home">
          <p>{home.own ? <>Oletus <Name world={world} id={home.id} />, kun mikään työtila ei ole auki</> : v === LIST && !choice.list ? "Napit käytön mukaan" : null}</p>
          {v === LIST ? <button id="muokkaa" type="button" className="tp-undo" aria-haspopup="dialog" onClick={(e) => p.onManage(e.currentTarget.closest(".tp")?.querySelector<HTMLElement>(".tp-five") ?? e.currentTarget, draft.ws)}>Muokkaa</button> : null}
          {v === SPACE ? <button id="asetukset" type="button" className="tp-undo" onClick={(e) => p.onManage(e.currentTarget, draft.ws)}>Työtilan asetukset</button> : null}
        </div>
      )}
      {asking && block.current ? (
        <Top from={block.current}><PlaceDialog world={world} current={draft.ws} skip={compact ? undefined : pins} first={p.firsts} anchor={(phone ? writing(root.current) : block.current.querySelector<HTMLElement>(compact ? ".tp-name" : ".tp-five")) ?? block.current} begin={asking.begin} extra={{ ...p.extra, run: (id) => { setAsking(undefined); p.extra.run(id); if (v !== SPACE) back(); } }} foot={p.foot} onPick={take} onCreate={make} onClose={() => { setAsking(undefined); back(); }} /></Top>
      ) : null}
      {listed && token && root.current ? <Written world={world} rows={rows} sel={on} current={draft.ws} token={token} anchor={root.current} onPick={take} onCreate={make} /> : null}
    </div>
  );
  const resumed = draft.resumed ? <div className="ws-line"><span>Tämä viesti jäi kesken.</span><button id="tyhjenna" type="button" className="ws-btn" onClick={() => { p.clear(); back(); }}>Aloita tyhjästä</button></div> : null;
  const sources = useMemo(() => sourcesOf(draft.ws), [draft.ws]);
  const words = placeholder ?? (one ? "Kirjoita agentille…" : `Kirjoita agentille, ${titleOf(world, draft.ws)}`);
  return (
    <div ref={root} className="tp-field" onFocus={() => requestAnimationFrame(() => requestAnimationFrame(look))} onKeyDownCapture={(e) => { if (e.target === field()) fieldKeys(e); }} onSelect={(e) => { if (e.target === field()) { caret.current = (e.target as HTMLTextAreaElement).selectionStart; look(); } }}
      onBlur={() => window.setTimeout(() => { if (document.activeElement !== field() && document.hasFocus()) setToken(undefined); }, 160)}>
      {plain ? (
        <>
          {place}{children}
          <div className="tp-plain"><textarea aria-label="Mitä agentti tekee?" data-testid="message-input" rows={3} placeholder={words} value={draft.text} onChange={(e) => p.setText(e.target.value)} /><button id="ajasta" type="button" className="ws-btn tp-do" disabled={!draft.text.trim()} onClick={() => onSend(draft.text)}>{action}</button></div>
        </>
      ) : (
        <Composer value={draft.text} onChange={p.setText} activity="idle" selectedWorkingMode="steer" onModeChange={noop} csrf="esimerkki" sources={sources} idlePlaceholder={words}
          beforeField={<>{resumed}{place}</>} onSendNow={(raw) => onSend(raw ?? draft.text)} onSteer={noop} onFollowUp={noop} />
      )}
    </div>
  );
}

const Dots = () => <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">{[3.5, 8, 12.5].map((y) => <circle key={y} cx="8" cy={y} r="1.3" />)}</svg>;
const Pin = () => <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M5 1.5h6v1.4l-1 .6v3.2l2.2 2v1.4H8.7V14L8 15l-.7-1v-3.9H3.8V8.7l2.2-2V3.500l-1-.6z" /></svg>;

export const ToldLine = ({ told, after = noop }: { told: Told; after?: () => void }) => (
  <div key={told.key} className="tp-told" role="status">
    <p>{told.text}</p>
    {told.act?.map((a) => <button key={a.id} id={a.id} type="button" className="tp-undo" onClick={() => { a.run(); after(); }}>{a.word}</button>)}
  </div>
);

/** The list beside the text being written, which keeps the focus. */
function Written({ world, rows, sel, current, token, anchor, onPick, onCreate }: { world: World; rows: Found[]; sel: number; current: string; token: Token; anchor: HTMLElement; onPick: (id: string) => void; onCreate: (name: string) => void }) {
  const box = usePlacement(writing(anchor) ?? anchor, 560);
  return (
    <Top from={anchor}>
      <div className="tp-list" data-below={box?.top !== undefined || undefined} style={box ? { left: box.left, width: box.width, top: box.top, bottom: box.bottom, maxHeight: box.max } : { visibility: "hidden" }} onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()}>
        <Rows world={world} rows={rows} sel={sel} current={current} term={token.term} onPick={onPick} onCreate={onCreate} />
        <p className="tp-tip">{token.term ? "Enter valitsee, Esc jättää tekstiksi" : "Kirjoita nimen alku, tai uuden työtilan nimi"}</p>
      </div>
    </Top>
  );
}
