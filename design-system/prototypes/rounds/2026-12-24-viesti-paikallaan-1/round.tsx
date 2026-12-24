import { type ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/app/composerStack.css";
import type { HistoryEntry } from "../../../../web/src/app/history";
import { useFollowLatest, useReadingPosition, useReadingPositionLayout } from "../../../../web/src/app/useReadingPosition";
import { AccountShelf } from "../../../../web/src/components/Account";
import { AgentTurn, ThinkingRow, type TurnStep } from "../../../../web/src/components/AgentTurn";
import { ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { Composer } from "../../../../web/src/components/composer/Composer";
import { HeaderActivity } from "../../../../web/src/components/HeaderLayout";
import { Markdown } from "../../../../web/src/components/Markdown";
import { type AgentNavModel, AppShell, NowSections, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { NextWaitingRow } from "../../../../web/src/components/NextWaitingRow";
import { PiToolUse } from "../../../../web/src/components/PiBlocks";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { useMessageLock } from "./lock";
import measured from "./measured.json";
import { ACK, ASK, DECIDES, DIRECTIONS, endOf, type Length, LENGTHS, past, type Talk, turnAt } from "./story";
import "./round.css";

// quick-answer-moves-bubble, round 1. Axis: what gives way so that the sent
// message stays in place. The scrolling is production's own
// (useReadingPosition, useFollowLatest); a direction adds to it.

export const title = "Viesti paikallaan 1 · mikä antaa periksi";
export const check = {
  ready: ".vp-app main",
  clicks: [
    ["#toista", "#nyt", "#nyt", "#k-tall", "#laheta"],
    ["#toista", "#k-tall", "#laheta", "#v-4"],
    ["#toista", "#laheta", "#k-tall", "#laheta"],
    ["#toista", "#k-tall", "#laheta"],
  ],
};

setPersonalLanguage("fi");
const noop = () => {};
type Theme = "light" | "dark";
type Setup = { d: number; length: Length; talk: Talk; slow: boolean; theme: Theme };
type Reading = { now: number; up: number; down: number; moves: number; old: number; line: [number, number][]; running: boolean };
const ZERO: Reading = { now: 0, up: 0, down: 0, moves: 0, old: 0, line: [], running: false };
/** The phone preview is this same page in a 390 px frame of its own. */
const FRAMED: Setup | null = window.name.startsWith("vp:") ? JSON.parse(window.name.slice(3)) : null;
const SELF = document.currentScript?.textContent ?? "";
/** ?koko=1 gives the whole window to the scene, for measure.mjs. */
const params = new URLSearchParams(location.search);
const WHOLE = params.has("koko");

const NAME = "Syysretken järjestelyt";
const PLACE = "pyoraretki";
/** Seconds of work before direction 1 shows its rows. */
const PATIENCE = 3000;
/** The clock of the story: only the shown times come from it. */
const BASE = new Date(2026, 11, 24, 10, 19).getTime();

/* ---------- The turns ---------- */

type Turn = { id: string; text: string; length: Length; t: number; stopped?: number };
const settledAt = (x: Turn) => x.stopped ?? endOf(x.length);
const over = (x: Turn) => x.t >= settledAt(x);

const user = (id: string, text: string, pending = false) => ({
  id, kind: "user",
  content: <UserMessage sourceText={text} onCopy={noop} delivery={pending ? "pending" : undefined}><Markdown text={text} /></UserMessage>,
});

function stepsOf(x: Turn): TurnStep[] {
  return turnAt(x.length, x.t, x.stopped).pieces.map((p): TurnStep =>
    p.kind === "thinking"
      ? { kind: "thinking", key: p.id, at: BASE + p.at, node: <ThinkingRow text="Tarkistan varaukset ja aikataulun." /> }
      : p.kind === "tool"
        ? { kind: "tool", key: p.id, at: BASE + p.at, node: <PiToolUse name={p.tool.name} targetText={p.tool.target} state={p.running ? "running" : "succeeded"}><pre>{p.tool.out}</pre></PiToolUse> }
        : { kind: "text", key: p.id, at: BASE + p.at, text: p.text, node: <Markdown text={p.text} /> });
}

function rowsOf(d: number, x: Turn) {
  const rows: { id: string; kind: string; content: ReactNode }[] = [user(x.id, x.text, x.t < ACK)];
  const s = turnAt(x.length, x.t, x.stopped);
  const done = over(x);
  const texts = s.pieces.some((p) => p.kind === "text");
  const hidden = d === 0 && !done && x.t < PATIENCE;
  if (hidden && !texts) return rows;
  rows.push({
    id: `${x.id}-turn`, kind: "assistant",
    content: x.t < ACK && d !== 0
      ? <AgentTurn steps={[]} working activity="Vastaa" duration="0:00" reserved />
      : <AgentTurn steps={stepsOf(x)} startedAt={BASE} working={!done && !hidden} stopped={x.stopped !== undefined ? { at: undefined } : undefined}
          activity={s.replying ? "Vastaa" : s.preview?.kind === "command" ? "Käyttää työkalua" : "Ajattelee"} workPreview={s.preview} duration={`0:${String(s.seconds).padStart(2, "0")}`} />,
  });
  return rows;
}

/** The hooks read native entries only for their keys and kinds. */
const entry = (id: string, kind: "user" | "assistant", text: string) => ({ entry_key: id, kind, content: { text } }) as HistoryEntry;
const store = { savePosition: noop, position: () => undefined } as never;

/* ---------- The frame around it ---------- */

const OTHERS = ["Jäsenkirjeen luonnos", "Pyörävaraston siivous"];
const nav = (title: string, i: number, activity: string, selected = false) => ({
  agentId: `a${i}`, href: `/c/a${i}`, title, workspaceId: PLACE, workspaceName: PLACE, changedAt: Date.now() - i * 60_000, selected, detail: PLACE, controlLabel: "",
  activityLabel: activity === "working" ? "Työskentelee" : "Odottaa sinua", activity, depth: 0,
}) as AgentNavModel;
const waiting = OTHERS.map((n, i) => nav(n, i + 1, "waiting"));

function Rail({ working }: { working: boolean }) {
  const own = nav(NAME, 0, working ? "working" : "waiting", true);
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: context only; its links lead out of the round.
    // biome-ignore lint/a11y/useKeyWithClickEvents: Enter on a link is a click.
    <div className="vp-rail" onClickCapture={(e) => { if ((e.target as Element).closest("a")) e.preventDefault(); }}>
      <WorkspaceRail collapsed={false} serverLabel="Example Studio" connectionLabel="Yhteys kunnossa" connectionTone="success" filterValue="" resultSummary="3" listState="ready"
        adaptive={{ places: [{ id: "home", testId: "home-link", label: "Etusivu", href: "/workspaces" }], search: { label: "Hae", keyHint: "/", onOpen: noop }, filter: false }}
        onToggle={noop} onFilter={noop} onRefresh={noop}
        sessionActions={<AccountShelf profile={{ name: "Aino Lehto", email: "", avatar_url: "" }} onSettings={noop} onLogout={noop} />}
        now={<NowSections yours={working ? waiting : [own, ...waiting]} running={working ? [own] : []} />} />
    </div>
  );
}

/** Direction 4: the same offer inside the empty field. */
function OfferInField({ scene, onStart }: { scene: HTMLElement | null; onStart: () => void }) {
  const box = scene?.querySelector(".ah-cbox");
  return box ? createPortal(<div className="vp-infield"><NextWaitingRow waiting={waiting} onStart={onStart} /></div>, box) : null;
}

/* ---------- The conversation ---------- */

function Scene({ d, length, talk, slow, auto, extra, report }: Omit<Setup, "theme"> & { auto: boolean; extra: number; report: (r: Reading) => void }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [queued, setQueued] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState(false);
  const open = () => setNote(true);
  useEffect(() => {
    if (!note) return;
    const timer = window.setTimeout(() => setNote(false), 2500);
    return () => window.clearTimeout(timer);
  }, [note]);
  const [scene, setScene] = useState<HTMLElement | null>(null);
  const spacer = useRef<HTMLDivElement>(null);
  const count = useRef(0);
  const current = turns.at(-1);
  const busy = !!current && !over(current);
  const send = useCallback((text: string) => {
    if (text.trim()) setTurns((xs) => [...xs, { id: `m${++count.current}`, text: text.trim(), length, t: 0 }]);
  }, [length]);

  // The turn's own clock: a quarter speed slows the story, not the browser.
  useEffect(() => {
    if (!busy) return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const step = (now - last) * (slow ? 0.25 : 1);
      last = now;
      setTurns((xs) => xs.map((x, i) => (i === xs.length - 1 ? { ...x, t: x.t + step } : x)));
    }, 33);
    return () => window.clearInterval(timer);
  }, [busy, slow]);
  useEffect(() => {
    if (!auto) return;
    // A font arriving late reflows the thread, which is not the send's doing.
    let timer = 0;
    let left = false;
    void document.fonts.ready.then(() => { if (!left) timer = window.setTimeout(() => send(ASK[length]), 1000); });
    return () => { left = true; window.clearTimeout(timer); };
  }, [auto, length, send]);
  const handled = useRef(extra);
  useEffect(() => {
    if (handled.current === extra) return;
    handled.current = extra;
    if (busy) setQueued((q) => [...q, ASK[length]]);
    else send(ASK[length]);
  }, [extra, busy, length, send]);
  useEffect(() => {
    if (busy || !queued.length) return;
    send(queued[0]);
    setQueued(queued.slice(1));
  }, [busy, queued, send]);

  const history = useMemo(() => past(talk), [talk]);
  const items = [
    ...history.flatMap((p, i) => [
      user(`p${i}`, p.q),
      { id: `r${i}`, kind: "assistant", content: <AgentTurn steps={[{ kind: "thinking", key: "t", at: BASE + 2000, node: <ThinkingRow text="Luen tiedot." /> }, { kind: "text", key: "a", at: BASE + 3000, text: p.a, node: <Markdown text={p.a} /> }]} startedAt={BASE} /> },
    ]),
    ...turns.flatMap((x) => rowsOf(d, x)),
  ];
  const keys = items.map((x) => x.id).join();
  // biome-ignore lint/correctness/useExhaustiveDependencies: the keys stand for the rows.
  const entries = useMemo(() => items.map((x) => entry(x.id, x.kind as "user", x.id)), [keys]);

  // Production's own reading position and following, as BrowserConversation
  // wires them.
  const reading = useReadingPosition(entries, undefined, "a0", store);
  const { feed, opening, wasAtBottom, readingAnchor, restoreAnchor, captureAnchor, setUnseen, setAwayFromLatest } = reading;
  useLayoutEffect(() => {
    if (!opening.current || !feed.current) return;
    opening.current = false;
    feed.current.scrollTop = feed.current.scrollHeight;
  }, [opening, feed]);
  useMessageLock({ mode: d === 1 ? "reserve" : d === 2 ? "page" : undefined, feed, spacer, following: wasAtBottom, sent: current?.id, tick: turns });
  useReadingPositionLayout({
    entries, live: turns as never, queueOpen: queued.length > 0, receipt: "", problem: "", details: false, confirmStop: false, currentState: busy ? "working" : "idle", events: turns, feed, opening, wasAtBottom, readingAnchor, restoreAnchor, setUnseen,
  });
  const { scrolled } = useFollowLatest({ feed, id: "a0", opened: true, rows: entries.length, opening, wasAtBottom, readingAnchor, setAwayFromLatest });
  // A send brings its sender to the end, as in production.
  const sent = current?.id;
  useLayoutEffect(() => {
    if (!sent || !feed.current) return;
    wasAtBottom.current = true;
    readingAnchor.current = undefined;
    setAwayFromLatest(false);
    feed.current.scrollTop = feed.current.scrollHeight;
  }, [sent, feed, wasAtBottom, readingAnchor, setAwayFromLatest]);

  const line = useMeasure({ feed, following: wasAtBottom, sent, elapsed: current?.t ?? 0, busy, report });

  // Production's window: reserved from the send, open from its acceptance.
  const window_ = busy && !draft;
  const dock = !window_ ? null
    : d === 0 ? (current.t >= PATIENCE ? <NextWaitingRow waiting={waiting} onStart={open} /> : null)
    : d === 3 ? null
    : <NextWaitingRow waiting={waiting} reserved={current.t < ACK} onStart={open} />;
  const submit = (text?: string) => { send(text ?? draft); setDraft(""); };
  const later = (text?: string) => { setQueued((q) => [...q, text ?? draft]); setDraft(""); };
  return (
    <div className="vp-scene" ref={setScene} data-offer={(d === 3 && window_) || undefined}>
      <AppShell mobileTitle={NAME} rail={<Rail working={busy} />} main={
        <div className="ah-state"><ConversationFrame>
          <header className="ah-agent-header">
            <div className="ah-agent-topline">
              <div className="ah-title-row"><h1 title={NAME}>{NAME}</h1></div>
              <HeaderActivity label={busy ? "Työskentelee" : "Odottaa sinua"} mark={busy ? "working" : "waiting"} kind={busy ? "working" : "neutral"} />
              <div className="ah-head-read"><a className="ah-header-workspace" href="#tyotila" onClick={(e) => e.preventDefault()}>{PLACE}</a></div>
            </div>
          </header>
          <ConversationStream streamRef={feed} label={NAME} onScroll={() => {
            const el = feed.current;
            if (!el) return;
            const move = scrolled(el);
            if (move === "layout-end") return;
            if (move === "end") { wasAtBottom.current = true; setAwayFromLatest(false); readingAnchor.current = undefined; setUnseen(0); }
            else {
              if (move === "left") { wasAtBottom.current = false; setAwayFromLatest(el.scrollHeight - el.scrollTop - el.clientHeight > 120); }
              captureAnchor();
            }
          }}>
            <ConversationTimeline state="ready" items={items as never} showJumpToLatest={reading.awayFromLatest} newContentCount={reading.unseen} latestWorking={busy}
              onJumpToLatest={() => { wasAtBottom.current = true; readingAnchor.current = undefined; setAwayFromLatest(false); feed.current?.scrollTo({ top: feed.current.scrollHeight }); setUnseen(0); }} />
            {d === 1 || d === 2 ? <div ref={spacer} className="vp-room" aria-hidden="true" /> : null}
          </ConversationStream>
          <div className="ah-composer-stack"><div className="ah-composer-hold">
            <Composer value={draft} onChange={setDraft} activity={busy ? "working" : "idle"} selectedWorkingMode="steer" onModeChange={noop} onSendNow={submit} onSteer={later} onFollowUp={later}
              queue={{ steering: [], followUp: queued }} onRestoreQueue={() => { setDraft(queued.join("\n")); setQueued([]); }}
              onInterrupt={() => setTurns((xs) => xs.map((x, i) => (i === xs.length - 1 && !over(x) ? { ...x, stopped: x.t } : x)))} beforeField={dock} />
          </div></div>
          {line}
          {note ? <p className="vp-note" role="status">Tuotteessa tästä aukeaa {OTHERS[0]}.</p> : null}
        </ConversationFrame></div>
      } />
      {d === 3 && window_ && current.t >= ACK ? <OfferInField scene={scene} onStart={open} /> : null}
    </div>
  );
}

/** Follows the sent bubble on every painted frame and draws where it began. */
function useMeasure({ feed, following, sent, elapsed, busy, report }: {
  feed: React.RefObject<HTMLElement | null>; following: React.RefObject<boolean>; sent?: string; elapsed: number; busy: boolean; report: (r: Reading) => void;
}) {
  const [mark, setMark] = useState<{ top: number; left: number; width: number; now: number }>();
  const live = useRef({ elapsed, busy, report, sent });
  /** The thread's last row before the send, to see how far old text moves. */
  const kept = useRef<{ prior?: { el: Element; top: number } }>({}).current;
  live.current = { elapsed, busy, report, sent };
  useEffect(() => {
    let raf = 0;
    let last = 0;
    let start: number | undefined;
    let quiet = 0;
    let moved = -1e9;
    let way = 0;
    let id: string | undefined;
    const r: Reading = { ...ZERO };
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const view = feed.current;
      const rows = view?.querySelectorAll(".ah-feed > li");
      // A new send is on the page before this effect has restarted for it.
      if (!view || !rows?.length || live.current.sent !== sent) return;
      const own = sent ? [...view.querySelectorAll('.ah-feed > li[data-kind="user"]')].at(-1)?.querySelector('[data-testid="message"]') : null;
      if (!own) { kept.prior = { el: rows[rows.length - 1], top: rows[rows.length - 1].getBoundingClientRect().top }; return; }
      const box = view.getBoundingClientRect();
      const top = own.getBoundingClientRect().top;
      if (id !== sent || start === undefined) {
        id = sent; start = top; last = top;
        r.old = kept.prior?.el.isConnected ? kept.prior.el.getBoundingClientRect().top - kept.prior.top : 0;
        r.line = [[0, 0]];
      }
      const step = top - last;
      const now = performance.now();
      // The reader's own scrolling is not the page's movement.
      if (Math.abs(step) >= 1 && following.current) {
        if (step < 0) r.up -= step; else r.down += step;
        if (now - moved > 250 || Math.sign(step) !== way) r.moves++;
        way = Math.sign(step);
        moved = now;
      }
      last = top;
      r.now = top - start;
      r.running = live.current.busy;
      r.line = [...r.line.slice(-1200), [live.current.elapsed, r.now]];
      kept.prior = { el: rows[rows.length - 1], top: rows[rows.length - 1].getBoundingClientRect().top };
      if (now - quiet > 60) {
        quiet = now;
        const frameBox = view.parentElement?.getBoundingClientRect();
        setMark({ top: start - (frameBox?.top ?? 0), left: box.left - (frameBox?.left ?? 0), width: box.width, now: r.now });
        live.current.report({ ...r });
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [feed, following, sent, kept]);
  if (!mark) return null;
  return (
    <div className="vp-start" aria-hidden="true" style={{ top: mark.top, left: mark.left, width: mark.width }}>
      <span>Lähti tästä{Math.abs(mark.now) >= 1 ? ` · nyt ${px(mark.now)}` : ""}</span>
    </div>
  );
}
const px = (n: number) => `${n > 0 ? "↓" : n < 0 ? "↑" : ""}${Math.abs(Math.round(n))} px`;

/* ---------- The review page ---------- */

function PhoneFrame(cfg: Setup) {
  const css = [...document.head.querySelectorAll("style")].map((x) => x.textContent).join("\n");
  const html = `<!doctype html><html lang="fi" data-theme="${cfg.theme}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div id="root"></div><script>${SELF.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;
  return <div className="vp-phone"><iframe name={`vp:${JSON.stringify(cfg)}`} srcDoc={html} title="Puhelin 390" /></div>;
}

function Trace({ r, length }: { r: Reading; length: Length }) {
  const low = Math.min(-40, ...r.line.map((p) => p[1]));
  const high = Math.max(10, ...r.line.map((p) => p[1]));
  const at = ([t, y]: [number, number]) => `${(Math.min(1, t / (endOf(length) + 400)) * 158 + 1).toFixed(1)},${(((y - high) / (low - high)) * -30 + 31).toFixed(1)}`;
  const zero = ((0 - high) / (low - high)) * -30 + 31;
  return (
    <svg className="vp-trace" viewBox="0 0 160 32" role="img" aria-label="Viestin korkeus ajan mukaan">
      <line x1="0" x2="160" y1={32 - zero} y2={32 - zero} />
      <polyline points={r.line.map(([t, y]) => at([t, y])).map((p) => { const [x, y] = p.split(","); return `${x},${(32 - Number(y)).toFixed(1)}`; }).join(" ")} />
    </svg>
  );
}

type Cell = { up: number; down: number; moves: number; old: number };
const table = measured as unknown as Record<string, Cell>;
/** Kept over a change of direction, so the same moment is compared. */
const chosen: { length: Length; talk: Talk; slow: boolean; phone: boolean } = { length: "quick", talk: "short", slow: false, phone: false };

function Review({ d: picked }: { d: number }) {
  const [now, setNow] = useState(false);
  const d = now ? -1 : picked;
  const [length, setLength] = useState(chosen.length);
  const [talk, setTalk] = useState(chosen.talk);
  const [slow, setSlow] = useState(chosen.slow);
  const [phone, setPhone] = useState(chosen.phone);
  const [theme, setTheme] = useState(document.documentElement.dataset.theme as Theme);
  const [run, setRun] = useState(0);
  const [extra, setExtra] = useState(0);
  const [r, setR] = useState<Reading>(ZERO);
  const bar = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const narrow = matchMedia("(max-width: 800px)").matches;
  useLayoutEffect(() => {
    const fit = () => document.documentElement.style.setProperty("--lab-h", `${bar.current?.offsetHeight ?? 0}px`);
    fit();
    const o = new ResizeObserver(fit);
    if (bar.current) o.observe(bar.current);
    return () => o.disconnect();
  }, []);
  useEffect(() => {
    const hear = (e: MessageEvent) => { if (e.source === frame.current?.querySelector("iframe")?.contentWindow && e.data?.vp) setR(e.data.vp); };
    addEventListener("message", hear);
    return () => removeEventListener("message", hear);
  }, []);
  const again = () => { setR(ZERO); setRun((n) => n + 1); };
  const pick = (id: string, on: boolean, label: string, press: () => void) => <button key={id} id={id} type="button" aria-pressed={on} onClick={press}>{label}</button>;
  const setup: Setup = { d, length, talk, slow, theme };
  const width = phone || narrow ? 390 : 1440;
  return (
    <>
      <div className="lab" ref={bar} role="group" aria-label="Kokeilu">
        <p className="lab-axis"><b>{d < 0 ? "Nykyinen" : DIRECTIONS[d]}.</b> {DECIDES[d]}</p>
        <div className="lab-row">
          <button id="toista" type="button" className="lab-go" onClick={again}>↻ Toista lähetys</button>
          <button id="laheta" type="button" onClick={() => { if (phone) frame.current?.querySelector("iframe")?.contentWindow?.postMessage({ vpSend: true }, "*"); else setExtra((n) => n + 1); }}>Lähetä perään</button>
          {pick("v-4", slow, "¼ nopeus", () => { chosen.slow = !slow; setSlow(!slow); if (phone) again(); })}
          <span className="lab-sep" />
          {LENGTHS.map((x) => pick(`l-${x.id}`, length === x.id, x.label, () => { chosen.length = x.id; setLength(x.id); again(); }))}
          <span className="lab-sep" />
          {pick("k-short", talk === "short", "Lyhyt keskustelu", () => { chosen.talk = "short"; setTalk("short"); again(); })}
          {pick("k-tall", talk === "tall", "Pitkä keskustelu", () => { chosen.talk = "tall"; setTalk("tall"); again(); })}
          <span className="lab-sep" />
          {pick("nyt", now, "Vertaa nykyiseen", () => { setNow(!now); again(); })}
          <span className="lab-wide">{pick("w-phone", phone, "Puhelin", () => { chosen.phone = !phone; setPhone(!phone); again(); })}</span>
          {([["light", "Päivä"], ["dark", "Yö"]] as [Theme, string][]).map(([id, l]) => pick(`theme-${id}`, theme === id, l, () => { document.documentElement.dataset.theme = id; setTheme(id); if (phone) again(); }))}
        </div>
        <div className="lab-row vp-read" data-testid="reading">
          <Trace r={r} length={length} />
          <span><b>Viesti nyt:</b> ylös {Math.round(r.up)} px, alas {Math.round(r.down)} px</span>
          <span className="lab-sep" />
          <span className="vp-table"><b>Mitattu {width} px:</b>{[-1, 0, 1, 2, 3].map((i) => {
            const c = table[`${width}/${talk}/${length}/${i}`];
            return <span key={i} data-on={i === d || undefined}>{i < 0 ? "Nykyinen" : DIRECTIONS[i]} {c ? `↑${c.up} ↓${c.down}` : "–"}</span>;
          })}</span>
        </div>
      </div>
      <div className="vp-app" ref={frame} data-phone={phone || undefined}>
        {phone ? <PhoneFrame key={`${run}${d}`} {...setup} />
          : <MemoryRouter key={`${run}${d}`} initialEntries={["/"]}><StatusBellProvider items={[]}><Scene {...setup} auto extra={extra} report={setR} /></StatusBellProvider></MemoryRouter>}
      </div>
    </>
  );
}

function Whole({ setup, auto }: { setup: Setup; auto: boolean }) {
  const [extra, setExtra] = useState(0);
  useEffect(() => {
    const hear = (e: MessageEvent) => { if (e.data?.vpSend) setExtra((n) => n + 1); };
    addEventListener("message", hear);
    return () => removeEventListener("message", hear);
  }, []);
  const report = useCallback((r: Reading) => {
    (window as unknown as { vp: Reading }).vp = r;
    if (window.parent !== window) window.parent.postMessage({ vp: r }, "*");
  }, []);
  return <div className="vp-app vp-whole"><MemoryRouter initialEntries={["/"]}><StatusBellProvider items={[]}><Scene {...setup} auto={auto} extra={extra} report={report} /></StatusBellProvider></MemoryRouter></div>;
}

document.documentElement.lang = "fi";
const root = createRoot(document.getElementById("root")!);
if (FRAMED) {
  document.documentElement.dataset.theme = FRAMED.theme;
  root.render(<Whole setup={FRAMED} auto />);
} else if (WHOLE) {
  document.documentElement.dataset.theme = params.get("theme") ?? "light";
  root.render(<Whole auto setup={{ d: Number(params.get("d")), length: params.get("length") as Length, talk: params.get("talk") as Talk, slow: params.has("slow"), theme: "light" }} />);
} else {
  document.documentElement.dataset.theme = initialTheme(["light", "dark"]);
  const stage = { set innerHTML(view: ReactNode) { flushSync(() => root.render(view === "" ? null : view)); } };
  let revision = 0;
  const variants = DIRECTIONS.map((_, d) => () => <Review key={++revision} d={d} />);
  const picker = document.createElement("nav");
  picker.className = "proto-picker";
  picker.setAttribute("aria-label", "Prototype variants");
  picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>' + DIRECTIONS.map((n) => `<button class="proto-picker-item">${n}</button>`).join("");
  document.body.append(picker);
  new Function("stage", "variants", "history", pickerSource)(stage, variants, {
    replaceState(...args: Parameters<History["replaceState"]>) { try { history.replaceState(...args); } catch { /* Opaque preview frame. */ } },
  });
}
