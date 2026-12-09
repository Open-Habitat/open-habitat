import React, { Fragment, type ReactNode, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

export const title = 'Moninpeli: keskustelut vasemmassa palkissa · kierros 2';
export const check = {
  ready: '.ra-bar',
  clicks: [
    ['[data-testid="col-B"] li[data-testid="agent-item-mp-arpajaiset"] a', '[data-testid="rq-phone"]'],
    ['[data-testid="ev2-pekka"]', '[data-testid="ev2-reinvite"]', '[data-testid="col-C"] li[data-testid="agent-item-bundle-pekka"] a', '[data-testid="ev2-open"]'],
    ['[data-testid="col-A"] [data-testid="act-kevat"]', '[data-testid="col-B"] [data-testid="more-talkoo"]', '[data-testid="menu-decline"]', '[data-testid="col-C"] [data-testid="inline-decline-talkoo"]', '[data-testid="col-A"] [data-testid="undo"]'],
    ['[data-testid="col-B"] [data-testid="mp-place"]', '[data-testid="rq-phone"]'],
  ],
};
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../../design-system/styles.css";
import "../../../../web/src/app.css";
import { AccountShelf } from "../../../../web/src/components/Account";
import { PLACE_ICONS } from "../../../../web/src/components/AdaptiveRail";
import { ControlButton, LinkRow } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { PersonAvatar } from "../../../../web/src/components/Multiplayer";
import { type AgentNavModel, NowSections, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { Menu } from "../../../../web/src/components/Overlays";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { setPersonalLanguage, useText } from "../../../../web/src/i18n";
import { statusText } from "../../../../web/src/text/status";
import "../../../../web/src/components/components.css";
import { first, NAMES, T, type Who } from "./text";
import "./round.css";

// Multiplayer conversations in the left rail, round 2: riffs on round 1's
// direction 3 Vuorossa (an invitation is a Sinun vuorosi row, joined
// multiplayer conversations sit in the ordinary sections, the whole rail
// scrolls as one). One screen per open point, each with 2–3 variants side
// by side in the participant Ville's rail:
// 1 Tilat: what carries a multiplayer row's state: A a glyph and a number,
//   B faces, C a short word at the row's end.
// 2 Uusi kutsu: A the row alone, B a Uusi mark and a fold from the third
//   invitation by one person, C one person's invitations always as one row.
// 3 Rivin toiminnot: A one hover button (long press on a phone), B a …
//   menu, C Liity/Hylkää on the invitation row itself. Undo for 8 s; the
//   owner's line is written only after it.
// 4 Moninpelinappi: A no place of its own, B a Moninpelit place and page.
// The rows are production AgentNavItems inside NowSections/QuietSection;
// the round's marks are portalled into them (Decor). Every person,
// workspace and text is synthetic.
setPersonalLanguage("fi");

const params = new URLSearchParams(location.search);
const noop = () => {};
const REAL_NOW = Date.now();
const SELF_HTML = document.documentElement.outerHTML;
const EMBED = window.name.startsWith("mpr-phone:");
const theme = initialTheme(["light", "dark"]) as "light" | "dark";
const UNDO_MS = 8000;
let toastSink: (m: string) => void = noop;
// The Moninpelit place needs an icon; the round adds it to its own copy of
// the table rather than changing production.
(PLACE_ICONS as Record<string, string>).multiplayer = "users";

type V = "A" | "B" | "C";
type Section = "yours" | "running" | "quiet";
type MpState = "invite-new" | "invite-seen" | "yours" | "owned-ask" | "working" | "waits" | "unread" | "quiet" | "owned";
type Mp = {
  state: MpState;
  owner: Who;
  people: { who: Who; here?: boolean }[];
  unread?: number;
  unreadFrom?: Who;
  requester?: Who;
  reinvited?: boolean;
};
type Row = { id: string; title: string; section: Section; ago: number; ws?: string; mp?: Mp; depth?: number; bundle?: { who: Who; n: number; open: boolean } };

// ---------- The story ----------

type Pending = { id: string; kind: "decline" | "leave" | "archive"; title: string; until: number } | null;
type Story = {
  phone: boolean;
  sel: Record<string, string>;
  s2: { reinvite: boolean; renewA: boolean; pekka: boolean; opened: string[]; expanded: Record<string, string[]> };
  s3: { removed: Record<string, string[]>; joined: Record<string, string[]>; pending: Record<string, Pending>; lines: Record<string, string[]> };
  s4: { page: Record<string, boolean> };
};
const initialStory = (): Story => ({
  phone: params.get("phone") === "1",
  sel: {},
  s2: { reinvite: false, renewA: false, pekka: false, opened: [], expanded: {} },
  s3: { removed: {}, joined: {}, pending: {}, lines: {} },
  s4: { page: { B: true } },
});

const ORD: Row[] = [
  { id: "reitti", title: "Reittikartan päivitys", section: "yours", ago: 12, ws: T.ws.pyora },
  { id: "galleria", title: "Kuvagallerian koko", section: "running", ago: 1, ws: T.ws.kotisivu },
  { id: "favicon", title: "Favicon ja otsikot", section: "quiet", ago: 2900, ws: T.ws.kotisivu },
  { id: "kalenteri2", title: "Kerhoillan juliste", section: "quiet", ago: 4100, ws: T.ws.pyora },
];

/** Screen 1: every state once, in Ville's rail. */
const S1: Row[] = [
  { id: "talkoo", title: "Talkoopäivän ilmoittautumiset", section: "yours", ago: 3, mp: { state: "invite-new", owner: "aino", people: [] } },
  { id: "kirje", title: "Jäsenkirje joulukuulle", section: "yours", ago: 1500, mp: { state: "invite-seen", owner: "aino", people: [] } },
  { id: "kevat", title: "Kevätjuhlan ohjelma", section: "yours", ago: 4, mp: { state: "yours", owner: "aino", people: [{ who: "aino", here: true }, { who: "maija" }] } },
  { id: "retki", title: "Kerhon kevätretki", section: "yours", ago: 8, ws: T.ws.pyora, mp: { state: "owned-ask", owner: "ville", requester: "aino", people: [{ who: "aino", here: true }] } },
  { id: "jasenmaksu", title: "Jäsenmaksujen muistutus", section: "running", ago: 1, mp: { state: "working", owner: "maija", requester: "aino", people: [{ who: "maija", here: true }, { who: "aino", here: true }] } },
  { id: "aukiolo", title: "Kirjaston aukioloajat", section: "running", ago: 6, mp: { state: "waits", owner: "maija", people: [{ who: "maija" }] } },
  { id: "arpajaiset", title: "Arpajaisten palkinnot", section: "quiet", ago: 25, mp: { state: "unread", owner: "aino", unread: 2, unreadFrom: "maija", people: [{ who: "aino" }, { who: "maija", here: true }] } },
  { id: "kioski", title: "Kioskin hinnasto", section: "quiet", ago: 300, mp: { state: "quiet", owner: "maija", people: [{ who: "maija" }] } },
  { id: "kalenteri", title: "Ajokalenteri keväälle", section: "quiet", ago: 80, ws: T.ws.pyora, mp: { state: "owned", owner: "ville", people: [{ who: "aino", here: true }, { who: "maija" }] } },
];

const PEKKA = ["Kuoron nuotit", "Kesäleirin ilmoittautuminen", "Kirpputorin vuorot", "Seuran logo", "Vuosikokouksen esityslista"];

/** Screen 2: the invitations, per variant. */
function s2Rows(s: Story, v: V): Row[] {
  const opened = (id: string) => s.s2.opened.includes(id);
  const inv = (id: string, title: string, owner: Who, ago: number, reinvited = false): Row => ({
    id,
    title,
    section: "yours",
    ago,
    mp: { state: opened(id) ? "invite-seen" : "invite-new", owner, people: [], reinvited },
  });
  // A re-invitation never adds a row. In A it refreshes the time (the row
  // jumps up and is bold again); in B and C it changes nothing visible.
  const talkooAgo = s.s2.reinvite && v === "A" ? 0 : 3;
  const aino = [inv("talkoo", "Talkoopäivän ilmoittautumiset", "aino", talkooAgo, s.s2.reinvite), inv("kirje", "Jäsenkirje joulukuulle", "aino", 1500)];
  // In A a re-invitation after Ville opened it makes the row new again.
  if (v === "A" && s.s2.renewA) aino[0].mp!.state = "invite-new";
  const pekka = s.s2.pekka ? PEKKA.map((t, i) => inv(`pk${i}`, t, "pekka", 1 + i * 0.1)) : [];
  const rest: Row[] = [
    ORD[0],
    { id: "kevat", title: "Kevätjuhlan ohjelma", section: "yours", ago: 40, mp: { state: "yours", owner: "aino", people: [{ who: "aino", here: true }] } },
    ORD[1],
    ORD[2],
  ];
  const exp = (who: string) => (s.s2.expanded[v] ?? []).includes(who);
  const fold = (who: Who, list: Row[], keep: number): Row[] => {
    if (list.length <= keep) return list;
    const shown = list.slice(0, keep);
    const hidden = list.slice(keep);
    const open = exp(who);
    const head: Row = {
      id: `bundle-${who}`,
      title: keep ? T.bundleMore(first(who), hidden.length) : T.bundle(first(who), list.length),
      section: "yours",
      // The rail sorts by time: the fold sits right after the rows shown
      // and its rows right after it.
      ago: keep ? shown[keep - 1].ago + 0.001 : Math.min(...list.map((r) => r.ago)),
      bundle: { who, n: hidden.length, open },
    };
    return [...shown, head, ...(open ? hidden.map((r, i) => ({ ...r, depth: 1, ago: head.ago + 0.0001 * (i + 1) })) : [])];
  };
  if (v === "A") return [...aino, ...pekka, ...rest];
  if (v === "B") return [...aino, ...fold("pekka", pekka, 2), ...rest];
  return [...fold("aino", aino, 0), ...fold("pekka", pekka, 0), ...rest];
}

/** Screen 3: an invitation, two joined conversations, one of Ville's own. */
function s3Rows(s: Story, v: V): Row[] {
  const removed = s.s3.removed[v] ?? [];
  const joined = (s.s3.joined[v] ?? []).includes("talkoo");
  const rows: Row[] = [
    joined
      ? { id: "talkoo", title: "Talkoopäivän ilmoittautumiset", section: "quiet", ago: 0, mp: { state: "quiet", owner: "aino", people: [{ who: "aino", here: true }] } }
      : { id: "talkoo", title: "Talkoopäivän ilmoittautumiset", section: "yours", ago: 3, mp: { state: "invite-new", owner: "aino", people: [] } },
    S1[2],
    S1[7],
    S1[8],
    ORD[0],
    ORD[1],
    ORD[2],
  ];
  return rows.filter((r) => !removed.includes(r.id));
}

const ago = (min: number) => (min < 1 ? "juuri nyt" : min < 60 ? `${Math.round(min)} min sitten` : min < 1440 ? `${Math.round(min / 60)} t sitten` : min < 2880 ? "eilen" : `${Math.round(min / 1440)} pv sitten`);
const isInvite = (m?: Mp) => m?.state === "invite-new" || m?.state === "invite-seen";
const isOwn = (m?: Mp) => m?.owner === "ville";
const others = (m: Mp) => m.people.map((p) => p.who).filter((w) => w !== "ville");

/** The accessible description: what every variant says in words, whatever
 * the row shows. */
function said(r: Row): string {
  const m = r.mp;
  if (r.bundle) return `${T.inviteWord} · ${r.title}`;
  if (!m) return "";
  const here = m.people.filter((p) => p.here).map((p) => first(p.who));
  return [
    T.mpMark,
    isInvite(m) ? `${m.state === "invite-new" ? `${T.newWord} ` : ""}${T.inviteWord.toLowerCase()} · ${T.invitedBy(NAMES[m.owner], ago(r.ago))}` : null,
    !isInvite(m) && !isOwn(m) ? T.ownerConv(m.owner) : null,
    m.state === "yours" ? T.repliedYou : null,
    m.state === "owned-ask" && m.requester ? T.askedYou(first(m.requester)) : null,
    m.state === "working" && m.requester ? `Agentti työskentelee ${T.forWho(first(m.requester))}` : null,
    m.state === "waits" ? T.waitsOwnerSaid(m.owner) : null,
    m.unread && m.unreadFrom ? T.unreadSaid(m.unread, first(m.unreadFrom)) : null,
    isOwn(m) ? T.members(others(m).map(first).join(", ")) : null,
    here.length && !isInvite(m) ? T.here(here.join(", ")) : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

function model(r: Row, selected: string): AgentNavModel {
  const m = r.mp;
  const activity: AgentNavModel["activity"] = r.bundle
    ? "waiting"
    : m?.state === "waits"
      ? "waiting_background"
      : r.section === "running"
        ? "working"
        : "waiting";
  const attention = r.bundle || isInvite(m) ? T.inviteWord : r.section === "yours" ? (m?.state === "yours" ? T.repliedYou : m?.state === "owned-ask" ? "Agentti kysyy lupaa" : "Uusi vastaus") : undefined;
  // Käynnissä groups by workspace, so another person's conversation goes
  // under "Ainon keskustelu" (round 1). Hiljaiset would print the same
  // words as a tag on the row and leave the title a few letters; there the
  // owner is in the row's marks and description instead.
  const wsName = r.ws ?? (m && !isInvite(m) && !r.bundle && r.section === "running" ? T.ownerConv(m.owner) : undefined);
  return {
    agentId: r.bundle ? r.id : m ? `mp-${r.id}` : r.id,
    href: r.bundle ? `/bundle/${r.bundle.who}` : `/c/${r.id}`,
    title: r.title,
    workspaceId: wsName,
    workspaceName: wsName,
    changedAt: REAL_NOW - r.ago * 60_000,
    activity,
    attentionLabel: attention,
    question: m?.state === "owned-ask",
    activityLabel: activity === "working" ? "Työskentelee" : "Odottaa",
    controlLabel: "",
    detail: m || r.bundle ? said(r) : `${r.ws} · ${attention ?? (activity === "working" ? "Työskentelee" : "Odottaa")}`,
    selected: selected === r.id,
    depth: r.depth,
  };
}

// ---------- Marks per variant ----------

function Glyph({ m, quiet }: { m?: Mp; quiet?: boolean }) {
  const kind = isInvite(m) ? "invite" : isOwn(m) ? "own" : "joined";
  return (
    <span className="mpr-g" data-kind={kind} data-new={m?.state === "invite-new" || undefined} data-quiet={quiet || undefined} aria-hidden="true">
      <Icon name={kind === "invite" ? "mail" : "users"} />
    </span>
  );
}
function Face({ who, presence, small, pulse }: { who: Who; presence?: "here" | "invited"; small?: boolean; pulse?: boolean }) {
  return (
    <span className="mpr-face" data-small={small || undefined} data-pulse={pulse || undefined} aria-hidden="true">
      <PersonAvatar subject={who} name={NAMES[who]} presence={presence} />
    </span>
  );
}
const Count = ({ n }: { n: number }) => (
  <span className="mpr-unread" aria-hidden="true">
    {n}
  </span>
);
const Word = ({ children, tone }: { children: ReactNode; tone?: "turn" | "work" | "muted" }) => (
  <span className="mpr-word" data-tone={tone} aria-hidden="true">
    {children}
  </span>
);

type DecorItem = { key: string; pre?: ReactNode; end?: ReactNode; act?: ReactNode; below?: ReactNode; attrs?: Record<string, string> };

/** Screen 1's three ways to show a multiplayer row's state. */
function stateMarks(r: Row, v: V): DecorItem | null {
  const m = r.mp;
  const key = r.bundle ? r.id : `mp-${r.id}`;
  if (r.bundle) {
    const pre = v === "B" ? <Face who={r.bundle.who} presence="invited" /> : <Glyph m={{ state: "invite-new", owner: r.bundle.who, people: [] }} />;
    return {
      key,
      pre,
      end: <Word tone="muted">{r.bundle.open ? T.collapse : T.expand(r.bundle.n)}</Word>,
      attrs: { mprState: "bundle" },
    };
  }
  if (!m) return null;
  const attrs = { mprState: m.state, mprV: v };
  if (v === "A") {
    return { key, attrs, pre: <Glyph m={m} quiet={m.state === "quiet"} />, end: m.unread ? <Count n={m.unread} /> : null };
  }
  if (v === "B") {
    const pre = isInvite(m) ? (
      <span className="mpr-lead" data-new={m.state === "invite-new" || undefined}>
        <Face who={m.owner} presence="invited" />
      </span>
    ) : isOwn(m) ? (
      <span className="mpr-lead mpr-stack">
        {m.people.slice(0, 2).map((p) => (
          <Face key={p.who} who={p.who} presence={p.here ? "here" : undefined} small />
        ))}
      </span>
    ) : (
      <span className="mpr-lead">
        <Face who={m.owner} presence={m.people.find((p) => p.who === m.owner)?.here ? "here" : undefined} />
      </span>
    );
    const end =
      m.state === "unread" && m.unreadFrom ? (
        <span className="mpr-endgroup">
          <Face who={m.unreadFrom} small />
          <Count n={m.unread ?? 0} />
        </span>
      ) : m.state === "working" && m.requester ? (
        <Face who={m.requester} small pulse />
      ) : m.state === "waits" ? (
        <Word tone="muted">odottaa</Word>
      ) : null;
    return { key, attrs, pre, end };
  }
  // C: words
  const word =
    m.state === "invite-new" ? (
      <Word tone="turn">{T.invitedShort(first(m.owner))}</Word>
    ) : m.state === "invite-seen" ? (
      <Word>{T.invitedShort(first(m.owner))}</Word>
    ) : m.state === "yours" ? (
      <Word tone="turn">{T.toYou}</Word>
    ) : m.state === "owned-ask" && m.requester ? (
      <Word tone="turn">{T.askedFor(first(m.requester))}</Word>
    ) : m.state === "working" && m.requester ? (
      <Word tone="work">{T.forWho(first(m.requester))}</Word>
    ) : m.state === "waits" ? (
      <Word>{T.waitsFor(m.owner)}</Word>
    ) : m.state === "unread" && m.unreadFrom ? (
      <Word tone="turn">{T.unreadWho(first(m.unreadFrom), m.unread ?? 0)}</Word>
    ) : m.state === "owned" ? (
      <Word>{T.plus(others(m).length)}</Word>
    ) : null;
  return { key, attrs, pre: <Glyph m={m} quiet />, end: word };
}

/** Places the round's marks inside production rows, so the rows stay the
 * production AgentNavItem. A row that moves section remounts, and the
 * slots are found again after every render. */
function Decor({ root, items }: { root: React.RefObject<HTMLElement | null>; items: DecorItem[] }) {
  type Slots = { pre: HTMLElement; end: HTMLElement; act: HTMLElement; below: HTMLElement };
  const [slots, setSlots] = useState<Record<string, Slots>>({});
  const sig = JSON.stringify(items.map((i) => [i.key, i.attrs ?? {}, !!i.act, !!i.below]));
  React.useEffect(() => {
    const wanted: DecorItem[] = JSON.parse(sig).map(([key, attrs, act, below]: [string, Record<string, string>, boolean, boolean]) => ({ key, attrs, act, below }));
    const make = (parent: Element, cls: string, before: Element | null, tag = "span") => {
      let el = parent.querySelector<HTMLElement>(`:scope > .${cls.split(" ")[0]}`);
      if (!el) {
        el = document.createElement(tag);
        el.className = cls;
        parent.insertBefore(el, before);
      }
      return el;
    };
    const sync = () => {
      const next: Record<string, Slots> = {};
      for (const w of wanted) {
        const li = root.current?.querySelector<HTMLElement>(`li[data-testid="agent-item-${w.key}"]`);
        const link = li?.querySelector<HTMLElement>("a.ah-nav-link");
        const row = li?.querySelector<HTMLElement>(":scope > .ah-list-row");
        if (!li || !link || !row) continue;
        for (const [k, val] of Object.entries(w.attrs ?? {})) if (li.dataset[k] !== val) li.dataset[k] = val;
        li.dataset.mpr = "";
        const pre = make(link, "mpr-pre", link.querySelector(":scope > .ah-nav-label, :scope > .ah-nav-text"));
        const end = make(link, "mpr-end", link.querySelector(":scope > time"));
        const act = make(row, "mpr-act ah-list-row-trailing", null, "div");
        const below = make(li, "mpr-below", null, "div");
        next[w.key] = { pre, end, act, below };
      }
      setSlots((old) => {
        const same = Object.keys(old).length === Object.keys(next).length && Object.entries(next).every(([k, v]) => old[k]?.pre === v.pre && old[k]?.end === v.end && old[k]?.act === v.act && old[k]?.below === v.below);
        return same ? old : next;
      });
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
      {items.map((it) =>
        slots[it.key] ? (
          <Fragment key={it.key}>
            {it.pre ? createPortal(it.pre, slots[it.key].pre) : null}
            {it.end ? createPortal(it.end, slots[it.key].end) : null}
            {it.act ? createPortal(it.act, slots[it.key].act) : null}
            {it.below ? createPortal(it.below, slots[it.key].below) : null}
          </Fragment>
        ) : null,
      )}
    </>
  );
}

// ---------- The rail column ----------

function Sections({ rows, selected }: { rows: Row[]; selected: string }) {
  const by = (sec: Section) =>
    rows
      .filter((r) => r.section === sec)
      .map((r) => model(r, selected))
      .sort((a, b) => (b.changedAt ?? 0) - (a.changedAt ?? 0));
  const ws = [...new Set(rows.map((r) => model(r, selected).workspaceName).filter(Boolean) as string[])];
  return (
    <NowSections
      yours={by("yours")}
      running={by("running")}
      quiet={<QuietSection rows={by("quiet")} choice={{ workspace: null, sort: "newest" }} />}
      workspaces={ws.map((w) => ({ id: w, name: w }))}
    />
  );
}

/** Production phone touch has no hover; the phone frames say so, since a
 * desktop browser running them still reports a mouse. */
function useTick(on: boolean) {
  const [, setN] = useState(0);
  React.useEffect(() => {
    if (!on) return;
    const t = setInterval(() => setN((n) => n + 1), 500);
    return () => clearInterval(t);
  }, [on]);
}

type Set = (f: (s: Story) => Story) => void;

function Column({ screen, v, s, set }: { screen: number; v: V; s: Story; set: Set }) {
  const root = useRef<HTMLDivElement>(null);
  const selKey = `${screen}${v}`;
  const selected = s.sel[selKey] ?? "";
  const pending = screen === 2 ? s.s3.pending[v] : null;
  useTick(!!pending);
  const [lp, setLp] = useState<string | null>(null);
  const lpTimer = useRef(0);
  const rows = screen === 0 ? [...S1, ...ORD] : screen === 1 ? s2Rows(s, v) : screen === 2 ? s3Rows(s, v) : [...S1, ...ORD];
  // Screens 2–4 use A's marks, so only their own point differs.
  const markV: V = screen === 0 ? v : "A";
  const decor: DecorItem[] = rows.map((r) => (r.mp || r.bundle ? stateMarks(r, markV) : null)).filter(Boolean) as DecorItem[];
  if (screen === 1 && v === "B") {
    for (const d of decor) {
      const r = rows.find((x) => `mp-${x.id}` === d.key);
      if (r?.mp?.state === "invite-new")
        d.end = (
          <span className="mpr-pill" aria-hidden="true">
            {T.newWord}
          </span>
        );
    }
  }
  if (screen === 2) for (const d of decor) Object.assign(d, actions(rows, d.key, v, set, lp, setLp));

  const badge =
    screen === 1
      ? v === "A"
        ? rows.filter((r) => r.mp?.state === "invite-new" || (r.section === "yours" && !isInvite(r.mp) && !r.bundle)).length
        : v === "B"
          ? rows.filter((r) => (r.mp?.state === "invite-new" && !r.depth) || r.bundle || (r.section === "yours" && !r.mp && !r.bundle) || r.mp?.state === "yours").length
          : rows.filter((r) => r.bundle || (r.section === "yours" && !isInvite(r.mp) && !r.depth)).length
      : null;
  return (
    <div
      className="mpr-col-rail"
      ref={root}
      onClickCapture={(e) => {
        const a = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[href]");
        const href = a?.getAttribute("href") ?? "";
        if (!a) return;
        e.preventDefault();
        e.stopPropagation();
        if (href.startsWith("/bundle/")) {
          const who = href.slice(8);
          set((x) => {
            const cur = x.s2.expanded[v] ?? [];
            return { ...x, s2: { ...x.s2, expanded: { ...x.s2.expanded, [v]: cur.includes(who) ? cur.filter((w) => w !== who) : [...cur, who] } } };
          });
        } else if (href.startsWith("/c/")) {
          const id = href.slice(3);
          set((x) => ({ ...x, sel: { ...x.sel, [selKey]: id }, s2: screen === 1 ? { ...x.s2, opened: x.s2.opened.includes(id) ? x.s2.opened : [...x.s2.opened, id], renewA: id === "talkoo" ? false : x.s2.renewA } : x.s2 }));
        } else toastSink(T.notHere);
      }}
      onPointerDown={(e) => {
        if (screen !== 2 || v !== "A" || !EMBED) return;
        const li = (e.target as HTMLElement).closest<HTMLElement>("li[data-mpr]");
        if (!li) return;
        const key = li.dataset.testid?.replace("agent-item-", "") ?? "";
        clearTimeout(lpTimer.current);
        lpTimer.current = window.setTimeout(() => setLp(key), 550);
      }}
      onPointerUp={() => clearTimeout(lpTimer.current)}
      onPointerCancel={() => clearTimeout(lpTimer.current)}
      onContextMenu={(e) => {
        if (screen !== 2 || v !== "A" || !EMBED) return;
        const li = (e.target as HTMLElement).closest<HTMLElement>("li[data-mpr]");
        if (!li) return;
        e.preventDefault();
        setLp(li.dataset.testid?.replace("agent-item-", "") ?? null);
      }}
    >
      {badge !== null ? (
        <p className="mpr-badge-note" data-testid="badge-note">
          <span className="mpr-badge-dot">{badge}</span> {T.badge(badge)}
        </p>
      ) : null}
      <div className="ah-rail mpr-rail" data-testid={`rail-${v}`}>
        <div className="ah-rail-content mpr-scroll">
          <Sections rows={rows} selected={selected} />
        </div>
        {pending ? <UndoToast p={pending} v={v} set={set} /> : null}
      </div>
      <Decor root={root} items={decor} />
    </div>
  );
}

/** Screen 3: the row actions per variant. */
function actions(rows: Row[], key: string, v: V, set: Set, lp: string | null, setLp: (k: string | null) => void): Partial<DecorItem> {
  const r = rows.find((x) => `mp-${x.id}` === key);
  if (!r?.mp) return {};
  const m = r.mp;
  const kind: "decline" | "leave" | "archive" = isInvite(m) ? "decline" : isOwn(m) ? "archive" : "leave";
  const run = (k: "decline" | "leave" | "archive") =>
    set((x) => ({
      ...x,
      s3: {
        ...x.s3,
        removed: { ...x.s3.removed, [v]: [...(x.s3.removed[v] ?? []), r.id] },
        pending: { ...x.s3.pending, [v]: { id: r.id, kind: k, title: r.title, until: Date.now() + UNDO_MS } },
      },
    }));
  const join = () => set((x) => ({ ...x, s3: { ...x.s3, joined: { ...x.s3.joined, [v]: [...(x.s3.joined[v] ?? []), r.id] } } }));
  const menuItems =
    kind === "decline"
      ? [
          { id: "join", label: T.join },
          { id: "decline", label: T.decline, danger: true },
        ]
      : kind === "leave"
        ? [
            { id: "open", label: T.open },
            { id: "leave", label: T.leave, danger: true },
          ]
        : [
            { id: "people", label: T.people(others(m).length) },
            { id: "archive", label: T.archive, description: T.archiveShared(others(m).map(first).join(" ja ")), danger: true },
          ];
  const onMenu = (id: string) => {
    setLp(null);
    if (id === "join") join();
    else if (id === "decline" || id === "leave" || id === "archive") run(id);
    else toastSink(T.notHere);
  };
  const menu = (opts: { sheet: boolean; hidden?: boolean; controlled?: boolean }) => (
    <span className={`ah-nav-archive mpr-more${opts.hidden ? " mpr-hidden-trigger" : ""}`} title="" data-actions="1">
      <Menu
        label={T.rowMenu(r.title)}
        triggerLabel={T.rowMenu(r.title)}
        trigger={<Icon name="more" />}
        triggerPresentation="icon"
        triggerClassName="mpr-more-trigger"
        triggerTestId={`more-${r.id}`}
        heading={opts.sheet ? <strong>{r.title}</strong> : undefined}
        sheet={opts.sheet}
        isOpen={opts.controlled ? lp === key : undefined}
        onOpenChange={opts.controlled ? (o) => setLp(o ? key : null) : undefined}
        placement="bottom end"
        items={menuItems}
        onAction={onMenu}
      />
    </span>
  );
  if (v === "A") {
    const label = kind === "decline" ? T.decline : kind === "leave" ? T.leave : T.archive;
    return {
      act: EMBED ? (
        menu({ sheet: true, hidden: true, controlled: true })
      ) : (
        <span className="ah-nav-archive" title="" data-actions="1">
          <span>
            <ControlButton title={label} data-testid={`act-${r.id}`} variant="quiet" size="inline" aria-label={`${label}: ${r.title}`} onPress={() => run(kind)}>
              <Icon name={kind === "decline" ? "cross" : kind === "leave" ? "logout" : "archive"} />
            </ControlButton>
          </span>
        </span>
      ),
    };
  }
  if (v === "B" || kind !== "decline") return { act: menu({ sheet: EMBED }) };
  return {
    below: (
      <span className="mpr-inline-acts">
        <ControlButton size="inline" variant="secondary" data-testid={`inline-join-${r.id}`} aria-label={`${T.join}: ${r.title}`} onPress={join}>
          {T.join}
        </ControlButton>
        <ControlButton size="inline" variant="quiet" data-testid={`inline-decline-${r.id}`} aria-label={`${T.decline}: ${r.title}`} onPress={() => run("decline")}>
          {T.decline}
        </ControlButton>
      </span>
    ),
  };
}

function UndoToast({ p, v, set }: { p: NonNullable<Pending>; v: V; set: Set }) {
  const left = Math.max(0, Math.ceil((p.until - Date.now()) / 1000));
  const text = p.kind === "decline" ? T.declined(p.title) : p.kind === "leave" ? T.left(p.title) : T.archived(p.title);
  return (
    <div className="mpr-undo" role="status" data-testid="undo-toast">
      <span className="mpr-undo-text">{text}</span>
      <ControlButton
        size="inline"
        variant="quiet"
        data-testid="undo"
        onPress={() =>
          set((x) => ({
            ...x,
            s3: { ...x.s3, removed: { ...x.s3.removed, [v]: (x.s3.removed[v] ?? []).filter((id) => id !== p.id) }, pending: { ...x.s3.pending, [v]: null } },
          }))
        }
      >
        {T.undo}
      </ControlButton>
      <span className="mpr-undo-left">{T.undoLeft(left)}</span>
    </div>
  );
}

function OwnerSees({ s, v }: { s: Story; v: V }) {
  const lines = s.s3.lines[v] ?? [];
  const pending = s.s3.pending[v];
  return (
    <section className="mpr-owner" data-testid={`owner-${v}`}>
      <h3>{T.ownerSees}</h3>
      {lines.length ? (
        lines.map((l) => (
          <p key={l} className="ah-mp-line" role="note">
            <span className="ah-mp-line-mark" aria-hidden="true" />
            {l}
          </p>
        ))
      ) : (
        <p className="mpr-owner-empty">{pending ? T.ownerPending : T.ownerNothing}</p>
      )}
    </section>
  );
}

// ---------- Screen 4: the Moninpelit place ----------

function Rail4({ v, s, set, phone }: { v: V; s: Story; set: Set; phone: boolean }) {
  const status = useText(statusText);
  const root = useRef<HTMLDivElement>(null);
  const page = v === "B" && !!s.s4.page[v];
  const invites = S1.filter((r) => isInvite(r.mp)).length;
  const rows = [...S1, ...ORD];
  const decor = rows.map((r) => (r.mp ? stateMarks(r, "A") : null)).filter(Boolean) as DecorItem[];
  return (
    <div
      ref={root}
      className="mpr-rail4"
      onClickCapture={(e) => {
        const a = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[href]");
        if (!a) return;
        e.preventDefault();
        e.stopPropagation();
        const href = a.getAttribute("href") ?? "";
        if (href === "/moninpelit") set((x) => ({ ...x, s4: { page: { ...x.s4.page, [v]: true } } }));
        else if (href.startsWith("/c/")) set((x) => ({ ...x, sel: { ...x.sel, [`3${v}`]: href.slice(3) }, s4: { page: { ...x.s4.page, [v]: false } } }));
        else toastSink(T.notHere);
      }}
    >
      <WorkspaceRail
        collapsed={false}
        phoneLayout={phone}
        serverLabel="Habitat"
        connectionLabel={status.connected}
        connectionTone="success"
        filterValue=""
        resultSummary="2"
        listState="ready"
        adaptive={{
          places: [
            { id: "home", testId: "home-link", label: "Etusivu", href: "/workspaces" },
            ...(v === "B"
              ? [{ id: "multiplayer" as "home", testId: "mp-place", label: T.mpPlace, href: "/moninpelit", count: String(invites), current: page }]
              : []),
          ],
          search: { label: "Hae", keyHint: "/", onOpen: () => toastSink(T.notHere) },
          filter: false,
        }}
        onToggle={noop}
        onFilter={noop}
        onRefresh={noop}
        sessionActions={<AccountShelf profile={{ name: NAMES.ville, email: "", avatar_url: "" }} onSettings={noop} onLogout={noop} />}
        now={<Sections rows={rows} selected={page ? "" : (s.sel[`3${v}`] ?? "")} />}
      >
        {[T.ws.pyora, T.ws.kotisivu].map((w) => (
          <WorkspaceNavRow key={w} name={w} href={`/workspaces/${w}`} />
        ))}
      </WorkspaceRail>
      <Decor root={root} items={decor} />
    </div>
  );
}

function MpPage({ onBack }: { onBack?: () => void }) {
  const row = (r: Row, sub: string, actionsNode: ReactNode) => (
    <li key={r.id} className="mpr-page-row">
      <LinkRow href={`/c/${r.id}`} className="mpr-page-link">
        <span className="mpr-lead">
          <Face who={r.mp?.owner === "ville" ? (r.mp.people[0]?.who ?? "aino") : (r.mp?.owner ?? "aino")} presence={isInvite(r.mp) ? "invited" : undefined} />
        </span>
        <span className="mpr-two-text">
          <span className="mpr-two-title">{r.title}</span>
          <span className="mpr-two-sub">{sub}</span>
        </span>
      </LinkRow>
      <span className="mpr-page-acts">{actionsNode}</span>
    </li>
  );
  const btn = (label: string, variant: "secondary" | "quiet" = "quiet") => (
    <ControlButton size="inline" variant={variant} onPress={() => toastSink(T.notHere)}>
      {label}
    </ControlButton>
  );
  const invites = S1.filter((r) => isInvite(r.mp));
  const joined = S1.filter((r) => r.mp && !isInvite(r.mp) && !isOwn(r.mp));
  const own = S1.filter((r) => isOwn(r.mp));
  return (
    <main className="mpr-page" data-testid="mp-page">
      {onBack ? (
        <button type="button" className="mpr-back" onClick={onBack}>
          <Icon name="back" aria-hidden="true" /> Palkki
        </button>
      ) : null}
      <h2>
        <Icon name="users" aria-hidden="true" /> {T.mpPageTitle}
      </h2>
      <p className="mpr-page-intro">{T.mpPageIntro}</p>
      <h3>
        {T.secInvites} <span className="ah-rail-count">{invites.length}</span>
      </h3>
      <ul>
        {invites.map((r) =>
          row(r, T.invitedBy(NAMES[r.mp!.owner], ago(r.ago)), (
            <>
              {btn(T.join, "secondary")}
              {btn(T.decline)}
            </>
          )),
        )}
      </ul>
      <h3>
        {T.secJoined} <span className="ah-rail-count">{joined.length}</span>
      </h3>
      <ul>{joined.map((r) => row(r, `${T.ownerConv(r.mp!.owner)} · ${ago(r.ago)}`, btn(T.leave)))}</ul>
      <h3>
        {T.secOwn} <span className="ah-rail-count">{own.length}</span>
      </h3>
      <ul>{own.map((r) => row(r, T.members(others(r.mp!).map(first).join(", ")), btn(T.people(others(r.mp!).length))))}</ul>
      <h3>
        {T.secGone} <span className="ah-rail-count">1</span>
      </h3>
      <ul>
        {row(
          { id: "kuoro", title: "Kuoron nuotit", section: "quiet", ago: 4000, mp: { state: "quiet", owner: "pekka", people: [] } },
          `${T.lineDeclined("Sinä").replace("Sinä ei liittynyt", "Hylkäsit kutsun")} · ${first("pekka")}`,
          btn(T.askBack),
        )}
      </ul>
      <p className="mpr-page-hint">{T.goneHint}</p>
    </main>
  );
}

// ---------- Screens ----------

const VARIANTS: V[][] = [["A", "B", "C"], ["A", "B", "C"], ["A", "B", "C"], ["A", "B"]];
const vNames = (screen: number) => [T.variants.s1, T.variants.s2, T.variants.s3, T.variants.s4][screen];

/** One variant's content at the frame's width: the column on a desktop,
 * the whole phone in a phone frame. */
function VariantBody({ screen, v, s, set, phone }: { screen: number; v: V; s: Story; set: Set; phone: boolean }) {
  if (screen === 3) {
    const page = v === "B" && s.s4.page[v];
    if (phone && page) return <MpPage onBack={() => set((x) => ({ ...x, s4: { page: { ...x.s4.page, [v]: false } } }))} />;
    return (
      <div className="mpr-four">
        <Rail4 v={v} s={s} set={set} phone={phone} />
        {!phone ? page ? <MpPage /> : <WhenNeeded v={v} /> : null}
      </div>
    );
  }
  return (
    <>
      <Column screen={screen} v={v} s={s} set={set} />
      {screen === 2 ? <OwnerSees s={s} v={v} /> : null}
    </>
  );
}

function WhenNeeded({ v }: { v: V }) {
  return (
    <aside className="mpr-when">
      <h3>{T.whenNeeded}</h3>
      <p>{v === "A" ? T.whenA : T.whenB}</p>
    </aside>
  );
}

function Screen({ screen, s, set }: { screen: number; s: Story; set: Set }) {
  const names = vNames(screen);
  return (
    <MemoryRouter>
      <StatusBellProvider items={[]}>
        {s.phone ? (
          <div className="mpr-phones">
            {VARIANTS[screen].map((v, i) => (
              <figure key={v} className="mpr-phone-fig" data-testid={`phone-${v}`}>
                <figcaption>{names[i]}</figcaption>
                <PhoneFrame screen={screen} v={v} s={s} set={set} />
              </figure>
            ))}
          </div>
        ) : (
          <div className="mpr-cols" data-screen={screen}>
            {VARIANTS[screen].map((v, i) => (
              <section key={v} className="mpr-col" data-testid={`col-${v}`} data-v={v}>
                <h2 className="mpr-col-head">{names[i]}</h2>
                <VariantBody screen={screen} v={v} s={s} set={set} phone={false} />
              </section>
            ))}
          </div>
        )}
        {screen === 0 ? (
          <section className="mpr-legend">
            <h3>{T.legendHead}</h3>
            <dl>
              {T.legend.map(([t, d]) => (
                <Fragment key={t}>
                  <dt>{t}</dt>
                  <dd>{d}</dd>
                </Fragment>
              ))}
            </dl>
          </section>
        ) : null}
      </StatusBellProvider>
    </MemoryRouter>
  );
}

// ---------- The review page ----------

function PhoneFrame({ screen, v, s, set }: { screen: number; v: V; s: Story; set: Set }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const last = useRef("");
  const ready = useRef(false);
  const post = () => {
    const msg = JSON.stringify(s);
    if (!ready.current || msg === last.current) return;
    last.current = msg;
    ref.current?.contentWindow?.postMessage({ type: "mpr-state", s, theme }, "*");
  };
  React.useEffect(post);
  React.useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.source !== ref.current?.contentWindow) return;
      if (e.data?.type === "mpr-ready") {
        ready.current = true;
        last.current = "";
        post();
      } else if (e.data?.type === "mpr-child") {
        last.current = JSON.stringify(e.data.s);
        set(() => ({ ...e.data.s, phone: true }));
      }
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  });
  return (
    <div className="mpr-phone">
      <iframe ref={ref} name={`mpr-phone:${screen}:${v}`} title={`${T.phone} ${v}`} srcDoc={SELF_HTML} />
    </div>
  );
}

const kept: { s?: Story } = {};

function App({ screen }: { screen: number }) {
  const [s, setS] = useState<Story>(() => kept.s ?? initialStory());
  kept.s = s;
  const [message, setMessage] = useState("");
  toastSink = setMessage;
  React.useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(""), 4000);
    return () => clearTimeout(t);
  }, [message]);
  // The undo window ends here, on the review page, whichever frame started
  // it: only then does the owner's conversation get its line.
  React.useEffect(() => {
    const timers = Object.entries(s.s3.pending).map(([v, p]) =>
      p
        ? setTimeout(
            () =>
              setS((x) => {
                const cur = x.s3.pending[v];
                if (!cur || cur.until !== p.until) return x;
                const line = p.kind === "decline" ? T.lineDeclined(first("ville")) : p.kind === "leave" ? T.lineLeft(first("ville")) : T.lineArchived;
                return { ...x, s3: { ...x.s3, pending: { ...x.s3.pending, [v]: null }, lines: { ...x.s3.lines, [v]: [...(x.s3.lines[v] ?? []), `${p.title}: ${line}`] } } };
              }),
            Math.max(0, p.until - Date.now()),
          )
        : 0,
    );
    return () => timers.forEach((t) => t && clearTimeout(t));
  }, [s.s3.pending]);
  const set: Set = (f) => setS(f);
  const relaunch = (value: string) => {
    const p = new URLSearchParams(location.search);
    p.set("theme", value);
    p.set("v", String(screen + 1));
    if (s.phone) p.set("phone", "1");
    location.search = p.toString();
  };
  const e2 = (f: (x: Story["s2"]) => Partial<Story["s2"]>) => setS((x) => ({ ...x, s2: { ...x.s2, ...f(x.s2) } }));
  return (
    <div className="ra-review" data-screen={screen}>
      <header className="ra-bar">
        <strong className="ra-title">{T.title}</strong>
        <p className="ra-intro">{T.intro}</p>
        <ol className="ra-lines" data-testid="direction-lines">
          {T.lines.map((l, i) => (
            <li key={l} data-current={i === screen || undefined}>
              <strong>{T.screens[i]}</strong> {l}
            </li>
          ))}
        </ol>
        <div className="ra-controls">
          <label>
            <input type="checkbox" data-testid="rq-phone" checked={s.phone} onChange={(e) => setS((x) => ({ ...x, phone: e.target.checked }))} /> {T.phone}
          </label>
          <label>
            {T.theme}{" "}
            <select data-testid="rq-theme" value={theme} onChange={(e) => relaunch(e.target.value)}>
              <option value="light">{T.themes.light}</option>
              <option value="dark">{T.themes.dark}</option>
            </select>
          </label>
          {screen === 1 ? (
            <span className="ra-events">
              <span>{T.events}</span>
              <button type="button" className="ra-event" data-testid="ev2-reinvite" disabled={s.s2.reinvite} onClick={() => e2((x) => ({ reinvite: true, renewA: x.opened.includes("talkoo") }))}>
                {T.ev2Reinvite}
              </button>
              <button type="button" className="ra-event" data-testid="ev2-pekka" disabled={s.s2.pekka} onClick={() => e2(() => ({ pekka: true }))}>
                {T.ev2Pekka}
              </button>
              <button type="button" className="ra-event" data-testid="ev2-open" disabled={s.s2.opened.includes("talkoo") && !s.s2.renewA} onClick={() => e2((x) => ({ opened: x.opened.includes("talkoo") ? x.opened : [...x.opened, "talkoo"], renewA: false }))}>
                {T.ev2Open}
              </button>
            </span>
          ) : null}
          {screen === 2 ? <span className="ra-hint">{T.hoverHint} · {T.longPress}</span> : null}
          <button type="button" className="ra-event" data-testid="rq-reset" onClick={() => setS((x) => ({ ...initialStory(), phone: x.phone }))}>
            {T.reset}
          </button>
        </div>
      </header>
      <div className="ra-stage">
        <Screen screen={screen} s={s} set={set} />
      </div>
      {message ? (
        <p className="ra-toast" role="status" data-testid="rq-toast">
          {message}
        </p>
      ) : null}
    </div>
  );
}

/** A phone frame's page: one variant at the frame's own width, its state
 * kept by the review page. */
function Embedded() {
  const [, screenS, v] = window.name.split(":");
  const screen = Number(screenS);
  const [s, setLocal] = useState<Story | null>(null);
  const [message, setMessage] = useState("");
  toastSink = setMessage;
  React.useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(""), 3000);
    return () => clearTimeout(t);
  }, [message]);
  React.useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.data?.type === "mpr-state") {
        document.documentElement.dataset.theme = e.data.theme;
        setLocal(e.data.s);
      }
    };
    window.addEventListener("message", on);
    window.parent.postMessage({ type: "mpr-ready" }, "*");
    return () => window.removeEventListener("message", on);
  }, []);
  if (!s) return null;
  const set: Set = (f) => {
    const n = f(s);
    setLocal(n);
    window.parent.postMessage({ type: "mpr-child", s: n }, "*");
  };
  return (
    <MemoryRouter>
      <StatusBellProvider items={[]}>
        <div className="mpr-embedded" data-screen={screen} data-v={v} data-testid={`col-${v}`}>
          <VariantBody screen={screen} v={v as V} s={s} set={set} phone />
        </div>
        {message ? (
          <p className="ra-toast" role="status">
            {message}
          </p>
        ) : null}
      </StatusBellProvider>
    </MemoryRouter>
  );
}

// ---------- Host stand-in: only what the production shell asks for ----------

const json = (value: unknown) => new Response(JSON.stringify(value), { headers: { "content-type": "application/json" } });
const realFetch = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const path = new URL(url, "http://prototype.test/").pathname;
  if (!path.startsWith("/api/")) return realFetch(input, init);
  if (path === "/api/v1/server") return json({ schema_version: 1, name: "Habitat", administrator: false, version: "0.0.0-proto" });
  return new Response("", { status: 404 });
};

document.documentElement.dataset.theme = theme;
document.documentElement.lang = "fi";
const root = createRoot(document.getElementById("root")!);
if (EMBED) {
  document.documentElement.dataset.embedded = "";
  root.render(<Embedded />);
} else {
  const stageSink = {
    set innerHTML(view: ReactNode) {
      flushSync(() => root.render(view === "" ? null : view));
    },
  };
  const variants = T.screens.map((_, screen) => () => <App key={screen} screen={screen} />);
  const picker = document.createElement("nav");
  picker.className = "proto-picker";
  picker.setAttribute("aria-label", "Prototype variants");
  picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
  const startAt = Math.max(0, Math.min(T.screens.length - 1, Number(params.get("v") ?? 1) - 1 || 0));
  T.screens.forEach((n, i) => {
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
}
