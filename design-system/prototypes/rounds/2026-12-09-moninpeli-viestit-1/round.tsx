import { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

export const title = 'Moninpeli: viestit usean ihmisen kesken';
export const check = {
  ready: '.ra-review[data-frames-ready]',
  clicks: [
    ['[data-testid="st-1"]', '[data-testid="st-3"]', '[data-testid="st-2"]'],
    ['[data-testid="st-1"]', '[data-testid="st-3"]', '[data-testid="st-2"]'],
    ['[data-testid="st-1"]', '[data-testid="st-2"]'],
  ],
};
import { DialogTrigger, Dialog as AriaDialog, Heading, Popover } from "react-aria-components";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../../design-system/styles.css";
import "../../../../web/src/app.css";
import { AccountShelf } from "../../../../web/src/components/Account";
import { AgentTurn, ThinkingRow, type TurnStep } from "../../../../web/src/components/AgentTurn";
import { BashToolCard } from "../../../../web/src/components/BashToolCard";
import { AssistantMessage, Composer, ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { FileToolCard } from "../../../../web/src/components/FileToolCard";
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
import { AgentHeader, AgentNavItem, type AgentNavModel, AppShell, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { PiToolUse } from "../../../../web/src/components/PiBlocks";
import { Button } from "../../../../web/src/components/Primitives";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { Surface } from "../../../../web/src/components/Surface";
import { liveText, setPersonalLanguage, useText } from "../../../../web/src/i18n";
import { multiplayerText } from "../../../../web/src/text/multiplayer";
import { statusText } from "../../../../web/src/text/status";
import "../../../../web/src/components/components.css";
import "../../../../web/src/components/ChoiceMenu.css";
import { first, NAMES, type Step, T, type Who } from "./text";
import "./round.css";

// Multiplayer, step 5, round 1: messages among several people (issue
// proto-multiplayer-views). Three questions in one thread: whom the agent
// answers when two people write in quick succession and how the answer says
// it; how the agent's long work stays beside people's messages without
// drowning them; and what someone joining a long conversation sees first.
//
// 1 Vuorotellen: one answer per message in arrival order, the second waits
//   "Jonossa · seuraavana" (step 4's queue tag); each answer carries the
//   Pyytäjä line with a quote of the message it answers; a long answer shows
//   five lines and the production turn's stage rows; the joiner sees a
//   model-written catch-up with the earlier history folded under it.
// 2 Yhdessä: messages that arrive together are read together and answered
//   once, name by name ("Pyytäjät: Ville, Eero"); a long agent turn is one
//   compact block (the answer's first paragraph and one line of work); the
//   joiner's catch-up stays at the top of the view (production's sticky recap
//   place) over the full history in place.
//
// Settled and shown as they are: rail (rail round 2), people chip Merkki and
// its menu (people round 2), own messages right and others left (production).
// Each view is a production layout at a real width in a srcdoc iframe; the
// story lives on the review page and is posted to every frame, so a send in
// any frame reaches every view. Every person and text is synthetic.
setPersonalLanguage("fi");

const SELF_JS = (document.currentScript as HTMLScriptElement | null)?.textContent ?? "";
const noop = () => {};
const REAL_NOW = Date.now();
const mpt = liveText(multiplayerText);

type Dir = 1 | 2;
type Typed = { id: string; who: Who; text: string; time: string };
type Story = { step: Step; typed: Typed[] };
type Role = "owner" | "guest" | "joiner";
type Cfg = { who: Role; dir: Dir; device: "desk" | "phone"; theme: "light" | "dark"; story: Story };
const FRAME: Cfg | null = window.name.startsWith("mpf:") ? (JSON.parse(window.name.slice(4)) as Cfg) : null;
const START: Story = { step: 2, typed: [] };
const ME: Record<Role, Who> = { owner: "aino", guest: "ville", joiner: "maija" };

const act = (patch: Partial<Story>) => parent.postMessage({ mpf: "act", patch }, "*");

// ---------- The story as conversation items ----------

type Item =
  | { k: "line"; id: string; text: string }
  | { k: "fact"; id: string; fact: ConversationLineFact }
  | { k: "msg"; id: string; who: Who; text: string; time: string; tag?: string }
  /** An agent answer: whom it is for and, in direction 1, the message it quotes. */
  | { k: "agent"; id: string; text: string; time: string; live?: boolean; for: Who[]; quote?: string }
  /** The owner's long request: the agent's turn with work and an interim reply. */
  | { k: "turn"; id: string; for: Who[] }
  | { k: "catch"; id: string };

const membership = (id: string, who: Who): Item => ({
  k: "fact",
  id,
  fact: { line_id: id, kind: "membership", event: "joined", subject: who, display_name: NAMES[who] },
});

/** What happened before this round's moment: the catch-up summarizes it. */
function history(): Item[] {
  return [
    { k: "line", id: "l0", text: T.lineStarted },
    { k: "msg", id: "m1", who: "aino", text: T.m1, time: "13.40" },
    { k: "agent", id: "r1", text: T.r1, time: "13.40", for: ["aino"], quote: "m1" },
    membership("j1", "ville"),
    membership("j2", "eero"),
    { k: "msg", id: "h1", who: "ville", text: T.h1, time: "13.48" },
    { k: "msg", id: "h2", who: "eero", text: T.h2, time: "13.50" },
    { k: "msg", id: "hask", who: "aino", text: "Lisää molemmat sivulle ja kirjoita kokoukselle saate.", time: "13.51" },
    { k: "agent", id: "hr", text: T.hr, time: "13.54", for: ["aino"], quote: "hask" },
    { k: "msg", id: "h3", who: "eero", text: T.h3, time: "13.56" },
    { k: "msg", id: "ask", who: "aino", text: T.ask, time: "14.02" },
    { k: "turn", id: "turn", for: ["aino"] },
  ];
}

/** The moment itself: Ville and Eero write twenty seconds apart. */
function now(s: Story, dir: Dir): Item[] {
  const items: Item[] = [
    { k: "msg", id: "qv", who: "ville", text: T.qVille, time: "14.10" },
    { k: "msg", id: "qe", who: "eero", text: T.qEero, time: "14.10", tag: s.step === 1 && dir === 1 ? T.queuedNext : undefined },
  ];
  if (dir === 1) {
    items.push(
      s.step === 1
        ? { k: "agent", id: "av", text: T.aVilleLive, time: "14.10", live: true, for: ["ville"], quote: "qv" }
        : { k: "agent", id: "av", text: T.aVille, time: "14.11", for: ["ville"], quote: "qv" },
    );
    if (s.step > 1) items.push({ k: "agent", id: "ae", text: T.aEero, time: "14.11", for: ["eero"], quote: "qe" });
  } else {
    items.push(
      s.step === 1
        ? { k: "agent", id: "ab", text: T.aBothLive, time: "14.10", live: true, for: ["ville", "eero"] }
        : { k: "agent", id: "ab", text: T.aBoth, time: "14.11", for: ["ville", "eero"] },
    );
  }
  if (s.step === 3) items.push(membership("j3", "maija"));
  for (const t of s.typed) items.push({ k: "msg", id: t.id, who: t.who, text: t.text, time: t.time });
  return items;
}

const messages = (items: Item[]) => items.filter((i) => i.k === "msg" || i.k === "agent" || i.k === "turn").length;

function storyItems(s: Story, cfg: Cfg, historyOpen: boolean): Item[] {
  if (cfg.who !== "joiner") return [...history(), ...now(s, cfg.dir)];
  // The joiner opens the conversation once Maija has joined (step 3).
  const joined = now({ ...s, step: 3 }, cfg.dir);
  // Direction 2 keeps the full history in place; the catch-up is outside the
  // thread, at the top of the view. Direction 1 folds it under the catch-up.
  if (cfg.dir === 2 || historyOpen) return cfg.dir === 1 ? [{ k: "catch", id: "catch" }, ...history(), ...joined] : [...history(), ...joined];
  return [{ k: "catch", id: "catch" }, ...joined];
}

// ---------- Whom an answer is for ----------

function excerpt(text: string, n = 60): string {
  const plain = text.replace(/\*\*|`/g, "").replace(/\s+/g, " ").trim();
  return plain.length > n ? `${plain.slice(0, n - 1).trimEnd()}…` : plain;
}

/** Jump to the quoted message and mark it for a moment, as production's
 * message highlight does. */
function jumpTo(id: string) {
  const el = document.querySelector<HTMLElement>(`[data-item="${id}"]`);
  if (!el) return;
  el.scrollIntoView({ block: "center", behavior: "smooth" });
  const msg = el.querySelector<HTMLElement>(".ah-mp-message, .ah-message");
  if (!msg) return;
  msg.dataset.highlight = "true";
  window.setTimeout(() => delete msg.dataset.highlight, 1600);
}

/** The Pyytäjä line above an agent answer (step 4, round 1): whom it is for,
 * the reader's own name as "sinä" and bold. Direction 1 adds a one-line quote
 * of the message it answers, because the answer is often not next to it. */
function ForLine({ item, me, items, live }: { item: Extract<Item, { k: "agent" | "turn" }>; me: Who; items: Item[]; live?: boolean }) {
  const names = item.for.map((w) => (w === me ? T.youWord : first(w)));
  const mine = item.for.includes(me);
  const label = item.for.length > 1 ? T.forMany(names) : T.forOne(names[0]);
  const quoted = item.k === "agent" && item.quote ? items.find((i) => i.id === item.quote) : undefined;
  return (
    <p className="mpm-for" data-testid="for-line" data-mine={mine || undefined}>
      <Icon name="reply" aria-hidden="true" />
      <span className="mpm-for-who">
        {live ? `${T.answering} · ` : ""}
        {label}
      </span>
      {quoted && quoted.k === "msg" ? (
        <button
          type="button"
          className="mpm-for-quote"
          data-testid="for-quote"
          aria-label={T.jumpTo(first(quoted.who))}
          onClick={() => jumpTo(quoted.id)}
        >
          “{excerpt(quoted.text)}”
        </button>
      ) : null}
    </p>
  );
}

// ---------- The agent's long work ----------

const tool = (key: string, name: string, target: string, body: ReactNode): TurnStep => ({
  kind: "tool",
  key,
  node: (
    <PiToolUse name={name} state="succeeded" targetText={target}>
      {body}
    </PiToolUse>
  ),
});
const T0 = Date.parse("2026-12-09T14:02:10+02:00");

function turnSteps(final: ReactNode): TurnStep[] {
  const steps: TurnStep[] = [
    { kind: "thinking", key: "th", node: <ThinkingRow text={T.think} /> },
    tool("t1", "read", "sivut/tapahtumat.md", <FileToolCard name="read" argumentsText="{}" output={"# Kevään tapahtumat\n\n## Talkoot la 12.4.\n…"} />),
    tool("t2", "bash", "ls lomakkeet asetukset.yml", <BashToolCard command="ls lomakkeet asetukset.yml" output={"ls: lomakkeet: No such file or directory\nasetukset.yml"} />),
    { kind: "text", key: "i1", text: T.interim, node: <Markdown text={T.interim} /> },
    tool("t3", "write", "lomakkeet/talkoot.html", <FileToolCard name="write" argumentsText="{}" output="+64 riviä" />),
    tool("t4", "edit", "sivut/tapahtumat.md", <FileToolCard name="edit" argumentsText="{}" output="+2 riviä" />),
    tool("t5", "bash", "make test", <BashToolCard command="make test" output={"15 testiä, 0 virhettä"} />),
    { kind: "text", key: "f", text: T.long, node: final },
  ];
  const at = [20, 35, 50, 95, 110, 140, 160];
  return steps.map((s, i) => ({ ...s, at: T0 + (at[i] ?? 160) * 1000 }));
}

/** Direction 1: the agent's own words, five lines of them, and the rest one
 * press away. The fade and the button say there is more. */
function Clamped({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mpm-clamp" data-open={open || undefined} data-testid="clamped-answer">
      <div className="mpm-clamp-body">
        <Markdown text={text} />
      </div>
      <Button
        data-testid="clamp-toggle"
        size="row"
        variant="quiet"
        label={open ? T.showLess : T.showAll}
        onPress={() => setOpen(!open)}
      />
    </div>
  );
}

/** Direction 2: the whole turn as one compact block, the first paragraph of
 * the answer (the agent states the result first) and one line of work. */
function CompactTurn() {
  const [open, setOpen] = useState(false);
  const firstPara = T.long.split("\n\n")[0];
  if (open)
    return (
      <div className="mpm-compact" data-open data-testid="compact-turn">
        <AgentTurn steps={turnSteps(<Markdown text={T.long} />)} startedAt={T0} />
        <Button data-testid="compact-toggle" size="row" variant="quiet" label={T.showLess} onPress={() => setOpen(false)} />
      </div>
    );
  return (
    <div className="mpm-compact" data-testid="compact-turn">
      <AssistantMessage streamState="complete" time="14.05" onCopy={noop}>
        <Markdown text={firstPara} />
      </AssistantMessage>
      <p className="mpm-compact-foot">
        <Button data-testid="compact-toggle" size="row" variant="quiet" label={T.showAllWork} onPress={() => setOpen(true)} />
        <span className="mpm-compact-work">{T.workSummary}</span>
      </p>
    </div>
  );
}

function LongTurn({ dir }: { dir: Dir }) {
  if (dir === 2) return <CompactTurn />;
  return <AgentTurn steps={turnSteps(<Clamped text={T.long} />)} startedAt={T0} />;
}

// ---------- The joiner's catch-up ----------

/** Production's Tilannekatsaus card (Surface .ah-recap), here written for the
 * person who joins: marked as the model's, private to them, and with the way
 * to the full history. */
function CatchUp({ dir, folded, onHistory, historyOpen }: { dir: Dir; folded?: number; onHistory?: () => void; historyOpen?: boolean }) {
  const [small, setSmall] = useState(false);
  const toStart = () => {
    const s = document.querySelector<HTMLElement>(".ah-conversation-stream");
    if (s) s.scrollTo({ top: 0, behavior: "smooth" });
  };
  return (
    <Surface as="aside" className={`ah-recap mpm-catch${dir === 1 ? " mpm-catch-inline" : ""}`} data-testid="catch-up" data-small={small || undefined} aria-label={T.catchTitle}>
      <div className="ah-recap-heading">
        <strong>{small ? T.catchShort : T.catchTitle}</strong>
        <span className="ah-recap-grow" />
        {dir === 2 ? (
          <ControlButton data-testid="to-start" variant="quiet" size="inline" aria-label={T.toStart} title={T.toStart} onPress={toStart}>
            <Icon name="top" />
          </ControlButton>
        ) : null}
        {dir === 2 ? (
          <ControlButton
            data-testid="catch-size"
            variant="quiet"
            size="inline"
            aria-label={small ? T.expandCatch : T.collapseCatch}
            title={small ? T.expandCatch : T.collapseCatch}
            aria-expanded={!small}
            onPress={() => setSmall(!small)}
          >
            <Icon name={small ? "down" : "up"} />
          </ControlButton>
        ) : null}
      </div>
      {small ? null : (
        <>
          <p className="mpm-catch-meta">
            <span className="mpm-model-mark" data-testid="model-mark">
              <Icon name="spark" aria-hidden="true" />
              {T.catchMark}
            </span>
            <span>{T.catchMeta(T.historyCount, "14.20")}</span>
          </p>
          <div className="mpm-catch-text">
            <Markdown text={T.catchText} />
          </div>
          <p className="ah-recap-next">
            <strong>{T.catchNextLabel}</strong> {T.catchNext.replace(/^Auki: /, "")}
          </p>
          {dir === 1 ? (
            <div className="mpm-catch-actions">
              <Button
                data-testid="history-toggle"
                size="row"
                variant="secondary"
                label={historyOpen ? T.hideHistory : T.showHistory(folded ?? 0)}
                onPress={onHistory ?? noop}
              />
            </div>
          ) : null}
        </>
      )}
    </Surface>
  );
}

// ---------- The people chip (people round 2, direction 2, unchanged) ----------

type Person = { who: Who; presence: "here" | "away" };
function people(cfg: Cfg, step: Step): Person[] {
  const base: Person[] = [
    { who: "aino", presence: "here" },
    { who: "ville", presence: "here" },
    { who: "eero", presence: "here" },
  ];
  if (cfg.who === "joiner" || step === 3) base.push({ who: "maija", presence: "here" });
  return base;
}

function People({ cfg, step }: { cfg: Cfg; step: Step }) {
  const t = useText(multiplayerText);
  const [open, setOpen] = useState(false);
  const list = people(cfg, step);
  const label = T.peopleLabel(list.length, list.length);
  const me = ME[cfg.who];
  return (
    <DialogTrigger isOpen={open} onOpenChange={setOpen}>
      <ControlButton size="inline" variant="quiet" presentation="pill" className="ah-bg-badge mpc-chip" data-testid="people-open" aria-label={label} title={label}>
        <Icon name="users" className="ah-bg-kind-ic" />
        <span className="ah-bg-n mpc-n">
          <span className="mpc-dot" aria-hidden="true" />
          {list.length}
        </span>
      </ControlButton>
      <Popover placement={cfg.device === "phone" ? "top" : "top end"} offset={8} className="ah-popover mpi-popover" isNonModal shouldFlip={false}>
        <AriaDialog aria-label={T.rowLabel} className="mpi-dialog-root">
          <div className="mpi-menu">
            <Heading slot="title" className="mpi-menu-title">
              {T.rowLabel}
            </Heading>
            <ul className="mpi-people">
              {list.map((p) => (
                <li key={p.who} className="mpi-person">
                  <PersonAvatar subject={p.who} name={NAMES[p.who]} presence={p.presence} />
                  <span className="mpi-person-text">
                    <strong>{p.who === me ? `${NAMES[p.who]} (${t.you})` : NAMES[p.who]}</strong>
                    <span>{p.who === "aino" ? t.roles.owner : t.roles.participant}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </AriaDialog>
      </Popover>
    </DialogTrigger>
  );
}

// ---------- The frame: one production view at one width ----------

function Thread({ items, cfg, onHistory, historyOpen }: { items: Item[]; cfg: Cfg; onHistory: () => void; historyOpen: boolean }) {
  const me = ME[cfg.who];
  const owner = cfg.who === "owner";
  const folded = messages(history());
  return (
    <ConversationTimeline
      state="ready"
      historyMode="pagedAccessible"
      onJumpToLatest={noop}
      emptyLabel={null}
      items={items.map((i) => ({
        id: i.id,
        kind: i.k === "msg" && owner && i.who === "aino" ? "user" : i.k === "agent" || i.k === "turn" ? "assistant" : undefined,
        content: (
          <div data-item={i.id}>
            {i.k === "line" ? (
              <p className="ah-mp-line" role="note">
                <span className="ah-mp-line-mark" aria-hidden="true" />
                {i.text}
              </p>
            ) : i.k === "fact" ? (
              <ConversationLine fact={i.fact} />
            ) : i.k === "catch" ? (
              <CatchUp dir={cfg.dir} folded={folded} onHistory={onHistory} historyOpen={historyOpen} />
            ) : i.k === "msg" ? (
              <>
                {owner && i.who === "aino" ? (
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
                {i.tag ? (
                  <div className="mps-tag-row" data-own={i.who === me || undefined}>
                    <span className="mps-tag" data-tag="next" data-testid="queue-tag">
                      <Icon name="clock" aria-hidden="true" />
                      {i.tag}
                    </span>
                  </div>
                ) : null}
              </>
            ) : i.k === "turn" ? (
              <>
                <ForLine item={i} me={me} items={items} />
                <LongTurn dir={cfg.dir} />
              </>
            ) : (
              <>
                <ForLine item={i} me={me} items={cfg.dir === 1 ? items : []} live={i.live} />
                <AssistantMessage streamState={i.live ? "streaming" : "complete"} time={i.time} onCopy={noop}>
                  <Markdown text={i.text} />
                </AssistantMessage>
              </>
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
  const working = story.step === 1 && cfg.who !== "joiner";
  const owner = cfg.who === "owner";
  const row = {
    agentId: "mp-kevat",
    href: "/c/mp-kevat",
    title: T.title1,
    workspaceId: T.workspace,
    workspaceName: T.workspace,
    changedAt: REAL_NOW - 120_000,
    activity: working ? "working" : "idle",
    activityLabel: working ? T.working : "",
    controlLabel: "",
    detail: owner ? "" : T.ownerOf(NAMES.aino),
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
      sessionActions={<AccountShelf profile={{ name: NAMES[ME[cfg.who]], email: "", avatar_url: "" }} onSettings={noop} onLogout={noop} />}
      now={
        <section className="ah-now" aria-labelledby={id}>
          <h2 className="ah-rail-section-head" id={id}>
            {owner ? T.workspace : mpt.sharedWithYou}
          </h2>
          <ul>
            <AgentNavItem {...row} now={REAL_NOW} />
          </ul>
        </section>
      }
    >
      {owner ? <WorkspaceNavRow name={T.workspace} href={`/workspaces/${T.workspace}`} /> : null}
    </WorkspaceRail>
  );
}

function FrameApp({ cfg }: { cfg: Cfg }) {
  const [story, setStory] = useState(cfg.story);
  const [draft, setDraft] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const owner = cfg.who === "owner";
  const joiner = cfg.who === "joiner";
  const me = ME[cfg.who];
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.data?.mpf !== "story") return;
      setStory(e.data.story as Story);
    };
    window.addEventListener("message", on);
    parent.postMessage({ mpf: "ready", name: window.name }, "*");
    return () => window.removeEventListener("message", on);
  }, []);
  const working = story.step === 1 && !joiner;
  // Each moment is shown as a person following it sees it: at the newest
  // message. The joiner of direction 1 opens at the catch-up (the top of a
  // short view); direction 2's catch-up stays at the top on its own.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the story and fold are the triggers.
  useLayoutEffect(() => {
    const id = requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(".ah-conversation-stream");
      if (!el) return;
      if (joiner && cfg.dir === 1) {
        const mark = document.querySelector<HTMLElement>(historyOpen ? '[data-item="qv"]' : '[data-item="catch"]');
        if (mark) el.scrollTop += mark.getBoundingClientRect().top - el.getBoundingClientRect().top - 8;
        return;
      }
      el.scrollTop = el.scrollHeight;
    });
    return () => cancelAnimationFrame(id);
  }, [story, historyOpen]);
  const send = () => {
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    act({ typed: [...story.typed, { id: `w${story.typed.length}-${me}`, who: me, text, time: "14.22" }] });
  };
  const items = storyItems(story, cfg, historyOpen);
  const conversation = (
    <ConversationFrame>
      <AgentHeader
        title={T.title1}
        workspaceLabel={owner ? T.workspace : T.ownerOf(first("aino"))}
        workspaceHref={owner ? `/workspaces/${T.workspace}` : "/shared"}
        activityLabel={working ? T.working : ""}
        activityKind={working ? "working" : "neutral"}
        activityAnimated={working}
        controlLabel=""
        detailsExpanded={false}
        onToggleDetails={noop}
        settings={{ model: T.model }}
        guideControl={
          <span className="mpi-mark" data-testid="mp-mark">
            <Icon name="users" aria-hidden="true" />
            <span className="mpi-mark-text">{T.mpMark}</span>
          </span>
        }
      />
      <ConversationStream>
        {joiner && cfg.dir === 2 ? <CatchUp dir={2} /> : null}
        <SharedViewer.Provider value={owner ? undefined : { subject: me, owner: NAMES.aino, share: "s-proto", agentId: "mp-kevat", revision: "1" }}>
          <Thread items={items} cfg={cfg} onHistory={() => setHistoryOpen(!historyOpen)} historyOpen={historyOpen} />
        </SharedViewer.Provider>
      </ConversationStream>
      <Composer
        value={draft}
        onChange={setDraft}
        activity={working ? "working" : "idle"}
        selectedWorkingMode={owner ? "steer" : "follow_up"}
        onModeChange={noop}
        onSendNow={send}
        onSteer={send}
        onFollowUp={send}
        onInterrupt={noop}
        idlePlaceholder={owner ? undefined : mpt.placeholder}
        beforeField={
          <section className="ah-bg-strip mpv-row" aria-label={T.rowLabel} data-testid="chip-row">
            <span className="mpv-row-end">
              <People cfg={cfg} step={story.step} />
            </span>
          </section>
        }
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

type Section = { section: string; note?: string; cls: string; frames: { cfg: Cfg; label: string; id: string }[] };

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
        ],
      },
      {
        section: T.joinerSection,
        note: T.joinerNote,
        cls: "mf-joiner",
        frames: [
          { cfg: { ...base, who: "joiner", dir, device: "desk" }, label: `${T.joinerSide} · ${T.desk}`, id: "f-joiner-desk" },
          { cfg: { ...base, who: "joiner", dir, device: "phone" }, label: `${T.joinerSide} · ${T.phone}`, id: "f-joiner-phone" },
        ],
      },
    ];
  }
  const all = ([1, 2] as const).flatMap((dir) =>
    (["guest", "joiner"] as const).map((who) => ({
      cfg: { ...base, who, dir, device: "phone" as const },
      label: `${T.directions[dir - 1]} · ${who === "guest" ? T.guestSide : T.joinerSide}`,
      id: `f-${dir}-${who}`,
    })),
  );
  return [{ section: T.sideBy, cls: "mf-four", frames: all }];
}

const STEPS: Step[] = [1, 2, 3];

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
              {STEPS.map((s) => (
                <button key={s} type="button" data-testid={`st-${s}`} aria-pressed={story.step === s} onClick={() => broadcast({ step: s, typed: [] })}>
                  {T.steps[s]}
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
            {s.note ? <p className="mf-note">{s.note}</p> : null}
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
