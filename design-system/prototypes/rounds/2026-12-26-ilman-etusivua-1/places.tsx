import { type KeyboardEvent, type ReactNode, type RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { workspaceIcons } from "../../../../web/src/app/workspaceIcons";
import { altKey } from "../../../../web/src/components/altKey";
import { Composer, type ComposerSources } from "../../../../web/src/components/composer/Composer";
import { Icon } from "../../../../web/src/components/Icon";
import { WorkspaceIcon } from "../../../../web/src/components/WorkspaceIcon";
import { ABOUT, filesIn, find, type Found, fold, idOf, lastUsed, nameOf, ordinary, seen, slug, useOf, type World } from "./data";

// Copied from round 4 (2026-12-26-ensisilmays-4-tyotila), where Vakiopaikat was
// chosen; only the list's placement knows a page drawn smaller.
// The place above a field and the three ways to change it. The same pieces
// serve a new conversation, the front page's field and a schedule.

export const FIXED = 0, NAME = 1, WRITTEN = 2;
export type Why = "only" | "here" | "usual" | "press";
export type Draft = { ws: string; why: Why; text: string; was?: string; resumed?: boolean };
const noop = () => {};
const KEY = altKey("N");

export const Name = ({ id }: { id: string }) => <span className="ws-name">{nameOf(id)}</span>;
/** Cut in the middle: two long names often differ only at the end. */
const ShortName = ({ id }: { id: string }) => {
  const name = nameOf(id);
  return name.length < 16 ? <Name id={id} /> : <span className="ws-name tp-short" title={name}><span>{name.slice(0, -6)}</span><span>{name.slice(-6)}</span></span>;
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
function usePlacement(anchor: HTMLElement, wide: number): Box | undefined {
  const [box, setBox] = useState<Box>();
  useLayoutEffect(() => {
    const scene = anchor.closest<HTMLElement>(".fl-scene");
    if (!scene) return;
    const measure = () => {
      const s = scene.getBoundingClientRect(), a = anchor.getBoundingClientRect();
      // The review page may draw the product smaller than its true size.
      const k = s.width / scene.offsetWidth || 1;
      const end = scene.querySelector(".sf-kb")?.getBoundingClientRect().top ?? s.bottom;
      const phone = scene.hasAttribute("data-phone");
      const whole = (anchor.closest(".tp-field")?.querySelector(".tp") ?? anchor).getBoundingClientRect();
      const width = phone ? s.width / k - 16 : Math.min(wide, whole.width / k);
      const left = phone ? 8 : (whole.left - s.left) / k;
      const above = (a.top - s.top) / k - 14, below = (end - a.bottom) / k - 14;
      setBox(above > 250 || above > below ? { left, width, max: Math.min(above, 430), bottom: (s.bottom - a.top) / k + 6 } : { left, width, max: Math.min(below, 430), top: (a.bottom - s.top) / k + 6 });
    };
    measure();
    const o = new ResizeObserver(measure);
    o.observe(anchor);
    o.observe(scene);
    return () => o.disconnect();
  }, [anchor, wide]);
  return box;
}

const headings = { usual: "Tavalliset", other: "Muut", found: "" };
function Rows({ world, rows, sel, current, term, onPick, onCreate, onKeep }: {
  world: World; rows: Found[]; sel: number; current: string; term: string; onPick: (id: string) => void; onCreate: (name: string) => void; onKeep?: (id: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: follows the choice.
  useEffect(() => { box.current?.querySelector("[data-on]")?.scrollIntoView({ block: "nearest" }); }, [sel, term]);
  const made = newName(world, term);
  return (
    <div ref={box} className="tp-rows" role="listbox" aria-label="Työtilat">
      {rows.map((r, i) => (
        <div key={r.id} className="tp-item">
          {headings[r.group] && rows[i - 1]?.group !== r.group ? <p className="tp-group">{headings[r.group]}</p> : null}
          <div className="tp-line" data-on={i === sel || undefined}>
            <button id={`rivi-${nameOf(r.id)}`} type="button" role="option" aria-selected={i === sel} tabIndex={-1} className="tp-row" onClick={() => onPick(r.id)}>
              <PlaceIcon world={world} id={r.id} size="m" /><Name id={r.id} />
              <small className="tp-about">{ABOUT[nameOf(r.id)]}</small>
              <small className="tp-last">{r.id === current ? "nyt valittu" : r.hidden ? "piilotettu" : lastUsed(useOf(world, r.id))}</small>
            </button>
            {onKeep && !r.hidden ? <button id={`esille-${nameOf(r.id)}`} type="button" tabIndex={-1} className="tp-keep" title={`Pidä ${nameOf(r.id)} aina esillä`} aria-label={`Pidä ${nameOf(r.id)} aina esillä`} onClick={() => onKeep(r.id)}>Esille</button> : null}
          </div>
        </div>
      ))}
      {term && !rows.length ? <p className="tp-none">Tällä nimellä ei ole työtilaa.</p> : null}
      {made ? (
        <div className="tp-line tp-make" data-on={sel === rows.length || undefined}>
          <button id="luo" type="button" role="option" aria-selected={sel === rows.length} tabIndex={-1} className="tp-row" onClick={() => onCreate(made)}><Icon name="folder" /><span className="tp-new">Uusi työtila <span className="ws-name">{made}</span></span></button>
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

/** The list with a field of its own: directions 1 and 2. */
function PlaceDialog({ world, current, skip, anchor, begin = "", onPick, onCreate, onKeep, onClose }: {
  world: World; current: string; skip?: string[]; anchor: HTMLElement; begin?: string; onPick: (id: string) => void; onCreate: (name: string) => void; onKeep?: (id: string) => void; onClose: () => void;
}) {
  const [term, setTerm] = useState(begin);
  const rows = find(world, term, current, skip);
  const [sel, setSel] = useState<number>();
  const on = chosen(sel, rows);
  const made = newName(world, term);
  const box = usePlacement(anchor, 560);
  const input = useRef<HTMLInputElement>(null);
  const placed = !!box;
  useEffect(() => { if (placed) input.current?.focus({ preventScroll: true }); }, [placed]);
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (by) { e.preventDefault(); setSel(stepped(on, by, rows.length + (made ? 1 : 0))); }
    else if (e.key === "Enter") {
      e.preventDefault();
      if (rows[on]) onPick(rows[on].id);
      else if (made && on === rows.length) onCreate(made);
      else if (made) setSel(rows.length);
    } else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); }
    else if (e.key === "Tab") { e.preventDefault(); onClose(); }
  };
  return (
    <>
      <div className="ws-veil" onPointerDown={(e) => { e.preventDefault(); onClose(); }} />
      <div className="tp-list" role="dialog" aria-modal="true" aria-label="Valitse työtila" data-below={box?.top !== undefined || undefined} style={box ? { left: box.left, width: box.width, top: box.top, bottom: box.bottom, maxHeight: box.max } : { visibility: "hidden" }} onKeyDown={keys}>
        <Rows world={world} rows={rows} sel={on} current={current} term={term} onPick={onPick} onCreate={onCreate} onKeep={onKeep} />
        <label className="tp-find"><Icon name="search" /><input ref={input} id="hae" autoComplete="off" spellCheck={false} aria-label="Etsi työtilaa tai anna uuden nimi" placeholder="Etsi, tai kirjoita uuden työtilan nimi" value={term} onChange={(e) => { setTerm(e.target.value); setSel(undefined); }} /></label>
      </div>
    </>
  );
}

const Top = ({ from, children }: { from: HTMLElement; children: ReactNode }) => {
  const [host] = useState(() => from.closest<HTMLElement>(".fl-scene"));
  return host ? createPortal(children, host) : null;
};

/* ---------- A place written in the message (direction 3) ---------- */

type Token = { start: number; end: number; term: string };
/** `#` and letters right before the caret. A heading's "# " and "#12" are
 * ordinary text. */
function tokenAt(el: HTMLTextAreaElement): Token | undefined {
  if (el.selectionStart !== el.selectionEnd) return;
  const before = el.value.slice(0, el.selectionStart);
  const m = /(^|\s)#(\p{L}[\p{L}\p{N}-]*)?$/u.exec(before);
  return m ? { start: m.index + m[1].length, end: before.length, term: m[2] ?? "" } : undefined;
}

/** The box the text is in, with its row of buttons. */
const writing = (root: HTMLElement | null) => { const el = root?.querySelector<HTMLElement>("textarea"); return el?.closest<HTMLElement>(".ah-cbox") ?? el ?? null; };

/* ---------- The field with its place ---------- */

const sourcesOf = (ws: string): ComposerSources => ({
  workspaceName: nameOf(ws),
  commands: async () => ({ answered_by: "helper", commands: [{ name: "skill:tiivista", description: "Tee pitkästä tekstistä lyhyt", source: "skill", scope: "user", terminal_only: false }] as never }),
  files: async (query) => { const files = filesIn(ws).filter((f) => f.includes(query.toLowerCase())).map((path) => ({ path })); return { files, matched: files.length, truncated: false }; },
});

export type PlaceProps = {
  v: number; world: World; pins: string[]; setPins: (next: string[], said?: string) => void; phone: boolean;
  draft: Draft; setText: (text: string) => void; setPlace: (id: string, text?: string) => void; undo: () => void; create: (name: string, text?: string) => void; clear: () => void;
  /** Opens this direction's chooser: Alt+N in the field, and the addresses. */
  chooser: RefObject<() => void>;
};
export function PlacedField({ lead, plain, action, onSend, placeholder, children, ...p }: PlaceProps & {
  lead: string; plain?: boolean; action?: string; onSend: (text: string) => void; placeholder?: string; children?: ReactNode;
}) {
  const { v, world, draft, phone, pins } = p;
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
  const passed = useRef<number | undefined>(undefined);
  const rows = token ? find(world, token.term, draft.ws) : [];
  const on = chosen(sel, rows);
  const made = token ? newName(world, token.term) : "";
  const listed = !!token && (rows.length > 0 || !!made);

  const without = (t: Token) => {
    const rest = draft.text.slice(t.end);
    return draft.text.slice(0, t.start) + (t.start === 0 || /\s$/.test(draft.text.slice(0, t.start)) ? rest.replace(/^ /, "") : rest);
  };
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
    if (!el || v !== WRITTEN || one || document.activeElement !== el) return;
    const next = tokenAt(el);
    if (!next) {
      setToken(undefined);
      passed.current = undefined;
      // A whole name and a space is a choice too: the sign already said so.
      const done = /(^|\s)#([\p{L}][\p{L}\p{N}-]*)\s$/u.exec(el.value.slice(0, el.selectionStart));
      const id = done && idOf(fold(done[2]));
      if (done && id && seen(world).includes(id) && el.value === draft.text.slice(0, el.value.length)) {
        const start = done.index + done[1].length;
        p.setPlace(id, draft.text.slice(0, start) + draft.text.slice(el.selectionStart));
        back(start);
      }
      return;
    }
    if (passed.current === next.start) return;
    setToken((t) => { if (t?.term !== next.term) setSel(undefined); return next; });
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: reads the caret after each change.
  useEffect(look, [draft.text]);

  /** The sign goes to the caret, so a press and the key end in one list. */
  const sign = () => {
    const el = field();
    if (!el) return;
    const at = document.activeElement === el ? el.selectionStart : caret.current ?? el.value.length;
    const gap = at > 0 && !/\s/.test(el.value[at - 1]) ? " " : "";
    passed.current = undefined;
    p.setText(`${draft.text.slice(0, at)}${gap}#${draft.text.slice(at)}`);
    back(at + gap.length + 1);
  };
  p.chooser.current = () => {
    if (one) return back();
    if (v === WRITTEN) return token ? undefined : sign();
    if (v === NAME) return setAsking((a) => (a ? undefined : {}));
    const five = [...(block.current?.querySelectorAll<HTMLElement>(".tp-five button") ?? [])];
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
    } else if (e.key === "Escape") { stop(); passed.current = token.start; setToken(undefined); }
  };

  /* The five in their places. */
  const rest = seen(world).filter((id) => !pins.includes(id));
  const fiveKeys = (e: KeyboardEvent<HTMLDivElement>) => {
    const all = [...e.currentTarget.querySelectorAll<HTMLElement>("button")];
    const at = all.indexOf(document.activeElement as HTMLElement);
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (by) { e.preventDefault(); all[(at + by + all.length) % all.length]?.focus(); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); back(); }
    else if (e.altKey || e.ctrlKey || e.metaKey) return;
    else if (/^[1-9]$/.test(e.key)) { e.preventDefault(); if (pins[Number(e.key) - 1]) take(pins[Number(e.key) - 1]); }
    else if (/^\p{L}$/u.test(e.key)) { e.preventDefault(); setAsking({ begin: e.key }); }
  };
  // Never the first place or the present one: those are what the hand knows.
  const weakest = [...pins].filter((id, i) => i > 0 && id !== draft.ws).sort((a, b) => useOf(world, a).days - useOf(world, b).days)[0];
  const comer = v === FIXED && pins.length === 5 ? ordinary(world).find((id) => !pins.includes(id)) : undefined;
  const [refused, setRefused] = useState<string>();
  const swap = (id: string) => {
    const next = pins.length < 5 ? [...pins, id] : pins.map((x) => (x === weakest ? id : x));
    p.setPins(next, pins.length < 5 ? `${nameOf(id)} on nyt esillä.` : `${nameOf(id)} on nyt kohdassa ${next.indexOf(id) + 1}. ${nameOf(weakest)} löytyy muista.`);
    setAsking(undefined);
    back();
  };

  // A file of the first workspace is named in the text but is not here.
  const lost = [...draft.text.matchAll(/(^|\s)@([\w./-]+\w)/g)].map((m) => m[2]).find((f) => !filesIn(draft.ws).includes(f) && seen(world).some((id) => filesIn(id).includes(f)));
  const owner = lost && seen(world).find((id) => filesIn(id).includes(lost));
  const why = draft.was ? <>Vaihdettu, oli <Name id={draft.was} /></> : [phone ? "" : ABOUT[nameOf(draft.ws)], draft.why === "here" ? "olit juuri täällä" : draft.why === "usual" ? "käytät tätä eniten" : ""].filter(Boolean).join(" · ").replace(/^./, (c) => c.toUpperCase());

  const place = one ? null : (
    <div ref={block} className="tp" data-testid="place">
      <p className="tp-lead">{lead}</p>
      {v === FIXED ? (
        <div className="tp-name" key={draft.ws} data-changed={!!draft.was || undefined}><PlaceIcon world={world} id={draft.ws} size="l" /><h2 className="ws-name">{nameOf(draft.ws)}</h2></div>
      ) : (
        <button id="nimi" type="button" key={draft.ws} className="tp-name" data-changed={!!draft.was || undefined} aria-haspopup="listbox" aria-expanded={!!asking || listed} aria-label={`Työtila ${nameOf(draft.ws)}, vaihda`} onPointerDown={(e) => { if (v === WRITTEN) e.preventDefault(); }} onClick={() => p.chooser.current?.()}>
          <PlaceIcon world={world} id={draft.ws} size="l" /><span className="ws-name">{nameOf(draft.ws)}</span>{v === NAME ? <Icon name="down" /> : <kbd aria-hidden="true">#</kbd>}
        </button>
      )}
      <div className="tp-why">
        <p role="status">{why}</p>
        {draft.was ? <button id="kumoa" type="button" className="tp-undo" onClick={() => { p.undo(); back(); }}>Kumoa</button> : null}
        {phone ? null : <span className="tp-key">{v === WRITTEN ? "Vaihda: kirjoita # ja nimi" : `Vaihda: ${KEY}`}</span>}
      </div>
      {lost && owner ? (
        <div className="tp-lost" role="status"><Icon name="warning" /><p>Tiedosto <span className="ws-name">@{lost}</span> on työtilassa <Name id={owner} />, ei täällä.</p>
          <button id="poista-tiedosto" type="button" className="ws-btn" onClick={() => { p.setText(draft.text.replace(new RegExp(`(^|\\s)@${lost.replace(/[.]/g, "\\.")}`), "$1").replace(/ {2,}/g, " ")); back(); }}>Poista viestistä</button></div>
      ) : null}
      {v === FIXED && comer && comer !== refused ? (
        <div className="tp-offer" role="status">
          <p><Name id={comer} /> on nyt sinulla ahkerassa käytössä, <Name id={weakest} /> ei. Vaihdetaanko se samaan kohtaan?</p>
          <span><button id="ota" type="button" className="ws-btn" onClick={() => swap(comer)}>Vaihda</button><button id="ei" type="button" className="ws-btn" onClick={() => { setRefused(comer); back(); }}>Ei nyt</button></span>
        </div>
      ) : null}
      {v === FIXED ? (
        <div className="tp-five" role="group" aria-label="Vaihda työtila" onKeyDown={fiveKeys}>
          {pins.map((id, i) => (
            <button key={id} id={`paikka-${nameOf(id)}`} type="button" className="ws-btn" aria-pressed={id === draft.ws} onClick={() => take(id)}>
              <span className="tp-mark"><PlaceIcon world={world} id={id} /><b aria-hidden="true">{i + 1}</b></span><ShortName id={id} />
            </button>
          ))}
          <button id="muut" type="button" className="ws-btn tp-more" aria-haspopup="dialog" onClick={() => setAsking({})}>{rest.length ? `Muut ${rest.length}…` : "Uusi…"}</button>
        </div>
      ) : null}
      {asking && block.current ? (
        <Top from={block.current}><PlaceDialog world={world} current={draft.ws} skip={v === FIXED ? pins : undefined} anchor={(phone ? writing(root.current) : block.current.querySelector<HTMLElement>(v === FIXED ? ".tp-five" : ".tp-name")) ?? block.current} begin={asking.begin} onPick={take} onCreate={make} onKeep={v === FIXED && pins.length >= 5 ? swap : undefined} onClose={() => { setAsking(undefined); back(); }} /></Top>
      ) : null}
      {listed && token && root.current ? <Written world={world} rows={rows} sel={on} current={draft.ws} token={token} anchor={root.current} onPick={take} onCreate={make} /> : null}
    </div>
  );
  const resumed = draft.resumed ? <div className="ws-line"><span>Tämä viesti jäi kesken.</span><button id="tyhjenna" type="button" className="ws-btn" onClick={() => { p.clear(); back(); }}>Aloita tyhjästä</button></div> : null;
  const sources = useMemo(() => sourcesOf(draft.ws), [draft.ws]);
  const words = placeholder ?? (one ? "Kirjoita agentille…" : v === WRITTEN && !phone ? `Kirjoita agentille, ${nameOf(draft.ws)}. Vaihda paikka: #nimi` : `Kirjoita agentille, ${nameOf(draft.ws)}`);
  return (
    <div ref={root} className="tp-field" onKeyDownCapture={(e) => { if (e.target === field()) fieldKeys(e); }} onSelect={(e) => { if (e.target === field()) { caret.current = (e.target as HTMLTextAreaElement).selectionStart; look(); } }}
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

/** Direction 3's list: beside the text being written, which keeps the focus. */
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
