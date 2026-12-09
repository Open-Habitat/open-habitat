import React, { Fragment, type ReactNode, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

export const title = 'Moninpeli: keskustelut vasemmassa palkissa · kierros 1';
export const check = {
  ready: '.ra-bar',
  clicks: [
    ['[data-testid="rq-viewer-guest"]', '[data-testid="shared-with-you-item"][href="/c/talkoo"]'],
    ['[data-testid="rq-viewer-guest"]', '[data-testid="event-archive"]', '[data-testid="invite-row-kirje"]', '[data-testid="invite-join"]'],
    ['[data-testid="event-ville"]', '[data-testid="event-ask"]', '[data-testid="rq-viewer-guest"]', '[data-testid="event-reply"]'],
    ['[data-testid="rq-viewer-guest"]', '[data-testid="rq-many"]', '[data-testid="agent-item-inv-talkoo"] a'],
  ],
};
import { MemoryRouter, useNavigate } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../../design-system/styles.css";
import "../../../../web/src/app.css";
import { AccountShelf } from "../../../../web/src/components/Account";
import { AssistantMessage, Composer, ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { ControlButton, LinkRow } from "../../../../web/src/components/ControlElements";
import type { ComposerSources } from "../../../../web/src/components/composer/Composer";
import { Icon } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { ParticipantMessage, PersonAvatar, SharedCard, SharedViewer } from "../../../../web/src/components/Multiplayer";
import {
  AgentHeader,
  type AgentNavModel,
  AppShell,
  NowSections,
  WorkspaceNavRow,
  WorkspaceRail,
} from "../../../../web/src/components/Navigation";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { setPersonalLanguage, useText } from "../../../../web/src/i18n";
import { statusText } from "../../../../web/src/text/status";
import "../../../../web/src/components/components.css";
import { first, GUEST_ROWS, manyRows, manyWsOf, MANY_WS, NAMES, type Ord, OWNER_ROWS, T, type Viewer, type Who } from "./text";
import "./round.css";

// Multiplayer conversations in the left rail, round 1. The production rail
// (WorkspaceRail, NowSections, QuietSection, AgentNavItem, WorkspaceNavRow,
// AccountShelf) is rendered with synthetic rows on the page's own clock;
// only where invitations and joined multiplayer conversations sit, and the
// marks a multiplayer row carries, are the round's own:
// 0 Nykytila: production today. Jaettu kanssasi lists every share by its
//   owner's name with a Kutsu badge for invitations; joined ones stay
//   there; the owner's row has no mark; the rail's parts scroll apart.
// 1 Kutsulaatikko: Jaettu kanssasi holds only invitations (title, who
//   invited, when); a joined conversation is one row in the ordinary
//   sections, with the multiplayer glyph, people present and unread count.
// 2 Oma osio: one Moninpelit section on top holds invitations and every
//   multiplayer conversation, two lines each; ordinary sections hold none.
// 3 Kutsu vuorossa: no invitation list; an invitation is a row in Sinun
//   vuorosi, joined conversations as in 1.
// In 1–3 the whole rail scrolls as one area. A participant's turn is never
// the owner's waiting question: the participant sees Odottaa omistajaa in
// Käynnissä, and only a reply to their own message (a per-viewer fact the
// host does not have yet) makes it their turn. Every person, workspace and
// text is synthetic.
setPersonalLanguage("fi");

const params = new URLSearchParams(location.search);
const noop = () => {};
const REAL_NOW = Date.now();
const SELF_HTML = document.documentElement.outerHTML;
const EMBED = window.name === "mpr-phone";
const theme = initialTheme(["light", "dark"]) as "light" | "dark";
let toastSink: (m: string) => void = noop;
const SOURCES: ComposerSources = {
  commands: async () => ({ answered_by: "helper", commands: [] }),
  files: async () => ({ files: [{ path: "ohjelma.md" }], matched: 1, truncated: false }),
  workspaceName: T.ws.yhdistys,
};

// ---------- The story: synthetic host facts on the page's clock ----------

type Story = {
  viewer: Viewer;
  many: boolean;
  villeWrote: boolean;
  ask: boolean;
  reply: boolean;
  joined: string[];
  declined: string[];
  archived: boolean;
  openOwner: string;
  openGuest: string;
  unreadOwner: number;
  unreadGuest: number;
};
const viewerParam = params.get("viewer") === "guest" ? "guest" : "owner";
const initialStory = (): Story => ({
  viewer: viewerParam,
  many: params.get("many") === "1",
  villeWrote: false,
  ask: false,
  reply: false,
  joined: [],
  declined: [],
  archived: false,
  openOwner: "o-tapahtumat",
  openGuest: "g-reitti",
  unreadOwner: 0,
  unreadGuest: 2,
});
const openOf = (s: Story) => (s.viewer === "owner" ? s.openOwner : s.openGuest);

type Section = "yours" | "running" | "quiet";
/** A multiplayer conversation as the viewer's rail knows it. */
type Mp = {
  id: string;
  title: string;
  owner: Who;
  mine: boolean;
  state: "invited" | "joined";
  /** Minutes since the invitation, for invited rows. */
  invitedAgo?: number;
  section: Section;
  activity: AgentNavModel["activity"];
  attention?: string;
  question?: boolean;
  /** What the row says about the turn, in words. */
  turn: string;
  /** Other people in the conversation, with whether they are here now. */
  people: { who: Who; here: boolean; typing?: boolean }[];
  unread: number;
  unreadFrom: Who[];
  ago: number;
};

function mps(s: Story): Mp[] {
  const open = openOf(s);
  if (s.viewer === "owner") {
    return [
      {
        id: "kevat",
        title: T.kevat,
        owner: "aino",
        mine: true,
        state: "joined",
        section: s.ask ? "yours" : "running",
        activity: s.ask ? "waiting" : "working",
        attention: s.ask ? T.askedYou : undefined,
        question: s.ask,
        turn: s.ask ? T.l2Yours : T.l2Works,
        people: [
          { who: "ville", here: true, typing: s.villeWrote && !s.reply },
          { who: "maija", here: false },
        ],
        unread: open === "kevat" ? 0 : s.unreadOwner,
        unreadFrom: ["ville"],
        ago: 1,
      },
      {
        id: "kirje",
        title: T.kirje,
        owner: "aino",
        mine: true,
        state: "joined",
        section: "quiet",
        activity: "waiting",
        turn: T.l2Quiet,
        people: s.joined.includes("kirje") ? [{ who: "ville", here: true }] : [],
        unread: 0,
        unreadFrom: [],
        ago: 130,
      },
    ];
  }
  const kevat: Mp = {
    id: "kevat",
    title: T.kevat,
    owner: "aino",
    mine: false,
    state: "joined",
    section: s.reply ? "yours" : "running",
    activity: s.reply ? "waiting" : s.ask ? "waiting_background" : "working",
    attention: s.reply ? T.repliedYou : undefined,
    turn: s.reply ? T.l2Yours : s.ask ? T.l2Waits(first("aino")) : T.l2Works,
    people: [
      { who: "aino", here: true },
      { who: "maija", here: false },
    ],
    unread: open === "kevat" ? 0 : s.unreadGuest,
    unreadFrom: ["aino", "maija"],
    ago: 1,
  };
  const invites: Mp[] = [
    { id: "kirje", title: T.kirje, owner: "aino", invitedAgo: 125, ago: 125 },
    { id: "talkoo", title: T.talkoo, owner: "aino", invitedAgo: 1440, ago: 1440 },
    ...(s.archived ? [] : [{ id: "aukiolo", title: T.aukiolo, owner: "maija" as Who, invitedAgo: 4300, ago: 4300 }]),
  ]
    .filter((i) => !s.declined.includes(i.id))
    .map((i) => {
      const joined = s.joined.includes(i.id);
      return {
        ...i,
        mine: false,
        state: joined ? ("joined" as const) : ("invited" as const),
        section: joined ? ("quiet" as const) : ("yours" as const),
        activity: "waiting" as const,
        turn: joined ? T.l2Quiet : T.l2Invite(first(i.owner)),
        people: joined ? [{ who: i.owner, here: true }] : [],
        unread: 0,
        unreadFrom: [],
        ago: joined ? 0 : i.ago,
      };
    });
  return [kevat, ...invites];
}

const ago = (min: number) => (min < 60 ? `${min} min sitten` : min < 1440 ? `${Math.round(min / 60)} t sitten` : min < 2880 ? "eilen" : `${Math.round(min / 1440)} pv sitten`);
const hrefOf = (id: string) => `/c/${id}`;
const names = (who: Who[]) => who.map(first).join(", ");

function ordRows(s: Story): (Ord & { wsName: string })[] {
  const base = (s.viewer === "owner" ? OWNER_ROWS : GUEST_ROWS).map((r) => ({ ...r, wsName: T.ws[r[2]] }) as Ord & { wsName: string });
  if (!s.many) return base;
  return [...base, ...manyRows(s.viewer === "owner" ? "o" : "g").map((r, i) => ({ ...r, wsName: manyWsOf(i) }) as Ord & { wsName: string })];
}
function workspaceNames(s: Story) {
  const own = s.viewer === "owner" ? [T.ws.yhdistys, T.ws.kirjasto] : [T.ws.pyora, T.ws.kotisivu];
  return s.many ? [...own, ...MANY_WS] : own;
}

const ordModel = (r: Ord & { wsName: string }, open: string): AgentNavModel => ({
  agentId: r[0],
  href: hrefOf(r[0]),
  title: r[1],
  workspaceId: r.wsName,
  workspaceName: r.wsName,
  changedAt: REAL_NOW - r[4] * 60_000,
  activity: r[3] === "running" ? "working" : "waiting",
  attentionLabel: r[3] === "yours" ? "Uusi vastaus" : undefined,
  activityLabel: r[3] === "running" ? "Työskentelee" : "Odottaa",
  controlLabel: "",
  detail: `${r.wsName} · ${r[3] === "yours" ? "Uusi vastaus" : r[3] === "running" ? "Työskentelee" : "Odottaa"}`,
  selected: open === r[0],
});

/** A joined (or owned) multiplayer conversation as a production rail row.
 * `marked` false is production today: no glyph, no people, no count. */
const mpModel = (m: Mp, open: string, marked: boolean): AgentNavModel => {
  const here = m.people.filter((p) => p.here).map((p) => p.who);
  const typing = m.people.find((p) => p.typing);
  const said = [
    marked ? T.mpMark : null,
    m.mine ? null : T.ownerConv(m.owner),
    m.attention ?? (m.section === "running" && m.activity === "waiting_background" ? T.waitsOwner(first(m.owner)) : null),
    typing ? T.typing(first(typing.who)) : here.length ? T.here(names(here)) : null,
    m.unread ? T.unreadSaid(m.unread, names(m.unreadFrom)) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return {
    agentId: `mp-${m.id}`,
    href: hrefOf(m.id),
    title: m.title,
    workspaceId: m.mine ? T.ws.yhdistys : undefined,
    workspaceName: m.mine ? T.ws.yhdistys : T.ownerConv(m.owner),
    changedAt: REAL_NOW - m.ago * 60_000,
    activity: m.activity,
    attentionLabel: m.attention,
    question: m.question,
    activityLabel: m.activity === "working" ? "Työskentelee" : "Odottaa",
    controlLabel: "",
    detail: said,
    selected: open === m.id,
  };
};

/** An invitation as a Sinun vuorosi row (direction 3). */
const inviteModel = (m: Mp, open: string): AgentNavModel => ({
  agentId: `inv-${m.id}`,
  href: hrefOf(m.id),
  title: m.title,
  changedAt: REAL_NOW - (m.invitedAgo ?? 0) * 60_000,
  activity: "waiting",
  attentionLabel: T.inviteWord,
  activityLabel: T.inviteWord,
  controlLabel: "",
  detail: `${T.inviteWord} · ${T.invitedBy(NAMES[m.owner], ago(m.invitedAgo ?? 0))}`,
  selected: open === m.id,
});

// ---------- Round marks on production rows ----------

function MpGlyph() {
  return (
    <span className="mpr-glyph" title={T.mpGlyph}>
      <Icon name="users" aria-hidden="true" />
    </span>
  );
}
function Faces({ m }: { m: Mp }) {
  const here = m.people.filter((p) => p.here);
  if (!here.length) return null;
  return (
    <span className="mpr-faces" data-testid="row-people" aria-hidden="true">
      {here.slice(0, 2).map((p) => (
        <span key={p.who} className="mpr-face" data-typing={p.typing || undefined}>
          <PersonAvatar subject={p.who} name={NAMES[p.who]} presence="here" />
        </span>
      ))}
    </span>
  );
}
function Unread({ n }: { n: number }) {
  return n ? (
    <span className="mpr-unread" data-testid="row-unread" aria-hidden="true">
      {n}
    </span>
  ) : null;
}

type DecorItem = { key: string; pre?: ReactNode; end?: ReactNode };
/** Places the round's marks inside production rows' links, so the rows stay
 * the production AgentNavItem. A row that moves section remounts, and the
 * slots are found again after every render. */
function Decor({ root, items }: { root: React.RefObject<HTMLElement | null>; items: DecorItem[] }) {
  const [slots, setSlots] = useState<Record<string, { pre: HTMLElement; end: HTMLElement }>>({});
  const keys = items.map((i) => i.key).join(",");
  React.useEffect(() => {
    const wanted = keys ? keys.split(",") : [];
    const sync = () => {
      const next: Record<string, { pre: HTMLElement; end: HTMLElement }> = {};
      for (const key of wanted) {
        const link = root.current?.querySelector<HTMLElement>(`li[data-testid="agent-item-${key}"] a.ah-nav-link`);
        if (!link) continue;
        let pre = link.querySelector<HTMLElement>(":scope > .mpr-pre");
        if (!pre) {
          pre = document.createElement("span");
          pre.className = "mpr-pre";
          link.insertBefore(pre, link.querySelector(":scope > .ah-nav-label, :scope > .ah-nav-text"));
        }
        let end = link.querySelector<HTMLElement>(":scope > .mpr-end");
        if (!end) {
          end = document.createElement("span");
          end.className = "mpr-end";
          link.insertBefore(end, link.querySelector(":scope > time"));
        }
        next[key] = { pre, end };
      }
      setSlots((old) => {
        const same = Object.keys(old).length === Object.keys(next).length && Object.entries(next).every(([k, v]) => old[k]?.pre === v.pre && old[k]?.end === v.end);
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
  }, [root, keys]);
  return (
    <>
      {items.map((it) =>
        slots[it.key] ? (
          <Fragment key={it.key}>
            {it.pre ? createPortal(it.pre, slots[it.key].pre) : null}
            {it.end ? createPortal(it.end, slots[it.key].end) : null}
          </Fragment>
        ) : null,
      )}
    </>
  );
}

// ---------- The rail's own pieces per direction ----------

/** Production today's Jaettu kanssasi (SharedWithYouRail's markup). */
function SharedToday({ items, open }: { items: Mp[]; open: string }) {
  if (!items.length) return null;
  return (
    <nav className="ah-mp-rail" data-testid="shared-with-you" aria-label="Jaettu kanssasi">
      <h2>Jaettu kanssasi</h2>
      {items.map((s) => (
        <LinkRow key={s.id} href={hrefOf(s.id)} data-testid="shared-with-you-item" current={open === s.id} className="mpr-today-link">
          <PersonAvatar subject={`share:${s.id}`} name={NAMES[s.owner]} />
          <span>{NAMES[s.owner]}</span>
          {s.state === "invited" ? <span className="ah-mp-badge">Kutsu</span> : null}
        </LinkRow>
      ))}
    </nav>
  );
}

/** Direction 1: the invitation inbox, two lines a row. */
function InviteInbox({ items, open }: { items: Mp[]; open: string }) {
  const id = useId();
  if (!items.length) return null;
  return (
    <section className="ah-now mpr-inbox" data-testid="shared-with-you" aria-labelledby={id}>
      <h2 className="ah-rail-section-head" id={id}>
        Jaettu kanssasi <span className="ah-rail-count">{items.length}</span>
      </h2>
      <ul>
        {items.map((m) => (
          <li key={m.id} data-testid={`invite-row-${m.id}`}>
            <LinkRow href={hrefOf(m.id)} current={open === m.id} className="mpr-two" aria-label={`${T.inviteWord}: ${m.title}. ${T.invitedBy(NAMES[m.owner], ago(m.invitedAgo ?? 0))}`}>
              <span className="mpr-two-mark mpr-two-invite" aria-hidden="true">
                <Icon name="users" />
              </span>
              <span className="mpr-two-text">
                <span className="mpr-two-title">{m.title}</span>
                <span className="mpr-two-sub">{T.invitedBy(NAMES[m.owner], ago(m.invitedAgo ?? 0))}</span>
              </span>
              <span className="mpr-pill" aria-hidden="true">
                {T.inviteWord}
              </span>
            </LinkRow>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Direction 2: one Moninpelit section with every multiplayer conversation. */
function MpSection({ items, open }: { items: Mp[]; open: string }) {
  const id = useId();
  if (!items.length) return null;
  const order: Record<string, number> = { invited: 0 };
  const sorted = [...items].sort(
    (a, b) =>
      (order[a.state] ?? 1) - (order[b.state] ?? 1) ||
      ["yours", "running", "quiet"].indexOf(a.section) - ["yours", "running", "quiet"].indexOf(b.section) ||
      a.ago - b.ago,
  );
  return (
    <section className="ah-now mpr-mpsection" data-testid="rail-multiplayer" aria-labelledby={id}>
      <h2 className="ah-rail-section-head" id={id}>
        <Icon name="users" aria-hidden="true" /> {T.sectionMp} <span className="ah-rail-count">{items.length}</span>
      </h2>
      <ul>
        {sorted.map((m) => {
          const typing = m.people.find((p) => p.typing);
          const sub =
            m.state === "invited"
              ? T.invitedBy(NAMES[m.owner], ago(m.invitedAgo ?? 0))
              : [m.mine ? null : T.ownerConv(m.owner), typing ? T.typing(first(typing.who)) : m.turn].filter(Boolean).join(" · ");
          const tone = m.state === "invited" || m.section === "yours" ? "you" : m.section === "running" ? "work" : "quiet";
          return (
            <li key={m.id} data-testid={m.state === "invited" ? `invite-row-${m.id}` : `mp-row-${m.id}`} data-tone={tone}>
              <LinkRow href={hrefOf(m.id)} current={open === m.id} className="mpr-two" aria-label={`${m.title}. ${sub}${m.unread ? `. ${T.unreadSaid(m.unread, names(m.unreadFrom))}` : ""}`}>
                <span className={`mpr-two-mark mpr-tone-${tone}`} aria-hidden="true">
                  <Icon name="users" />
                </span>
                <span className="mpr-two-text">
                  <span className="mpr-two-title">{m.title}</span>
                  <span className="mpr-two-sub">{sub}</span>
                </span>
                <span className="mpr-two-end">
                  {m.state === "invited" ? (
                    <span className="mpr-pill" aria-hidden="true">
                      {T.inviteWord}
                    </span>
                  ) : (
                    <>
                      <Faces m={m} />
                      <Unread n={m.unread} />
                    </>
                  )}
                </span>
              </LinkRow>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ---------- The rail ----------

function Rail({ d, s, phone }: { d: number; s: Story; phone: boolean }) {
  const status = useText(statusText);
  const root = useRef<HTMLDivElement>(null);
  const open = openOf(s);
  const all = mps(s);
  const invites = all.filter((m) => m.state === "invited");
  const joined = all.filter((m) => m.state === "joined");
  const ords = ordRows(s).map((r) => ({ section: r[3], model: ordModel(r, open) }));
  const marked = d > 0;
  // Production today: a participant's joined conversations stay in Jaettu
  // kanssasi; the owner's own rows are ordinary rows without marks.
  const inSections = d === 0 ? joined.filter((m) => m.mine) : d === 2 ? [] : joined;
  const rows = [...inSections.map((m) => ({ section: m.section, model: mpModel(m, open, marked) })), ...ords];
  if (d === 3) for (const m of invites) rows.unshift({ section: "yours", model: inviteModel(m, open) });
  const by = (sec: Section) =>
    rows
      .filter((r) => r.section === sec)
      .map((r) => r.model)
      .sort((a, b) => (b.changedAt ?? 0) - (a.changedAt ?? 0));
  const shares = all.filter((m) => !m.mine);
  const decor: DecorItem[] =
    d === 0
      ? []
      : [
          ...inSections.map((m) => ({
            key: `mp-${m.id}`,
            pre: <MpGlyph />,
            end: (
              <>
                {m.section === "running" && m.activity === "waiting_background" ? <span className="mpr-inv-who mpr-waits">{T.rowWaits(first(m.owner))}</span> : null}
                <Faces m={m} />
                <Unread n={m.unread} />
              </>
            ),
          })),
          ...(d === 3
            ? invites.map((m) => ({
                key: `inv-${m.id}`,
                pre: <MpGlyph />,
                end: (
                  <span className="mpr-inv-end">
                    <span className="mpr-inv-who">{T.invitedShort(first(m.owner))}</span>
                  </span>
                ),
              }))
            : []),
        ];
  const wsList = workspaceNames(s);
  const quietChoice = { workspace: null, sort: "newest" as const };
  const top = d === 1 ? <InviteInbox items={invites} open={open} /> : d === 2 ? <MpSection items={all} open={open} /> : null;
  return (
    <div ref={root} className="mpr-rail-wrap" data-one-scroll={d > 0 || undefined}>
      <WorkspaceRail
        collapsed={false}
        phoneLayout={phone}
        serverLabel="Habitat"
        connectionLabel={status.connected}
        connectionTone="success"
        filterValue=""
        resultSummary={String(wsList.length)}
        listState="ready"
        adaptive={{
          places: [{ id: "home", testId: "home-link", label: "Etusivu", href: "/workspaces" }],
          search: { label: "Hae", keyHint: "/", onOpen: () => toastSink(T.notHere) },
          filter: wsList.length > 12,
        }}
        onToggle={noop}
        onFilter={noop}
        onRefresh={noop}
        sessionActions={<AccountShelf profile={{ name: NAMES[s.viewer === "owner" ? "aino" : "ville"], email: "", avatar_url: "" }} onSettings={noop} onLogout={noop} />}
        pages={d === 0 ? <SharedToday items={shares} open={open} /> : undefined}
        now={
          <>
            {top}
            <NowSections
              yours={by("yours")}
              running={by("running")}
              quiet={<QuietSection rows={by("quiet")} choice={quietChoice} />}
              workspaces={wsList.map((w) => ({ id: w, name: w }))}
            />
          </>
        }
      >
        {wsList.map((w) => (
          <WorkspaceNavRow key={w} name={w} href={`/workspaces/${w}`} />
        ))}
      </WorkspaceRail>
      <Decor root={root} items={decor} />
    </div>
  );
}

// ---------- The conversation area ----------

function MpMark() {
  return (
    <span className="mpr-mark" data-testid="mp-mark">
      <Icon name="users" aria-hidden="true" />
      <span>{T.mpMark}</span>
    </span>
  );
}

type Msg = { id: string; k: "other" | "me" | "agent" | "line"; who?: Who; text: string; at: string };

function kevatThread(s: Story): Msg[] {
  // The owner's words are the conversation's own user messages, in either
  // view; everyone else's are participant messages (own ones say Sinä).
  const m = (id: string, who: Who, text: string, at: string): Msg => ({ id, k: who === "aino" ? "me" : "other", who, text, at });
  return [
    m("a1", "aino", T.msgs.aino1, "13.40"),
    m("v1", "ville", T.msgs.ville1, "13.44"),
    { id: "g1", k: "agent", text: T.msgs.agent1, at: "13.45" },
    m("m1", "maija", T.msgs.maija1, "13.52"),
    ...(s.villeWrote ? [m("v2", "ville", T.msgs.villeNew, "14.02")] : []),
    ...(s.reply ? [{ id: "g2", k: "agent" as const, text: T.msgs.agentReply, at: "14.03" }] : []),
    ...(s.ask ? [{ id: "q1", k: "line" as const, text: s.viewer === "owner" ? T.ownerAsk : T.waitsOwner(first("aino")), at: "" }] : []),
  ];
}

function Thread({ items, guest }: { items: Msg[]; guest: boolean }) {
  return (
    <ConversationTimeline
      state="ready"
      historyMode="pagedAccessible"
      onJumpToLatest={noop}
      emptyLabel={null}
      items={items.map((i) => ({
        id: i.id,
        kind: i.k === "me" && !guest ? "user" : i.k === "agent" ? "assistant" : undefined,
        content:
          i.k === "other" && i.who ? (
            <ParticipantMessage fact={{ message_id: i.id, subject: i.who, display_name: NAMES[i.who], role: "participant", text: i.text }} at={i.at} />
          ) : i.k === "me" ? (
            <UserMessage sourceText={i.text} onCopy={noop} time={i.at}>
              <Markdown text={i.text} />
            </UserMessage>
          ) : i.k === "agent" ? (
            <AssistantMessage streamState="complete" time={i.at} onCopy={noop}>
              <Markdown text={i.text} />
            </AssistantMessage>
          ) : (
            <p className="ah-mp-line" role="note">
              <span className="ah-mp-line-mark" aria-hidden="true" />
              {i.text}
            </p>
          ),
      }))}
    />
  );
}

function Main({ s, set }: { s: Story; set: (f: (s: Story) => Story) => void }) {
  const open = openOf(s);
  const [draft, setDraft] = useState("");
  const mp = mps(s).find((m) => m.id === open);
  const ord = ordRows(s).find((r) => r[0] === open);
  if (mp?.state === "invited") {
    return (
      <ConversationFrame>
        <AgentHeader title={mp.title} workspaceLabel={T.ownerConv(mp.owner)} workspaceHref="/workspaces" activityLabel="" controlLabel="" detailsExpanded={false} onToggleDetails={noop} guideControl={<MpMark />} />
        <ConversationStream>
          <div className="mpr-invite-page">
            <SharedCard
              testId="invite-card"
              title={T.inviteTitle(NAMES[mp.owner])}
              subtitle={`${mp.title} · ${ago(mp.invitedAgo ?? 0)}`}
              actions={
                <>
                  <ControlButton size="row" variant="quiet" data-testid="invite-decline" onPress={() => set((x) => ({ ...x, declined: [...x.declined, mp.id], openGuest: "g-reitti" }))}>
                    {T.decline}
                  </ControlButton>
                  <ControlButton size="row" variant="primary" data-testid="invite-join" onPress={() => set((x) => ({ ...x, joined: [...x.joined, mp.id] }))}>
                    {T.join}
                  </ControlButton>
                </>
              }
            >
              <p>{T.inviteBody}</p>
            </SharedCard>
          </div>
        </ConversationStream>
      </ConversationFrame>
    );
  }
  const title = mp?.title ?? ord?.[1] ?? "";
  const items: Msg[] = mp
    ? mp.id === "kevat"
      ? kevatThread(s)
      : [{ id: "k1", k: "agent", text: "Jäsenkirjeen runko on tiedostossa `kirje.md`.", at: "12.10" }]
    : [{ id: "o1", k: "agent", text: T.msgs.ordinary, at: "13.30" }];
  const viewer = s.viewer === "guest" && mp && !mp.mine ? { subject: "ville", owner: NAMES[mp.owner], share: mp.id, agentId: mp.id, revision: "1" } : undefined;
  return (
    <SharedViewer.Provider value={viewer}>
      <ConversationFrame>
        <AgentHeader
          title={title}
          workspaceLabel={mp && !mp.mine ? T.ownerConv(mp.owner) : (ord?.wsName ?? T.ws.yhdistys)}
          workspaceHref="/workspaces"
          activityLabel=""
          controlLabel=""
          detailsExpanded={false}
          onToggleDetails={noop}
          settings={{ model: mp ? "claude-sonnet-5-5" : "gpt-5.5" }}
          guideControl={mp ? <MpMark /> : undefined}
        />
        <ConversationStream>
          <Thread items={items} guest={!!viewer} />
        </ConversationStream>
        <Composer
          value={draft}
          onChange={setDraft}
          activity="idle"
          selectedWorkingMode="steer"
          onModeChange={noop}
          onSendNow={() => toastSink(T.notHere)}
          onSteer={noop}
          onFollowUp={noop}
          sources={SOURCES}
          csrf="prototype"
          modelPicker={<ModelChip compact model={mp ? "claude-sonnet-5-5" : "gpt-5.5"} />}
        />
      </ConversationFrame>
    </SharedViewer.Provider>
  );
}

// ---------- The scene ----------

function usePhone() {
  const [phone, setPhone] = useState(() => window.matchMedia("(max-width: 800px)").matches);
  React.useEffect(() => {
    const q = window.matchMedia("(max-width: 800px)");
    const f = () => setPhone(q.matches);
    q.addEventListener("change", f);
    return () => q.removeEventListener("change", f);
  }, []);
  return phone;
}

function Scene({ d, s, set }: { d: number; s: Story; set: (f: (s: Story) => Story) => void }) {
  const phone = usePhone();
  const navigate = useNavigate();
  // On a phone the page opens on the drawer, since the rail is what the
  // round is about; a row closes it as production does.
  React.useEffect(() => {
    if (!window.matchMedia("(max-width: 800px)").matches) return;
    const f = requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-testid="navigation-open"]')?.click());
    return () => cancelAnimationFrame(f);
  }, []);
  const open = openOf(s);
  const mp = mps(s).find((m) => m.id === open);
  const title = mp?.title ?? ordRows(s).find((r) => r[0] === open)?.[1] ?? "";
  return (
    <div
      className="mpr-scene"
      data-direction={d}
      onClickCapture={(e) => {
        const a = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[href]");
        const href = a?.getAttribute("href") ?? "";
        if (href.startsWith("/c/")) {
          // The round opens the row itself, and moves the memory router so
          // the phone drawer closes as it does on a real navigation.
          e.preventDefault();
          e.stopPropagation();
          navigate(href);
          const id = href.slice(3);
          set((x) => {
            const n = x.viewer === "owner" ? { ...x, openOwner: id } : { ...x, openGuest: id };
            if (id === "kevat") return x.viewer === "owner" ? { ...n, unreadOwner: 0 } : { ...n, unreadGuest: 0 };
            return n;
          });
        } else if (a && a.closest(".ah-rail") && !href.startsWith("/c/")) {
          e.preventDefault();
          toastSink(T.notHere);
        }
      }}
    >
      <StatusBellProvider items={[]}>
        <AppShell
          mobileTitle={title}
          navigationBadge={
            ordRows(s).filter((r) => r[3] === "yours").length +
            mps(s).filter((m) => m.section === "yours" && (m.state === "joined" || d >= 2)).length
          }
          rail={<Rail d={d} s={s} phone={phone} />}
          main={<Main key={`${s.viewer}-${open}`} s={s} set={set} />}
        />
      </StatusBellProvider>
    </div>
  );
}

// ---------- The review page ----------

function bump(s: Story, id: "kevat", forViewer: Viewer, by: number): Partial<Story> {
  const isOpen = s.viewer === forViewer && openOf(s) === id;
  return forViewer === "owner" ? { unreadOwner: isOpen ? 0 : s.unreadOwner + by } : { unreadGuest: isOpen ? 0 : s.unreadGuest + by };
}

function PhoneFrame({ d, s, set }: { d: number; s: Story; set: (f: (s: Story) => Story) => void }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const last = useRef("");
  const ready = useRef(false);
  const post = () => {
    const msg = JSON.stringify({ d, s, theme });
    if (!ready.current || msg === last.current) return;
    last.current = msg;
    ref.current?.contentWindow?.postMessage({ type: "mpr-state", d, s, theme }, "*");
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
        last.current = JSON.stringify({ d, s: e.data.s, theme });
        set(() => e.data.s);
      }
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  });
  return (
    <div className="mpr-phone" data-testid="phone-frame">
      <iframe ref={ref} name="mpr-phone" title={T.phone} srcDoc={SELF_HTML} />
    </div>
  );
}

/** The story and the phone view outlive a switch of direction, so the
 * directions compare in the same state. */
const kept: { s?: Story; phone: boolean } = { phone: params.get("phone") === "1" };

function App({ direction }: { direction: number }) {
  const [s, setS] = useState<Story>(() => kept.s ?? initialStory());
  const [run, setRun] = useState(0);
  const [phoneView, setPhoneView] = useState(kept.phone);
  kept.s = s;
  kept.phone = phoneView;
  const [message, setMessage] = useState("");
  const bar = useRef<HTMLElement>(null);
  toastSink = setMessage;
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const upd = () => document.documentElement.style.setProperty("--review-h", `${el.getBoundingClientRect().height}px`);
    upd();
    const o = new ResizeObserver(upd);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  React.useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(""), 4000);
    return () => clearTimeout(t);
  }, [message]);
  const set = (f: (s: Story) => Story) => setS(f);
  const relaunch = (value: string) => {
    const p = new URLSearchParams(location.search);
    p.set("theme", value);
    p.set("v", String(direction + 1));
    p.set("viewer", s.viewer);
    location.search = p.toString();
  };
  const ev = (f: (s: Story) => Partial<Story>) => setS((x) => ({ ...x, ...f(x) }));
  return (
    <div className="ra-review" data-direction={direction} data-viewer={s.viewer}>
      <header className="ra-bar" ref={bar}>
        <strong className="ra-title">{T.title}</strong>
        <p className="ra-intro" data-testid="rq-intro">
          {T.intro}
        </p>
        <ol className="ra-lines" data-testid="direction-lines">
          {T.lines.map((l, i) => (
            <li key={l} data-current={i === direction || undefined}>
              <strong>{T.directions[i]}</strong> {l}
            </li>
          ))}
        </ol>
        <div className="ra-controls">
          <span className="ra-views" role="group" aria-label={T.viewer}>
            {(["owner", "guest"] as Viewer[]).map((v) => (
              <button key={v} type="button" data-testid={`rq-viewer-${v}`} aria-pressed={s.viewer === v} onClick={() => setS((x) => ({ ...x, viewer: v }))}>
                {T.viewers[v]}
              </button>
            ))}
          </span>
          <label>
            <input type="checkbox" data-testid="rq-many" checked={s.many} onChange={(e) => setS((x) => ({ ...x, many: e.target.checked }))} /> {T.many}
          </label>
          <label className="ra-phone-toggle">
            <input type="checkbox" data-testid="rq-phone" checked={phoneView} onChange={(e) => setPhoneView(e.target.checked)} /> {T.phone}
          </label>
          <label>
            {T.theme}{" "}
            <select data-testid="rq-theme" value={theme} onChange={(e) => relaunch(e.target.value)}>
              <option value="light">{T.themes.light}</option>
              <option value="dark">{T.themes.dark}</option>
            </select>
          </label>
          <span className="ra-events">
            <span>{T.events}</span>
            <button type="button" className="ra-event" data-testid="event-ville" disabled={s.villeWrote} onClick={() => ev((x) => ({ villeWrote: true, ...bump(x, "kevat", "owner", 1) }))}>
              {T.evVilleWrites}
            </button>
            <button type="button" className="ra-event" data-testid="event-ask" disabled={s.ask} onClick={() => ev(() => ({ ask: true }))}>
              {T.evAsk}
            </button>
            <button
              type="button"
              className="ra-event"
              data-testid="event-reply"
              disabled={s.reply}
              onClick={() => ev((x) => ({ reply: true, ask: false, villeWrote: true, ...(x.villeWrote ? {} : bump(x, "kevat", "owner", 1)) }))}
            >
              {T.evReply}
            </button>
            <button type="button" className="ra-event" data-testid="event-join" disabled={s.joined.includes("kirje") || s.declined.includes("kirje")} onClick={() => ev((x) => ({ joined: [...x.joined, "kirje"] }))}>
              {T.evJoin}
            </button>
            <button
              type="button"
              className="ra-event"
              data-testid="event-archive"
              disabled={s.archived}
              onClick={() => ev((x) => ({ archived: true, ...(x.openGuest === "aukiolo" ? { openGuest: "g-reitti" } : {}) }))}
            >
              {T.evArchive}
            </button>
            <button
              type="button"
              className="ra-event"
              data-testid="rq-reset"
              onClick={() => {
                setS((x) => ({ ...initialStory(), viewer: x.viewer, many: x.many }));
                setRun((r) => r + 1);
              }}
            >
              {T.reset}
            </button>
          </span>
        </div>
      </header>
      <div className="ra-stage" data-phone-view={phoneView || undefined}>
        {phoneView ? (
          <PhoneFrame d={direction} s={s} set={set} />
        ) : (
          <MemoryRouter key={run} initialEntries={["/c/start"]}>
            <Scene d={direction} s={s} set={set} />
          </MemoryRouter>
        )}
      </div>
      {message ? (
        <p className="ra-toast" role="status" data-testid="rq-toast">
          {message}
        </p>
      ) : null}
    </div>
  );
}

/** The phone frame's page: the same scene at the frame's own width, its
 * state kept by the review page. */
function Embedded() {
  const [state, setState] = useState<{ d: number; s: Story } | null>(null);
  React.useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.data?.type === "mpr-state") {
        document.documentElement.dataset.theme = e.data.theme;
        setState({ d: e.data.d, s: e.data.s });
      }
    };
    window.addEventListener("message", on);
    window.parent.postMessage({ type: "mpr-ready" }, "*");
    return () => window.removeEventListener("message", on);
  }, []);
  if (!state) return null;
  const set = (f: (s: Story) => Story) => {
    const s = f(state.s);
    setState({ d: state.d, s });
    window.parent.postMessage({ type: "mpr-child", s }, "*");
  };
  return (
    <div className="mpr-embedded">
      <MemoryRouter initialEntries={["/c/start"]}>
        <Scene d={state.d} s={state.s} set={set} />
      </MemoryRouter>
    </div>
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
  const variants = T.directions.map((_, direction) => () => <App key={direction} direction={direction} />);
  const picker = document.createElement("nav");
  picker.className = "proto-picker";
  picker.setAttribute("aria-label", "Prototype variants");
  picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
  const startAt = Math.max(0, Math.min(T.directions.length - 1, Number(params.get("v") ?? 1) - 1 || 0));
  T.directions.forEach((n, i) => {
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
