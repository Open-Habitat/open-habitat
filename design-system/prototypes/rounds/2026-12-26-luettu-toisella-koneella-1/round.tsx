import React, { type ReactNode, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import { IconButton } from "../../../../web/src/components/ControlElements";
import { AssistantMessage, Composer, ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFloatingAction, ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { Markdown } from "../../../../web/src/components/Markdown";
import { AgentHeader, type AgentNavModel, NowSections, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { Button } from "../../../../web/src/components/Primitives";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { type Anchor, Sim, type Win } from "./sim";
import { type Dir, type Item, LINES, type Moment, NAMES, SPACE, STORIES, TITLE, type W, WORDS } from "./text";
import { pretend } from "./width";
import "./round.css";

// read-position-across-devices, round 1. What the person has read is one
// fact, the same in every window; where a window stands is the window's own.
// The axis is what a window left behind does when more was read elsewhere:
// 1 moves to the new, 2 stays with one way down, 3 folds what was read
// elsewhere. The two windows are the same component beside each other; the
// parts named .rp- are the round's, the rest is production.

export const title = "Luettu toisella koneella";
export const check = {
  ready: '.rp-win[data-win="A"] .ah-conversation-stream',
  clicks: [
    ['.rp-win[data-win="A"] [data-testid="rp-back"]', "#step-0", "#step-1", "#step-2"],
    ['.rp-win[data-win="A"] [data-testid="rp-down"]', "#step-0", "#step-1", "#step-2"],
    ['.rp-win[data-win="A"] [data-testid="rp-fold"]', "#step-0", "#step-1", "#step-2"],
  ],
};

setPersonalLanguage("fi");
const noop = () => {};
const T0 = Date.now();
const DWELL = 1000;
/** A row that comes into view by itself counts only while the window has
 * been touched this lately; otherwise at the next touch, so that a window
 * left open with nobody at it reads nothing. */
const PRESENT = 60_000;
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- One conversation window ---------- */

/** The mark of an unread message, to be put back. */
const Dot = () => <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="4" fill="currentColor" /></svg>;

function Row({ i, w, sim, split }: { i: Item; w: Win; sim: Sim; split: ReactNode }) {
  if (i.who === "me") return <UserMessage sourceText={i.text} onCopy={noop} time={i.time}><Markdown text={i.text} /></UserMessage>;
  const grown = w.grown.has(i.id);
  return (
    <AssistantMessage streamState="complete" time={i.time} onCopy={noop}
      actions={w.read.has(i.id) ? <IconButton size="row" variant="quiet" aria-label={WORDS.unread} data-testid={`rp-unread-${i.id}`} onPress={() => sim.putBack(w.name, i.id)}><Dot /></IconButton> : undefined}>
      <Markdown text={i.text} />
      {grown ? <div className="rp-more" data-unread={!w.read.has(i.id) || undefined}>{split}<Markdown text={i.more ?? ""} /></div> : null}
    </AssistantMessage>
  );
}

type Geo = { atEnd: boolean; seen: boolean; belowNew: number; belowRead: boolean };
const START: Geo = { atEnd: true, seen: false, belowNew: 0, belowRead: false };

function Talk({ sim, w, onRail }: { sim: Sim; w: Win; onRail?: () => void }) {
  const stream = useRef<HTMLElement | null>(null);
  const [geo, setGeo] = useState<Geo>(START);
  const [draft, setDraft] = useState("");
  const [backGone, setBackGone] = useState(false);
  const dwell = useRef(new Map<string, number>());
  const timer = useRef(0);
  const put = useRef(-1);
  const gliding = useRef(0);
  const landed = useRef(0);
  const dir = sim.dir;

  const topOf = (sel: string) => {
    const el = stream.current;
    const t = el?.querySelector<HTMLElement>(sel);
    return el && t ? el.scrollTop + t.getBoundingClientRect().top - el.getBoundingClientRect().top : undefined;
  };
  const rowTop = (id: string) => topOf(`[data-item="${id}"]`) ?? topOf(`[data-fold~="${id}"]`);
  const whereIs = (a: Anchor) => {
    const el = stream.current;
    if (!el) return 0;
    const max = el.scrollHeight - el.clientHeight;
    if (a.k === "end") return max;
    if (a.k === "new") return Math.max(0, Math.min(max, (topOf("[data-rp-since]") ?? max) - (w.back && !backGone ? 56 : 8)));
    return Math.max(0, Math.min(max, (rowTop(a.id) ?? 0) + a.off));
  };
  const write = (top: number) => {
    const el = stream.current;
    if (!el) return;
    el.scrollTop = top;
    put.current = el.scrollTop;
  };
  const stop = () => { cancelAnimationFrame(gliding.current); gliding.current = 0; };
  const go = (a: Anchor, glide: boolean, then?: () => void) => {
    const el = stream.current;
    if (!el) return;
    stop();
    const from = el.scrollTop;
    if (!glide || reduced() || Math.abs(whereIs(a) - from) < 2) { write(whereIs(a)); then?.(); measure(); return; }
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - t0) / 280));
      write(from + (whereIs(a) - from) * (1 - (1 - p) ** 3));
      if (p < 1) gliding.current = requestAnimationFrame(tick);
      else { gliding.current = 0; then?.(); measure(); }
    };
    gliding.current = requestAnimationFrame(tick);
  };

  /** Where the window stands now, from what is on the screen. */
  const settle = () => {
    const el = stream.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 2) { w.anchor = { k: "end" }; w.mode = "end"; return; }
    let top: Anchor | undefined;
    let readBelow = false;
    for (const n of el.querySelectorAll<HTMLElement>("[data-item], [data-fold]")) {
      const r = n.getBoundingClientRect();
      const id = n.dataset.item ?? n.dataset.fold!.split(" ")[0];
      if (!top && r.bottom > box.top + 1) top = { k: "row", id, off: box.top - r.top };
      if (r.bottom > box.bottom + 1 && w.read.has(id)) readBelow = true;
    }
    if (top) w.anchor = top;
    w.mode = readBelow ? "back" : "front";
  };

  const measure = () => {
    const el = stream.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    if (!box.height) return;
    const since = el.querySelector("[data-rp-since]")?.getBoundingClientRect();
    const seenNow = !!since && since.bottom > box.top && since.top < box.bottom;
    const rows = Array.from(el.querySelectorAll<HTMLElement>("[data-item]"));
    const elsewhere = new Set(sim.stretch(w));
    const now = performance.now();
    const using = sim.active === w.name && Date.now() - sim.touchedAt < PRESENT;
    let belowNew = 0;
    let belowRead = false;
    let retry = Infinity;
    const ready: string[] = [];
    w.below = new Set();
    for (const n of rows) {
      const id = n.dataset.item!;
      const r = n.getBoundingClientRect();
      if (r.top >= box.bottom) w.below.add(id);
      if (r.bottom > box.bottom + 1) {
        if (w.batch.includes(id) && !w.read.has(id)) belowNew++;
        if (elsewhere.has(id)) belowRead = true;
      }
      const shown = r.bottom > box.top && r.bottom <= box.bottom + 1;
      if (!shown) { dwell.current.delete(id); continue; }
      if (w.here.has(id) || w.held.has(id)) continue;
      const from = dwell.current.get(id) ?? now;
      dwell.current.set(id, from);
      if (now - from >= DWELL) { if (using) ready.push(id); }
      else retry = Math.min(retry, DWELL - (now - from));
    }
    clearTimeout(timer.current);
    if (retry < Infinity) timer.current = window.setTimeout(() => again.current(), retry + 15);
    const atEnd = el.scrollHeight - el.scrollTop - el.clientHeight < 2;
    setGeo((g) => {
      const next = { atEnd, seen: seenNow || (g.seen && w.batch.length > 0), belowNew, belowRead };
      return g.atEnd === next.atEnd && g.seen === next.seen && g.belowNew === next.belowNew && g.belowRead === next.belowRead ? g : next;
    });
    if (ready.length) sim.markRead(w, ready);
  };
  const again = useRef(measure);
  again.current = measure;

  // The window takes its place again when it has been given a new one, and
  // keeps the same text in view when the text around it changes size.
  const placed = useRef(-1);
  useLayoutEffect(() => {
    const moved = placed.current !== w.place;
    const first = placed.current < 0;
    placed.current = w.place;
    if (moved) { landed.current = 0; setBackGone(false); }
    if (gliding.current && !moved) return;
    go(w.anchor, moved && !first && w.glide);
  });
  const keep = useRef(() => {});
  keep.current = () => { if (!gliding.current) go(w.anchor, false); };
  useEffect(() => {
    const el = stream.current;
    if (!el) return;
    const size = new ResizeObserver(() => keep.current());
    size.observe(el);
    const feed = el.querySelector(".ah-feed");
    if (feed) size.observe(feed);
    return () => { size.disconnect(); clearTimeout(timer.current); stop(); };
    // biome-ignore lint: one observer for the window's life
  }, []);

  const touch = () => { sim.use(w.name); again.current(); };
  const scrolled = () => {
    const el = stream.current;
    if (!el) return;
    if (Math.abs(el.scrollTop - put.current) < 1) { measure(); return; }
    stop();
    put.current = el.scrollTop;
    // The scroll itself may be the first touch: what had been on the screen
    // long enough before it was read, although it is gone from view now.
    if (sim.active !== w.name) {
      const now = performance.now();
      sim.use(w.name);
      sim.markRead(w, [...dwell.current].filter(([, from]) => now - from >= DWELL).map(([id]) => id));
    } else sim.use(w.name);
    settle();
    if (w.back) {
      landed.current ||= el.scrollTop + 1;
      if (Math.abs(el.scrollTop + 1 - landed.current) > el.clientHeight / 2) setBackGone(true);
    }
    measure();
  };
  const press = (a: Anchor) => { sim.use(w.name); go(a, true, settle); };

  const fresh = w.batch.filter((id) => w.items.some((i) => i.id === id));
  const left = fresh.filter((id) => !w.read.has(id)).length;
  const skipped = sim.skipped(w);
  const grownOnly = fresh.length === 1 && w.grown.has(fresh[0]);
  const since = fresh.length ? (
    <div className="ah-since-away-divider rp-since" data-rp-since="" data-testid="rp-since">
      <span>{grownOnly ? WORDS.grown : WORDS.since} · {left ? `${left}/${fresh.length} lukematta` : `${WORDS.count(fresh.length)}, luettu`}</span>
      {skipped.length && dir !== 2 ? (
        <Button size="inline" variant="quiet" trailingIcon="up" data-testid="rp-skipped" label={WORDS.skipped(skipped.length)}
          onPress={() => press({ k: "row", id: skipped[0], off: -8 })} />
      ) : null}
    </div>
  ) : null;
  // Only the part added to a reply is unread, so it carries the edge itself.
  const unread = new Set(sim.unread(w).filter((id) => !w.grown.has(id)));
  const rows: { id: string; kind?: string; awayEntry?: string; content: ReactNode }[] = [];
  for (const i of w.items) {
    const fold = dir === 2 ? w.folds.find((f) => f.ids.includes(i.id)) : undefined;
    if (fold && fold.ids[0] === i.id) {
      const f = fold.ids.map((id) => w.items.find((x) => x.id === id)!);
      rows.push({
        id: `fold-${i.id}`,
        content: (
          <div className="rp-fold" data-rp-fold-of={i.id} data-fold={fold.open ? undefined : fold.ids.join(" ")} data-open={fold.open || undefined}>
            <span>{WORDS.fold(f.length, f[0].time, f.at(-1)!.time)}</span>
            <Button size="inline" variant="quiet" data-testid="rp-fold" trailingIcon={fold.open ? "up" : "down"} label={fold.open ? "Taita" : "Näytä"} ariaExpanded={fold.open}
              onPress={() => {
                sim.use(w.name);
                // The pressed row stays where it is; the messages open below it.
                const el = stream.current!;
                const at = topOf(`[data-rp-fold-of="${i.id}"]`)! - el.scrollTop;
                flushSync(() => { fold.open = !fold.open; w.anchor = { k: "row", id: i.id, off: -at }; bump(); });
                write(topOf(`[data-rp-fold-of="${i.id}"]`)! - at);
                settle(); measure();
              }} />
          </div>
        ),
      });
    }
    if (fold && !fold.open) continue;
    if (i.id === fresh[0] && !w.grown.has(i.id)) rows.push({ id: "since", kind: "since-away", content: since });
    rows.push({
      id: i.id, kind: i.who === "me" ? "user" : "assistant", awayEntry: i.id,
      content: <div data-item={i.id} className={fold ? "rp-msg rp-elsewhere" : "rp-msg"}><Row i={i} w={w} sim={sim} split={fresh.includes(i.id) ? since : null} /></div>,
    });
  }
  const [, bump] = useReducer((n: number) => n + 1, 0);

  // One control below the text. What it says is what the directions differ in.
  const elsewhere = sim.stretch(w);
  const until = w.items.find((i) => i.id === (grownOnly ? fresh[0] : elsewhere.at(-1)))?.time ?? "";
  const nextRow = () => {
    const el = stream.current!;
    const box = el.getBoundingClientRect();
    const n = Array.from(el.querySelectorAll<HTMLElement>("[data-item]")).find((r) => fresh.includes(r.dataset.item!) && !w.read.has(r.dataset.item!) && r.getBoundingClientRect().bottom > box.bottom + 1);
    if (!n) return;
    const id = n.dataset.item!;
    const r = n.getBoundingClientRect();
    if (id === fresh[0] && (topOf("[data-rp-since]") ?? 0) - el.scrollTop > 60) press({ k: "new" });
    else press({ k: "row", id, off: r.top - box.top > 12 ? -8 : r.height - box.height + 8 });
  };
  const down = geo.belowNew
    ? { label: dir === 1 && geo.belowRead ? WORDS.readTo(until, geo.belowNew) : geo.seen ? WORDS.next(geo.belowNew) : dir === 0 ? WORDS.toNew(geo.belowNew) : WORDS.below(geo.belowNew), run: nextRow, id: "rp-down" }
    : !geo.atEnd && geo.belowRead && dir === 1
      ? { label: WORDS.readEnd, run: () => press({ k: "end" }), id: "rp-down" }
      : !geo.atEnd ? { label: WORDS.latest, run: () => press({ k: "end" }), id: "rp-latest" } : undefined;

  const send = (t?: string) => { sim.use(w.name); sim.send(w.name, t ?? draft); setDraft(""); };
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the round notices which window is in use
    <div className="rp-talk" onWheelCapture={touch} onTouchStartCapture={touch} onKeyDownCapture={touch} onPointerDownCapture={touch}>
      <ConversationFrame>
        <AgentHeader title={TITLE} workspaceLabel={SPACE} workspaceHref={`/workspaces/${SPACE}`} activityLabel="" controlLabel="" detailsExpanded={false} onToggleDetails={noop} />
        {onRail ? <Button className="rp-torail" size="row" variant="quiet" leadingIcon="back" label="Palkki" data-testid="rp-torail" onPress={onRail} /> : null}
        {w.back && !backGone ? (
          <div className="rp-top"><Button size="row" variant="secondary" presentation="floating" trailingIcon="up" data-testid="rp-back" label={WORDS.back}
            onPress={() => { const b = w.back!; w.back = undefined; bump(); press(b); }} /></div>
        ) : null}
        <ConversationStream streamRef={(el: HTMLElement | null) => { stream.current = el; }} onScroll={scrolled}>
          <ConversationTimeline state="ready" onJumpToLatest={noop} emptyLabel={null} items={rows as never}
            sinceAway={{ total: 0, remaining: 0, unreadRows: unread, dividerSeen: false, belowCount: 0, jump: noop }} />
        </ConversationStream>
        {down ? <ConversationFloatingAction><Button size="row" variant="secondary" presentation="floating" trailingIcon="down" data-testid={down.id} label={down.label} onPress={down.run} /></ConversationFloatingAction> : null}
        <Composer value={draft} onChange={setDraft} activity="idle" selectedWorkingMode="steer" onModeChange={noop} onSendNow={send} onSteer={send} onFollowUp={send} idlePlaceholder="Kirjoita agentille" />
      </ConversationFrame>
    </div>
  );
}

/* ---------- The rail: marks go when read anywhere ---------- */

function Rail({ sim, open }: { sim: Sim; open: () => void }) {
  const row = (agentId: string, title: string, min: number, unread: boolean) => ({
    agentId, title, href: `/c/${agentId}`, activity: "waiting", activityLabel: unread ? "Uusi vastaus" : "Luettu", attentionLabel: unread ? "Uusi vastaus" : undefined, turnMark: unread ? undefined : "read",
    detail: SPACE, controlLabel: "", workspaceId: SPACE, workspaceName: SPACE, changedAt: T0 - min * 60_000,
  }) as AgentNavModel;
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: links lead nowhere in a view
    // biome-ignore lint/a11y/useKeyWithClickEvents: Enter on the link arrives as a click
    <div className="rp-rail" onClickCapture={(e) => { if ((e.target as Element).closest('a[href="/c/main"]')) open(); }}>
      <WorkspaceRail phoneLayout collapsed={false} serverLabel="Habitat" connectionLabel="Yhdistetty" connectionTone="success" filterValue="" resultSummary="3" listState="ready"
        adaptive={{ places: [{ id: "home", testId: "home-link", label: "Etusivu", href: "/workspaces", onNavigate: noop }], search: { label: "Hae keskusteluista", keyHint: "Ctrl+K", onOpen: noop }, filter: false }}
        pages={null} onToggle={noop} onFilter={noop} onRefresh={noop}
        now={<NowSections yours={[row("main", TITLE, 14, !sim.replyRead), row("kerho", "Kerhoillan ohjelma", 52, true), row("kirje", "Jäsenkirjeen luonnos", 190, false)]} running={[]} />}>
        <WorkspaceNavRow name={SPACE} href={`/workspaces/${SPACE}`} />
      </WorkspaceRail>
    </div>
  );
}

/* ---------- The two windows and the review page ---------- */

function Pane({ sim, w, width }: { sim: Sim; w: Win; width?: string }) {
  const [rail, setRail] = useState(sim.story.id === "palkki" && w.name === "A");
  const phone = sim.story.id === "puhelin" && w.name === "B";
  const name = phone ? "Puhelin" : `Kone ${w.name}`;
  return (
    <figure className="rp-win" data-win={w.name} data-phone={phone || undefined} data-using={sim.active === w.name || undefined} style={{ width }}>
      <figcaption>
        <b>{name}</b><span data-testid={`state-${w.name}`}>{!w.open ? "ei auki" : sim.active === w.name ? "käytät tätä" : "auki, ei käytössä"}</span>
        {w.open ? <button type="button" className="rp-net" id={`net-${w.name}`} aria-pressed={!w.online} onClick={() => sim.setOnline(w.name, !w.online)}>{w.online ? "Katkaise yhteys" : "Ei yhteyttä · palauta"}</button> : null}
      </figcaption>
      <div className="rp-box">
        {!w.open ? <div className="rp-closed"><p>Keskustelu ei ole auki tällä koneella.</p><Button size="row" variant="primary" data-testid="rp-open" label="Avaa keskustelu" onPress={() => { sim.openWindow(w.name); sim.use(w.name); }} /></div>
          : rail ? <Rail sim={sim} open={() => setRail(false)} />
            : <Talk sim={sim} w={w} onRail={sim.story.id === "palkki" && w.name === "A" ? () => setRail(true) : undefined} />}
      </div>
    </figure>
  );
}

const ask = new URLSearchParams(location.search);
const story = (id: string | null) => STORIES.find((s) => s.id === id);
type Look = { at: Moment; step: number; theme: "light" | "dark"; win: W; run: number };
const look: Look = { at: story(ask.get("at"))?.id ?? "kesken", step: 0, theme: initialTheme(["light", "dark"]) as "light" | "dark", win: "A", run: 0 };
{
  const s = story(look.at)!;
  const n = Number(ask.get("step") ?? s.first);
  look.step = s.steps[n] ? n : s.first;
  look.win = ask.get("win") === "B" || ask.get("win") === "A" ? (ask.get("win") as W) : s.steps[look.step].look;
}
let redrawPage = noop;
let current: Sim | undefined;

function Review({ v }: { v: Dir }) {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  redrawPage = redraw;
  const [size, setSize] = useState(innerWidth);
  useEffect(() => { const f = () => setSize(innerWidth); addEventListener("resize", f); return () => removeEventListener("resize", f); }, []);
  const small = size < 700;
  const s = story(look.at)!;
  // biome-ignore lint: a new run is a new story
  const sim = useMemo(() => new Sim(v, s, look.step, redraw), [v, s, look.run]);
  useEffect(() => () => sim.dispose(), [sim]);
  current = sim;
  pretend({ width: small ? size : Math.floor((size - 36) / 2), height: 844 });
  useLayoutEffect(() => { document.documentElement.dataset.theme = look.theme; document.documentElement.style.colorScheme = look.theme; });
  const at = (id: Moment) => { const n = story(id)!; Object.assign(look, { at: id, step: n.first, win: n.steps[n.first].look, run: look.run + 1 }); redraw(); };
  const step = (n: number) => {
    look.win = s.steps[n].look;
    // One step on is played on what is there; any other starts the story again.
    if (n === sim.step + 1) { sim.next(); look.step = n; } else { look.step = n; look.run++; }
    redraw();
  };
  const wins: W[] = small ? [look.win] : ["A", "B"];
  return (
    <div className="rp-review" data-small={small || undefined} data-dir={v + 1}>
      <header className="rp-bar">
        <p className="rp-what">{LINES[v]}</p>
        {small ? (
          <select id="moment" aria-label="Hetki" value={look.at} onChange={(e) => at(e.target.value as Moment)}>{STORIES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select>
        ) : (
          <div className="rp-ctl" role="group" aria-label="Hetki">
            {STORIES.map((m) => <button key={m.id} id={`m-${m.id}`} type="button" aria-pressed={m.id === look.at} onClick={() => at(m.id)}>{m.label}</button>)}
          </div>
        )}
        <p className="rp-scene">{s.what} <b data-testid="see">{s.see[v]}</b></p>
        <div className="rp-ctl rp-steps" role="group" aria-label="Vaihe">
          {s.steps.map((x, n) => <button key={x.label} id={`step-${n}`} type="button" aria-pressed={n === sim.step} onClick={() => step(n)}>{n + 1}. {x.label}</button>)}
          {small ? <span className="rp-which" role="group" aria-label="Ikkuna">{(["A", "B"] as const).map((n) => <button key={n} id={`win-${n}`} type="button" aria-pressed={look.win === n} onClick={() => { look.win = n; redraw(); }}>{s.id === "puhelin" && n === "B" ? "Puhelin" : `Kone ${n}`}</button>)}</span>
            : <button id="theme" type="button" className="rp-theme" aria-pressed={look.theme === "dark"} onClick={() => { look.theme = look.theme === "dark" ? "light" : "dark"; redraw(); }}>Tumma</button>}
        </div>
      </header>
      <div className="rp-stage">
        {wins.map((n) => <Pane key={`${n}-${look.run}`} sim={sim} w={sim.wins[n]} />)}
      </div>
    </div>
  );
}

/* ---------- Host stand-in and the picker ---------- */

const realFetch = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const path = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, "http://prototype.test/").pathname;
  return path.startsWith("/api/") ? new Response("", { status: 404 }) : realFetch(input, init);
};
// Links of the shell lead nowhere here; a view may not navigate.
document.addEventListener("click", (e) => { if ((e.target as Element).closest?.("a[href]")) e.preventDefault(); }, true);

document.documentElement.lang = "fi";
const root = createRoot(document.getElementById("root")!);
const stageSink = { set innerHTML(view: ReactNode) { flushSync(() => root.render(view === "" ? null : <MemoryRouter><StatusBellProvider items={[]}>{view}</StatusBellProvider></MemoryRouter>)); } };
const variants = NAMES.map((_, v) => () => <Review key={v} v={v as Dir} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(ask.get("v") ?? 1) - 1 || 0));
NAMES.forEach((n, i) => {
  const b = document.createElement("button");
  b.className = "proto-picker-item";
  b.textContent = n;
  if (i === startAt) { b.setAttribute("data-active", ""); b.setAttribute("aria-current", "true"); }
  picker.append(b);
});
document.body.append(picker);
new Function("stage", "variants", pickerSource)(stageSink, variants);
if (startAt) (picker.children[startAt + 1] as HTMLButtonElement).click();

/** For the video and the checks: any direction, moment and step at once. */
function show(to: { v?: number; at?: Moment; step?: number; theme?: "light" | "dark"; win?: W }) {
  if (to.theme) look.theme = to.theme;
  if (to.at) look.at = to.at;
  const s = story(look.at)!;
  look.step = to.step ?? (to.at ? s.first : look.step);
  look.win = to.win ?? s.steps[look.step].look;
  look.run++;
  if (to.v) (picker.children[to.v] as HTMLButtonElement).click();
  flushSync(() => redrawPage());
}
Object.assign(window, { round: {
  show,
  next: () => { const s = story(look.at)!; if (current && current.step < s.steps.length - 1) (document.getElementById(`step-${current.step + 1}`) as HTMLButtonElement).click(); },
  moments: STORIES.map((s) => ({ at: s.id, label: s.label, steps: s.steps.map((x) => x.label), first: s.first })),
  state: () => { const c = current!; return { step: c.step, read: [...c.read], active: c.active, wins: Object.fromEntries(Object.values(c.wins).map((w) => [w.name, { anchor: w.anchor, mode: w.mode, batch: w.batch, unread: c.unread(w), folds: w.folds, online: w.online }])) }; },
} });
