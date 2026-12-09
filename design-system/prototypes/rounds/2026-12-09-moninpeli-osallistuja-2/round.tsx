import React, { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

export const title = 'Moninpeli: agentti pysähtyy osallistujan pyyntöön';
export const check = {
  ready: '.ra-review[data-frames-ready]',
  clicks: [
    ['[data-testid="st-1"]', '[data-testid="st-2"]', '[data-testid="st-4a"]', '[data-testid="st-4d"]', '[data-testid="st-4w"]', '[data-testid="st-5"]', '[data-testid="st-3"]'],
    ['[data-testid="st-1"]', '[data-testid="st-2"]', '[data-testid="st-4a"]', '[data-testid="st-4d"]', '[data-testid="st-4w"]', '[data-testid="st-5"]', '[data-testid="st-3"]'],
    ['[data-testid="st-2"]', '[data-testid="st-4a"]', '[data-testid="st-3"]'],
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
  SharedCard,
  SharedViewer,
} from "../../../../web/src/components/Multiplayer";
import { AgentHeader, AgentNavItem, type AgentNavModel, AppShell, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { Button } from "../../../../web/src/components/Primitives";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { liveText, setPersonalLanguage, useText } from "../../../../web/src/i18n";
import { multiplayerText } from "../../../../web/src/text/multiplayer";
import { statusText } from "../../../../web/src/text/status";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/ChoiceMenu.css";
import { type Decision, first, NAMES, type Step, T, type Who } from "./text";
import "./round.css";

// Multiplayer, step 4, round 2: the agent stops at a participant's request
// (issue proto-multiplayer-views). Jari after round 1: when a participant's
// request needs tools, the agent stops there and waits for the owner; the
// pending request is the conversation's current state at the end of the
// thread, not a block in the middle that the conversation flows past.
//
// Common to both directions: the agent says in one or two sentences what it
// would do and that it stops; the owner decides (Salli kaikki / Hyväksy
// yksitellen / Älä salli) and the participant may write more or withdraw;
// messages written meanwhile appear to everyone at once and wait in the
// agent's queue, marked so; after the decision the stopped state becomes one
// plain line and the agent continues from there, then answers the queue in
// order. The axis is where the pending request sits while it waits:
// 1 Viimeisenä keskustelussa: the thread's last item; new messages are
//   inserted above it, so it stays last and scrolls with the thread.
// 2 Kiinni kentässä: docked above the composer's people row; the thread ends
//   with the agent's words and the queue, and the dock stays in view.
//
// Settled and shown as they are: rail (rail round 2), people chip Merkki and
// its menu (people round 2), rights in the menu apart from turn state.
// Each view is a production layout at a real width in a srcdoc iframe; the
// story lives on the review page and is posted to every frame, so a press in
// any frame moves both views. Every person and text is synthetic.
setPersonalLanguage("fi");

const SELF_JS = (document.currentScript as HTMLScriptElement | null)?.textContent ?? "";
const noop = () => {};
const REAL_NOW = Date.now();
const mpt = liveText(multiplayerText);

type Dir = 1 | 2;
type Typed = { id: string; who: Who; text: string; time: string };
type Story = { step: Step; decision: Decision; typed: Typed[] };
type Cfg = { who: "owner" | "guest"; dir: Dir; device: "desk" | "phone"; theme: "light" | "dark"; story: Story; scrolled?: boolean };
const FRAME: Cfg | null = window.name.startsWith("mpf:") ? (JSON.parse(window.name.slice(4)) as Cfg) : null;
const START: Story = { step: 3, decision: "allow", typed: [] };

const act = (patch: Partial<Story>) => parent.postMessage({ mpf: "act", patch }, "*");

/** The agent stopped and the owner has not decided. */
const pending = (s: Story) => s.step === 2 || s.step === 3;

// ---------- The story as conversation items ----------

type Tag = "queued" | "next";
type Item =
  | { k: "line"; id: string; text: string }
  | { k: "fact"; id: string; fact: ConversationLineFact }
  | { k: "msg"; id: string; who: Who; text: string; time: string; tag?: Tag }
  | { k: "agent"; id: string; text: string; time: string; live?: boolean }
  | { k: "stop"; id: string };

const membership = (id: string, who: Who, event: NonNullable<ConversationLineFact["event"]>): Item => ({
  k: "fact",
  id,
  fact: { line_id: id, kind: "membership", event, subject: who, display_name: NAMES[who] },
});

function decisionLine(s: Story, guest: boolean): string {
  const owner = first("aino");
  const ville = first("ville");
  if (s.decision === "withdraw") return guest ? T.lineWithdrawnYou : T.lineWithdrawn(ville);
  if (guest) return s.decision === "allow" ? T.lineAllowedYou(owner) : T.lineDeclinedYou(owner);
  return s.decision === "allow" ? mpt.lines.continueTools(ville) : mpt.lines.declined(ville);
}

function storyItems(s: Story, cfg: Cfg): Item[] {
  const guest = cfg.who === "guest";
  const items: Item[] = [
    { k: "line", id: "l0", text: T.lineStarted },
    { k: "msg", id: "m1", who: "aino", text: T.m1, time: "13.40" },
    { k: "agent", id: "r1", text: T.r1, time: "13.40" },
    membership("j1", "ville", "joined"),
    membership("j2", "eero", "joined"),
  ];
  if (s.step === 1) return items;
  items.push({ k: "msg", id: "m2", who: "ville", text: T.m2, time: "13.52" });
  items.push({ k: "agent", id: "rstop", text: T.rStop, time: "13.52" });

  // What was written while the agent waited, in the order written.
  const queue: Item[] = s.step >= 3
    ? [
        { k: "msg", id: "madd", who: "ville", text: T.mAdd, time: "13.55" },
        { k: "msg", id: "m3", who: "eero", text: T.m3, time: "13.58" },
      ]
    : [];
  const typedBefore = s.typed.filter((t) => t.id.startsWith("w"));
  const typedAfter = s.typed.filter((t) => !t.id.startsWith("w"));
  for (const t of typedBefore) queue.push({ k: "msg", id: t.id, who: t.who, text: t.text, time: t.time });

  if (pending(s)) {
    for (const q of queue) if (q.k === "msg") q.tag = "queued";
    items.push(...queue);
    // Direction 1: the pending request is the thread's last item.
    if (cfg.dir === 1) items.push({ k: "stop", id: "stop" });
    return items;
  }

  // Decided. The agent continues from where it stopped: with an allowed
  // request it does the request first (reading the requester's own addition
  // with it); otherwise it goes straight to the queue.
  const allowed = s.decision === "allow";
  // Read now: with an allowed request, the requester's own additions; else
  // the queue's first question (Eero's). The rest wait, the first of them next.
  const readNow = (q: Item) => q.k === "msg" && (allowed ? q.who === "ville" : q.id === "madd" || q.id === "m3");
  let isFirst = true;
  for (const q of queue) {
    if (q.k !== "msg" || s.step === 5 || readNow(q)) continue;
    q.tag = isFirst ? "next" : "queued";
    isFirst = false;
  }
  items.push(...queue);
  items.push({ k: "line", id: "dec", text: decisionLine(s, guest) });
  if (s.step === 4) {
    items.push(allowed ? { k: "agent", id: "r4", text: T.r4, time: "14.03", live: true } : { k: "agent", id: "r3", text: T.r3, time: "14.03", live: true });
  } else {
    if (allowed) items.push({ k: "agent", id: "r4", text: T.r4done, time: "14.03" });
    items.push({ k: "agent", id: "r3", text: T.r3done, time: "14.05" });
  }
  for (const t of typedAfter) items.push({ k: "msg", id: t.id, who: t.who, text: t.text, time: t.time });
  return items;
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

/** A message written while the agent waits: it reaches people at once and
 * waits in the agent's queue. */
function QueueTag({ tag, own }: { tag: Tag; own: boolean }) {
  return (
    <div className="mps-tag-row" data-own={own || undefined}>
      <span className="mps-tag" data-tag={tag} data-testid="queue-tag">
        <Icon name="clock" aria-hidden="true" />
        {tag === "queued" ? T.queuedTag : T.nextTag}
      </span>
    </div>
  );
}

/** The stopped state: for the owner production's WaitingCard words with the
 * decision; for the participant that it waits and what they can do.
 * Direction 1 draws it as the thread's last card, direction 2 as a compact
 * strip docked to the field (same words, one line of text). */
function StopState({ cfg, story, docked }: { cfg: Cfg; story: Story; docked: boolean }) {
  const t = useText(multiplayerText);
  const queued = story.step >= 3 ? 2 + story.typed.length : story.typed.length;
  const owner = cfg.who === "owner";
  const decide = (decision: Decision) => act({ step: 4, decision });
  const actions = owner ? (
    <>
      <Button data-testid="waiting-allow-all" size="row" label={t.allowAll} onPress={() => decide("allow")} />
      <Button data-testid="waiting-approve-each" size="row" variant="secondary" label={t.approveEach} onPress={() => decide("allow")} />
      <Button data-testid="waiting-decline" size="row" variant="quiet" label={t.decline} onPress={() => decide("decline")} />
    </>
  ) : (
    <Button data-testid="withdraw" size="row" variant="secondary" label={T.withdraw} onPress={() => act({ step: 4, decision: "withdraw" })} />
  );
  const count = queued ? <span className="mps-count"> {T.queuedCount(queued)}</span> : null;
  const title = owner ? t.waitingTitle : T.guestTitle;
  const sub = owner ? t.requester(first("ville")) : T.ownerOf(first("aino"));
  if (docked) {
    return (
      <section className="mps-dock" data-who={cfg.who} data-testid="stop-state" data-docked aria-label={title} role="region">
        <Icon name="clock" className="mps-dock-ic" aria-hidden="true" />
        <div className="mps-dock-text">
          <strong>{title}</strong>
          <span>
            {sub} · {owner ? T.ownerLeadShort : T.guestLeadShort}
            {owner ? count : null}
          </span>
        </div>
        <div className="mps-dock-actions">{actions}</div>
      </section>
    );
  }
  return (
    <div className="mps-stop" data-testid="stop-state" data-who={cfg.who}>
      <SharedCard testId={owner ? "waiting-card" : "guest-waiting"} tone={owner ? "attention" : "neutral"} title={title} subtitle={sub} actions={actions}>
        <p>
          {owner ? T.ownerLead : T.guestLead}
          {owner ? count : null}
        </p>
      </SharedCard>
    </div>
  );
}

// ---------- The people chip and its menu (people round 2, direction 2) ----------

type Person = { who: Who; presence: "here" | "away" };
const PEOPLE: Person[] = [
  { who: "aino", presence: "here" },
  { who: "ville", presence: "here" },
  { who: "eero", presence: "here" },
  { who: "maija", presence: "away" },
];

function Menu({ cfg }: { cfg: Cfg }) {
  const t = useText(multiplayerText);
  const guest = cfg.who === "guest";
  const me: Who = guest ? "ville" : "aino";
  return (
    <div className="mpi-menu" data-testid="people-menu">
      <Heading slot="title" className="mpi-menu-title">
        {T.menuTitle}
      </Heading>
      {guest ? (
        <section className="mpi-rights" data-testid="guest-rights" data-role="participant">
          <p className="mpi-sub">
            {T.rightsTitle}
            <span className="mpi-tag">{t.roles.participant}</span>
          </p>
          <p>{T.rightsParticipant(NAMES.aino)}</p>
          <p className="mpi-sub">{T.stopTitle}</p>
          <p>{T.stopText}</p>
        </section>
      ) : null}
      <ul className="mpi-people">
        {PEOPLE.map((p) => {
          const role = p.who === "aino" ? T.roleOwner : t.roles.participant;
          const state = p.presence === "here" ? T.states.here : T.states.away;
          return (
            <li key={p.who} className="mpi-person" data-testid={`person-${p.who}`}>
              <PersonAvatar subject={p.who} name={NAMES[p.who]} presence={p.presence} />
              <span className="mpi-person-text">
                <strong>{p.who === me ? `${NAMES[p.who]} (${T.you})` : NAMES[p.who]}</strong>
                <span>
                  {role} · {state}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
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

function People({ cfg }: { cfg: Cfg }) {
  const [open, setOpen] = useState(false);
  const here = PEOPLE.filter((p) => p.presence === "here").length;
  const label = T.peopleLabel(PEOPLE.length, here);
  return (
    <DialogTrigger isOpen={open} onOpenChange={setOpen}>
      <ControlButton size="inline" variant="quiet" presentation="pill" className="ah-bg-badge mpc-chip" data-testid="people-open" aria-label={label} title={label}>
        <Icon name="users" className="ah-bg-kind-ic" />
        <span className="ah-bg-n mpc-n">
          <span className="mpc-dot" aria-hidden="true" />
          {PEOPLE.length}
        </span>
      </ControlButton>
      <Popover placement={cfg.device === "phone" ? "top" : "top end"} offset={8} className="ah-popover mpi-popover" isNonModal shouldFlip={false}>
        <AriaDialog aria-label={T.menuTitle} className="mpi-dialog-root">
          <Menu cfg={cfg} />
        </AriaDialog>
      </Popover>
    </DialogTrigger>
  );
}

/** Above the field: direction 2's dock while the agent waits, then the row
 * with the people chip last, as agreed. */
function AboveField({ cfg, story }: { cfg: Cfg; story: Story }) {
  return (
    <>
      {cfg.dir === 2 && pending(story) ? <StopState cfg={cfg} story={story} docked /> : null}
      <section className="ah-bg-strip mpv-row" aria-label={T.rowLabel} data-testid="chip-row">
        <span className="mpv-row-end">
          <People cfg={cfg} />
        </span>
      </section>
    </>
  );
}

// ---------- The frame: one production view at one width ----------

function Thread({ items, cfg, story }: { items: Item[]; cfg: Cfg; story: Story }) {
  const guest = cfg.who === "guest";
  const me: Who = guest ? "ville" : "aino";
  return (
    <ConversationTimeline
      state="ready"
      historyMode="pagedAccessible"
      onJumpToLatest={noop}
      emptyLabel={null}
      items={items.map((i) => ({
        id: i.id,
        kind: i.k === "msg" && !guest && i.who === "aino" ? "user" : i.k === "agent" ? "assistant" : i.k === "stop" ? "question" : undefined,
        content: (
          <div data-item={i.id}>
            {i.k === "line" ? (
              <Line>{i.text}</Line>
            ) : i.k === "fact" ? (
              <ConversationLine fact={i.fact} />
            ) : i.k === "stop" ? (
              <StopState cfg={cfg} story={story} docked={false} />
            ) : i.k === "msg" ? (
              <>
                {!guest && i.who === "aino" ? (
                  <UserMessage sourceText={i.text} onCopy={noop} time={i.time}>
                    <Markdown text={i.text} />
                  </UserMessage>
                ) : (
                  <ParticipantMessage
                    at={i.time}
                    fact={{
                      message_id: i.id,
                      subject: i.who,
                      display_name: NAMES[i.who],
                      role: (i.who === "aino" ? "owner" : "participant") as "participant",
                      text: i.text,
                    }}
                  />
                )}
                {i.tag ? <QueueTag tag={i.tag} own={i.who === me} /> : null}
              </>
            ) : (
              <AssistantMessage streamState={i.live ? "streaming" : "complete"} time={i.time} onCopy={noop}>
                <Markdown text={i.text} />
              </AssistantMessage>
            )}
          </div>
        ),
      }))}
    />
  );
}

function Rail({ cfg, story }: { cfg: Cfg; story: Story }) {
  const status = useText(statusText);
  const id = useId();
  const working = story.step === 4;
  const waits = pending(story);
  const row: AgentNavModel = {
    agentId: "mp-kevat",
    href: "/c/mp-kevat",
    title: T.title1,
    workspaceId: T.workspace,
    workspaceName: T.workspace,
    changedAt: REAL_NOW - 120_000,
    activity: working ? "working" : waits ? "waiting" : "idle",
    activityLabel: working ? T.working : waits ? (cfg.who === "owner" ? T.waitingOwner : T.waitingGuest) : "",
    attentionLabel: waits && cfg.who === "owner" ? T.waitingOwner : undefined,
    controlLabel: "",
    detail: cfg.who === "guest" ? T.ownerOf(NAMES.aino) : "",
    selected: true,
  } as AgentNavModel;
  return (
    <WorkspaceRail
      collapsed={false}
      serverLabel="Habitat"
      connectionLabel={status.connected}
      connectionTone="success"
      filterValue=""
      resultSummary="1"
      listState="ready"
      adaptive={{ places: [{ id: "home", testId: "home-link", label: "Etusivu", href: "/workspaces" }], search: { label: "Hae", keyHint: "/", onOpen: noop }, filter: false }}
      onToggle={noop}
      onFilter={noop}
      onRefresh={noop}
      sessionActions={<AccountShelf profile={{ name: cfg.who === "owner" ? NAMES.aino : NAMES.ville, email: "", avatar_url: "" }} onSettings={noop} onLogout={noop} />}
      now={
        <section className="ah-now" aria-labelledby={id}>
          <h2 className="ah-rail-section-head" id={id}>
            {cfg.who === "owner" ? T.workspace : mpt.sharedWithYou}
          </h2>
          <ul>
            <AgentNavItem {...row} now={REAL_NOW} />
          </ul>
        </section>
      }
    >
      {cfg.who === "owner" ? <WorkspaceNavRow name={T.workspace} href={`/workspaces/${T.workspace}`} /> : null}
    </WorkspaceRail>
  );
}

function FrameApp({ cfg }: { cfg: Cfg }) {
  const [story, setStory] = useState(cfg.story);
  const guest = cfg.who === "guest";
  const me: Who = guest ? "ville" : "aino";
  const [draft, setDraft] = useState(guest && cfg.story.step === 1 ? T.draft : "");
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.data?.mpf !== "story") return;
      const next = e.data.story as Story;
      setStory((prev) => {
        if (prev.step !== next.step) setDraft(guest && next.step === 1 ? T.draft : "");
        return next;
      });
    };
    window.addEventListener("message", on);
    parent.postMessage({ mpf: "ready", name: window.name }, "*");
    return () => window.removeEventListener("message", on);
  }, [guest]);
  const working = story.step === 4;
  const waits = pending(story);
  // Each moment is shown at its newest message, as a person following it
  // sees it; the "scrolled up" frame shows the participant's own request at
  // the top, as someone reading back sees it.
  useLayoutEffect(() => {
    const id = requestAnimationFrame(() => {
      for (const el of Array.from(document.querySelectorAll<HTMLElement>(".ah-conversation-stream, .ah-conversation-stream *"))) {
        if (el.scrollHeight <= el.clientHeight + 4 || getComputedStyle(el).overflowY === "visible") continue;
        const mark = cfg.scrolled ? document.querySelector<HTMLElement>('[data-item="r1"]') : null;
        el.scrollTop = mark ? el.scrollTop + mark.getBoundingClientRect().top - el.getBoundingClientRect().top - 8 : el.scrollHeight;
      }
    });
    return () => cancelAnimationFrame(id);
  }, [story]);
  const send = () => {
    const text = draft.trim();
    if (!text) return;
    if (guest && story.step === 1) {
      act({ step: 2 });
      return;
    }
    setDraft("");
    // "w…" ids were written while the agent waited and join its queue.
    const id = `${waits ? "w" : "a"}${story.typed.length}-${me}`;
    act({ typed: [...story.typed, { id, who: me, text, time: "14.12" }] });
  };
  const conversation = (
    <ConversationFrame>
      <AgentHeader
        title={T.title1}
        workspaceLabel={guest ? T.ownerOf(first("aino")) : T.workspace}
        workspaceHref={guest ? "/shared" : `/workspaces/${T.workspace}`}
        activityLabel={working ? T.working : waits ? (guest ? T.waitingGuest : T.waitingOwner) : ""}
        activityKind={working ? "working" : "neutral"}
        activityAnimated={working}
        controlLabel=""
        detailsExpanded={false}
        onToggleDetails={noop}
        settings={{ model: T.model }}
        guideControl={<MpMark />}
      />
      <ConversationStream>
        <SharedViewer.Provider value={guest ? { subject: "ville", owner: NAMES.aino, share: "s-proto", agentId: "mp-kevat", revision: "1" } : undefined}>
          <Thread items={storyItems(story, cfg)} cfg={cfg} story={story} />
        </SharedViewer.Provider>
      </ConversationStream>
      <Composer
        value={draft}
        onChange={setDraft}
        activity={working ? "working" : "idle"}
        selectedWorkingMode={guest ? "follow_up" : "steer"}
        onModeChange={noop}
        onSendNow={send}
        onSteer={send}
        onFollowUp={send}
        onInterrupt={noop}
        idlePlaceholder={waits ? (guest ? T.guestPlaceholder : T.ownerPlaceholder) : guest ? mpt.placeholder : undefined}
        beforeField={<AboveField cfg={cfg} story={story} />}
        modelPicker={<ModelChip compact model={T.modelId} />}
      />
    </ConversationFrame>
  );
  return (
    <MemoryRouter initialEntries={["/c/mp-kevat"]}>
      <StatusBellProvider items={[]}>
        <div className="mpi-frame" data-who={cfg.who} data-dir={cfg.dir} data-device={cfg.device} data-frame-ready>
          <AppShell mobileTitle={T.title1} rail={<Rail cfg={cfg} story={story} />} main={conversation} />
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

const DESK = { w: 1180, h: 760 };
const PHONE = { w: 390, h: 780 };

function Frame({ cfg, label, testId }: { cfg: Cfg; label: string; testId: string }) {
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
      <figcaption>{label}</figcaption>
      <div className="mf-box" ref={box} style={{ height: size.h * scale, maxWidth: size.w }}>
        {scale ? (
          <iframe name={name} srcDoc={frameSource(cfg.theme)} title={label} width={size.w} height={size.h} style={{ transform: `scale(${scale})` }} />
        ) : null}
      </div>
    </figure>
  );
}

type Section = { section: string; cls: string; frames: { cfg: Cfg; label: string; id: string }[] };

function frames(v: number, story: Story, theme: "light" | "dark"): Section[] {
  const base = { theme, story };
  if (v < 2) {
    const dir = (v + 1) as Dir;
    return [
      {
        section: T.desk,
        cls: "mf-two",
        frames: [
          { cfg: { ...base, who: "guest", dir, device: "desk" }, label: T.guestSide, id: "f-guest-desk" },
          { cfg: { ...base, who: "owner", dir, device: "desk" }, label: T.ownerSide, id: "f-owner-desk" },
        ],
      },
      {
        section: T.phone,
        cls: "mf-phones",
        frames: [
          { cfg: { ...base, who: "guest", dir, device: "phone" }, label: T.guestSide, id: "f-guest-phone" },
          { cfg: { ...base, who: "owner", dir, device: "phone" }, label: T.ownerSide, id: "f-owner-phone" },
          { cfg: { ...base, who: "guest", dir, device: "phone", scrolled: true }, label: T.scrolledSide, id: "f-guest-scrolled" },
        ],
      },
    ];
  }
  const all = ([1, 2] as const).flatMap((dir) =>
    (["guest", "owner"] as const).map((who) => ({
      cfg: { ...base, who, dir, device: "phone" as const },
      label: `${T.directions[dir - 1]} · ${who === "guest" ? T.guestSide : T.ownerSide}`,
      id: `f-${dir}-${who}`,
    })),
  );
  return [{ section: T.sideBy, cls: "mf-four", frames: all }];
}

const STEP_BUTTONS: { id: string; label: string; story: Partial<Story> }[] = [
  { id: "st-1", label: T.steps[1], story: { step: 1 } },
  { id: "st-2", label: T.steps[2], story: { step: 2 } },
  { id: "st-3", label: T.steps[3], story: { step: 3 } },
  { id: "st-4a", label: T.decisionSteps.allow, story: { step: 4, decision: "allow" } },
  { id: "st-4d", label: T.decisionSteps.decline, story: { step: 4, decision: "decline" } },
  { id: "st-4w", label: T.decisionSteps.withdraw, story: { step: 4, decision: "withdraw" } },
  { id: "st-5", label: T.steps[5], story: { step: 5 } },
];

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
  // A step chosen from the bar starts that moment fresh, without typed messages.
  const go = (patch: Partial<Story>) => broadcast({ ...storyRef.current, typed: [], ...patch });
  const relaunch = (next: string) => {
    const p = new URLSearchParams(location.search);
    p.set("theme", next);
    p.set("v", String(v + 1));
    location.search = p.toString();
  };
  const current = (b: (typeof STEP_BUTTONS)[number]) => b.story.step === story.step && (b.story.step !== 4 || b.story.decision === story.decision);
  const note = story.step === 4 ? T.decisionNotes[story.decision] : T.stepNotes[story.step];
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
              {STEP_BUTTONS.map((b) => (
                <button key={b.id} type="button" data-testid={b.id} aria-pressed={current(b)} onClick={() => go(b.story)}>
                  {b.label}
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
          {note}
        </p>
      </header>
      <main className="mf-page" key={run}>
        {sections.map((s) => (
          <section key={s.section} className="mf-section">
            <h2>{s.section}</h2>
            <div className={s.cls}>
              {s.frames.map((f) => (
                <Frame key={f.id} cfg={f.cfg} label={f.label} testId={f.id} />
              ))}
            </div>
          </section>
        ))}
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
