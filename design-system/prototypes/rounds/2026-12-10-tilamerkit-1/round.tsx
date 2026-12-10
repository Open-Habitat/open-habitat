import React, { Fragment, type ReactNode, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

export const title = "Keskustelujen ja agenttien tilamerkit yhtenä joukkona · kierros 1";
export const check = {
  ready: '[data-testid="rail-evening"]',
  clicks: [
    ['[data-testid="ev-write"]', '[data-testid="ev-ask"]', '[data-testid="rail-phone"] li[data-testid="agent-item-galleria"] a'],
    ['[data-testid="ev-msg"]', '[data-testid="ev-write"]', '[data-testid="ev-ask"]', '[data-testid="rail-evening"] li[data-testid="agent-item-retki"] a'],
    ['[data-testid="ev-ask"]', '[data-testid="ev-msg"]', '[data-testid="rq-reset"]', '[data-testid="rail-catalog"] li[data-testid="agent-item-c-lupa"] a'],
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

// Every state a conversation row can be in, as one set of marks
// (proto-status-marks). The base is the permission round's direction 1
// Merkki: a turn-coloured disc on the row mark's corner (key = permission or
// a participant's request, question mark = an agent question) and a bold
// title. The production mark (HabitatMark via AgentNavItem and NowDot) keeps
// saying what the agent does; the round only adds what it cannot say: the
// kind of asking and the people. Three systems for those extras:
// 1 Yksi kulma: one corner disc by precedence.
// 2 Kaksi paikkaa: the corner for the agent's asking, the people glyph before
//   the title for the people.
// 3 Perheet: every extra a disc of its colour family, stacked on the corner.
// The marks are portalled into the production rows (Decor), so the rows stay
// production components. No iframes, no network. Everything is synthetic.
setPersonalLanguage("fi");

const params = new URLSearchParams(location.search);
const REAL_NOW = Date.now();
const theme = initialTheme(["light", "dark"]) as "light" | "dark";
let toastSink: (m: string) => void = () => {};

type V = 1 | 2 | 3;
type Kind = "approval" | "request" | "question";
type Section = "yours" | "running" | "quiet";
type Mp = { present?: string; writing?: string; unread?: number };
type Row = {
  id: string;
  title: string;
  ws: string;
  section: Section;
  ago: number;
  /** The words the row says about its state (production: activityLabel). */
  said: string;
  act?: "working" | "waiting" | "waiting_background" | "closed";
  reply?: "new" | "read";
  raised?: boolean;
  ask?: Kind;
  failed?: boolean;
  workers?: { working: number; idle: number };
  bg?: boolean;
  wakeIn?: number;
  pending?: string;
  /** Something unread for you: a new reply, an ask, an invitation, a reply
   * left unread in Hiljaiset, a new message from another person. */
  unseen?: boolean;
  mp?: Mp;
};
type Story = { writing: boolean; asked: boolean; msg: boolean; sel: string };
const initialStory = (): Story => ({ writing: false, asked: false, msg: false, sel: "" });

const WS = { palvelin: "kotipalvelin", kuvat: "lomakuvat", sivu: "kotisivu", kerho: "pyorakerho", kuoro: "kuoro" };
const wsOf = (id: string) =>
  ({ [WS.palvelin]: "Kotipalvelin", [WS.kuvat]: "Lomakuvat", [WS.sivu]: "Kotisivu", [WS.kerho]: "Pyöräkerho", [WS.kuoro]: "Kuoro" })[id] ?? id;

// ---------- Every state, one row each: the row's title names the state ----------

const C = (r: Omit<Row, "ws" | "ago"> & { ws?: string; ago?: number }): Row => ({ ws: WS.palvelin, ago: 5, ...r, id: `c-${r.id}` });
const CATALOG: Row[] = [
  // Sinun vuorosi
  C({ id: "lupa", title: "Lupa työkalulle", section: "yours", said: "Agentti kysyy lupaa työkalulle", ask: "approval", unseen: true, ago: 1 }),
  C({ id: "pyynto", title: "Osallistujan pyyntö odottaa sinua", section: "yours", said: "Villen pyyntö odottaa päätöstäsi", ask: "request", unseen: true, ws: WS.kerho, mp: { present: "Ville" }, ago: 2 }),
  C({ id: "kysymys", title: "Agentti kysyy", section: "yours", said: "Kysyy sinulta", ask: "question", unseen: true, ws: WS.kuvat, ago: 3 }),
  C({ id: "vastaus", title: "Uusi vastaus", section: "yours", said: "Uusi vastaus", reply: "new", unseen: true, ago: 4 }),
  C({ id: "luettu", title: "Luettu, ei vastattu", section: "yours", said: "Luettu · odottaa vastaustasi", reply: "read", ago: 30 }),
  C({ id: "nostettu", title: "Nostit itse", section: "yours", said: "Nostit Sinun vuoroosi", raised: true, act: "waiting", ago: 70 }),
  C({ id: "uusi", title: "Uusi keskustelu, ei vielä kirjoitettu", section: "yours", said: "Uusi keskustelu", act: "waiting", ws: WS.sivu, ago: 0 }),
  C({ id: "worker-odottaa", title: "Worker odottaa sinua", section: "yours", said: "Worker pysähtyi · odottaa agenttia", act: "waiting", workers: { working: 0, idle: 1 }, ws: WS.sivu, ago: 12 }),
  C({ id: "worker-virhe", title: "Worker epäonnistui", section: "yours", said: "Worker epäonnistui", failed: true, act: "waiting", ws: WS.sivu, ago: 20 }),
  C({ id: "kutsu", title: "Kutsu moninpeliin, avaamatta", section: "yours", said: "Aino kutsui sinut", reply: "new", unseen: true, ws: WS.kuoro, mp: {}, ago: 6 }),
  C({ id: "paatos", title: "Omistaja päätti pyyntösi", section: "yours", said: "Aino salli pyyntösi · uusi vastaus", reply: "new", unseen: true, ws: WS.kuoro, mp: {}, ago: 8 }),
  // Käynnissä
  C({ id: "tyo", title: "Työskentelee", section: "running", said: "Työskentelee", act: "working", ago: 1 }),
  C({ id: "prosessi", title: "Odottaa omaa prosessiaan", section: "running", said: "Odottaa taustatyötä · npm test", act: "waiting_background", bg: true, ago: 2 }),
  C({ id: "workerit", title: "Workerit työskentelevät", section: "running", said: "Worker työskentelee", act: "waiting", workers: { working: 2, idle: 0 }, ws: WS.sivu, ago: 3 }),
  C({ id: "paikalla", title: "Työskentelee, joku paikalla", section: "running", said: "Työskentelee", act: "working", ws: WS.kerho, mp: { present: "Eero" }, ago: 1 }),
  C({ id: "kirjoittaa", title: "Työskentelee, joku kirjoittaa", section: "running", said: "Työskentelee", act: "working", ws: WS.kerho, mp: { present: "Eero", writing: "Eero" }, ago: 1 }),
  C({ id: "odottaa-omistajaa", title: "Pyyntösi odottaa omistajaa", section: "running", said: "Odottaa Ainon päätöstä", act: "waiting_background", ws: WS.kuoro, mp: { present: "Aino" }, ago: 4 }),
  C({ id: "kaatui", title: "Pi kaatui", section: "running", said: "Pi kaatui", failed: true, act: "closed", ago: 15 }),
  C({ id: "katkesi", title: "Työ katkesi kesken", section: "running", said: "Työ katkesi kesken", failed: true, act: "closed", ago: 40 }),
  C({ id: "komento", title: "Komento kesken", section: "running", said: "Työskentelee", act: "working", pending: "Suljetaan…", ago: 1 }),
  // Hiljaiset
  C({ id: "valmis", title: "Valmis, odottaa viestiä", section: "quiet", said: "Odottaa", act: "waiting", ago: 50 }),
  C({ id: "heratys", title: "Odottaa vain herätystä", section: "quiet", said: "Odottaa herätystä", act: "waiting", wakeIn: 95, ago: 25 }),
  C({ id: "palvelu", title: "Palvelu jäi käyntiin", section: "quiet", said: "Odottaa · taustalla: http-palvelin", act: "waiting", bg: true, ws: WS.sivu, ago: 90 }),
  C({ id: "virhe", title: "Vuoro päättyi virheeseen", section: "quiet", said: "Vuoro päättyi virheeseen", failed: true, act: "waiting", ago: 120 }),
  C({ id: "pysaytit", title: "Pysäytit itse", section: "quiet", said: "Pysäytetty", act: "closed", ago: 180 }),
  C({ id: "lukematon", title: "Lukematon vastaus hiljaisissa", section: "quiet", said: "Agentti jätti hiljaisiin · lukematta", act: "waiting", unseen: true, ago: 200 }),
  C({ id: "jaettu", title: "Jaettu, ei ketään paikalla", section: "quiet", said: "Odottaa", act: "waiting", ws: WS.kerho, mp: {}, ago: 300 }),
  C({ id: "viesti", title: "Uusi viesti toiselta ihmiseltä", section: "quiet", said: "Odottaa", act: "waiting", unseen: true, ws: WS.kerho, mp: { unread: 2 }, ago: 9 }),
];

// ---------- Aino's evening: the states as they combine ----------

const EVENING: Row[] = [
  { id: "varmuus", title: "Varmuuskopioiden siivous", ws: WS.palvelin, section: "yours", ago: 2, said: "Agentti kysyy lupaa työkalulle", ask: "approval", unseen: true },
  { id: "retki", title: "Kerhon kevätretki", ws: WS.kerho, section: "yours", ago: 6, said: "Villen pyyntö odottaa päätöstäsi", ask: "request", unseen: true, mp: { present: "Ville" } },
  { id: "lomakuvat", title: "Lomakuvien lajittelu", ws: WS.kuvat, section: "yours", ago: 15, said: "Kysyy sinulta", ask: "question", unseen: true },
  { id: "reitti", title: "Reittikartan päivitys", ws: WS.kerho, section: "yours", ago: 4, said: "Uusi vastaus", reply: "new", unseen: true },
  { id: "kirje", title: "Jäsenkirje joulukuulle", ws: WS.kerho, section: "yours", ago: 31, said: "Luettu · odottaa vastaustasi", reply: "read", mp: { unread: 1 } },
  { id: "galleria", title: "Kuvagallerian koko", ws: WS.sivu, section: "running", ago: 1, said: "Työskentelee", act: "working", mp: { present: "Eero" } },
  { id: "kaannos", title: "Sivuston käännökset", ws: WS.sivu, section: "running", ago: 3, said: "Työskentelee", act: "working", workers: { working: 2, idle: 0 } },
  { id: "ajurit", title: "Tulostimen ajurit", ws: WS.palvelin, section: "running", ago: 5, said: "Odottaa taustatyötä · asennus", act: "waiting_background", bg: true },
  { id: "aukiolo", title: "Kirjaston aukioloajat", ws: WS.kerho, section: "running", ago: 22, said: "Pi kaatui", failed: true, act: "closed", mp: {} },
  { id: "levy", title: "Levytilan seuranta", ws: WS.palvelin, section: "quiet", ago: 40, said: "Odottaa herätystä", act: "waiting", wakeIn: 140 },
  { id: "nuotit", title: "Joulukonsertin nuotit", ws: WS.kuoro, section: "quiet", ago: 12, said: "Odottaa", act: "waiting", unseen: true, mp: { unread: 3 } },
  { id: "favicon", title: "Favicon ja otsikot", ws: WS.sivu, section: "quiet", ago: 2900, said: "Odottaa", act: "waiting" },
];

/** The evening after the reviewer's events. */
function eveningOf(s: Story): Row[] {
  return EVENING.map((r) => {
    if (r.id === "galleria") {
      const mp = { ...r.mp, writing: s.writing ? "Eero" : undefined };
      // Asking for permission makes it the person's turn at once.
      return s.asked
        ? { ...r, mp, section: "yours" as const, ask: "approval" as const, unseen: true, said: "Agentti kysyy lupaa työkalulle", ago: 0 }
        : { ...r, mp };
    }
    if (r.id === "retki" && s.msg) return { ...r, mp: { ...r.mp, writing: undefined, unread: 2 }, ago: 0 };
    return r;
  });
}

function peopleSaid(mp?: Mp) {
  if (!mp) return [];
  return [T.shared, mp.writing ? T.writing(mp.writing) : mp.present ? T.present(mp.present) : null, mp.unread ? T.unread(mp.unread) : null].filter(Boolean) as string[];
}

function model(r: Row, s: Story): AgentNavModel {
  const activity = r.act ?? (r.section === "running" ? "working" : "waiting");
  return {
    agentId: r.id,
    href: `/c/${r.id}`,
    title: r.title,
    workspaceId: r.ws,
    workspaceName: wsOf(r.ws),
    changedAt: REAL_NOW - r.ago * 60_000,
    wakeAt: r.wakeIn ? REAL_NOW + r.wakeIn * 60_000 : undefined,
    activity: r.ask ? "working" : activity,
    attentionLabel: r.reply === "new" && !r.ask ? r.said : undefined,
    question: !!r.ask,
    turnMark: r.reply === "read" ? "read" : r.raised ? "raised" : undefined,
    failed: r.failed,
    spinoffWorking: (r.workers?.working ?? 0) > 0,
    spinoffIdle: !r.workers?.working && (r.workers?.idle ?? 0) > 0,
    spinoffCounts: r.workers,
    backgroundRunning: r.bg,
    pendingLabel: r.pending,
    activityLabel: r.said,
    controlLabel: "",
    detail: [wsOf(r.ws), r.said, ...peopleSaid(r.mp)].join(" · "),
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
        for (const [k, v] of Object.entries(attrs)) host.dataset[k] = v;
        for (const [cls, parent, before, tag] of parts) {
          const p = parent ? host.querySelector<HTMLElement>(parent) : host;
          if (!p) continue;
          let el = p.querySelector<HTMLElement>(`:scope > .rsm-slot[data-slot="${key}:${cls}"]`);
          if (!el) {
            el = document.createElement(tag);
            el.className = `rsm-slot ${cls}`;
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

/** One extra mark: a small disc whose colour says the family. */
type Disc = { fam: "turn" | "people" | "news"; key: string; node: ReactNode };
const KIND_ICON: Record<Kind, "key" | "question"> = { approval: "key", request: "key", question: "question" };
const askDisc = (k: Kind): Disc => ({ fam: "turn", key: k, node: <Icon name={KIND_ICON[k]} /> });
const Dots = () => (
  <span className="rsm-dots">
    <i />
    <i />
    <i />
  </span>
);
const writeDisc = (): Disc => ({ fam: "people", key: "writing", node: <Dots /> });
const unreadDisc = (n: number): Disc => ({ fam: "news", key: "unread", node: <b>{n}</b> });
const presentDisc = (): Disc => ({ fam: "people", key: "present", node: null });

function Discs({ discs, stack = false }: { discs: Disc[]; stack?: boolean }) {
  return (
    <span className={`rsm-discs${stack ? " rsm-stack" : ""}`} aria-hidden="true">
      {discs.map((d) => (
        <span key={d.key} className="rsm-disc" data-fam={d.fam} data-k={d.key}>
          {d.node}
        </span>
      ))}
    </span>
  );
}

/** The people glyph before the title. In 2 it carries the people's state. */
function People({ mp, full }: { mp: Mp; full: boolean }) {
  const writing = full && !!mp.writing;
  return (
    <span className="rsm-people" data-present={(full && !!mp.present) || undefined} data-writing={writing || undefined} aria-hidden="true">
      {writing ? <Dots /> : <Icon name="users" />}
      {full && mp.unread ? <b className="rsm-count">{mp.unread}</b> : null}
    </span>
  );
}

/** The corner discs a row gets in a direction, most important first. */
function cornerDiscs(r: Row, v: V): Disc[] {
  const mp = r.mp;
  const all: Disc[] = [];
  if (r.ask) all.push(askDisc(r.ask));
  if (v === 2) return all;
  if (mp?.writing) all.push(writeDisc());
  if (v === 1) {
    if (mp?.unread) all.push(unreadDisc(mp.unread));
    if (mp?.present && !mp.writing) all.push(presentDisc());
    return all.slice(0, 1);
  }
  if (mp?.present && !mp.writing) all.push(presentDisc());
  if (mp?.unread) all.push(unreadDisc(mp.unread));
  return all.slice(0, 3);
}

/** The narrow rail in 2: the asking disc low, the people mark high. */
function narrowPeople(r: Row): Disc[] {
  const mp = r.mp;
  if (!mp) return [];
  if (mp.writing) return [writeDisc()];
  if (mp.unread) return [unreadDisc(mp.unread)];
  if (mp.present) return [presentDisc()];
  return [];
}

/** The variant's marks on one rail: wide rows or narrow dots. */
function decorFor(rows: Row[], v: V, narrow: boolean): DecorItem[] {
  const items: DecorItem[] = [];
  for (const r of rows) {
    const li = `li[data-testid="agent-item-${r.id}"]`;
    const parts: Part[] = [];
    const attrs: Record<string, string> = { rsmV: String(v) };
    if (r.unseen) attrs.rsmUnseen = "";
    if (r.mp && !narrow) parts.push({ cls: "rsm-pre", parent: "a.ah-nav-link", before: ".ah-nav-label, .ah-nav-text", node: <People mp={r.mp} full={v === 2} /> });
    const corner = cornerDiscs(r, v);
    if (corner.length) parts.push({ cls: "rsm-corner", parent: narrow ? "a.ah-now-dot" : ".ah-row-mark-hit", node: <Discs discs={corner} stack={v === 3} /> });
    if (narrow && v === 2) {
      const high = narrowPeople(r);
      if (high.length) parts.push({ cls: "rsm-high", parent: "a.ah-now-dot", node: <Discs discs={high} /> });
    }
    items.push({ key: r.id, li, attrs, parts });
  }
  return items;
}

// ---------- One rail ----------

type Set = (f: (s: Story) => Story) => void;

function Rail({ v, s, set, rows, narrow = false, phone = false, workspaces = false, testId }: { v: V; s: Story; set: Set; rows: Row[]; narrow?: boolean; phone?: boolean; workspaces?: boolean; testId: string }) {
  const root = useRef<HTMLDivElement>(null);
  const by = (sec: Section) =>
    rows
      .filter((r) => r.section === sec)
      .sort((a, b) => a.ago - b.ago)
      .map((r) => model(r, s));
  const ws = [...new Set(rows.map((r) => r.ws))].sort();
  const wsDecor: DecorItem[] = workspaces && !narrow
    ? ws.flatMap((w) => {
        const mine = rows.filter((r) => r.ws === w);
        const ask = mine.find((r) => r.ask)?.ask;
        const present = mine.some((r) => r.mp?.present && r.section !== "quiet");
        const discs: Disc[] = [];
        if (ask) discs.push(askDisc(ask));
        if (present && (v === 3 || (v === 1 && !ask))) discs.push(presentDisc());
        const parts: Part[] = [];
        if (discs.length) parts.push({ cls: "rsm-ws", parent: "a", node: <Discs discs={discs} stack={v === 3} /> });
        if (v === 2 && present) parts.push({ cls: "rsm-ws-people", parent: "a", node: <People mp={{ present: "x" }} full /> });
        return parts.length ? [{ key: `ws-${w}`, li: `li:has(> a[data-workspace-name="${wsOf(w)}"])`, attrs: { rsmWs: String(v) }, parts }] : [];
      })
    : [];
  const decor = [...decorFor(rows, v, narrow), ...wsDecor];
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
          if (r) toastSink(T.selected(`${r.title} · ${r.said}${r.mp ? ` · ${peopleSaid(r.mp).join(" · ")}` : ""}`));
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
                const asks = rows.filter((r) => r.ws === w && r.ask).length;
                const runningN = rows.filter((r) => r.ws === w && r.section === "running" && !r.failed).length;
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
        ) : null}
      </div>
      <Decor root={root} items={decor} />
    </div>
  );
}

// ---------- The phone: toolbar with the menu badge and the drawer ----------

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
            <span className="ah-navigation-badge rsm-badge" data-v={v} aria-hidden="true">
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

const LEGEND: Record<V, { discs: Disc[]; people?: Mp; text: string }[]> = {
  1: [
    { discs: [askDisc("approval")], text: "lupa tai osallistujan pyyntö" },
    { discs: [askDisc("question")], text: "agentti kysyy" },
    { discs: [writeDisc()], text: "joku kirjoittaa" },
    { discs: [unreadDisc(2)], text: "uusia viestejä ihmisiltä" },
    { discs: [presentDisc()], text: "joku paikalla" },
    { discs: [], people: {}, text: "jaettu (moninpeli)" },
  ],
  2: [
    { discs: [askDisc("approval")], text: "kulma: lupa tai pyyntö" },
    { discs: [askDisc("question")], text: "kulma: agentti kysyy" },
    { discs: [], people: {}, text: "jaettu, ei ketään" },
    { discs: [], people: { present: "x" }, text: "joku paikalla" },
    { discs: [], people: { present: "x", writing: "x" }, text: "joku kirjoittaa" },
    { discs: [], people: { unread: 2 }, text: "uusia viestejä" },
  ],
  3: [
    { discs: [askDisc("approval"), askDisc("question")], text: "keltainen: sinun siirtosi" },
    { discs: [presentDisc(), writeDisc()], text: "vihreä: ihmiset paikalla, kirjoittaa" },
    { discs: [unreadDisc(2)], text: "tumma: uudet viestit ihmisiltä" },
    { discs: [], people: {}, text: "jaettu (moninpeli)" },
  ],
};

function Legend({ v }: { v: V }) {
  return (
    <ul className="rsm-legend" data-testid="legend">
      <li className="rsm-legend-head">{T.legendHead}</li>
      {LEGEND[v].map((l) => (
        <li key={l.text}>
          {l.discs.length ? <Discs discs={l.discs} stack={v === 3} /> : null}
          {l.people ? <People mp={l.people} full={v === 2} /> : null}
          <span>{l.text}</span>
        </li>
      ))}
      <li>
        <strong>Lihava otsikko</strong>
        <span>jotain lukematonta sinulle</span>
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
                {ev("ev-write", T.evWrite, s.writing, (x) => ({ ...x, writing: true }))}
                {ev("ev-ask", T.evAsk, s.asked, (x) => ({ ...x, asked: true }))}
                {ev("ev-msg", T.evMsg, s.msg, (x) => ({ ...x, msg: true }))}
                <button type="button" className="ra-event" data-testid="rq-reset" onClick={() => setS(initialStory())}>
                  {T.reset}
                </button>
              </span>
            </div>
          </header>
          <div className="rsm-cols">
            <figure className="rsm-fig rsm-fig-wide rsm-fig-catalog">
              <figcaption>{T.colCatalog}</figcaption>
              <Rail v={v} s={s} set={set} rows={CATALOG} testId="rail-catalog" />
            </figure>
            <figure className="rsm-fig rsm-fig-narrow">
              <figcaption>{T.colCatalogNarrow}</figcaption>
              <Rail v={v} s={s} set={set} rows={CATALOG} narrow testId="rail-catalog-narrow" />
            </figure>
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
