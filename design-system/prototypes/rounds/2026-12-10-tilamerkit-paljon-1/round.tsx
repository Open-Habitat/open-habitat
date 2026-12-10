import React, { Fragment, type ReactNode, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

export const title = "Tilamerkit, kierros D: paljon workereita ja prosesseja merkissä";
export const check = {
  ready: '[data-testid="scale-1"]',
  clicks: [
    ['[data-testid="sub-plus"]', '[data-testid="proc-plus"]', '[data-testid="st-done"]', '[data-testid="rail-wide"] li[data-testid="agent-item-kaannos"] a'],
    ['[data-testid="sub-minus"]', '[data-testid="idle-plus"]', '[data-testid="st-waiting"]', '[data-testid="rail-phone"] li[data-testid="agent-item-arkisto"] a'],
    ['[data-testid="proc-plus"]', '[data-testid="proc-plus"]', '[data-testid="st-read"]', '[data-testid="rail-wide"] li[data-testid="agent-item-testit"] a'],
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
import { agentMark, markDrifts, subMarks } from "../../../../web/src/components/markState";
import { type AgentNavModel, NowSections, WorkspaceNavRow } from "../../../../web/src/components/Navigation";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import "../../../../web/src/components/components.css";
import { T } from "./text";
import "./round.css";

// Status marks round D (proto-status-marks): many sub-agents (workers) and
// running processes in the row's mark, as an additive scale. Production
// draws up to three orbiting dots at 20 px and a figure beyond that, and a
// running process is the door's drift plus a separate dot at the row's end
// (.ah-nav-service). Each direction is an additive system: the production
// mark (state colour, resident, door) stays as it is and the round draws
// its own layer over it, one channel per kind of work.
// 1 Aalto: dots to 7, then one wave whose height, crest count and speed
//   grow; processes open extra doors in the ring.
// 2 Kehät: dots to 7, then a wave, and each doubling adds a concentric
//   wave; processes are bars under the ring.
// 3 Parvi: every worker and process is a particle (dot = worker, square =
//   process) on up to three orbits, moving as a wave.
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

/** Wave tiers past seven dots: 8–11, 12–15, 16–23, 24–31, 32+. */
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

/** Workers that wait for the person ride the wave as turn-coloured dots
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

/** The ring's dash pattern with one door per process (direction 1). */
function doorDash(procs: number): string | undefined {
  if (procs <= 1) return undefined;
  const n = Math.min(6, procs);
  const period = 100 / n;
  const door = [0, 18.7, 11, 8, 6.5, 5.5, 5][n];
  return `${(period - door).toFixed(2)} ${door.toFixed(2)}`;
}

/** The round's layer over production's mark: the workers and processes. */
function Layer({ v, load, state, narrow = false }: { v: V; load: Load; state: MarkState; narrow?: boolean }) {
  const subs = subMarks({ working: load.working, idle: load.idle });
  const n = subs.length;
  const k = narrow ? 0.8 : 1;
  const R = narrow ? 7.1 : 5.6;
  const parts: ReactNode[] = [];
  if (v === 1 || v === 2) {
    if (n > 0 && n <= 7) parts.push(<Dots key="dots" subs={subs} R={R} k={k} />);
    if (n > 7) {
      const t = tierOf(n);
      if (v === 1) {
        const crests = [8, 10, 12, 14, 16][t];
        const amp = [0.55, 0.85, 1.15, 1.45, 1.75][t] * (narrow ? 0.5 : 1);
        const dur = [16, 13, 10, 8, 6][t];
        parts.push(
          <g key="wave" className="sm-spin" style={{ "--sm-dur": `${dur}s` } as React.CSSProperties}>
            <path className="sm-wave" d={wavePath(R, amp, crests)} />
          </g>,
        );
      } else {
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
      }
      parts.push(<Riders key="riders" idle={load.idle} R={v === 2 && n >= 16 ? (narrow ? 7.8 : 6.7) : R} k={k} />);
    }
    if (v === 2 && load.procs > 0) {
      const m = Math.min(6, load.procs);
      const w = narrow ? 2 : 2.4;
      const gap = narrow ? 0.9 : 1;
      const total = m * w + (m - 1) * gap;
      const y = narrow ? 10.4 : 10.9;
      parts.push(
        <g key="base" className="sm-base">
          {Array.from({ length: m }, (_, i) => (
            <rect key={i} className="sm-bar" style={{ animationDelay: `${(-i * 0.45).toFixed(2)}s` }} x={(-total / 2 + i * (w + gap)).toFixed(2)} y={y} width={w} height={narrow ? 0.9 : 1.1} rx={0.45} />
          ))}
        </g>,
      );
    }
  } else {
    // 3 Parvi: one population; the kind is the particle's shape.
    type P = { kind: "sub" | "proc"; state?: SubMarkState };
    const items: P[] = [...subs.map((s) => ({ kind: "sub" as const, state: s })), ...Array.from({ length: load.procs }, () => ({ kind: "proc" as const }))];
    const p = items.length;
    if (p) {
      const size = (p <= 7 ? 1.2 : p <= 12 ? 0.95 : p <= 20 ? 0.8 : 0.66) * k;
      const radii = p <= 7 ? [R] : narrow ? [5.8, 6.9, 8.0] : [3.9, 5.6, 7.2];
      const sum = radii.reduce((a, b) => a + b, 0);
      const counts = radii.map((r) => Math.floor((p * r) / sum));
      for (let i = counts.length - 1; counts.reduce((a, b) => a + b, 0) < p; i = (i + counts.length - 1) % counts.length) counts[i]++;
      // Processes go to the outer orbit first, by the walls; workers fill in.
      const procs = items.filter((x) => x.kind === "proc");
      const workers = items.filter((x) => x.kind === "sub");
      const orbits: P[][] = radii.map(() => []);
      for (let o = radii.length - 1; o >= 0; o--) {
        while (orbits[o].length < counts[o] && procs.length) orbits[o].push(procs.shift()!);
      }
      for (let o = 0; o < radii.length; o++) {
        while (orbits[o].length < counts[o] && workers.length) orbits[o].push(workers.shift()!);
      }
      orbits.forEach((list, o) => {
        const r = radii[o];
        parts.push(
          <g key={`o${o}`} className="sm-spin" data-rev={o % 2 ? "" : undefined} style={{ "--sm-dur": `${14 + o * 5}s` } as React.CSSProperties}>
            {list.map((it, i) => {
              const a = -Math.PI / 4 + (i * 2 * Math.PI) / list.length + o * 0.4;
              const x = r * Math.cos(a);
              const y = r * Math.sin(a);
              const bob = { "--dx": `${(Math.cos(a) * 0.7).toFixed(2)}px`, "--dy": `${(Math.sin(a) * 0.7).toFixed(2)}px`, animationDelay: `${(-(i / Math.max(1, list.length)) * 1.6).toFixed(2)}s` } as React.CSSProperties;
              return (
                <g key={i} className={p > 7 ? "sm-bob" : undefined} style={p > 7 ? bob : undefined}>
                  {it.kind === "sub" ? (
                    <circle className="oh-sub" data-state={it.state} r={it.state === "waiting" ? Math.max(size, 1.05 * k) : size} cx={x.toFixed(2)} cy={y.toFixed(2)} />
                  ) : (
                    <rect className="sm-square" x={(x - size * 0.9).toFixed(2)} y={(y - size * 0.9).toFixed(2)} width={(size * 1.8).toFixed(2)} height={(size * 1.8).toFixed(2)} rx={0.25} />
                  )}
                </g>
              );
            })}
          </g>,
        );
      });
    }
  }
  if (!parts.length) return null;
  return (
    <svg className="oh-mark sm-layer" data-state={state} data-variant={narrow ? "ring" : undefined} viewBox="-12 -12 24 24" aria-hidden="true" focusable="false">
      {parts}
    </svg>
  );
}

/** Host attributes for production's mark under the layer. */
function hostAttrs(v: V, load: Load): Record<string, string> {
  const a: Record<string, string> = { smV: String(v) };
  if (load.working + load.idle > 0) a.smSubs = "";
  if (v === 1 && load.procs > 1) a.smDoors = String(Math.min(6, load.procs));
  if (v === 1 && load.procs > 0) a.smProcs = "";
  return a;
}
const dashStyle = (v: V, load: Load) => (v === 1 && doorDash(load.procs) ? ({ "--sm-dash": doorDash(load.procs) } as React.CSSProperties) : undefined);

/** One mark as the strip draws it: production's mark plus the layer. */
function Cell({ v, load, state, size = 20 }: { v: V; load: Load; state: MarkState; size?: number }) {
  // Direction 1 keeps production's drift for processes; 2 and 3 draw them
  // in their own channel, so the door keeps saying only the state.
  const drifting = v === 1 && markDrifts(state, load.procs > 0);
  const data = Object.fromEntries(Object.entries(hostAttrs(v, load)).map(([k2, val]) => [`data-${k2.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`, val]));
  return (
    <span className="sm-host" style={{ ...dashStyle(v, load), width: size, height: size }} {...data}>
      <HabitatMark state={state} size={size} drifting={drifting} />
      <Layer v={v} load={load} state={state} />
    </span>
  );
}

// ---------- The strip ----------

const COUNTS = [0, 1, 2, 3, 5, 7, 8, 12, 16, 24, 32];
const SOME_PROCS = 2;

function Scale({ v, state, current }: { v: V; state: MarkState; current: boolean }) {
  const rows = [0, SOME_PROCS];
  const grid = (size: number) => (
    <table className="sm-grid" data-size={size}>
      <thead>
        <tr>
          <th scope="col" className="sm-rowhead">{size === 20 ? T.countHead : ""}</th>
          {COUNTS.map((c) => (
            <th key={c} scope="col">{c}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((p) => (
          <tr key={p}>
            <th scope="row" className="sm-rowhead">{p ? T.someProc(p) : T.noProc}</th>
            {COUNTS.map((c) => (
              <td key={c}>
                <Cell v={v} load={{ working: c, idle: 0, procs: p }} state={state} size={size} />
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
          {grid(20)}
        </figure>
        <figure className="sm-zoom">
          <figcaption>{T.zoomHead}</figcaption>
          {grid(60)}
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
  { id: "tarkistus", title: "Käännösten tarkistus", ws: WS.sivu, section: "yours", ago: 2, said: "Worker odottaa sinua", act: "waiting", load: L(0, 1) },
  { id: "pakkaus", title: "Kuvien pakkaus", ws: WS.arkisto, section: "yours", ago: 4, said: "Uusi vastaus", act: "waiting", reply: "new", load: L(0, 0, 1) },
  { id: "haku", title: "Sivuston haku", ws: WS.sivu, section: "yours", ago: 30, said: "Luettu · odottaa vastaustasi", act: "waiting", reply: "read", load: L(5) },
  { id: "kaannos", title: "Sivuston käännökset 24 kielelle", ws: WS.sivu, section: "running", ago: 1, said: "Työskentelee", act: "working", load: L(22, 2) },
  { id: "galleria", title: "Kuvagallerian koko", ws: WS.sivu, section: "running", ago: 2, said: "Työskentelee", act: "working", load: L(0, 0, 2) },
  { id: "testit", title: "Testikattavuus", ws: WS.palvelin, section: "running", ago: 3, said: "Odottaa taustatyötä", act: "waiting_background", load: L(12, 0, 3) },
  { id: "arkisto", title: "Arkiston indeksointi", ws: WS.arkisto, section: "running", ago: 5, said: "Worker työskentelee", act: "waiting", load: L(32, 0, 1) },
  { id: "ohjeet", title: "Käyttöohjeiden päivitys", ws: WS.sivu, section: "running", ago: 6, said: "Worker työskentelee", act: "waiting", load: L(7) },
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
    // Direction 1 keeps production's drifting door for processes; the
    // separate service dot at the row's end is gone in every direction.
    backgroundRunning: v === 1 && r.load.procs > 0,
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
      style: v === 1 ? doorDash(r.load.procs) : undefined,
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

const STATES: (keyof typeof T.states)[] = ["working", "done", "waiting", "read"];

function Stage({ v }: { v: V }) {
  const [state, setState] = useState<MarkState>("working");
  const [load, setLoad] = useState<Load>({ working: 7, idle: 0, procs: 1 });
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
        <div className="ra-review" data-v={v}>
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
            </div>
          </header>
          <Try load={load} setLoad={setLoad} state={state} />
          {([1, 2, 3] as V[]).map((x) => (
            <Scale key={x} v={x} state={state} current={x === v} />
          ))}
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
