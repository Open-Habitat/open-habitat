import React, { Fragment, type ReactNode, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

export const title = "Tilamerkit A: vuoro ja workerien luku samassa merkissä · kierros 1";
export const check = {
  ready: '[data-testid="matrix"]',
  clicks: [
    ['[data-testid="ev-stop"]', '[data-testid="ev-reply"]', '[data-testid="rail-phone"] li[data-testid="agent-item-kaannos"] a'],
    ['[data-testid="ev-reply"]', '[data-testid="ev-read"]', '[data-testid="rail-evening"] li[data-testid="agent-item-galleria"] a'],
    ['[data-testid="ev-stop"]', '[data-testid="ev-read"]', '[data-testid="ev-reply"]', '[data-testid="rail-catalog"] li[data-testid="agent-item-c-worker-6"] a'],
  ],
};
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../../design-system/styles.css";
import "../../../../web/src/app.css";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { HabitatMark } from "../../../../web/src/components/HabitatMark";
import { Icon } from "../../../../web/src/components/Icon";
import { agentMark, subMarks } from "../../../../web/src/components/markState";
import { type AgentNavModel, NowSections, WorkspaceNavRow } from "../../../../web/src/components/Navigation";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import "../../../../web/src/components/components.css";
import { T } from "./text";
import "./round.css";

// Status marks round A (proto-status-marks): the three yellow turn states
// (Uusi vastaus, Worker odottaa sinua, Luettu, ei vastattu) together with the
// count of running sub-agents and the Merkki key disc, all in the one mark.
// The production mark (HabitatMark through AgentNavItem and NowDot) stays the
// row's mark. Three ways for the turn state and the count to share it:
// 1 Kiertolaiset: production's orbiting dots in their own colours, a figure
//   above three.
// 2 Luku kulmassa: no orbit; the count is always a figure on the mark's
//   upper corner, split yellow/accent.
// 3 Ulkokehä: the sub-agents as dots on an arc outside the ring, one each up
//   to six, never in the key's corner.
// Shared by all three: Worker odottaa sinua keeps the agent's resident home
// (the worker, not the agent, is at the door), and stays the person's turn
// even while other workers run. No iframes, no network, all synthetic.
setPersonalLanguage("fi");

const params = new URLSearchParams(location.search);
const REAL_NOW = Date.now();
const theme = initialTheme(["light", "dark"]) as "light" | "dark";
let toastSink: (m: string) => void = () => {};

type V = 1 | 2 | 3;
type Turn = "new" | "worker" | "read";
type Section = "yours" | "running" | "quiet";
type Row = {
  id: string;
  title: string;
  ws: string;
  section: Section;
  ago: number;
  said: string;
  turn?: Turn;
  act?: "working" | "waiting" | "waiting_background";
  /** Running sub-agents. */
  run: number;
  ask?: "key" | "question";
  bg?: boolean;
  unseen?: boolean;
};
type Story = { stopped: boolean; replied: boolean; read: boolean; sel: string };
const initialStory = (): Story => ({ stopped: false, replied: false, read: false, sel: "" });

const WS = { palvelin: "kotipalvelin", kuvat: "lomakuvat", sivu: "kotisivu", kerho: "pyorakerho" };
const wsOf = (id: string) => ({ [WS.palvelin]: "Kotipalvelin", [WS.kuvat]: "Lomakuvat", [WS.sivu]: "Kotisivu", [WS.kerho]: "Pyöräkerho" })[id] ?? id;

const TURN_SAID: Record<Turn, string> = {
  new: "Uusi vastaus",
  worker: "Worker pysähtyi · odottaa sinua",
  read: "Luettu · odottaa vastaustasi",
};
const TURN_NAME: Record<Turn, string> = { new: "Uusi vastaus", worker: "Worker odottaa sinua", read: "Luettu, ei vastattu" };
const COUNTS = [0, 1, 3, 6];
const waitOf = (r: { turn?: Turn }) => (r.turn === "worker" ? 1 : 0);
const saidOf = (r: Row) => [r.said, T.runningN(r.run)].filter(Boolean).join(" · ");

// ---------- The catalogue: every state with every count ----------

const CATALOG: Row[] = [
  ...(["new", "worker", "read"] as Turn[]).flatMap((turn, ti) =>
    COUNTS.map(
      (run, ci): Row => ({
        id: `c-${turn}-${run}`,
        title: `${TURN_NAME[turn]} · ${run}`,
        ws: [WS.palvelin, WS.sivu, WS.kerho][ti],
        section: "yours",
        ago: ti * 10 + ci + 1,
        said: TURN_SAID[turn],
        turn,
        run,
        unseen: turn !== "read",
      }),
    ),
  ),
  ...(["new", "worker", "read"] as Turn[]).map(
    (turn, ti): Row => ({
      id: `c-${turn}-key`,
      title: `${TURN_NAME[turn]} · 3 + avain`,
      ws: WS.kerho,
      section: "yours",
      ago: 40 + ti,
      said: `${TURN_SAID[turn]} · Villen pyyntö odottaa päätöstäsi`,
      turn,
      run: 3,
      ask: "key",
      unseen: true,
    }),
  ),
  { id: "c-work-3", title: "Vertailu: Työskentelee · 3", ws: WS.palvelin, section: "running", ago: 1, said: "Työskentelee", act: "working", run: 3 },
  { id: "c-work-6", title: "Vertailu: Workerit · 6", ws: WS.sivu, section: "running", ago: 2, said: "Odottaa workereita", act: "waiting", run: 6 },
];

// ---------- Aino's evening ----------

const EVENING: Row[] = [
  { id: "varmuus", title: "Varmuuskopioiden siivous", ws: WS.palvelin, section: "yours", ago: 2, said: "Agentti kysyy lupaa työkalulle", act: "working", ask: "key", run: 0, unseen: true },
  { id: "retki", title: "Kerhon kevätretki", ws: WS.kerho, section: "yours", ago: 6, said: "Uusi vastaus · Villen pyyntö odottaa päätöstäsi", turn: "new", ask: "key", run: 0, unseen: true },
  { id: "lomakuvat", title: "Lomakuvien lajittelu", ws: WS.kuvat, section: "yours", ago: 9, said: "Kysyy sinulta", act: "working", ask: "question", run: 1, unseen: true },
  { id: "reitti", title: "Reittikartan päivitys", ws: WS.kerho, section: "yours", ago: 4, said: "Uusi vastaus", turn: "new", run: 3, unseen: true },
  { id: "kirje", title: "Jäsenkirje joulukuulle", ws: WS.kerho, section: "yours", ago: 31, said: TURN_SAID.read, turn: "read", run: 0 },
  { id: "kaannos", title: "Sivuston käännökset", ws: WS.sivu, section: "running", ago: 3, said: "Odottaa workereita", act: "waiting", run: 3 },
  { id: "galleria", title: "Kuvagallerian koko", ws: WS.sivu, section: "running", ago: 1, said: "Työskentelee", act: "working", run: 6 },
  { id: "ajurit", title: "Tulostimen ajurit", ws: WS.palvelin, section: "running", ago: 5, said: "Odottaa taustatyötä · asennus", act: "waiting_background", bg: true, run: 0 },
  { id: "levy", title: "Levytilan seuranta", ws: WS.palvelin, section: "quiet", ago: 40, said: "Odottaa", act: "waiting", run: 0 },
  { id: "favicon", title: "Favicon ja otsikot", ws: WS.sivu, section: "quiet", ago: 2900, said: "Odottaa", act: "waiting", run: 0 },
];

function eveningOf(s: Story): Row[] {
  return EVENING.map((r) => {
    // One of three workers stops and waits for the person; two still run.
    if (r.id === "kaannos" && s.stopped) return { ...r, section: "yours", turn: "worker", said: TURN_SAID.worker, run: 2, unseen: true, ago: 0 };
    // The agent replies while its six workers go on.
    if (r.id === "galleria" && s.replied) return { ...r, section: "yours", turn: "new", act: undefined, said: TURN_SAID.new, unseen: true, ago: 0 };
    if (r.id === "reitti" && s.read) return { ...r, turn: "read", said: TURN_SAID.read, unseen: false };
    return r;
  });
}

/** The production row model. In 2 and 3 the round draws the sub-agents
 * itself, so production's orbit gets no counts there. */
function model(r: Row, s: Story, v: V): AgentNavModel {
  const wait = waitOf(r);
  return {
    agentId: r.id,
    href: `/c/${r.id}`,
    title: r.title,
    workspaceId: r.ws,
    workspaceName: wsOf(r.ws),
    changedAt: REAL_NOW - r.ago * 60_000,
    activity: r.act ?? "waiting",
    attentionLabel: r.turn === "new" ? r.said : undefined,
    // A tool permission or question is the asking state itself; a
    // participant's request (key) on a reply row keeps the reply's state.
    question: r.ask === "question" || (r.ask === "key" && !r.turn),
    turnMark: r.turn === "read" ? "read" : undefined,
    // A waiting worker keeps the row the person's turn even while others
    // run (production lets working win; see result.md).
    spinoffWorking: r.turn === "worker" ? false : r.run > 0,
    spinoffIdle: r.turn === "worker",
    spinoffCounts: v === 1 && (r.run || wait) ? { working: r.run, idle: wait } : undefined,
    backgroundRunning: r.bg,
    activityLabel: saidOf(r),
    controlLabel: "",
    detail: [wsOf(r.ws), saidOf(r)].join(" · "),
    selected: s.sel === r.id,
  };
}

// ---------- The round's marks ----------

/** The Merkki disc on the mark's lower corner. */
function KeyDisc({ kind }: { kind: "key" | "question" }) {
  return (
    <span className="rsm-disc" aria-hidden="true">
      <Icon name={kind === "key" ? "key" : "question"} />
    </span>
  );
}

const deg = (a: number) => (a * Math.PI) / 180;

/** The sub-agents as each direction draws them on top of the production
 * mark. `wait` workers wait for the person, `run` work. */
function Subs({ v, run, wait, narrow }: { v: V; run: number; wait: number; narrow: boolean }) {
  const total = run + wait;
  if (!total) return null;
  if (v === 2) {
    return (
      <span className="rsm-pill" aria-hidden="true">
        {wait ? <b data-k="wait">{wait}</b> : null}
        {run ? <b data-k="run">{run}</b> : null}
      </span>
    );
  }
  if (v === 1) {
    // Wide rows use production's own orbit; the narrow ring has none, so
    // the same dots sit on the ring as beads, a figure above three.
    if (!narrow) return null;
    if (total > 3) return <span className="rsm-fig-count" aria-hidden="true">{total}</span>;
    const states = [...Array(wait).fill("wait"), ...Array(run).fill("run")];
    return (
      <svg className="rsm-beads" viewBox="-12 -12 24 24" aria-hidden="true">
        {states.map((k, i) => {
          const a = deg(180 + (i - (states.length - 1) / 2) * 38);
          return <circle key={i} data-k={k} r={1.7} cx={(9 * Math.cos(a)).toFixed(2)} cy={(9 * Math.sin(a)).toFixed(2)} />;
        })}
      </svg>
    );
  }
  // 3: one dot each on an outer arc over the top to the left, away from the
  // key's lower right corner. A worker waiting for you sits apart by the
  // door; the running ones start at the top. Above eight, the figure.
  const shown = total > 8 ? 0 : run;
  const radius = narrow ? 11.7 : 14.2;
  const start = -80;
  const step = shown > 6 ? 216 / (shown - 1) : 36;
  const at = (a: number) => ({ cx: (radius * Math.cos(deg(a))).toFixed(2), cy: (radius * Math.sin(deg(a))).toFixed(2) });
  return (
    <svg className="rsm-arc" viewBox="-12 -12 24 24" aria-hidden="true">
      {wait && total <= 8 ? <circle data-k="wait" r={narrow ? 1.6 : 2.1} {...at(narrow ? -18 : -38)} /> : null}
      {Array.from({ length: shown }, (_, i) => (
        <circle key={i} data-k="run" r={narrow ? 1.25 : 1.6} {...at(start - i * step)} />
      ))}
      {total > 8 ? <text x={-radius} y={-radius}>{total}</text> : null}
    </svg>
  );
}

/** One matrix cell: the wide row's mark, the same at twice the size, and
 * the narrow rail's ring, each as production draws it plus the direction's
 * marks. */
function Cell({ v, turn, run, ask }: { v: V; turn?: Turn; run: number; ask?: boolean }) {
  const wait = waitOf({ turn });
  const state = agentMark({
    attentionLabel: turn === "new" ? "x" : undefined,
    turnMark: turn === "read" ? "read" : undefined,
    activity: turn ? "waiting" : "working",
    spinoffIdle: turn === "worker",
    spinoffWorking: !turn && run > 0,
  });
  const wide = (
    <span className="ah-row-mark-hit">
      <HabitatMark className="ah-row-mark" state={state} size={20} subs={v === 1 ? subMarks({ working: run, idle: wait }) : []} />
      <Subs v={v} run={run} wait={wait} narrow={false} />
      {ask ? <KeyDisc kind="key" /> : null}
    </span>
  );
  return (
    <td>
      <div className="ah-rail rsm-mini" data-v={v} data-rsm-turn={turn}>
        <span className="rsm-mini-row">{wide}</span>
        <span className="rsm-mini-row rsm-zoom">{wide}</span>
        <span className="ah-now-dot rsm-mini-dot">
          <span className="ah-now-dot-letters" aria-hidden="true">KS</span>
          <HabitatMark className="ah-now-dot-ring" variant="ring" state={state} size={40} />
          <Subs v={v} run={run} wait={wait} narrow />
          {ask ? <KeyDisc kind="key" /> : null}
        </span>
      </div>
    </td>
  );
}

function Matrix({ v }: { v: V }) {
  const line = (label: string, turn: Turn | undefined, ask = false) => (
    <tr key={label}>
      <th scope="row">{label}</th>
      {COUNTS.map((n) => (
        <Cell key={n} v={v} turn={turn} run={n} ask={ask} />
      ))}
    </tr>
  );
  return (
    <figure className="rsm-fig rsm-fig-matrix">
      <figcaption>{T.colMatrix}</figcaption>
      <p className="rsm-note">{T.matrixNote}</p>
      <div className="rsm-matrix-scroll">
        <table className="rsm-matrix" data-testid="matrix">
          <thead>
            <tr>
              <th scope="col">{T.stateHead}</th>
              {COUNTS.map((n) => (
                <th key={n} scope="col">
                  {n}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(["new", "worker", "read"] as Turn[]).flatMap((t) => [line(TURN_NAME[t], t), line(`${TURN_NAME[t]} ${T.withKey}`, t, true)])}
            {line(T.compare, undefined)}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

// ---------- Marks placed inside production rows ----------

type Part = { cls: string; parent: string; node: ReactNode };
type DecorItem = { key: string; li: string; attrs?: Record<string, string>; parts: Part[] };

/** Portals the round's marks into production rows and sets their data
 * attributes. A row that changes section remounts, so the slots are found
 * again after every change under the root. */
function Decor({ root, items }: { root: React.RefObject<HTMLElement | null>; items: DecorItem[] }) {
  const [slots, setSlots] = useState<Record<string, HTMLElement>>({});
  const sig = JSON.stringify(items.map((i) => [i.key, i.li, i.attrs ?? {}, i.parts.map((p) => [p.cls, p.parent])]));
  React.useEffect(() => {
    const wanted = JSON.parse(sig) as [string, string, Record<string, string>, [string, string][]][];
    const sync = () => {
      const next: Record<string, HTMLElement> = {};
      for (const el of root.current?.querySelectorAll<HTMLElement>("[data-rsm]") ?? []) {
        for (const k of Object.keys(el.dataset)) if (k.startsWith("rsm")) delete el.dataset[k];
      }
      for (const el of root.current?.querySelectorAll<HTMLElement>(".rsm-slot") ?? []) {
        if (!wanted.some(([key, , , parts]) => parts.some(([cls]) => el.dataset.slot === `${key}:${cls}`))) el.remove();
      }
      for (const [key, li, attrs, parts] of wanted) {
        const host = root.current?.querySelector<HTMLElement>(li);
        if (!host) continue;
        host.dataset.rsm = "";
        for (const [k, val] of Object.entries(attrs)) host.dataset[k] = val;
        for (const [cls, parent] of parts) {
          const p = parent ? host.querySelector<HTMLElement>(parent) : host;
          if (!p) continue;
          let el = p.querySelector<HTMLElement>(`:scope > .rsm-slot[data-slot="${key}:${cls}"]`);
          if (!el) {
            el = document.createElement("span");
            el.className = `rsm-slot ${cls}`;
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

function decorFor(rows: Row[], v: V, narrow: boolean): DecorItem[] {
  return rows.map((r) => {
    const parent = narrow ? "a.ah-now-dot" : ".ah-row-mark-hit";
    const parts: Part[] = [];
    const subs = <Subs v={v} run={r.run} wait={waitOf(r)} narrow={narrow} />;
    if (r.run || waitOf(r)) parts.push({ cls: "rsm-subs", parent, node: subs });
    if (r.ask) parts.push({ cls: "rsm-corner", parent, node: <KeyDisc kind={r.ask} /> });
    const attrs: Record<string, string> = {};
    if (r.turn) attrs.rsmTurn = r.turn;
    if (r.unseen) attrs.rsmUnseen = "";
    return { key: r.id, li: `li[data-testid="agent-item-${r.id}"]`, attrs, parts };
  });
}

// ---------- One rail ----------

type Set = (f: (s: Story) => Story) => void;

function Rail({ v, s, set, rows, narrow = false, phone = false, workspaces = false, testId }: { v: V; s: Story; set: Set; rows: Row[]; narrow?: boolean; phone?: boolean; workspaces?: boolean; testId: string }) {
  const root = useRef<HTMLDivElement>(null);
  const by = (sec: Section) =>
    rows
      .filter((r) => r.section === sec)
      .sort((a, b) => a.ago - b.ago)
      .map((r) => model(r, s, v));
  const ws = [...new Set(rows.map((r) => r.ws))].sort();
  const wsDecor: DecorItem[] =
    workspaces && !narrow
      ? ws.flatMap((w) => {
          const ask = rows.find((r) => r.ws === w && r.ask)?.ask;
          return ask ? [{ key: `ws-${w}`, li: `li:has(> a[data-workspace-name="${wsOf(w)}"])`, attrs: { rsmWs: "" }, parts: [{ cls: "rsm-ws", parent: "a", node: <KeyDisc kind={ask} /> }] }] : [];
        })
      : [];
  return (
    <div
      ref={root}
      className={`ah-rail rsm-rail${narrow ? " ah-rail-collapsed rsm-narrow" : ""}${phone ? " rsm-phone-rail" : ""}`}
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
          set((x) => ({ ...x, sel: id }));
          const r = rows.find((x) => x.id === id);
          if (r) toastSink(T.selected(`${r.title} · ${saidOf(r)}`));
        } else toastSink(T.notHere);
      }}
    >
      <div className="ah-rail-content rsm-scroll">
        <NowSections yours={by("yours")} running={by("running")} collapsed={narrow} quiet={narrow ? undefined : <QuietSection rows={by("quiet")} choice={{ workspace: null, sort: "newest" }} />} />
        {workspaces && !narrow ? (
          <section className="ah-rail-workspaces rsm-wslist" aria-label={T.workspaces}>
            <h2 className="ah-rail-section-head">{T.workspaces}</h2>
            <ul>
              {ws.map((w) => {
                const yoursN = rows.filter((r) => r.ws === w && r.section === "yours").length;
                const runningN = rows.filter((r) => r.ws === w && r.section === "running").length;
                return (
                  <WorkspaceNavRow
                    key={w}
                    name={wsOf(w)}
                    href={`/w/${w}`}
                    hint={yoursN ? { kind: "attention", count: yoursN, text: T.wsWaiting(yoursN) } : runningN ? { kind: "working", count: runningN, text: T.wsWorking(runningN) } : undefined}
                  />
                );
              })}
            </ul>
          </section>
        ) : null}
      </div>
      <Decor root={root} items={[...decorFor(rows, v, narrow), ...wsDecor]} />
    </div>
  );
}

function Phone({ v, s, set }: { v: V; s: Story; set: Set }) {
  const rows = eveningOf(s);
  const total = rows.filter((r) => r.section === "yours").length;
  const asks = rows.filter((r) => r.ask).length;
  return (
    <div className="rsm-phone" data-testid="phone">
      <div className="rsm-toolbar">
        <ControlButton size="row" variant="quiet" className="ah-navigation-open" aria-label={T.badgeSaid(asks, total)} data-testid="phone-menu">
          <Icon name="menu" />
          {total ? (
            <span className="ah-navigation-badge rsm-badge" aria-hidden="true">
              {total}
              {asks ? <Icon name="key" /> : null}
            </span>
          ) : null}
        </ControlButton>
        <span className="rsm-toolbar-title">{T.phoneTitle}</span>
      </div>
      <Rail v={v} s={s} set={set} rows={rows} phone testId="rail-phone" />
    </div>
  );
}

// ---------- The direction's legend ----------

const LEGEND: Record<V, { turn?: Turn; run: number; ask?: boolean; text: string }[]> = {
  1: [
    { turn: "new", run: 2, text: "korostusväriset pisteet: workerit työskentelevät" },
    { turn: "worker", run: 1, text: "keltainen reunustettu piste oven puolella: worker odottaa sinua" },
    { turn: "read", run: 6, text: "yli kolme: luku oikeassa yläkulmassa" },
    { turn: "new", run: 3, ask: true, text: "avain alakulmassa: lupa tai osallistujan pyyntö" },
  ],
  2: [
    { turn: "new", run: 3, text: "korostusvärinen luku: workerit työskentelevät" },
    { turn: "worker", run: 2, text: "keltainen osa: workerit, jotka odottavat sinua" },
    { turn: "read", run: 6, ask: true, text: "luku ylhäällä, avain alhaalla" },
  ],
  3: [
    { turn: "new", run: 3, text: "piste kaarella = yksi työskentelevä worker" },
    { turn: "worker", run: 2, text: "isompi keltainen erillään oven kohdalla: odottaa sinua" },
    { turn: "read", run: 6, ask: true, text: "kaari ei koskaan ulotu avaimen kulmaan" },
  ],
};

function Legend({ v }: { v: V }) {
  return (
    <ul className="rsm-legend" data-testid="legend">
      <li className="rsm-legend-head">{T.legendHead}</li>
      {LEGEND[v].map((l) => (
        <li key={l.text}>
          <table className="rsm-legend-cell">
            <tbody>
              <tr>
                <Cell v={v} turn={l.turn} run={l.run} ask={l.ask} />
              </tr>
            </tbody>
          </table>
          <span>{l.text}</span>
        </li>
      ))}
      <li>
        <span className="rsm-legend-text">Worker odottaa sinua: agentin oma asukas pysyy kotona (ei koputa), koska ovella on worker, ei agentti.</span>
      </li>
    </ul>
  );
}

// ---------- The review page ----------

function Stage({ v }: { v: V }) {
  const [s, setS] = useState<Story>(initialStory);
  const [message, setMessage] = useState("");
  toastSink = setMessage;
  React.useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(""), 3000);
    return () => clearTimeout(t);
  }, [message]);
  const set: Set = (f) => setS(f);
  const relaunch = (value: string) => {
    const p = new URLSearchParams(location.search);
    p.set("theme", value);
    p.set("v", String(v));
    location.search = p.toString();
  };
  const evening = eveningOf(s);
  const ev = (id: string, label: string, on: boolean, f: (x: Story) => Story) => (
    <button type="button" className="ra-event" data-testid={id} disabled={on} onClick={() => setS(f)}>
      {label}
    </button>
  );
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
              <span className="ra-events">
                <span>{T.events}</span>
                {ev("ev-stop", T.evStop, s.stopped, (x) => ({ ...x, stopped: true }))}
                {ev("ev-reply", T.evReply, s.replied, (x) => ({ ...x, replied: true }))}
                {ev("ev-read", T.evRead, s.read, (x) => ({ ...x, read: true }))}
                <button type="button" className="ra-event" data-testid="rq-reset" onClick={() => setS(initialStory())}>
                  {T.reset}
                </button>
              </span>
            </div>
          </header>
          <div className="rsm-cols">
            <Matrix v={v} />
            <figure className="rsm-fig rsm-fig-wide">
              <figcaption>{T.colEvening}</figcaption>
              <Rail v={v} s={s} set={set} rows={evening} workspaces testId="rail-evening" />
              <Legend v={v} />
            </figure>
            <figure className="rsm-fig rsm-fig-narrow">
              <figcaption>{T.colEveningNarrow}</figcaption>
              <Rail v={v} s={s} set={set} rows={evening} narrow testId="rail-evening-narrow" />
            </figure>
            <figure className="rsm-fig rsm-fig-phone">
              <figcaption>{T.colPhone}</figcaption>
              <Phone v={v} s={s} set={set} />
            </figure>
            <figure className="rsm-fig rsm-fig-wide">
              <figcaption>{T.colCatalog}</figcaption>
              <Rail v={v} s={s} set={set} rows={CATALOG} testId="rail-catalog" />
            </figure>
            <figure className="rsm-fig rsm-fig-narrow">
              <figcaption>{T.colCatalogNarrow}</figcaption>
              <Rail v={v} s={s} set={set} rows={CATALOG} narrow testId="rail-catalog-narrow" />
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
