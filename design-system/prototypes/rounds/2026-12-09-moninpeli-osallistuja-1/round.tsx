import React, { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

export const title = 'Moninpeli: osallistujan näkymä';
export const check = {
  ready: '.ra-review[data-frames-ready]',
  clicks: [
    ['[data-testid="st-1"]', '[data-testid="st-2"]', '[data-testid="st-4d"]', '[data-testid="st-5"]', '[data-testid="st-4a"]'],
    ['[data-testid="st-1"]', '[data-testid="st-2"]', '[data-testid="st-4d"]', '[data-testid="st-5"]', '[data-testid="st-4a"]'],
    ['[data-testid="st-2"]', '[data-testid="st-3"]'],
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
import { BackgroundStrip } from "../../../../web/src/components/BackgroundStrip";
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
import { first, NAMES, type Step, T, type Who } from "./text";
import "./round.css";

// Multiplayer, step 4: the participant's view (issue proto-multiplayer-views).
// The left rail and people handling are settled (rail round 2 all A; people
// round 2 direction 2 Merkki with round 1's menu), so this round shows only
// what the participant sees and can do inside the conversation, in the order
// it happens to them: they write a request; the agent answers with text only
// and something says the request waits for the owner; the agent works at
// someone's request and they may press Stop; the owner allows or declines;
// with full rights. Rights stay in the people menu, turn state in the
// conversation and the composer: the live test found the production strip
// that mixed them incomprehensible, so neither direction has it.
// The axis is where the two turn facts sit:
// 1 Keskustelussa: the waiting is a Habitat line under the agent's text
//   answer, rewritten in place when the owner decides; who the agent is
//   answering is a small line above its live answer in the conversation.
// 2 Kentän luona: the waiting is a tag on the participant's own message;
//   who the agent is answering is a status in the chip row above the field,
//   before the people chip.
// Stop is the composer's own Stop in both.
//
// Each view is a production layout at a real width in a srcdoc iframe, as in
// the people rounds. The story's state lives on the review page and is posted
// to every frame, so the participant's Send, the owner's Salli / Älä salli
// and either Stop move both views at once. Every person and text is synthetic.
setPersonalLanguage("fi");

const SELF_JS = (document.currentScript as HTMLScriptElement | null)?.textContent ?? "";
const noop = () => {};
const REAL_NOW = Date.now();
const mpt = liveText(multiplayerText);

type Dir = 1 | 2;
type Story = { step: Step; decision: "allow" | "decline"; stopped: boolean; stoppedBy: Who };
type Cfg = { who: "owner" | "guest"; dir: Dir; device: "desk" | "phone"; theme: "light" | "dark"; menu: boolean; story: Story };
const FRAME: Cfg | null = window.name.startsWith("mpf:") ? (JSON.parse(window.name.slice(4)) as Cfg) : null;
const START: Story = { step: 3, decision: "allow", stopped: false, stoppedBy: "ville" };

const act = (patch: Partial<Story>) => parent.postMessage({ mpf: "act", patch }, "*");

// ---------- The story as conversation items ----------

type Wait = "pending" | "allow" | "decline" | "full";
type Item =
  | { k: "line"; id: string; text: string }
  | { k: "fact"; id: string; fact: ConversationLineFact }
  | { k: "owner"; id: string; text: string; time: string }
  | { k: "person"; id: string; who: Who; full?: boolean; text: string; time: string; wait?: Wait }
  | { k: "agent"; id: string; text: string; time: string; live?: boolean }
  | { k: "turn"; id: string; requester: Who }
  | { k: "card"; id: string };

const membership = (id: string, who: Who, event: NonNullable<ConversationLineFact["event"]>): Item => ({
  k: "fact",
  id,
  fact: { line_id: id, kind: "membership", event, subject: who, display_name: NAMES[who] },
});

/** Who the agent is working for right now, or nothing when it is free. */
function turn(s: Story): Who | undefined {
  if (s.stopped) return undefined;
  if (s.step === 3) return "eero";
  if ((s.step === 4 && s.decision === "allow") || s.step === 5) return "ville";
  return undefined;
}

function storyItems(s: Story, cfg: Cfg): Item[] {
  const guest = cfg.who === "guest";
  const d1 = cfg.dir === 1;
  const now = turn(s);
  const live = (requester: Who, item: Item): Item[] => (d1 ? [{ k: "turn", id: `t-${item.id}`, requester }, item] : [item]);
  const stopLine = (requester: Who): Item => ({
    k: "line",
    id: "stop",
    text: guest && requester === "ville" ? T.lineStoppedYou(first(s.stoppedBy)) : T.lineStopped(first(s.stoppedBy), first(requester)),
  });
  const items: Item[] = [
    { k: "line", id: "l0", text: T.lineStarted },
    { k: "owner", id: "m1", text: T.m1, time: "13.40" },
    { k: "agent", id: "r1", text: T.r1, time: "13.40" },
    membership("j1", "ville", "joined"),
    membership("j2", "eero", "joined"),
  ];
  if (s.step === 1) return items;
  if (s.step === 5) {
    items.push(membership("f1", "ville", "full_rights_given"));
    items.push({ k: "person", id: "m5", who: "ville", full: true, text: T.m5, time: "14.10", wait: guest && !d1 ? "full" : undefined });
    if (now) items.push(...live("ville", { k: "agent", id: "r5", text: T.r5, time: "14.10", live: true }));
    else items.push({ k: "agent", id: "r5", text: T.r4stopped, time: "14.10" }, stopLine("ville"));
    return items;
  }
  const decided: Wait = s.step === 4 ? s.decision : "pending";
  items.push({ k: "person", id: "m2", who: "ville", text: T.m2, time: "13.52", wait: guest && !d1 ? decided : undefined });
  items.push({ k: "agent", id: "r2", text: T.r2text, time: "13.52" });
  if (guest && d1) {
    const owner = first("aino");
    const text = decided === "allow" ? T.waitLineAllowed(owner) : decided === "decline" ? T.waitLineDeclined(owner) : T.waitLine(owner);
    items.push({ k: "line", id: "w1", text });
  }
  if (!guest && decided === "pending") items.push({ k: "card", id: "card" });
  if (s.step >= 3) {
    items.push({ k: "person", id: "m3", who: "eero", text: T.m3, time: "13.58" });
    if (s.step === 3 && now) items.push(...live("eero", { k: "agent", id: "r3", text: T.r3, time: "13.58", live: true }));
    else if (s.step === 3) items.push({ k: "agent", id: "r3", text: T.r3stopped, time: "13.58" }, stopLine("eero"));
    else items.push({ k: "agent", id: "r3", text: T.r3done, time: "13.58" });
  }
  if (s.step === 4) {
    // The owner's lines are production's; the participant's direction 1 line
    // above was rewritten in place instead.
    if (!guest) {
      const t = mpt.lines;
      items.push({ k: "line", id: "dec", text: s.decision === "allow" ? t.continueTools(first("ville")) : t.declined(first("ville")) });
    }
    if (s.decision === "allow") {
      if (now) items.push(...live("ville", { k: "agent", id: "r4", text: T.r4, time: "14.03", live: true }));
      else items.push({ k: "agent", id: "r4", text: T.r4stopped, time: "14.03" }, stopLine("ville"));
    }
  }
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

/** Direction 1's turn state: a small line right above the live answer. */
function TurnLine({ requester, guest }: { requester: Who; guest: boolean }) {
  const yours = guest && requester === "ville";
  return (
    <p className="mpv-turn" role="status" data-testid="turn-line" data-yours={yours || undefined}>
      <span className="mpv-pulse" aria-hidden="true" />
      {yours ? T.turnForYou : T.turnFor(first(requester))}
    </p>
  );
}

/** Direction 2's waiting: a tag on the participant's own message. */
function WaitTag({ wait }: { wait: Wait }) {
  const owner = first("aino");
  const text =
    wait === "pending" ? T.waitTag : wait === "allow" ? T.waitTagAllowed(owner) : wait === "decline" ? T.waitTagDeclined(owner) : T.waitTagFull;
  const icon = wait === "pending" ? "clock" : wait === "allow" || wait === "full" ? "check" : "cross";
  return (
    <div className="mpv-tag-row">
      <span className="mpv-tag" data-wait={wait} data-testid="wait-tag">
        <Icon name={icon} aria-hidden="true" />
        {text}
      </span>
      {wait === "pending" ? <span className="mpv-tag-help">{T.waitTagHelp}</span> : null}
    </div>
  );
}

/** Production's WaitingCard (app/MultiplayerOwner.tsx), rebuilt from the same
 * SharedCard and words, with the answer posted to the story. */
function OwnerCard() {
  const t = useText(multiplayerText);
  return (
    <SharedCard
      testId="waiting-card"
      tone="attention"
      title={t.waitingTitle}
      subtitle={t.requester(first("ville"))}
      actions={
        <>
          <Button data-testid="waiting-allow-all" size="row" label={t.allowAll} onPress={() => act({ step: 4, decision: "allow", stopped: false })} />
          <Button data-testid="waiting-approve-each" size="row" variant="secondary" label={t.approveEach} onPress={() => act({ step: 4, decision: "allow", stopped: false })} />
          <Button data-testid="waiting-decline" size="row" variant="quiet" label={t.decline} onPress={() => act({ step: 4, decision: "decline", stopped: false })} />
        </>
      }
    >
      <p>{t.waitingLead}</p>
    </SharedCard>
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
const full = (s: Story) => s.step === 5;

function Menu({ cfg, story }: { cfg: Cfg; story: Story }) {
  const t = useText(multiplayerText);
  const guest = cfg.who === "guest";
  const me: Who = guest ? "ville" : "aino";
  return (
    <div className="mpi-menu" data-testid="people-menu">
      <Heading slot="title" className="mpi-menu-title">
        {T.menuTitle}
      </Heading>
      {guest ? (
        <section className="mpi-rights" data-testid="guest-rights" data-role={full(story) ? "full_rights" : "participant"}>
          <p className="mpi-sub">
            {T.rightsTitle}
            <span className="mpi-tag">{t.roles[full(story) ? "full_rights" : "participant"]}</span>
          </p>
          <p>{full(story) ? T.rightsFull(NAMES.aino) : T.rightsParticipant(NAMES.aino)}</p>
          <p className="mpi-sub">{T.stopTitle}</p>
          <p>{T.stopText}</p>
        </section>
      ) : null}
      <ul className="mpi-people">
        {PEOPLE.map((p) => {
          const role = p.who === "aino" ? T.roleOwner : p.who === "ville" && full(story) ? t.roles.full_rights : t.roles.participant;
          const typing = !guest && p.who === "ville" && story.step === 1;
          const state = typing ? T.states.typing : p.presence === "here" ? T.states.here : T.states.away;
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

function People({ cfg, story }: { cfg: Cfg; story: Story }) {
  const [open, setOpen] = useState(cfg.menu);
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
          <Menu cfg={cfg} story={story} />
        </AriaDialog>
      </Popover>
    </DialogTrigger>
  );
}

/** The row above the field: the people chip last, as agreed. Direction 2
 * puts the turn state at the row's start while the agent works. */
function ChipRow({ cfg, story }: { cfg: Cfg; story: Story }) {
  const now = turn(story);
  const yours = cfg.who === "guest" && now === "ville";
  return (
    <section className="ah-bg-strip mpv-row" aria-label={T.rowLabel} data-testid="chip-row">
      {cfg.dir === 2 && now ? (
        <span className="mpv-state" role="status" data-testid="turn-row" data-yours={yours || undefined}>
          <span className="mpv-pulse" aria-hidden="true" />
          <span className="mpv-state-text">{yours ? T.turnRowYou : T.turnRow(first(now))}</span>
        </span>
      ) : null}
      <span className="mpv-row-end">
        <People cfg={cfg} story={story} />
      </span>
    </section>
  );
}

// ---------- The frame: one production view at one width ----------

function Thread({ items, guest }: { items: Item[]; guest: boolean }) {
  return (
    <ConversationTimeline
      state="ready"
      historyMode="pagedAccessible"
      onJumpToLatest={noop}
      emptyLabel={null}
      items={items.map((i) => ({
        id: i.id,
        kind: i.k === "owner" && !guest ? "user" : i.k === "agent" ? "assistant" : i.k === "card" ? "question" : undefined,
        content: (
          <div data-item={i.id}>
            {i.k === "line" ? (
              <Line>{i.text}</Line>
            ) : i.k === "fact" ? (
              <ConversationLine fact={i.fact} />
            ) : i.k === "card" ? (
              <OwnerCard />
            ) : i.k === "turn" ? (
              <TurnLine requester={i.requester} guest={guest} />
            ) : i.k === "owner" ? (
              guest ? (
                <ParticipantMessage at={i.time} fact={{ message_id: i.id, subject: "aino", display_name: NAMES.aino, role: "owner" as unknown as "participant", text: i.text }} />
              ) : (
                <UserMessage sourceText={i.text} onCopy={noop} time={i.time}>
                  <Markdown text={i.text} />
                </UserMessage>
              )
            ) : i.k === "person" ? (
              <>
                <ParticipantMessage
                  at={i.time}
                  fact={{ message_id: i.id, subject: i.who, display_name: NAMES[i.who], role: i.full ? "full_rights" : "participant", text: i.text }}
                />
                {i.wait ? <WaitTag wait={i.wait} /> : null}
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

function Rail({ cfg, working }: { cfg: Cfg; working: boolean }) {
  const status = useText(statusText);
  const id = useId();
  const row: AgentNavModel = {
    agentId: "mp-kevat",
    href: "/c/mp-kevat",
    title: T.title1,
    workspaceId: T.workspace,
    workspaceName: T.workspace,
    changedAt: REAL_NOW - 120_000,
    activity: working ? "working" : "idle",
    activityLabel: working ? T.working : "",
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
  const [draft, setDraft] = useState(guest && cfg.story.step === 1 ? T.draft : "");
  const [extra, setExtra] = useState<Item[]>([]);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.data?.mpf !== "story") return;
      const next = e.data.story as Story;
      setStory(next);
      setExtra([]);
      setDraft(guest && next.step === 1 ? T.draft : "");
    };
    window.addEventListener("message", on);
    parent.postMessage({ mpf: "ready", name: window.name }, "*");
    return () => window.removeEventListener("message", on);
  }, [guest]);
  const now = turn(story);
  const working = !!now;
  // Each moment is shown at its newest message, as a person following it sees it.
  useLayoutEffect(() => {
    const id = requestAnimationFrame(() => {
      for (const el of Array.from(document.querySelectorAll<HTMLElement>(".ah-conversation-stream, .ah-conversation-stream *")))
        if (el.scrollHeight > el.clientHeight + 4 && getComputedStyle(el).overflowY !== "visible") el.scrollTop = el.scrollHeight;
    });
    return () => cancelAnimationFrame(id);
  }, [story, extra]);
  const send = () => {
    const text = draft.trim();
    if (!text) return;
    if (guest && story.step === 1) {
      act({ step: 2, stopped: false });
      return;
    }
    setDraft("");
    setExtra((x) => [...x, guest ? { k: "person", id: `s${x.length}`, who: "ville", full: full(story), text, time: "14.12" } : { k: "owner", id: `s${x.length}`, text, time: "14.12" }]);
  };
  const conversation = (
    <ConversationFrame>
      <AgentHeader
        title={T.title1}
        workspaceLabel={guest ? T.ownerOf(first("aino")) : T.workspace}
        workspaceHref={guest ? "/shared" : `/workspaces/${T.workspace}`}
        activityLabel={working ? T.working : ""}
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
          <Thread items={[...storyItems(story, cfg), ...extra]} guest={guest} />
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
        onInterrupt={() => act({ stopped: true, stoppedBy: guest ? "ville" : "aino" })}
        idlePlaceholder={guest ? mpt.placeholder : undefined}
        beforeField={<ChipRow cfg={cfg} story={story} />}
        modelPicker={<ModelChip compact model={T.modelId} />}
      />
    </ConversationFrame>
  );
  return (
    <MemoryRouter initialEntries={["/c/mp-kevat"]}>
      <StatusBellProvider items={[]}>
        <div className="mpi-frame" data-who={cfg.who} data-dir={cfg.dir} data-device={cfg.device} data-frame-ready>
          <AppShell mobileTitle={T.title1} rail={<Rail cfg={cfg} working={working} />} main={conversation} />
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
  const guestMenu = story.step === 5;
  if (v < 2) {
    const dir = (v + 1) as Dir;
    return [
      {
        section: T.desk,
        cls: "mf-two",
        frames: [
          { cfg: { ...base, who: "guest", dir, device: "desk", menu: guestMenu }, label: T.guestSide, id: "f-guest-desk" },
          { cfg: { ...base, who: "owner", dir, device: "desk", menu: false }, label: T.ownerSide, id: "f-owner-desk" },
        ],
      },
      {
        section: T.phone,
        cls: "mf-phones",
        frames: [
          { cfg: { ...base, who: "guest", dir, device: "phone", menu: false }, label: T.guestSide, id: "f-guest-phone" },
          { cfg: { ...base, who: "owner", dir, device: "phone", menu: false }, label: T.ownerSide, id: "f-owner-phone" },
        ],
      },
    ];
  }
  const both = (device: "desk" | "phone") =>
    ([1, 2] as const).map((dir) => ({ cfg: { ...base, who: "guest" as const, dir, device, menu: false }, label: T.directions[dir - 1], id: `f-${device}-${dir}` }));
  return [
    { section: T.sideDesk, cls: "mf-two", frames: both("desk") },
    { section: T.sidePhone, cls: "mf-phones", frames: both("phone") },
  ];
}

const STEP_BUTTONS: { id: string; label: string; story: Partial<Story> }[] = [
  { id: "st-1", label: T.steps[1], story: { step: 1 } },
  { id: "st-2", label: T.steps[2], story: { step: 2 } },
  { id: "st-3", label: T.steps[3], story: { step: 3 } },
  { id: "st-4a", label: `${T.steps[4]}: ${T.decisions.allow}`, story: { step: 4, decision: "allow" } },
  { id: "st-4d", label: `${T.steps[4]}: ${T.decisions.decline}`, story: { step: 4, decision: "decline" } },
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
  const go = (patch: Partial<Story>) => broadcast({ ...storyRef.current, stopped: false, ...patch });
  const relaunch = (next: string) => {
    const p = new URLSearchParams(location.search);
    p.set("theme", next);
    p.set("v", String(v + 1));
    location.search = p.toString();
  };
  const current = (b: (typeof STEP_BUTTONS)[number]) => b.story.step === story.step && (b.story.step !== 4 || b.story.decision === story.decision);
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
          {T.stepNotes[story.step]}
          {story.stopped ? ` ${T.lineStopped(first(story.stoppedBy), story.step === 3 ? first("eero") : first("ville"))}` : ""}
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
