import React, { Fragment, type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

export const title = 'Moninpeli: läsnäolo ja ilmoitukset';
export const check = {
  ready: '.ra-review[data-frames-ready]',
  clicks: [
    ['[data-testid="st-1"]', '[data-testid="st-2"]', '[data-testid="st-3"]', '[data-testid="st-5"]', '[data-testid="st-4"]'],
    ['[data-testid="st-1"]', '[data-testid="st-2"]', '[data-testid="st-3"]', '[data-testid="st-5"]', '[data-testid="st-4"]'],
    ['[data-testid="st-1"]', '[data-testid="st-2"]', '[data-testid="st-3"]', '[data-testid="st-5"]', '[data-testid="st-4"]'],
  ],
};
import { Dialog as AriaDialog, DialogTrigger, Heading, Popover } from "react-aria-components";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../../design-system/styles.css";
import "../../../../web/src/app.css";
import { AccountShelf } from "../../../../web/src/components/Account";
import { AssistantMessage, Composer, ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import {
  ConversationLine,
  type ConversationLineFact,
  ParticipantMessage,
  PersonAvatar,
  SharedViewer,
} from "../../../../web/src/components/Multiplayer";
import { AgentHeader, type AgentNavModel, AppShell, NowSections, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { Button } from "../../../../web/src/components/Primitives";
import { ToastRegion } from "../../../../web/src/components/Status";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { liveText, setPersonalLanguage, useText } from "../../../../web/src/i18n";
import { multiplayerText } from "../../../../web/src/text/multiplayer";
import { statusText } from "../../../../web/src/text/status";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/ChoiceMenu.css";
import { first, NAMES, type Step, T, type Who } from "./text";
import "./round.css";

// Multiplayer, step 8, round 1: presence and notifications (issue
// proto-multiplayer-views). Who is in the conversation now beyond the chip's
// green dot, and how a person learns what happened while away: an invitation,
// a new message from another person, the owner's decision on a participant's
// pending request, the agent asking the owner.
//
// Common to every direction (settled earlier, shown as they are): the rail
// marks of rail round 2 (glyph and count; an unopened invitation a bold row
// in Sinun vuorosi), the attention sound once when a conversation moves to
// Sinun vuorosi, the phone menu button's count, the people chip Merkki and its
// menu (now with presence and last-seen times), the docked pending request
// (Kentässä). The axis is where the news and the presence reach the person:
// 1 Palkissa: nowhere else; the rail waits, presence is in the menu and the
//   writer's name beside the chip.
// 2 Keskustelussa: in the conversation in view: read-up-to faces and a typing
//   bubble in the thread, news from elsewhere as a chip in the chip row,
//   "Uutta, kun olit poissa" on return.
// 3 Ilmoituksena: Habitat's toast wherever the person is and a system
//   notification while Habitat is in the background; presence on the header's
//   status line.
// Each view is a production layout at a real width in a srcdoc iframe; the
// story lives on the review page and is posted to every frame. Every person
// and text is synthetic.
setPersonalLanguage("fi");

const SELF_JS = (document.currentScript as HTMLScriptElement | null)?.textContent ?? "";
const noop = () => {};
const REAL_NOW = Date.now();
const mpt = liveText(multiplayerText);

type Dir = 1 | 2 | 3;
type Side = "owner" | "guest";
type Typed = { id: string; who: Who; text: string; time: string };
type Story = { step: Step; typed: Typed[]; declined?: boolean };
type Cfg = { who: Side; dir: Dir; device: "desk" | "phone"; theme: "light" | "dark"; story: Story; openMenu?: boolean };
const FRAME: Cfg | null = window.name.startsWith("mpf:") ? (JSON.parse(window.name.slice(4)) as Cfg) : null;
const START: Story = { step: 4, typed: [] };

const act = (patch: Partial<Story>) => parent.postMessage({ mpf: "act", patch }, "*");
const me = (side: Side): Who => (side === "guest" ? "ville" : "aino");

// ---------- Presence per moment ----------

type Presence = { state: "here" | "typing" | "invited" | "away"; seen?: string };
function presenceOf(step: Step): Record<Who, Presence> {
  switch (step) {
    case 1:
      return { aino: { state: "here" }, ville: { state: "invited" }, eero: { state: "invited" } };
    case 2:
      return { aino: { state: "here" }, ville: { state: "here" }, eero: { state: "typing" } };
    case 3:
      return { aino: { state: "away", seen: "14.02" }, ville: { state: "here" }, eero: { state: "here" } };
    case 4:
      return { aino: { state: "here" }, ville: { state: "away", seen: "14.06" }, eero: { state: "typing" } };
    default:
      return { aino: { state: "here" }, ville: { state: "here" }, eero: { state: "away", seen: "14.14" } };
  }
}
const isHere = (p: Presence) => p.state === "here" || p.state === "typing";

/** Where a person is at this moment unless they opened the conversation in
 * their frame: Ville is in his own conversation when invited and while away;
 * Aino is in her other conversation when the agent asks her. */
function awayFromMp(side: Side, step: Step) {
  return side === "guest" ? step === 1 || step === 4 : step === 3;
}

// ---------- The multiplayer thread ----------

type Item =
  | { k: "line"; id: string; text: string }
  | { k: "fact"; id: string; fact: ConversationLineFact }
  | { k: "msg"; id: string; who: Who; text: string; time: string }
  | { k: "agent"; id: string; text: string; time: string }
  | { k: "since"; id: string; n: number }
  | { k: "typing"; id: string; who: Who };

const membership = (id: string, who: Who): Item => ({
  k: "fact",
  id,
  fact: { line_id: id, kind: "membership", event: "joined", subject: who, display_name: NAMES[who] },
});

function mpItems(s: Story, side: Side, dir: Dir): Item[] {
  const items: Item[] = [
    { k: "line", id: "l0", text: T.lineStarted },
    { k: "msg", id: "m1", who: "aino", text: T.m1, time: "13.40" },
    { k: "agent", id: "r1", text: T.r1, time: "13.40" },
  ];
  if (s.step >= 2) {
    items.push(membership("j1", "ville"), membership("j2", "eero"));
    items.push({ k: "msg", id: "v1", who: "ville", text: T.v1, time: "13.51" });
  }
  if (s.step >= 3) {
    items.push({ k: "msg", id: "e1", who: "eero", text: T.e1, time: "13.53" });
    items.push({ k: "msg", id: "v2", who: "ville", text: T.v2, time: "14.04" });
    items.push({ k: "agent", id: "rstop", text: T.rStop, time: "14.04" });
  }
  if (s.step >= 4) {
    // Direction 2: Ville left after asking; on return the thread opens at
    // what came after he was last here.
    if (dir === 2 && side === "guest" && s.step === 5) items.push({ k: "since", id: "since", n: 3 });
    const decline = !!s.declined;
    const line = side === "guest" ? (decline ? mpt.lines.declined(first("ville")) : T.lineAllowed(first("aino"))) : decline ? T.lineDeclinedOwner(first("ville")) : T.lineAllowedOwner(first("ville"));
    items.push({ k: "line", id: "dec", text: line });
    if (!decline) items.push({ k: "agent", id: "r4", text: T.r4, time: "14.09" });
    items.push({ k: "msg", id: "e2", who: "eero", text: T.e2, time: "14.11" });
  }
  for (const t of s.typed) items.push({ k: "msg", id: t.id, who: t.who, text: t.text, time: t.time });
  // Direction 2 shows who writes as a bubble at the end of the thread.
  if (dir === 2) {
    const pres = presenceOf(s.step);
    for (const w of ["aino", "ville", "eero"] as Who[]) if (w !== me(side) && pres[w].state === "typing") items.push({ k: "typing", id: `t-${w}`, who: w });
  }
  return items;
}

/** Direction 2: the newest item each other person has read. Ville stopped
 * reading when he left after asking; Aino before Ville's request. */
function seenAt(s: Story, items: Item[]): Record<string, Who[]> {
  const real = items.filter((i) => i.k === "msg" || i.k === "agent" || i.k === "line");
  const latest = real[real.length - 1]?.id ?? "";
  const at: Partial<Record<Who, string>> = {};
  const pres = presenceOf(s.step);
  for (const w of ["aino", "ville", "eero"] as Who[]) {
    if (pres[w].state === "invited") continue;
    at[w] = latest;
  }
  if (s.step === 3) at.aino = "e1";
  if (s.step === 4) at.ville = "rstop";
  if (s.step === 5) at.eero = "e2";
  const out: Record<string, Who[]> = {};
  for (const [w, id] of Object.entries(at) as [Who, string][]) (out[id] ??= []).push(w);
  return out;
}

// ---------- Shared pieces ----------

function Line({ children }: { children: ReactNode }) {
  return (
    <p className="ah-mp-line" role="note" data-testid="habitat-line">
      <span className="ah-mp-line-mark" aria-hidden="true" />
      {children}
    </p>
  );
}

function MpMark() {
  return (
    <span className="mpi-mark" data-testid="mp-mark">
      <Icon name="users" aria-hidden="true" />
      <span className="mpi-mark-text">{T.mpMark}</span>
    </span>
  );
}

function SeenFaces({ who, viewer }: { who: Who[]; viewer: Who }) {
  const others = who.filter((w) => w !== viewer);
  if (!others.length) return null;
  const names = others.map(first).join(", ");
  return (
    <div className="mpn-seen" data-testid="seen-faces" title={T.seenBy(names)}>
      <span className="ah-visually-hidden">{T.seenBy(names)}</span>
      {others.map((w) => (
        <PersonAvatar key={w} subject={w} name={NAMES[w]} />
      ))}
    </div>
  );
}

function TypingBubble({ who }: { who: Who }) {
  return (
    <div className="mpn-typing" data-testid="typing-bubble" role="status">
      <PersonAvatar subject={who} name={NAMES[who]} presence="here" />
      <span>
        <strong>{first(who)}</strong> {T.typingBubble}
      </span>
      <span className="mpn-dots" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
    </div>
  );
}

/** The docked pending request (participant view round 2, Kentässä). */
function StopDock({ side, step }: { side: Side; step: Step }) {
  const t = useText(multiplayerText);
  const owner = side === "owner";
  const pres = presenceOf(step);
  const actions = owner ? (
    <>
      <Button data-testid="waiting-allow-all" size="row" label={t.allowAll} onPress={() => act({ step: 4, declined: false })} />
      <Button data-testid="waiting-approve-each" size="row" variant="secondary" label={t.approveEach} onPress={() => act({ step: 4, declined: false })} />
      <Button data-testid="waiting-decline" size="row" variant="quiet" label={t.decline} onPress={() => act({ step: 4, declined: true })} />
    </>
  ) : (
    <Button data-testid="withdraw" size="row" variant="secondary" label={T.withdraw} onPress={noop} />
  );
  const title = owner ? t.waitingTitle : T.guestTitle;
  const ownerAway = !isHere(pres.aino) && pres.aino.seen ? ` ${T.guestOwnerAway(first("aino"), pres.aino.seen)}` : "";
  return (
    <section className="mps-dock" data-who={side} data-testid="stop-state" aria-label={title} role="region">
      <Icon name="clock" className="mps-dock-ic" aria-hidden="true" />
      <div className="mps-dock-text">
        <strong>{title}</strong>
        <span>{owner ? `${t.requester(first("ville"))} · ${T.ownerLeadShort}` : `${T.ownerOf(first("aino"))} · ${T.guestLeadShort}${ownerAway}`}</span>
      </div>
      <div className="mps-dock-actions">{actions}</div>
    </section>
  );
}

// ---------- The people chip and its menu, with presence ----------

function presenceWords(p: Presence) {
  return p.state === "here" ? T.states.here : p.state === "typing" ? T.states.typing : p.state === "invited" ? T.states.invited : T.states.seen(p.seen ?? "");
}

function Menu({ cfg, step }: { cfg: Cfg; step: Step }) {
  const guest = cfg.who === "guest";
  const pres = presenceOf(step);
  const order: Who[] = ["aino", "ville", "eero"];
  return (
    <div className="mpi-menu" data-testid="people-menu">
      <Heading slot="title" className="mpi-menu-title">
        {T.menuTitle}
      </Heading>
      <ul className="mpi-people">
        {order.map((w) => {
          const p = pres[w];
          const role = w === "aino" ? T.roleOwner : T.roleParticipant;
          return (
            <li key={w} className="mpi-person" data-testid={`person-${w}`} data-state={p.state}>
              <PersonAvatar subject={w} name={NAMES[w]} presence={isHere(p) ? "here" : p.state === "invited" ? "invited" : undefined} />
              <span className="mpi-person-text">
                <strong>{w === me(cfg.who) ? `${NAMES[w]} (${T.you})` : NAMES[w]}</strong>
                <span>
                  {role} · <span data-presence-word={p.state}>{w === me(cfg.who) ? T.states.here : presenceWords(p)}</span>
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mpi-help">{T.presenceHelp}</p>
      <section className="mpi-settings" aria-label={T.settingsTitle}>
        {guest ? null : <p className="mpi-sub">{T.settingsTitle}</p>}
        <dl>
          <div>
            <dt>{T.modelLabel}</dt>
            <dd>
              <span className="mpi-model">
                <span className="mpi-model-name">{T.model}</span>
                <span className="mpi-tag">{T.modelServer}</span>
              </span>
              <span className="mpi-help">{guest ? T.guestModel : T.ownerModelNote}</span>
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}

function People({ cfg, step }: { cfg: Cfg; step: Step }) {
  // Direction 1's presence lives in the menu, so its default view opens it.
  const [open, setOpen] = useState(!!cfg.openMenu && step === START.step);
  const pres = presenceOf(step);
  const all = Object.keys(pres) as Who[];
  const here = all.filter((w) => w === me(cfg.who) || isHere(pres[w])).length;
  const othersHere = all.some((w) => w !== me(cfg.who) && isHere(pres[w]));
  const label = T.peopleLabel(all.length, here);
  return (
    <DialogTrigger isOpen={open} onOpenChange={setOpen}>
      <ControlButton size="inline" variant="quiet" presentation="pill" className="ah-bg-badge mpc-chip" data-testid="people-open" aria-label={label} title={label}>
        <Icon name="users" className="ah-bg-kind-ic" />
        <span className="ah-bg-n mpc-n">
          {othersHere ? <span className="mpc-dot" aria-hidden="true" /> : null}
          {all.length}
        </span>
      </ControlButton>
      <Popover placement={cfg.device === "phone" ? "top" : "top end"} offset={8} className="ah-popover mpi-popover" isNonModal shouldFlip={false}>
        <AriaDialog aria-label={T.menuTitle} className="mpi-dialog-root">
          <Menu cfg={cfg} step={step} />
        </AriaDialog>
      </Popover>
    </DialogTrigger>
  );
}

// ---------- News from elsewhere ----------

type News = { kind: "invite" | "decision" | "ask"; title: string; what: string; sound: string; unread: number };
/** What the person in this frame has to learn about the multiplayer
 * conversation while they are elsewhere. */
function newsFor(side: Side, s: Story): News | null {
  if (side === "guest" && s.step === 1) return { kind: "invite", title: T.mpTitle, what: T.chipInvite(first("aino")), sound: T.why.invite, unread: 0 };
  if (side === "guest" && s.step === 4)
    return s.declined
      ? { kind: "decision", title: T.mpTitle, what: mpt.lines.declined(first("ville")), sound: T.why.decision, unread: 1 }
      : { kind: "decision", title: T.mpTitle, what: T.chipDecided(first("aino"), 1), sound: T.why.decision, unread: 1 };
  if (side === "owner" && s.step === 3) return { kind: "ask", title: T.mpTitle, what: T.chipAsk, sound: T.why.ask, unread: 2 };
  return null;
}

/** Direction 2: the news as a chip in the chip row of the conversation in view. */
function NewsChip({ news, open }: { news: News; open: () => void }) {
  return (
    <ControlButton size="inline" variant="quiet" presentation="pill" className="ah-bg-badge mpn-chip" data-kind={news.kind} data-testid="news-chip" aria-label={T.chipOpen(news.title, news.what)} onPress={open}>
      <Icon name={news.kind === "invite" ? "mail" : "users"} className="ah-bg-kind-ic" />
      <span className="mpn-chip-title">{news.title}</span>
      <span className="mpn-chip-what">{news.what}</span>
    </ControlButton>
  );
}

/** Direction 3: Habitat's toast, wherever the person is. */
function NewsToast({ side, s, open, close }: { side: Side; s: Story; open: () => void; close: () => void }) {
  const [head, body] =
    side === "guest" && s.step === 1
      ? [T.toastInviteTitle(first("aino")), T.toastInviteBody(T.mpTitle)]
      : side === "guest"
        ? s.declined
          ? [mpt.lines.declined(first("ville")), T.toastDecisionBody(T.mpTitle, first("eero"))]
          : [T.toastDecisionTitle(first("aino")), T.toastDecisionBody(T.mpTitle, first("eero"))]
        : [T.toastAskTitle(first("ville")), T.toastAskBody(T.mpTitle)];
  return (
    <div className="mpn-toast" data-testid="news-toast">
      <span className="mpn-toast-ic" aria-hidden="true">
        <Icon name={side === "guest" && s.step === 1 ? "mail" : "users"} />
      </span>
      <div className="mpn-toast-text">
        <strong>{head}</strong>
        <span>{body}</span>
      </div>
      <div className="mpn-toast-actions">
        <Button data-testid="toast-open" size="row" label={T.toastOpen} onPress={open} />
        <ControlButton size="row" variant="quiet" presentation="icon" aria-label={T.toastClose} data-testid="toast-close" onPress={close}>
          <Icon name="cross" />
        </ControlButton>
      </div>
    </div>
  );
}

// ---------- Rail ----------

type Mark = { kind: "invite" | "joined" | "own"; unread?: number; fresh?: boolean };
type RailRow = { model: AgentNavModel; section: "yours" | "running"; mark?: Mark };

function railRows(side: Side, s: Story, where: "mp" | "elsewhere"): RailRow[] {
  const step = s.step;
  const inMp = where === "mp";
  const at = (min: number) => REAL_NOW - min * 60_000;
  const base = { controlLabel: "", activityLabel: "Odottaa", activity: "waiting" as const };
  if (side === "guest") {
    const own: RailRow = {
      section: "running",
      model: { ...base, agentId: "v-lomake", href: "/c/v-lomake", title: T.villeTitle, workspaceId: T.villeWs, workspaceName: T.villeWs, changedAt: at(1), selected: !inMp, detail: `${T.villeWs} · Odottaa` },
    };
    const own2: RailRow = {
      section: "running",
      model: { ...base, agentId: "v-kuvat", href: "/c/v-kuvat", title: T.villeTitle2, workspaceId: T.villeWs, workspaceName: T.villeWs, changedAt: at(50), detail: `${T.villeWs} · Odottaa` },
    };
    const ws = T.ownerConv("aino");
    const mp: RailRow =
      step === 1 && !inMp
        ? {
            section: "yours",
            mark: { kind: "invite", fresh: true },
            model: { ...base, agentId: "mp-kevat", href: "/c/mp-kevat", title: T.mpTitle, changedAt: at(0), attentionLabel: T.railInvite, detail: T.railInvited(first("aino")), selected: false },
          }
        : step === 4 && !inMp
          ? {
              section: "yours",
              mark: { kind: "joined", unread: 1 },
              model: {
                ...base,
                agentId: "mp-kevat",
                href: "/c/mp-kevat",
                title: T.mpTitle,
                changedAt: at(0),
                attentionLabel: T.railDecided(first("aino")),
                detail: `${T.ownerOf(first("aino"))} · ${T.railDecided(first("aino"))} · ${T.railUnread(1, first("eero"))}`,
                selected: false,
              },
            }
          : {
              section: "running",
              mark: { kind: "joined" },
              model: {
                ...base,
                agentId: "mp-kevat",
                href: "/c/mp-kevat",
                title: T.mpTitle,
                workspaceId: ws,
                workspaceName: ws,
                changedAt: at(0),
                activity: step === 3 ? "waiting_background" : "waiting",
                activityLabel: step === 3 ? T.waitingGuest : "Odottaa",
                detail: `${T.ownerOf(first("aino"))} · ${step === 3 ? T.waitingGuest : "Odottaa"}`,
                selected: inMp,
              },
            };
    return [mp, own, own2];
  }
  const other: RailRow = {
    section: "running",
    model: { ...base, agentId: "a-rek", href: "/c/a-rek", title: T.ainoTitle, workspaceId: T.ainoWs, workspaceName: T.ainoWs, changedAt: at(3), selected: !inMp, detail: `${T.ainoWs} · Odottaa` },
  };
  const mp: RailRow =
    step === 3 && !inMp
      ? {
          section: "yours",
          mark: { kind: "own", unread: 2 },
          model: {
            ...base,
            agentId: "mp-kevat",
            href: "/c/mp-kevat",
            title: T.mpTitle,
            changedAt: at(0),
            attentionLabel: T.railAsk,
            question: true,
            detail: `${T.mpWorkspace} · ${T.railAskSaid(first("ville"))}`,
            selected: false,
          },
        }
      : {
          section: "running",
          mark: { kind: "own" },
          model: {
            ...base,
            agentId: "mp-kevat",
            href: "/c/mp-kevat",
            title: T.mpTitle,
            workspaceId: T.mpWorkspace,
            workspaceName: T.mpWorkspace,
            changedAt: at(0),
            activity: step === 3 ? "waiting_background" : "waiting",
            activityLabel: step === 3 ? T.waitingOwner : "Odottaa",
            attentionLabel: step === 3 ? T.waitingOwner : undefined,
            detail: `${T.mpWorkspace} · ${step === 3 ? T.waitingOwner : "Odottaa"}`,
            selected: inMp,
          },
        };
  return [mp, other];
}

function Glyph({ mark }: { mark: Mark }) {
  return (
    <span className="mpr-g" data-kind={mark.kind} data-new={mark.fresh || undefined} aria-hidden="true">
      <Icon name={mark.kind === "invite" ? "mail" : "users"} />
    </span>
  );
}

type DecorItem = { key: string; pre?: ReactNode; end?: ReactNode; attrs?: Record<string, string> };

/** Places the round's marks inside production rows (rail round 2), so the
 * rows stay production AgentNavItems. Slots are found again after renders. */
function Decor({ root, items }: { root: React.RefObject<HTMLElement | null>; items: DecorItem[] }) {
  type Slots = { pre: HTMLElement; end: HTMLElement };
  const [slots, setSlots] = useState<Record<string, Slots>>({});
  const sig = JSON.stringify(items.map((i) => [i.key, i.attrs ?? {}]));
  useEffect(() => {
    const wanted: { key: string; attrs: Record<string, string> }[] = JSON.parse(sig).map(([key, attrs]: [string, Record<string, string>]) => ({ key, attrs }));
    const make = (parent: Element, cls: string, before: Element | null) => {
      let el = parent.querySelector<HTMLElement>(`:scope > .${cls}`);
      if (!el) {
        el = document.createElement("span");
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
        if (!li || !link) continue;
        for (const [k, val] of Object.entries(w.attrs)) if (li.dataset[k] !== val) li.dataset[k] = val;
        li.dataset.mpr = "";
        const pre = make(link, "mpr-pre", link.querySelector(":scope > .ah-nav-label, :scope > .ah-nav-text"));
        const end = make(link, "mpr-end", link.querySelector(":scope > time"));
        next[w.key] = { pre, end };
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
  }, [root, sig]);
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

function Rail({ cfg, rows, open }: { cfg: Cfg; rows: RailRow[]; open: (id: string) => void }) {
  const status = useText(statusText);
  const root = useRef<HTMLDivElement>(null);
  const decor: DecorItem[] = rows
    .filter((r) => r.mark)
    .map((r) => ({
      key: r.model.agentId,
      attrs: { mprState: r.mark!.fresh ? "invite-new" : r.mark!.kind },
      pre: <Glyph mark={r.mark!} />,
      end: r.mark!.unread ? (
        <span className="mpr-unread" aria-hidden="true">
          {r.mark!.unread}
        </span>
      ) : null,
    }));
  return (
    <div
      className="mpn-rail-root"
      ref={root}
      onClickCapture={(e) => {
        const a = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[href^='/c/']");
        if (!a) return;
        e.preventDefault();
        e.stopPropagation();
        open(a.getAttribute("href")!.slice(3));
      }}
    >
      <WorkspaceRail
        collapsed={false}
        serverLabel="Habitat"
        connectionLabel={status.connected}
        connectionTone="success"
        filterValue=""
        resultSummary={String(rows.length)}
        listState="ready"
        adaptive={{ places: [{ id: "home", testId: "home-link", label: "Etusivu", href: "/workspaces" }], search: { label: "Hae", keyHint: "/", onOpen: noop }, filter: false }}
        onToggle={noop}
        onFilter={noop}
        onRefresh={noop}
        sessionActions={<AccountShelf profile={{ name: NAMES[me(cfg.who)], email: "", avatar_url: "" }} onSettings={noop} onLogout={noop} />}
        now={
          <NowSections
            yours={rows.filter((r) => r.section === "yours").map((r) => r.model)}
            running={rows.filter((r) => r.section === "running").map((r) => r.model)}
          />
        }
      />
      <Decor root={root} items={decor} />
    </div>
  );
}

// ---------- Threads ----------

function MpThread({ items, cfg, story }: { items: Item[]; cfg: Cfg; story: Story }) {
  const guest = cfg.who === "guest";
  const viewer = me(cfg.who);
  const seen = cfg.dir === 2 ? seenAt(story, items) : {};
  return (
    <ConversationTimeline
      state="ready"
      historyMode="pagedAccessible"
      onJumpToLatest={noop}
      emptyLabel={null}
      items={items.map((i) => ({
        id: i.id,
        kind: i.k === "msg" && !guest && i.who === "aino" ? "user" : i.k === "agent" ? "assistant" : undefined,
        content: (
          <div data-item={i.id}>
            {i.k === "line" ? (
              <Line>{i.text}</Line>
            ) : i.k === "fact" ? (
              <ConversationLine fact={i.fact} />
            ) : i.k === "since" ? (
              <div className="mpn-since" data-testid="since-away" role="separator">
                <span>{T.sinceAway(i.n)}</span>
              </div>
            ) : i.k === "typing" ? (
              <TypingBubble who={i.who} />
            ) : i.k === "msg" ? (
              !guest && i.who === "aino" ? (
                <UserMessage sourceText={i.text} onCopy={noop} time={i.time}>
                  <Markdown text={i.text} />
                </UserMessage>
              ) : (
                <ParticipantMessage
                  at={i.time}
                  fact={{ message_id: i.id, subject: i.who, display_name: NAMES[i.who], role: (i.who === "aino" ? "owner" : "participant") as "participant", text: i.text }}
                />
              )
            ) : (
              <AssistantMessage streamState="complete" time={i.time} onCopy={noop}>
                <Markdown text={i.text} />
              </AssistantMessage>
            )}
            {seen[i.id] ? <SeenFaces who={seen[i.id]} viewer={viewer} /> : null}
          </div>
        ),
      }))}
    />
  );
}

function OwnThread({ side }: { side: Side }) {
  const pairs = side === "guest" ? [[T.vo1, T.vo1r], [T.vo2, T.vo2r]] : [[T.ao1, T.ao1r]];
  return (
    <ConversationTimeline
      state="ready"
      historyMode="pagedAccessible"
      onJumpToLatest={noop}
      emptyLabel={null}
      items={pairs.flatMap(([q, a], n) => [
        {
          id: `q${n}`,
          kind: "user" as const,
          content: (
            <UserMessage sourceText={q} onCopy={noop} time={`13.${30 + n * 5}`}>
              <Markdown text={q} />
            </UserMessage>
          ),
        },
        {
          id: `a${n}`,
          kind: "assistant" as const,
          content: (
            <AssistantMessage streamState="complete" time={`13.${31 + n * 5}`} onCopy={noop}>
              <Markdown text={a} />
            </AssistantMessage>
          ),
        },
      ])}
    />
  );
}

// ---------- The frame: one production view at one width ----------

function FrameApp({ cfg }: { cfg: Cfg }) {
  const [story, setStory] = useState(cfg.story);
  const [opened, setOpened] = useState(false);
  const [toastGone, setToastGone] = useState(false);
  const [draft, setDraft] = useState("");
  const side = cfg.who;
  const guest = side === "guest";
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.data?.mpf !== "story") return;
      const next = e.data.story as Story;
      setStory((prev) => {
        if (prev.step !== next.step) {
          setOpened(false);
          setToastGone(false);
          setDraft("");
        }
        return next;
      });
    };
    window.addEventListener("message", on);
    parent.postMessage({ mpf: "ready", name: window.name }, "*");
    return () => window.removeEventListener("message", on);
  }, []);
  const where: "mp" | "elsewhere" = awayFromMp(side, story.step) && !opened ? "elsewhere" : "mp";
  const news = where === "elsewhere" ? newsFor(side, story) : null;
  // Opening the conversation: Ville's invitation joins him (step 2) and his
  // return is step 5; Aino opens it in place to decide.
  const openMp = () => {
    if (guest && story.step === 1) act({ step: 2 });
    else if (guest && story.step === 4) act({ step: 5 });
    else setOpened(true);
  };
  const rows = railRows(side, story, where);
  const yoursCount = rows.filter((r) => r.section === "yours").length;
  const pres = presenceOf(story.step);
  const others = (Object.keys(pres) as Who[]).filter((w) => w !== me(side));
  const typing = others.find((w) => pres[w].state === "typing");
  const items = mpItems(story, side, cfg.dir);

  // Each moment is shown at its newest message, as a person following it
  // sees it; direction 2's return opens at "Uutta, kun olit poissa".
  useLayoutEffect(() => {
    const place = () => {
      for (const el of Array.from(document.querySelectorAll<HTMLElement>(".ah-conversation-stream, .ah-conversation-stream *"))) {
        if (el.scrollHeight <= el.clientHeight + 4 || getComputedStyle(el).overflowY === "visible") continue;
        const mark = document.querySelector<HTMLElement>('[data-testid="since-away"]');
        el.scrollTop = mark ? el.scrollTop + mark.getBoundingClientRect().top - el.getBoundingClientRect().top - 12 : el.scrollHeight;
      }
    };
    // Again once fonts and the timeline's own layout have settled.
    const id = requestAnimationFrame(place);
    const late = window.setTimeout(place, 350);
    return () => {
      cancelAnimationFrame(id);
      clearTimeout(late);
    };
  }, [story, where]);

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    act({ typed: [...story.typed, { id: `a${story.typed.length}-${me(side)}`, who: me(side), text, time: "14.20" }] });
  };

  // Direction 3: the header's status line says who is here and who writes.
  const headLine = (() => {
    if (cfg.dir !== 3) return "";
    if (typing) return T.headTyping(first(typing));
    const here = others.filter((w) => isHere(pres[w])).map(first);
    const away = others.find((w) => pres[w].state === "away");
    const parts = [here.length ? T.headPresence(here.join(", ")) : "", away ? T.headAway(first(away), pres[away].seen ?? "") : ""].filter(Boolean);
    return parts.join(" · ");
  })();
  const waits = story.step === 3;
  const statusLabel = waits ? (guest ? T.waitingGuest : T.waitingOwner) : "";

  const mpConversation = (
    <ConversationFrame>
      <AgentHeader
        title={T.mpTitle}
        workspaceLabel={guest ? T.ownerOf(first("aino")) : T.mpWorkspace}
        workspaceHref={guest ? "/shared" : `/workspaces/${T.mpWorkspace}`}
        activityLabel={statusLabel}
        activityKind="neutral"
        activityAnimated={false}
        controlLabel=""
        detailsExpanded={false}
        onToggleDetails={noop}
        settings={{ model: T.model }}
        guideControl={
          <>
            {headLine ? (
              <span className="mpn-head" data-testid="head-presence" data-typing={typing ? "" : undefined} role="status">
                {typing ? <Icon name="pencil" aria-hidden="true" /> : <span className="mpc-dot" aria-hidden="true" />}
                <span>{headLine}</span>
              </span>
            ) : null}
            <MpMark />
          </>
        }
      />
      <ConversationStream>
        <SharedViewer.Provider value={guest ? { subject: "ville", owner: NAMES.aino, share: "s-proto", agentId: "mp-kevat", revision: "1" } : undefined}>
          <MpThread items={items} cfg={cfg} story={story} />
        </SharedViewer.Provider>
      </ConversationStream>
      <Composer
        value={draft}
        onChange={setDraft}
        activity="idle"
        selectedWorkingMode={guest ? "follow_up" : "steer"}
        onModeChange={noop}
        onSendNow={send}
        onSteer={send}
        onFollowUp={send}
        onInterrupt={noop}
        idlePlaceholder={guest ? mpt.placeholder : undefined}
        beforeField={
          <>
            {waits ? <StopDock side={side} step={story.step} /> : null}
            <section className="ah-bg-strip mpv-row" aria-label={T.rowLabel} data-testid="chip-row">
              {cfg.dir === 1 && typing ? (
                <span className="mpn-typing-row" data-testid="typing-row" role="status">
                  {T.typingRow(first(typing))}
                </span>
              ) : null}
              <span className="mpv-row-end">
                <People cfg={cfg} step={story.step} />
              </span>
            </section>
          </>
        }
        modelPicker={<ModelChip compact model={T.modelId} />}
      />
    </ConversationFrame>
  );

  const ownTitle = guest ? T.villeTitle : T.ainoTitle;
  const ownWs = guest ? T.villeWs : T.ainoWs;
  const ownConversation = (
    <ConversationFrame>
      <AgentHeader
        title={ownTitle}
        workspaceLabel={ownWs}
        workspaceHref={`/workspaces/${ownWs}`}
        activityLabel=""
        activityKind="neutral"
        activityAnimated={false}
        controlLabel=""
        detailsExpanded={false}
        onToggleDetails={noop}
        settings={{ model: T.model }}
      />
      <ConversationStream>
        <OwnThread side={side} />
      </ConversationStream>
      <Composer
        value={draft}
        onChange={setDraft}
        activity="idle"
        selectedWorkingMode="steer"
        onModeChange={noop}
        onSendNow={noop}
        onSteer={noop}
        onFollowUp={noop}
        onInterrupt={noop}
        beforeField={
          cfg.dir === 2 && news ? (
            <section className="ah-bg-strip mpv-row" aria-label={T.rowLabel} data-testid="chip-row">
              <NewsChip news={news} open={openMp} />
            </section>
          ) : undefined
        }
        modelPicker={<ModelChip compact model={T.modelId} />}
      />
    </ConversationFrame>
  );

  const toast = cfg.dir === 3 && news && !toastGone ? <ToastRegion message={<NewsToast side={side} s={story} open={openMp} close={() => setToastGone(true)} />} /> : undefined;
  return (
    <MemoryRouter initialEntries={["/c/mp-kevat"]}>
      <StatusBellProvider items={[]}>
        <div className="mpi-frame" data-who={side} data-dir={cfg.dir} data-device={cfg.device} data-where={where} data-frame-ready>
          <AppShell
            mobileTitle={where === "mp" ? T.mpTitle : ownTitle}
            navigationBadge={yoursCount}
            rail={<Rail cfg={cfg} rows={rows} open={(id) => (id === "mp-kevat" ? openMp() : setOpened(false))} />}
            main={where === "mp" ? mpConversation : ownConversation}
            toast={toast}
          />
        </div>
      </StatusBellProvider>
    </MemoryRouter>
  );
}

// ---------- The review page ----------

let SRC = "";
function frameSource(theme: string) {
  if (!SRC) {
    const css = Array.from(document.head.querySelectorAll("style"))
      .map((s) => s.textContent)
      .join("\n");
    SRC = `<!doctype html><html lang="fi" data-theme="__THEME__"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div id="root"></div><script>${SELF_JS.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;
  }
  return SRC.replace("__THEME__", theme);
}

const DESK = { w: 1180, h: 740 };
const PHONE = { w: 390, h: 780 };

/** What the frame's person hears and what the tab says at this moment. */
function frameFacts(cfg: Cfg, s: Story) {
  const news = awayFromMp(cfg.who, s.step) ? newsFor(cfg.who, s) : null;
  const sound = news ? T.soundPlays(news.sound) : T.soundQuiet;
  return cfg.device === "desk" ? `${sound} · ${T.tabTitle(news ? 1 : 0)}` : sound;
}

function Frame({ cfg, label, testId, story }: { cfg: Cfg; label: string; testId: string; story: Story }) {
  const size = cfg.device === "desk" ? DESK : PHONE;
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  // The frame keeps its first name: later story changes arrive as messages.
  const [name] = useState(() => `mpf:${JSON.stringify(cfg)}`);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(Math.min(1, el.clientWidth / size.w));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [size.w]);
  return (
    <figure className="mf-figure" data-device={cfg.device} data-testid={testId}>
      <figcaption>
        <strong>{label}</strong>
        <span className="mf-facts" data-testid={`${testId}-facts`}>
          <Icon name="bell" aria-hidden="true" /> {frameFacts(cfg, story)}
        </span>
      </figcaption>
      <div className="mf-box" ref={box} style={{ height: size.h * scale, maxWidth: size.w }}>
        {scale ? <iframe name={name} srcDoc={frameSource(cfg.theme)} title={label} width={size.w} height={size.h} style={{ transform: `scale(${scale})` }} /> : null}
      </div>
    </figure>
  );
}

/** Direction 3: the system notification each person would get while
 * Habitat is in the background (drawn here, outside the frames). */
function OsNotices({ story }: { story: Story }) {
  const list: { side: Side; lines: string[] }[] = [];
  if (story.step === 1) list.push({ side: "guest", lines: T.osInvite(first("aino"), T.mpTitle) });
  if (story.step === 3) list.push({ side: "owner", lines: T.osAsk(first("ville"), T.mpTitle) });
  if (story.step === 4) list.push({ side: "guest", lines: story.declined ? [mpt.lines.declined(first("ville")), T.mpTitle] : T.osDecision(first("aino"), T.mpTitle) });
  return (
    <section className="mf-section" data-testid="os-notices">
      <h2>{T.osTitle}</h2>
      <p className="mf-note">{T.osNote}</p>
      {list.length ? (
        <div className="mf-os-list">
          {list.map((n) => (
            <figure key={n.side} className="mf-os" data-testid={`os-${n.side}`}>
              <figcaption>{n.side === "guest" ? T.guestSide : T.ownerSide}</figcaption>
              <div className="mf-os-card">
                <span className="mf-os-app" aria-hidden="true">
                  <Icon name="users" />
                </span>
                <div>
                  <p className="mf-os-head">
                    <span>{T.osApp}</span>
                    <span>{T.osNow}</span>
                  </p>
                  <strong>{n.lines[0]}</strong>
                  <span>{n.lines[1]}</span>
                </div>
              </div>
            </figure>
          ))}
        </div>
      ) : (
        <p className="mf-note" data-testid="os-none">
          {T.soundQuiet}: tässä vaiheessa kumpikin on keskustelussa, joten järjestelmän ilmoitusta ei tule.
        </p>
      )}
    </section>
  );
}

type Section = { section: string; cls: string; frames: { cfg: Cfg; label: string; id: string }[] };

function frames(v: number, story: Story, theme: "light" | "dark"): Section[] {
  const base = { theme, story };
  const dir = (v + 1) as Dir;
  return [
    {
      section: T.desk,
      cls: "mf-two",
      frames: [
        { cfg: { ...base, who: "guest", dir, device: "desk" }, label: T.guestSide, id: "f-guest-desk" },
        { cfg: { ...base, who: "owner", dir, device: "desk", openMenu: dir === 1 }, label: T.ownerSide, id: "f-owner-desk" },
      ],
    },
    {
      section: T.phone,
      cls: "mf-phones",
      frames: [
        { cfg: { ...base, who: "guest", dir, device: "phone" }, label: T.guestSide, id: "f-guest-phone" },
        { cfg: { ...base, who: "owner", dir, device: "phone" }, label: T.ownerSide, id: "f-owner-phone" },
      ],
    },
  ];
}

const STEPS: Step[] = [1, 2, 3, 4, 5];

function ReviewApp({ v }: { v: number }) {
  const [theme] = useState(() => initialTheme(["light", "dark"]) as "light" | "dark");
  const [story, setStory] = useState<Story>(START);
  const [run, setRun] = useState(0);
  const [ready, setReady] = useState<Set<string>>(new Set());
  const storyRef = useRef(story);
  const [initial, setInitial] = useState(story);
  const sections = frames(v, initial, theme);
  const total = sections.reduce((n, s) => n + s.frames.length, 0);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.lang = "fi";
  }, [theme]);
  const broadcast = (next: Story) => {
    storyRef.current = next;
    setStory(next);
    for (const f of Array.from(document.querySelectorAll<HTMLIFrameElement>(".mf-box iframe"))) f.contentWindow?.postMessage({ mpf: "story", story: next }, "*");
  };
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.data?.mpf === "ready") setReady((s) => new Set(s).add(String(e.data.name)));
      if (e.data?.mpf === "act") broadcast({ ...storyRef.current, ...(e.data.patch as Partial<Story>) });
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, []);
  // A step chosen from the bar starts that moment fresh.
  const go = (step: Step) => broadcast({ step, typed: [], declined: false });
  const relaunch = (next: string) => {
    const p = new URLSearchParams(location.search);
    p.set("theme", next);
    p.set("v", String(v + 1));
    location.search = p.toString();
  };
  return (
    <div className="ra-review" data-direction={v} data-frames-ready={ready.size >= total || undefined}>
      <header className="ra-bar">
        <strong className="ra-title">{T.title}</strong>
        <p className="ra-intro">{T.intro}</p>
        <ol className="ra-lines" data-testid="direction-lines">
          {T.lines.map((l, i) => (
            <li key={l} data-current={i === v || undefined}>
              <strong>{T.directions[i]}</strong> {l}
            </li>
          ))}
        </ol>
        <div className="ra-controls">
          <span className="ra-group" role="group" aria-label={T.stepLabel}>
            {T.stepLabel}{" "}
            <span className="ra-views">
              {STEPS.map((st) => (
                <button key={st} type="button" data-testid={`st-${st}`} aria-pressed={story.step === st} onClick={() => go(st)}>
                  {T.steps[st]}
                </button>
              ))}
            </span>
          </span>
          <label>
            {T.theme}{" "}
            <select data-testid="rq-theme" value={theme} onChange={(e) => relaunch(e.target.value)}>
              <option value="light">{T.themes.light}</option>
              <option value="dark">{T.themes.dark}</option>
            </select>
          </label>
          <button
            type="button"
            className="ra-event"
            data-testid="rq-reset"
            onClick={() => {
              storyRef.current = START;
              setStory(START);
              setInitial(START);
              setReady(new Set());
              setRun((n) => n + 1);
            }}
          >
            {T.reset}
          </button>
        </div>
        <p className="ra-step" data-testid="step-note">
          {T.stepNotes[story.step]}
        </p>
      </header>
      <main className="mf-page" key={run}>
        {sections.map((s) => (
          <section key={s.section} className="mf-section">
            <h2>{s.section}</h2>
            <div className={s.cls}>
              {s.frames.map((f) => (
                <Frame key={f.id} cfg={f.cfg} label={f.label} testId={f.id} story={story} />
              ))}
            </div>
          </section>
        ))}
        {v === 2 ? <OsNotices story={story} /> : null}
      </main>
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

const root = createRoot(document.getElementById("root")!);
if (FRAME) {
  document.documentElement.dataset.theme = FRAME.theme;
  document.documentElement.lang = "fi";
  root.render(<FrameApp cfg={FRAME} />);
} else {
  const params = new URLSearchParams(location.search);
  const stageSink = {
    set innerHTML(view: ReactNode) {
      flushSync(() => root.render(view === "" ? null : view));
    },
  };
  const variants = T.directions.map((_, v) => () => <ReviewApp key={v} v={v} />);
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
