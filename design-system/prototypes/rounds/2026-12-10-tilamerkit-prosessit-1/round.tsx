import React, { Fragment, type ReactNode, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

export const title = "Tilamerkit, kierros E: prosessit merkissä, uudelleen";
export const check = {
  ready: '[data-testid="scale-1"]',
  clicks: [
    ['[data-testid="proc-plus"]', '[data-testid="sub-plus"]', '[data-testid="st-done"]', '[data-testid="rail-wide"] li[data-testid="agent-item-kaannos"] a'],
    ['[data-testid="proc-plus"]', '[data-testid="idle-plus"]', '[data-testid="st-waiting"]', '[data-testid="rail-phone"] li[data-testid="agent-item-arkisto"] a'],
    ['[data-testid="proc-minus"]', '[data-testid="motion-off"]', '[data-testid="st-read"]', '[data-testid="rail-wide"] li[data-testid="agent-item-testit"] a'],
  ],
};
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../../design-system/styles.css";
import "../../../../web/src/app.css";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { HabitatMark, type MarkState, type SubMarkState } from "../../../../web/src/components/HabitatMark";
import { Icon } from "../../../../web/src/components/Icon";
import { agentMark, subMarks } from "../../../../web/src/components/markState";
import { type AgentNavModel, NowSections, WorkspaceNavRow } from "../../../../web/src/components/Navigation";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import "../../../../web/src/components/components.css";
import { T } from "./text";
import "./round.css";

// Status marks round E (proto-status-marks): the agent's own running
// processes (background commands: servers, watchers, long builds) in the
// row's mark, rethought. Sub-agents (workers) are drawn on the chosen Kehät
// scale (round D direction 2) in the Kiertolaiset colours (round A
// direction 1): dots to seven, then a wave, and every doubling adds a
// concentric wave. Production's mark (state colour, resident, door) stays as
// it is. The processes belong to the agent itself, so they take the state's
// colour; the workers are other agents, so they keep their own.
// The axis is where the processes live relative to the house:
// 1 Ikkunat: in the wall, as lit windows, from the left wall's middle out.
// 2 Kehrä: round the resident, a thin spindle of one arc per process.
// 3 Vartijat: outside the house, short dashes circling it slowly.
// Production's drift (door ajar while a process runs) and the separate
// service dot at the row's end are off in every direction: the processes
// have their own channel and the door says only the state.
// The layer is portalled into production rows (Decor), so the rows stay
// production components. No iframes, no network. Everything is synthetic.
setPersonalLanguage("fi");

const params = new URLSearchParams(location.search);
const REAL_NOW = Date.now();
const theme = initialTheme(["light", "dark"]) as "light" | "dark";
let toastSink: (m: string) => void = () => {};

type V = 1 | 2 | 3;
type Load = { working: number; idle: number; procs: number };

// ---------- Geometry of the mark (production viewBox -12..12) ----------

function wavePath(R: number, amp: number, crests: number, phase = 0): string {
  const n = Math.max(96, crests * 10);
  let d = "";
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * 2 * Math.PI;
    const r = R + amp * Math.sin(crests * a + phase);
    d += `${i ? "L" : "M"}${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  }
  return `${d}Z`;
}

/** Kehät tiers past seven dots: 8–11, 12–15, 16–23, 24–31, 32+. */
const tierOf = (n: number) => (n >= 32 ? 4 : n >= 24 ? 3 : n >= 16 ? 2 : n >= 12 ? 1 : 0);

function Dots({ subs, R, k }: { subs: SubMarkState[]; R: number; k: number }) {
  const n = subs.length;
  const r = (n <= 3 ? 1.3 : n <= 5 ? 1.15 : 1.0) * k;
  return (
    <g className="sm-spin" style={{ "--sm-dur": "16s" } as React.CSSProperties}>
      {subs.map((s, i) => {
        // Evenly spaced, the first towards the door, as production.
        const a = -Math.PI / 4 + (i * 2 * Math.PI) / n;
        return <circle key={i} className="oh-sub" data-state={s} r={r} cx={(R * Math.cos(a)).toFixed(2)} cy={(R * Math.sin(a)).toFixed(2)} />;
      })}
    </g>
  );
}

/** Workers that wait for the person ride the waves as turn-coloured dots
 * (at most three), so "a worker waits for you" survives any count. */
function Riders({ idle, R, k }: { idle: number; R: number; k: number }) {
  const n = Math.min(3, idle);
  if (!n) return null;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const a = -Math.PI / 4 + (i * 2 * Math.PI) / 3;
        return <circle key={i} className="oh-sub sm-rider" data-state="waiting" r={1.25 * k} cx={(R * Math.cos(a)).toFixed(2)} cy={(R * Math.sin(a)).toFixed(2)} />;
      })}
    </g>
  );
}

/** The chosen Kehät scale, unchanged from round D. */
function kehat(load: Load, narrow: boolean): ReactNode[] {
  const subs = subMarks({ working: load.working, idle: load.idle });
  const n = subs.length;
  const k = narrow ? 0.8 : 1;
  const R = narrow ? 7.1 : 5.6;
  const parts: ReactNode[] = [];
  if (n > 0 && n <= 7) parts.push(<Dots key="dots" subs={subs} R={R} k={k} />);
  if (n > 7) {
    const t = tierOf(n);
    const layers = n >= 32 ? 3 : n >= 16 ? 2 : 1;
    const tall = t === 1 || t === 3;
    const radii = narrow ? [[7.1], [6.4, 7.8], [6.0, 7.0, 8.0]][layers - 1] : [[5.6], [4.5, 6.7], [4.0, 5.6, 7.2]][layers - 1];
    const amp = (layers === 3 ? 0.42 : tall ? 0.85 : 0.45) * (narrow ? 0.55 : 1);
    radii.forEach((r, i) =>
      parts.push(
        <g key={`w${i}`} className="sm-spin" data-rev={i % 2 ? "" : undefined} style={{ "--sm-dur": `${14 + i * 4}s` } as React.CSSProperties}>
          <path className="sm-wave sm-wave-thin" d={wavePath(r, amp, 8, i * (Math.PI / 8))} />
        </g>,
      ),
    );
    parts.push(<Riders key="riders" idle={load.idle} R={n >= 16 ? (narrow ? 7.8 : 6.7) : R} k={k} />);
  }
  return parts;
}

// The ring's path, as production's HabitatMark draws it, walked by length so
// a window can be set at a share of the wall. Starts at the right wall
// below the door and runs clockwise: lower right, bottom, left, top, door.
type Seg = { kind: "line"; a: [number, number]; b: [number, number] } | { kind: "arc"; c: [number, number]; from: number };
const SEGS: Seg[] = [
  { kind: "line", a: [9, -2], b: [9, 4] },
  { kind: "arc", c: [4, 4], from: 0 },
  { kind: "line", a: [4, 9], b: [-4, 9] },
  { kind: "arc", c: [-4, 4], from: 90 },
  { kind: "line", a: [-9, 4], b: [-9, -4] },
  { kind: "arc", c: [-4, -4], from: 180 },
  { kind: "line", a: [-4, -9], b: [4, -9] },
  { kind: "arc", c: [4, -4], from: 270 },
  { kind: "line", a: [9, -4], b: [9, -2] },
];
const segLen = (s: Seg) => (s.kind === "arc" ? (5 * Math.PI) / 2 : Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]));
const RING_LEN = SEGS.reduce((a, s) => a + segLen(s), 0);
function ringPoint(t: number): [number, number] {
  let d = (((t % 1) + 1) % 1) * RING_LEN;
  for (const s of SEGS) {
    const L = segLen(s);
    if (d <= L) {
      if (s.kind === "line") return [s.a[0] + ((s.b[0] - s.a[0]) * d) / L, s.a[1] + ((s.b[1] - s.a[1]) * d) / L];
      const ang = ((s.from + (d / L) * 90) * Math.PI) / 180;
      return [s.c[0] + 5 * Math.cos(ang), s.c[1] + 5 * Math.sin(ang)];
    }
    d -= L;
  }
  return [9, -2];
}
/** The left wall's middle as a share of the ring (0.53): windows grow from
 * there both ways, so the door (upper right) and the key's corner (lower
 * right) stay free up to six. */
const LEFT_MID = (6 + (5 * Math.PI) / 2 + 8 + (5 * Math.PI) / 2 + 4) / RING_LEN;
const WINDOW_STEP = 0.09;

/** The track outside the ring: the same rounded square two units out. */
const OUTER = "M11 -2v6a7 7 0 0 1-7 7h-8a7 7 0 0 1-7-7v-8a7 7 0 0 1 7-7h8a7 7 0 0 1 7 7z";

export const MAX_PROCS = 6;

/** The processes, one channel per direction. */
function procParts(v: V, procs: number, narrow: boolean): ReactNode[] {
  const n = Math.min(MAX_PROCS, procs);
  if (!n) return [];
  if (v === 1) {
    const frame = narrow ? 1.35 : 1.6;
    const light = narrow ? 0.6 : 0.75;
    return [
      <g key="windows" className="sm-windows">
        {Array.from({ length: n }, (_, i) => {
          const [x, y] = ringPoint(LEFT_MID + (i - (n - 1) / 2) * WINDOW_STEP);
          return (
            <g key={i}>
              <circle className="sm-win-frame" r={frame} cx={x.toFixed(2)} cy={y.toFixed(2)} />
              <circle className="sm-win-light" style={{ animationDelay: `${(-i * 0.6).toFixed(2)}s` }} r={light} cx={x.toFixed(2)} cy={y.toFixed(2)} />
            </g>
          );
        })}
      </g>,
    ];
  }
  if (v === 2) {
    // One process is a long arc with one gap, so it reads as a spindle and
    // not as a smile under the resident.
    const gap = n === 1 ? 28 : n === 2 ? 14 : 9;
    const seg = n === 1 ? 72 : 100 / n - gap;
    return [
      <g key="spindle" className="sm-spin" data-rev="" style={{ "--sm-dur": "10s" } as React.CSSProperties}>
        <circle className="sm-spindle" r={narrow ? 5.3 : 3.2} pathLength={100} strokeDasharray={`${seg.toFixed(2)} ${gap.toFixed(2)}`} />
      </g>,
    ];
  }
  const dash = narrow ? 5 : 6;
  // Still, the first guard stands on the left wall, away from the door and
  // the key's corner.
  const rest = -(LEFT_MID * 100 - dash / 2);
  return [
    <path
      key="guards"
      className="sm-guards"
      d={OUTER}
      pathLength={100}
      strokeDasharray={`${dash} ${(100 / n - dash).toFixed(2)}`}
      style={{ "--sm-o": rest.toFixed(2), strokeDashoffset: rest.toFixed(2) } as React.CSSProperties}
    />,
  ];
}

/** The round's layer over production's mark: workers and processes. */
function Layer({ v, load, state, narrow = false }: { v: V; load: Load; state: MarkState; narrow?: boolean }) {
  const parts = [...procParts(v, load.procs, narrow), ...kehat(load, narrow)];
  if (!parts.length) return null;
  return (
    <svg className="oh-mark sm-layer" data-state={state} data-variant={narrow ? "ring" : undefined} data-v={v} viewBox="-12 -12 24 24" aria-hidden="true" focusable="false">
      {parts}
    </svg>
  );
}

/** Host attributes for production's mark under the layer. */
function hostAttrs(v: V, load: Load): Record<string, string> {
  const a: Record<string, string> = { smV: String(v) };
  if (load.working + load.idle > 0) a.smSubs = "";
  if (v === 2 && load.procs > 0) a.smSpindle = "";
  return a;
}

/** One mark as the rail draws it: production's mark plus the layer. */
function Cell({ v, load, state, size = 20 }: { v: V; load: Load; state: MarkState; size?: number }) {
  const data = Object.fromEntries(Object.entries(hostAttrs(v, load)).map(([k2, val]) => [`data-${k2.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`, val]));
  return (
    <span className="sm-host" style={{ width: size, height: size }} {...data}>
      <HabitatMark state={state} size={size} />
      <Layer v={v} load={load} state={state} />
    </span>
  );
}

// ---------- The scales ----------

const PROC_COUNTS = [0, 1, 2, 4, 6];
const SUB_COUNTS = [0, 1, 8, 24];
const STATES: (keyof typeof T.states)[] = ["working", "background", "done", "waiting", "read"];
const STATE_LOADS: Load[] = [
  { working: 0, idle: 0, procs: 1 },
  { working: 8, idle: 0, procs: 2 },
  { working: 24, idle: 0, procs: 4 },
];

function Scale({ v, state, current }: { v: V; state: MarkState; current: boolean }) {
  const matrix = (size: number) => (
    <table className="sm-grid" data-size={size}>
      <thead>
        <tr>
          <th scope="col" className="sm-rowhead">{size === 20 ? T.procHead : ""}</th>
          {PROC_COUNTS.map((p) => (
            <th key={p} scope="col">{p}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {SUB_COUNTS.map((s) => (
          <tr key={s}>
            <th scope="row" className="sm-rowhead">{T.subsRow(s)}</th>
            {PROC_COUNTS.map((p) => (
              <td key={p}>
                <Cell v={v} load={{ working: s, idle: 0, procs: p }} state={state} size={size} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
  const states = (size: number) => (
    <table className="sm-grid" data-size={size}>
      <thead>
        <tr>
          <th scope="col" className="sm-rowhead" />
          {STATES.map((s) => (
            <th key={s} scope="col" className="sm-statehead">{T.states[s]}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {STATE_LOADS.map((l) => (
          <tr key={l.working}>
            <th scope="row" className="sm-rowhead">{T.statesLoad(l.working, l.procs)}</th>
            {STATES.map((s) => (
              <td key={s}>
                <Cell v={v} load={l} state={s} size={size} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
  return (
    <section className="sm-scale" data-testid={`scale-${v}`} data-current={current || undefined}>
      <h2>
        <strong>{T.names[v - 1]}</strong> {T.lines[v - 1]}
      </h2>
      <div className="sm-grids">
        <figure>
          <figcaption>{T.scaleHead}</figcaption>
          {matrix(20)}
        </figure>
        <figure className="sm-zoom">
          <figcaption>{T.zoomHead}</figcaption>
          {matrix(60)}
        </figure>
        <figure>
          <figcaption>{T.statesHead}, 20 px</figcaption>
          {states(20)}
        </figure>
        <figure className="sm-zoom">
          <figcaption>{T.statesHead}, 60 px</figcaption>
          {states(60)}
        </figure>
      </div>
    </section>
  );
}

function Try({ load, setLoad, state }: { load: Load; setLoad: (f: (l: Load) => Load) => void; state: MarkState }) {
  const step = (id: string, label: string, f: (l: Load) => Load) => (
    <button type="button" className="ra-event sm-step" data-testid={id} aria-label={label} onClick={() => setLoad(f)}>
      {id.endsWith("plus") ? "+" : "−"}
    </button>
  );
  const clamp = (x: number, hi: number) => Math.max(0, Math.min(hi, x));
  return (
    <section className="sm-try" data-testid="try">
      <h2>{T.tryHead}</h2>
      <div className="sm-try-controls">
        <span>
          {T.workers} {step("sub-minus", T.minus, (l) => ({ ...l, working: clamp(l.working - (l.working > 16 ? 4 : 1), 48) }))}
          <output data-testid="sub-count">{load.working + load.idle}</output>
          {step("sub-plus", T.plus, (l) => ({ ...l, working: clamp(l.working + (l.working >= 16 ? 4 : 1), 48) }))}
        </span>
        <span>
          {T.waitingWorkers} {step("idle-minus", T.minus, (l) => ({ ...l, idle: clamp(l.idle - 1, 4) }))}
          <output>{load.idle}</output>
          {step("idle-plus", T.plus, (l) => ({ ...l, idle: clamp(l.idle + 1, 4) }))}
        </span>
        <span>
          {T.processes} {step("proc-minus", T.minus, (l) => ({ ...l, procs: clamp(l.procs - 1, 8) }))}
          <output data-testid="proc-count">{load.procs}</output>
          {step("proc-plus", T.plus, (l) => ({ ...l, procs: clamp(l.procs + 1, 8) }))}
        </span>
      </div>
      <div className="sm-try-marks">
        {([1, 2, 3] as V[]).map((v) => (
          <figure key={v}>
            <Cell v={v} load={load} state={state} size={20} />
            <Cell v={v} load={load} state={state} size={60} />
            <figcaption>{T.names[v - 1]}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

// ---------- Rails: a heavy evening ----------

type Section = "yours" | "running" | "quiet";
type Row = { id: string; title: string; ws: string; section: Section; ago: number; said: string; act: "working" | "waiting" | "waiting_background"; reply?: "new" | "read"; load: Load };
const WS = { sivu: "kotisivu", arkisto: "arkisto", palvelin: "kotipalvelin" };
const wsOf = (id: string) => ({ [WS.sivu]: "Kotisivu", [WS.arkisto]: "Arkisto", [WS.palvelin]: "Kotipalvelin" })[id] ?? id;
const L = (working: number, idle = 0, procs = 0): Load => ({ working, idle, procs });

const BASE_ROWS: Row[] = [
  { id: "tarkistus", title: "Käännösten tarkistus", ws: WS.sivu, section: "yours", ago: 2, said: "Worker odottaa sinua", act: "waiting", load: L(0, 1, 1) },
  { id: "pakkaus", title: "Kuvien pakkaus", ws: WS.arkisto, section: "yours", ago: 4, said: "Uusi vastaus", act: "waiting", reply: "new", load: L(0, 0, 2) },
  { id: "haku", title: "Sivuston haku", ws: WS.sivu, section: "yours", ago: 30, said: "Luettu · odottaa vastaustasi", act: "waiting", reply: "read", load: L(8, 0, 1) },
  { id: "kaannos", title: "Sivuston käännökset 24 kielelle", ws: WS.sivu, section: "running", ago: 1, said: "Työskentelee", act: "working", load: L(22, 2, 1) },
  { id: "galleria", title: "Kuvagallerian koko", ws: WS.sivu, section: "running", ago: 2, said: "Työskentelee", act: "working", load: L(0, 0, 4) },
  { id: "testit", title: "Testikattavuus", ws: WS.palvelin, section: "running", ago: 3, said: "Odottaa taustatyötä", act: "waiting_background", load: L(1, 0, 6) },
  { id: "arkisto", title: "Arkiston indeksointi", ws: WS.arkisto, section: "running", ago: 5, said: "Worker työskentelee", act: "waiting", load: L(24, 0, 2) },
  { id: "ohjeet", title: "Käyttöohjeiden päivitys", ws: WS.sivu, section: "running", ago: 6, said: "Worker työskentelee", act: "waiting", load: L(1) },
  { id: "ajurit", title: "Tulostimen ajurit", ws: WS.palvelin, section: "running", ago: 8, said: "Odottaa taustatyötä", act: "waiting_background", load: L(0, 0, 1) },
  { id: "kehitys", title: "Kehityspalvelin", ws: WS.sivu, section: "quiet", ago: 40, said: "Odottaa", act: "waiting", load: L(0, 0, 1) },
  { id: "levy", title: "Levytilan seuranta", ws: WS.palvelin, section: "quiet", ago: 90, said: "Odottaa", act: "waiting", load: L(0) },
];

function rowState(r: Row): MarkState {
  return agentMark({
    activity: r.act,
    attentionLabel: r.reply === "new" ? r.said : undefined,
    turnMark: r.reply === "read" ? "read" : undefined,
    spinoffWorking: r.load.working > 0,
    spinoffIdle: !r.load.working && r.load.idle > 0,
  });
}

function model(r: Row, v: V, sel: string): AgentNavModel {
  const extra = T.said(r.load.working + r.load.idle, r.load.idle, r.load.procs);
  return {
    agentId: r.id,
    href: `/c/${r.id}`,
    title: r.title,
    workspaceId: r.ws,
    workspaceName: wsOf(r.ws),
    changedAt: REAL_NOW - r.ago * 60_000,
    activity: r.act,
    attentionLabel: r.reply === "new" ? r.said : undefined,
    turnMark: r.reply === "read" ? "read" : undefined,
    spinoffWorking: r.load.working > 0,
    spinoffIdle: !r.load.working && r.load.idle > 0,
    // The round draws the workers itself; production's dots stay off.
    spinoffCounts: undefined,
    // The processes are in the mark: no drifting door, no service dot.
    backgroundRunning: false,
    activityLabel: r.said,
    controlLabel: "",
    detail: [wsOf(r.ws), r.said, extra].filter(Boolean).join(" · "),
    selected: sel === r.id,
  };
}

type Part = { cls: string; parent: string; node: ReactNode };
type DecorItem = { key: string; li: string; attrs: Record<string, string>; style?: string; parts: Part[] };

/** Portals the round's layer into production rows and sets their data
 * attributes. A row that changes section remounts, so the slots are found
 * again after every change under the root. */
function Decor({ root, items }: { root: React.RefObject<HTMLElement | null>; items: DecorItem[] }) {
  const [slots, setSlots] = useState<Record<string, HTMLElement>>({});
  const sig = JSON.stringify(items.map((i) => [i.key, i.li, i.attrs, i.style ?? "", i.parts.map((p) => [p.cls, p.parent])]));
  React.useEffect(() => {
    const wanted = JSON.parse(sig) as [string, string, Record<string, string>, string, [string, string][]][];
    const sync = () => {
      const next: Record<string, HTMLElement> = {};
      for (const el of root.current?.querySelectorAll<HTMLElement>("[data-sm]") ?? []) {
        for (const k of Object.keys(el.dataset)) if (k.startsWith("sm")) delete el.dataset[k];
        el.style.removeProperty("--sm-dash");
      }
      for (const el of root.current?.querySelectorAll<HTMLElement>(".sm-slot") ?? []) {
        if (!wanted.some(([key, , , , parts]) => parts.some(([cls]) => el.dataset.slot === `${key}:${cls}`))) el.remove();
      }
      for (const [key, li, attrs, style, parts] of wanted) {
        const host = root.current?.querySelector<HTMLElement>(li);
        if (!host) continue;
        host.dataset.sm = "";
        for (const [k, val] of Object.entries(attrs)) host.dataset[k] = val;
        if (style) host.style.setProperty("--sm-dash", style);
        for (const [cls, parent] of parts) {
          const p = parent ? host.querySelector<HTMLElement>(parent) : host;
          if (!p) continue;
          let el = p.querySelector<HTMLElement>(`:scope > .sm-slot[data-slot="${key}:${cls}"]`);
          if (!el) {
            el = document.createElement("span");
            el.className = `sm-slot ${cls}`;
            el.dataset.slot = `${key}:${cls}`;
            p.append(el);
          }
          next[`${key}:${cls}`] = el;
        }
      }
      setSlots((old) => (Object.keys(old).length === Object.keys(next).length && Object.entries(next).every(([k, val]) => old[k] === val) ? old : next));
    };
    sync();
    let frame = 0;
    const o = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(sync);
    });
    if (root.current) o.observe(root.current, { childList: true, subtree: true });
    return () => {
      o.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [root, sig]);
  return (
    <>
      {items.map((it) => (
        <Fragment key={it.key}>{it.parts.map((p) => (slots[`${it.key}:${p.cls}`] ? <Fragment key={p.cls}>{createPortal(p.node, slots[`${it.key}:${p.cls}`])}</Fragment> : null))}</Fragment>
      ))}
    </>
  );
}

function sum(rows: Row[]): Load {
  return rows.reduce((a, r) => ({ working: a.working + r.load.working, idle: a.idle + r.load.idle, procs: a.procs + r.load.procs }), L(0));
}

function Rail({ v, rows, sel, setSel, narrow = false, phone = false, workspaces = false, testId }: { v: V; rows: Row[]; sel: string; setSel: (id: string) => void; narrow?: boolean; phone?: boolean; workspaces?: boolean; testId: string }) {
  const root = useRef<HTMLDivElement>(null);
  const by = (sec: Section) =>
    rows
      .filter((r) => r.section === sec)
      .sort((a, b) => a.ago - b.ago)
      .map((r) => model(r, v, sel));
  const ws = [...new Set(rows.map((r) => r.ws))].sort();
  const decor: DecorItem[] = rows.map((r) => {
    const state = rowState(r);
    return {
      key: r.id,
      li: `li[data-testid="agent-item-${r.id}"]`,
      attrs: hostAttrs(v, r.load),
      parts: [{ cls: "sm-over", parent: narrow ? "a.ah-now-dot" : ".ah-row-mark-hit", node: <Layer v={v} load={r.load} state={state} narrow={narrow} /> }],
    };
  });
  if (workspaces && !narrow) {
    for (const w of ws) {
      const mine = rows.filter((r) => r.ws === w && r.section !== "quiet");
      const load = sum(rows.filter((r) => r.ws === w));
      const state: MarkState = mine.length ? "working" : "done";
      decor.push({
        key: `ws-${w}`,
        li: `li:has(> a[data-workspace-name="${wsOf(w)}"])`,
        attrs: { smWs: "" },
        parts: [{ cls: "sm-ws", parent: "a", node: <Cell v={v} load={load} state={state} /> }],
      });
    }
  }
  return (
    <div
      ref={root}
      className={`ah-rail sm-rail${narrow ? " ah-rail-collapsed sm-narrow" : ""}${phone ? " sm-phone-rail" : ""}`}
      data-testid={testId}
      data-v={v}
      onClickCapture={(e) => {
        const a = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[href]");
        if (!a) return;
        e.preventDefault();
        e.stopPropagation();
        const href = a.getAttribute("href") ?? "";
        if (href.startsWith("/c/")) {
          const id = href.slice(3);
          setSel(id);
          const r = rows.find((x) => x.id === id);
          if (r) toastSink(T.selected([r.title, r.said, T.said(r.load.working + r.load.idle, r.load.idle, r.load.procs)].filter(Boolean).join(" · ")));
        } else toastSink(T.notHere);
      }}
    >
      <div className="ah-rail-content sm-scroll">
        <NowSections yours={by("yours")} running={by("running")} collapsed={narrow} quiet={narrow ? undefined : <QuietSection rows={by("quiet")} choice={{ workspace: null, sort: "newest" }} />} />
        {workspaces && !narrow ? (
          <section className="ah-rail-workspaces sm-wslist" aria-label={T.workspaces}>
            <h2 className="ah-rail-section-head">{T.workspaces}</h2>
            <ul>
              {ws.map((w) => {
                const yoursN = rows.filter((r) => r.ws === w && r.section === "yours").length;
                const runningN = rows.filter((r) => r.ws === w && r.section === "running").length;
                const tot = sum(rows.filter((r) => r.ws === w));
                return (
                  <WorkspaceNavRow
                    key={w}
                    name={wsOf(w)}
                    href={`/w/${w}`}
                    // The round's summed mark replaces production's working
                    // hint mark; the words stay in the row's description.
                    hint={yoursN ? { kind: "attention", count: yoursN, text: `${yoursN} odottaa sinua` } : undefined}
                    summary={[runningN ? `${runningN} työskentelee` : "", T.said(tot.working + tot.idle, tot.idle, tot.procs)].filter(Boolean).join(" · ")}
                  />
                );
              })}
            </ul>
          </section>
        ) : null}
      </div>
      <Decor root={root} items={decor} />
    </div>
  );
}

function Phone({ v, sel, setSel }: { v: V; sel: string; setSel: (id: string) => void }) {
  const total = BASE_ROWS.filter((r) => r.section === "yours").length;
  return (
    <div className="sm-phone" data-testid="phone">
      <div className="sm-toolbar">
        <ControlButton size="row" variant="quiet" className="ah-navigation-open" aria-label={T.badgeSaid(total)} data-testid="phone-menu">
          <Icon name="menu" />
          <span className="ah-navigation-badge" aria-hidden="true">
            {total}
          </span>
        </ControlButton>
        <span className="sm-toolbar-title">{T.phoneTitle}</span>
      </div>
      <Rail v={v} rows={BASE_ROWS} sel={sel} setSel={setSel} phone testId="rail-phone" />
    </div>
  );
}

// ---------- The review page ----------


function Stage({ v }: { v: V }) {
  const [state, setState] = useState<MarkState>("working");
  const [load, setLoad] = useState<Load>({ working: 8, idle: 0, procs: 2 });
  const [still, setStill] = useState(false);
  const [sel, setSel] = useState("");
  const [message, setMessage] = useState("");
  toastSink = setMessage;
  React.useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(""), 3000);
    return () => clearTimeout(t);
  }, [message]);
  const relaunch = (value: string) => {
    const p = new URLSearchParams(location.search);
    p.set("theme", value);
    p.set("v", String(v));
    location.search = p.toString();
  };
  return (
    <MemoryRouter>
      <StatusBellProvider items={[]}>
        <div className={`ra-review${still ? " sm-still" : ""}`} data-v={v}>
          <header className="ra-bar">
            <strong className="ra-title">{T.title}</strong>
            <p className="ra-intro">{T.intro}</p>
            <ol className="ra-lines" data-testid="direction-lines">
              {T.lines.map((l, i) => (
                <li key={l} data-current={i + 1 === v || undefined}>
                  <strong>{T.names[i]}</strong> {l}
                </li>
              ))}
            </ol>
            <div className="ra-controls">
              <label>
                {T.theme}{" "}
                <select data-testid="rq-theme" value={theme} onChange={(e) => relaunch(e.target.value)}>
                  <option value="light">{T.themes.light}</option>
                  <option value="dark">{T.themes.dark}</option>
                </select>
              </label>
              <span className="ra-events" role="group" aria-label={T.agentState}>
                <span>{T.agentState}</span>
                {STATES.map((s) => (
                  <button key={s} type="button" className="ra-event" data-testid={`st-${s}`} aria-pressed={state === s} onClick={() => setState(s)}>
                    {T.states[s]}
                  </button>
                ))}
              </span>
              <span className="ra-events" role="group" aria-label={T.motion}>
                <span>{T.motion}</span>
                <button type="button" className="ra-event" data-testid="motion-on" aria-pressed={!still} onClick={() => setStill(false)}>
                  {T.motions.on}
                </button>
                <button type="button" className="ra-event" data-testid="motion-off" aria-pressed={still} onClick={() => setStill(true)}>
                  {T.motions.off}
                </button>
              </span>
            </div>
          </header>
          {([1, 2, 3] as V[]).map((x) => (
            <Scale key={x} v={x} state={state} current={x === v} />
          ))}
          <Try load={load} setLoad={setLoad} state={state} />
          <p className="sm-current">
            {T.current} <strong>{T.names[v - 1]}</strong>
          </p>
          <div className="sm-cols">
            <figure className="sm-fig sm-fig-wide">
              <figcaption>{T.colWide}</figcaption>
              <Rail v={v} rows={BASE_ROWS} sel={sel} setSel={setSel} workspaces testId="rail-wide" />
            </figure>
            <figure className="sm-fig sm-fig-narrow">
              <figcaption>{T.colNarrow}</figcaption>
              <Rail v={v} rows={BASE_ROWS} sel={sel} setSel={setSel} narrow testId="rail-narrow" />
            </figure>
            <figure className="sm-fig sm-fig-phone">
              <figcaption>{T.colPhone}</figcaption>
              <Phone v={v} sel={sel} setSel={setSel} />
            </figure>
          </div>
          {message ? (
            <p className="ra-toast" role="status">
              {message}
            </p>
          ) : null}
        </div>
      </StatusBellProvider>
    </MemoryRouter>
  );
}

// ---------- No host: the page makes no requests ----------

window.fetch = async () => new Response("", { status: 404 });

document.documentElement.dataset.theme = theme;
document.documentElement.lang = "fi";
const root = createRoot(document.getElementById("root")!);
const stageSink = {
  set innerHTML(view: ReactNode) {
    flushSync(() => root.render(view === "" ? null : view));
  },
};
const variants = T.names.map((_, i) => () => <Stage key={i} v={(i + 1) as V} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
const startAt = Math.max(0, Math.min(T.names.length - 1, Number(params.get("v") ?? 1) - 1 || 0));
T.names.forEach((n, i) => {
  const button = document.createElement("button");
  button.className = "proto-picker-item";
  button.textContent = n;
  if (i === startAt) {
    button.setAttribute("data-active", "");
    button.setAttribute("aria-current", "true");
  }
  picker.append(button);
});
document.body.append(picker);
new Function("stage", "variants", pickerSource)(stageSink, variants);
