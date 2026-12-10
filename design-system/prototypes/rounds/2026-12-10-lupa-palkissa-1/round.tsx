import React, { Fragment, type ReactNode, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

export const title = "Palkin tila, kun keskustelu kysyy sinulta lupaa · kierros 1";
export const check = {
  ready: '[data-testid="rail-phone"]',
  clicks: [
    ['[data-testid="rail-phone"] li[data-testid="agent-item-varmuus"] a', '[data-testid="ask-allow"]'],
    ['[data-testid="rail-phone"] li[data-testid="agent-item-retki"] a', '[data-testid="ask-deny"]', '[data-testid="ev-arrive"]'],
    ['[data-testid="rail-phone"] li[data-testid="agent-item-lomakuvat"] a', '[data-testid="ask-answer-a"]'],
  ],
};
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../../design-system/styles.css";
import "../../../../web/src/app.css";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { type AgentNavModel, NowSections, WorkspaceNavRow } from "../../../../web/src/components/Navigation";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import "../../../../web/src/components/components.css";
import { T } from "./text";
import "./round.css";

// The left rail's status when a conversation asks the person for
// permission (proto-multiplayer-views, step 8 round 2). Today a tool
// approval, a participant's pending request and an agent question look
// exactly like a new reply: the production mark's "waiting" state. The
// round compares three ways to tell them apart, on production rows
// (NowSections, AgentNavItem, NowDot, QuietSection, WorkspaceNavRow):
// 1 Merkki: a key or question glyph on the row's mark.
// 2 Sana: a word pill in the age's place.
// 3 Kärjessä: asking rows first in Sinun vuorosi, under their own heading,
//   on the turn tint.
// The round's marks are portalled into the production rows (Decor), so the
// rows stay production components. No iframes: the phone drawer is the same
// rail drawn 390 px wide on this page. Everything is synthetic.
setPersonalLanguage("fi");

const params = new URLSearchParams(location.search);
const REAL_NOW = Date.now();
const theme = initialTheme(["light", "dark"]) as "light" | "dark";
let toastSink: (m: string) => void = () => {};

type V = 1 | 2 | 3;
type Kind = "approval" | "request" | "question";
type Section = "yours" | "running" | "quiet";
type Row = { id: string; title: string; ws: string; section: Section; ago: number; kind?: Kind; mp?: boolean; waitsOther?: boolean };
type Outcome = "allowed" | "denied" | "answered";
type Story = { resolved: Record<string, { outcome: Outcome; text: string; at: number }>; arrived: boolean; sel: string };
const initialStory = (): Story => ({ resolved: {}, arrived: false, sel: "" });

const WS = { palvelin: "kotipalvelin", kuvat: "lomakuvat", sivu: "kotisivu", kerho: "pyorakerho" };
const BASE: Row[] = [
  { id: "varmuus", title: "Varmuuskopioiden siivous", ws: WS.palvelin, section: "yours", ago: 2, kind: "approval" },
  { id: "reitti", title: "Reittikartan päivitys", ws: WS.kerho, section: "yours", ago: 4 },
  { id: "retki", title: "Kerhon kevätretki", ws: WS.kerho, section: "yours", ago: 7, kind: "request", mp: true },
  { id: "lomakuvat", title: "Lomakuvien lajittelu", ws: WS.kuvat, section: "yours", ago: 15, kind: "question" },
  { id: "kirje", title: "Jäsenkirje joulukuulle", ws: WS.kerho, section: "yours", ago: 31 },
  { id: "galleria", title: "Kuvagallerian koko", ws: WS.sivu, section: "running", ago: 1 },
  { id: "kaannos", title: "Sivuston käännökset", ws: WS.sivu, section: "running", ago: 3 },
  { id: "ajurit", title: "Tulostimen ajurit", ws: WS.palvelin, section: "running", ago: 5 },
  { id: "aukiolo", title: "Kirjaston aukioloajat", ws: WS.kerho, section: "running", ago: 9, mp: true, waitsOther: true },
  { id: "favicon", title: "Favicon ja otsikot", ws: WS.sivu, section: "quiet", ago: 2900 },
  { id: "levy", title: "Levytilan seuranta", ws: WS.palvelin, section: "quiet", ago: 4100 },
];
const ARRIVAL: Row = { id: "sertifikaatti", title: "Sertifikaatin uusinta", ws: WS.palvelin, section: "yours", ago: 0, kind: "approval" };

/** What each asking conversation asks, for the opened conversation. */
const ASK: Record<string, { said: string; detail: ReactNode }> = {
  varmuus: { said: "Poistan yli vuoden vanhat varmuuskopiot.", detail: <code>rm -r varmuuskopiot/2025-0*</code> },
  sertifikaatti: { said: "Uusin sertifikaatin ja käynnistän palvelun uudelleen.", detail: <code>systemctl restart caddy</code> },
  retki: { said: "Ville: Voisitko hakea junien aikataulut ja tehdä niistä taulukon?", detail: <span>Tarvitsee: verkkohaku, tiedostojen kirjoitus</span> },
  lomakuvat: { said: "Kuvissa on kaksi matkaa. Laitanko Lapin kuvat kansioon 2025 vai kansioon Matkat?", detail: null },
};

function rowsOf(s: Story): Row[] {
  const rows = s.arrived ? [ARRIVAL, ...BASE] : BASE;
  return rows.map((r) => {
    const done = r.kind ? s.resolved[r.id] : undefined;
    // A decision lets the agent go on: the row goes to Käynnissä at once.
    return done ? { ...r, kind: undefined, section: "running" as const, ago: (REAL_NOW - done.at) / 60_000 } : r;
  });
}

const wsOf = (id: string) => ({ [WS.palvelin]: "Kotipalvelin", [WS.kuvat]: "Lomakuvat", [WS.sivu]: "Kotisivu", [WS.kerho]: "Pyöräkerho" })[id] ?? id;

function model(r: Row, s: Story): AgentNavModel {
  const working = r.section === "running" && !r.waitsOther;
  const attention = r.section === "yours" ? (r.kind ? T.kind[r.kind].said : T.newReply) : undefined;
  const state = r.section === "yours" ? attention : r.waitsOther ? T.waitsOwner : r.section === "running" ? T.working : T.waits;
  return {
    agentId: r.id,
    href: `/c/${r.id}`,
    title: r.title,
    workspaceId: r.ws,
    workspaceName: wsOf(r.ws),
    changedAt: REAL_NOW - r.ago * 60_000,
    activity: r.waitsOther ? "waiting_background" : working ? "working" : "waiting",
    attentionLabel: attention,
    question: !!r.kind,
    activityLabel: working ? T.working : T.waits,
    controlLabel: "",
    detail: `${wsOf(r.ws)} · ${state}`,
    selected: s.sel === r.id,
  };
}

// ---------- Marks placed inside production rows ----------

type Part = { cls: string; parent: string; before?: string; node: ReactNode; tag?: string };
type DecorItem = { key: string; li: string; attrs?: Record<string, string>; parts: Part[] };

/** Portals the round's marks into production rows and sets their data
 * attributes. A row that changes section remounts, so the slots are found
 * again after every change under the root. */
function Decor({ root, items }: { root: React.RefObject<HTMLElement | null>; items: DecorItem[] }) {
  const [slots, setSlots] = useState<Record<string, HTMLElement>>({});
  const sig = JSON.stringify(items.map((i) => [i.key, i.li, i.attrs ?? {}, i.parts.map((p) => [p.cls, p.parent, p.before ?? null, p.tag ?? "span"])]));
  React.useEffect(() => {
    const wanted = JSON.parse(sig) as [string, string, Record<string, string>, [string, string, string | null, string][]][];
    const sync = () => {
      const next: Record<string, HTMLElement> = {};
      // Attributes a row no longer wants are taken off first.
      for (const el of root.current?.querySelectorAll<HTMLElement>("[data-rps]") ?? []) {
        for (const k of Object.keys(el.dataset)) if (k.startsWith("rps")) delete el.dataset[k];
      }
      for (const el of root.current?.querySelectorAll<HTMLElement>(".rps-slot") ?? []) {
        if (!wanted.some(([key, , , parts]) => parts.some(([cls]) => el.dataset.slot === `${key}:${cls}`))) el.remove();
      }
      for (const [key, li, attrs, parts] of wanted) {
        const host = root.current?.querySelector<HTMLElement>(li);
        if (!host) continue;
        host.dataset.rps = "";
        for (const [k, v] of Object.entries(attrs)) host.dataset[k] = v;
        for (const [cls, parent, before, tag] of parts) {
          const p = parent ? host.querySelector<HTMLElement>(parent) : host;
          if (!p) continue;
          let el = p.querySelector<HTMLElement>(`:scope > .rps-slot[data-slot="${key}:${cls}"]`);
          if (!el) {
            el = document.createElement(tag);
            el.className = `rps-slot ${cls}`;
            el.dataset.slot = `${key}:${cls}`;
            p.insertBefore(el, before ? p.querySelector(`:scope > ${before}`) : null);
          }
          next[`${key}:${cls}`] = el;
        }
      }
      setSlots((old) => (Object.keys(old).length === Object.keys(next).length && Object.entries(next).every(([k, v]) => old[k] === v) ? old : next));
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

const KIND_ICON: Record<Kind, "key" | "question"> = { approval: "key", request: "key", question: "question" };
const Glyph = ({ kind }: { kind: Kind }) => (
  <span className="rps-glyph" data-kind={kind} aria-hidden="true">
    <Icon name={KIND_ICON[kind]} />
  </span>
);
const Pill = ({ children, tone = "turn" }: { children: ReactNode; tone?: "turn" | "ok" }) => (
  <span className="rps-pill" data-tone={tone} aria-hidden="true">
    {children}
  </span>
);
const People = () => (
  <span className="rps-mp" aria-hidden="true">
    <Icon name="users" />
  </span>
);

/** The variant's marks on one rail: wide rows, narrow dots or both. */
function decorFor(rows: Row[], s: Story, v: V, narrow: boolean): DecorItem[] {
  const items: DecorItem[] = [];
  const yours = sortYours(rows.filter((r) => r.section === "yours"), v);
  const firstAsk = yours.find((r) => r.kind)?.id;
  const firstReply = yours.find((r) => !r.kind)?.id;
  for (const r of rows) {
    const li = `li[data-testid="agent-item-${r.id}"]`;
    const parts: Part[] = [];
    const attrs: Record<string, string> = {};
    const done = s.resolved[r.id];
    const just = !!done && Date.now() - done.at < 6000;
    if (r.mp && !narrow) parts.push({ cls: "rps-pre", parent: "a.ah-nav-link", before: ".ah-nav-label, .ah-nav-text", node: <People /> });
    if (r.kind) {
      attrs.rpsAsk = r.kind;
      attrs.rpsV = String(v);
      if (v === 1) parts.push({ cls: "rps-badge", parent: narrow ? "a.ah-now-dot" : ".ah-row-mark-hit", node: <Glyph kind={r.kind} /> });
      if (v === 2) {
        if (narrow) parts.push({ cls: "rps-under", parent: "", node: <Pill>{T.kind[r.kind].short}</Pill> });
        else parts.push({ cls: "rps-end", parent: "a.ah-nav-link", before: "time", node: <Pill>{T.kind[r.kind].short}</Pill> });
      }
      if (v === 3 && !narrow && r.id === firstAsk) attrs.rpsHead = T.askGroup;
    } else if (v === 3 && !narrow && r.section === "yours" && r.id === firstReply && firstAsk) attrs.rpsHead = T.replyGroup;
    if (just && !narrow) {
      attrs.rpsJust = done.outcome;
      parts.push({ cls: "rps-end", parent: "a.ah-nav-link", before: "time", node: <Pill tone="ok">{done.outcome === "allowed" ? "Sallittu" : done.outcome === "denied" ? "Ei sallittu" : "Vastattu"}</Pill> });
    }
    if (parts.length || Object.keys(attrs).length) items.push({ key: r.id, li, attrs, parts });
  }
  return items;
}

function sortYours(rows: Row[], v: V) {
  const byTime = [...rows].sort((a, b) => a.ago - b.ago);
  return v === 3 ? [...byTime.filter((r) => r.kind), ...byTime.filter((r) => !r.kind)] : byTime;
}

// ---------- One rail ----------

type Set = (f: (s: Story) => Story) => void;

function Rail({ v, s, set, narrow = false, phone = false, testId }: { v: V; s: Story; set: Set; narrow?: boolean; phone?: boolean; testId: string }) {
  const root = useRef<HTMLDivElement>(null);
  const rows = rowsOf(s);
  const by = (sec: Section) => (sec === "yours" ? sortYours(rows.filter((r) => r.section === "yours"), v) : rows.filter((r) => r.section === sec).sort((a, b) => a.ago - b.ago)).map((r) => model(r, s));
  const ws = [...new Set(rows.map((r) => r.ws))].sort();
  const wsDecor: DecorItem[] = ws.flatMap((w) => {
    const asks = rows.filter((r) => r.ws === w && r.kind).length;
    if (!asks || narrow) return [];
    const node = v === 1 ? <Glyph kind="approval" /> : v === 2 ? <Pill>{T.wsLupa(asks)}</Pill> : null;
    return [{ key: `ws-${w}`, li: `li:has(> a[data-workspace-name="${wsOf(w)}"])`, attrs: { rpsWsAsk: String(v) }, parts: node ? [{ cls: "rps-ws", parent: "a", node }] : [] }];
  });
  const decor = [...decorFor(rows, s, v, narrow), ...wsDecor];
  return (
    <div
      ref={root}
      className={`ah-rail rps-rail${narrow ? " ah-rail-collapsed rps-narrow" : ""}${phone ? " rps-phone-rail" : ""}`}
      data-testid={testId}
      data-v={v}
      onClickCapture={(e) => {
        const a = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[href]");
        if (!a) return;
        e.preventDefault();
        e.stopPropagation();
        const href = a.getAttribute("href") ?? "";
        if (href.startsWith("/c/")) set((x) => ({ ...x, sel: href.slice(3) }));
        else toastSink(T.notHere);
      }}
    >
      <div className="ah-rail-content rps-scroll">
        <NowSections yours={by("yours")} running={by("running")} collapsed={narrow} quiet={narrow ? undefined : <QuietSection rows={by("quiet")} choice={{ workspace: null, sort: "newest" }} />} />
        {narrow ? null : (
          <section className="ah-rail-workspaces rps-ws" aria-label={T.workspaces}>
            <h2 className="ah-rail-section-head">{T.workspaces}</h2>
            <ul>
              {ws.map((w) => {
                const yoursN = rows.filter((r) => r.ws === w && r.section === "yours").length;
                const asks = rows.filter((r) => r.ws === w && r.kind).length;
                const runningN = rows.filter((r) => r.ws === w && r.section === "running").length;
                return (
                  <WorkspaceNavRow
                    key={w}
                    name={wsOf(w)}
                    href={`/w/${w}`}
                    hint={yoursN ? { kind: "attention", count: yoursN, text: asks ? `${yoursN} odottaa sinua · ${T.wsAsks(asks)}` : `${yoursN} odottaa sinua` } : runningN ? { kind: "working", count: runningN, text: `${runningN} työskentelee` } : undefined}
                  />
                );
              })}
            </ul>
          </section>
        )}
      </div>
      <Decor root={root} items={decor} />
    </div>
  );
}

// ---------- The opened conversation: where the ask resolves ----------

function Conversation({ s, set }: { s: Story; set: Set }) {
  const id = s.sel;
  const row = rowsOf(s).find((r) => r.id === id);
  const base = [ARRIVAL, ...BASE].find((r) => r.id === id);
  const ask = ASK[id];
  const done = s.resolved[id];
  if (!row || !base) return <p className="rps-conv-empty">{T.pickRow}</p>;
  const decide = (outcome: Outcome, text: string) => set((x) => ({ ...x, resolved: { ...x.resolved, [id]: { outcome, text, at: Date.now() } } }));
  return (
    <div className="rps-conv" data-testid="conversation">
      <h3>{row.title}</h3>
      <p className="rps-conv-ws">{wsOf(row.ws)}</p>
      {ask ? <div className="rps-bubble">{ask.said}</div> : <div className="rps-bubble">{base.section === "running" ? "Agentti työskentelee…" : "Uusi vastaus odottaa lukemista."}</div>}
      {done ? (
        <p className="rps-line" data-testid="resolved-line">
          <Icon name="check" /> {done.text}
        </p>
      ) : row.kind ? (
        <div className="rps-dock" data-kind={row.kind}>
          <strong>{T.kind[row.kind].head}</strong>
          {ask?.detail ? <div className="rps-dock-detail">{ask.detail}</div> : null}
          <div className="rps-dock-acts">
            {row.kind === "question" ? (
              <>
                <ControlButton variant="primary" size="row" data-testid="ask-answer-a" onPress={() => decide("answered", T.resolvedAnswer(T.answerA))}>
                  {T.answerA}
                </ControlButton>
                <ControlButton variant="secondary" size="row" data-testid="ask-answer-b" onPress={() => decide("answered", T.resolvedAnswer(T.answerB))}>
                  {T.answerB}
                </ControlButton>
              </>
            ) : (
              <>
                <ControlButton variant="primary" size="row" data-testid="ask-allow" onPress={() => decide("allowed", T.resolvedAllow)}>
                  {T.allow}
                </ControlButton>
                <ControlButton variant="secondary" size="row" data-testid="ask-allow-all" onPress={() => decide("allowed", T.resolvedAllow)}>
                  {T.allowAll}
                </ControlButton>
                <ControlButton variant="quiet" size="row" data-testid="ask-deny" onPress={() => decide("denied", T.resolvedDeny)}>
                  {T.deny}
                </ControlButton>
              </>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

// ---------- The phone: toolbar with the menu badge and the drawer ----------

function Phone({ v, s, set }: { v: V; s: Story; set: Set }) {
  const rows = rowsOf(s);
  const total = rows.filter((r) => r.section === "yours").length;
  const asks = rows.filter((r) => r.kind).length;
  return (
    <div className="rps-phone" data-testid="phone">
      <div className="rps-toolbar">
        <ControlButton size="row" variant="quiet" className="ah-navigation-open" aria-label={T.badgeSaid(asks, total)} data-testid="phone-menu">
          <Icon name="menu" />
          {total ? (
            <span className="ah-navigation-badge rps-badge" data-v={v} data-asks={asks || undefined} aria-hidden="true">
              {total}
              {v === 1 && asks ? <Icon name="key" /> : null}
            </span>
          ) : null}
        </ControlButton>
        {v === 2 && asks ? <Pill>{T.wsLupa(asks)}</Pill> : null}
        <span className="rps-toolbar-title">{T.phoneTitle}</span>
      </div>
      <Rail v={v} s={s} set={set} phone testId="rail-phone" />
    </div>
  );
}

// ---------- The review page ----------

function Stage({ v }: { v: V }) {
  const [s, setS] = useState<Story>(initialStory);
  const [message, setMessage] = useState("");
  toastSink = setMessage;
  const [, tick] = useState(0);
  // The resolved row's pill shows for a few seconds after the decision.
  React.useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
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
                <button type="button" className="ra-event" data-testid="ev-arrive" disabled={s.arrived} onClick={() => setS((x) => ({ ...x, arrived: true }))}>
                  {T.arrive}
                </button>
                <button type="button" className="ra-event" data-testid="rq-reset" onClick={() => setS(initialStory())}>
                  {T.reset}
                </button>
              </span>
            </div>
          </header>
          <div className="rps-cols">
            <figure className="rps-fig rps-fig-wide">
              <figcaption>{T.colWide}</figcaption>
              <Rail v={v} s={s} set={set} testId="rail-wide" />
            </figure>
            <figure className="rps-fig rps-fig-narrow">
              <figcaption>{T.colNarrow}</figcaption>
              <Rail v={v} s={s} set={set} narrow testId="rail-narrow" />
            </figure>
            <figure className="rps-fig rps-fig-conv">
              <figcaption>{T.colConv}</figcaption>
              <Conversation s={s} set={set} />
            </figure>
            <figure className="rps-fig rps-fig-phone">
              <figcaption>{T.colPhone}</figcaption>
              <Phone v={v} s={s} set={set} />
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
