import React, { type ReactNode, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

export const title = 'Moninpeli 5: painike C2a-otsakkeessa';
export const check = {
  ready: '.ra-bar',
  clicks: [
    ['[data-testid="mp-start"]'],
    ['[data-testid="mp-start"]'],
    ['[data-testid="mp-split"]', '[data-testid="split-mp"]'],
  ],
};
import {
  Dialog as AriaDialog,
  DialogTrigger,
  Heading,
  Menu,
  MenuTrigger,
  Modal,
  ModalOverlay,
  Popover,
  Text,
} from "react-aria-components";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../../design-system/styles.css";
import "../../../../web/src/app.css";
import type { StartPage } from "../../../../web/src/app/composerReads";
import type { Workspace } from "../../../../web/src/app/snapshot";
import { AccountShelf } from "../../../../web/src/components/Account";
import { AssistantMessage, Composer, ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { ControlButton, ControlMenuItem } from "../../../../web/src/components/ControlElements";
import type { ComposerSources } from "../../../../web/src/components/composer/Composer";
import "../../../../web/src/components/ChoiceMenu.css";
import { type HomeConversation, HomeConversationGrid, useCardArchiveAction } from "../../../../web/src/components/HomeWorkspaces";
import { Icon } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { PersonAvatar } from "../../../../web/src/components/Multiplayer";
import {
  AgentHeader,
  AgentNavItem,
  type AgentNavModel,
  AppShell,
  WorkspaceNavRow,
  WorkspaceRail,
} from "../../../../web/src/components/Navigation";
import { Checkbox } from "../../../../web/src/components/Primitives";
import { StartHere } from "../../../../web/src/components/StartHere";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { WorkspaceActions, WorkspacePathCopy } from "../../../../web/src/components/WorkspaceActions";
import { WorkspaceGitLayer } from "../../../../web/src/components/WorkspaceGitLayer";
import { WorkspaceIcon, type WorkspaceIconModel } from "../../../../web/src/components/WorkspaceIcon";
import { WorkspaceIntro } from "../../../../web/src/components/WorkspaceIntro";
import { WorkspaceStrip } from "../../../../web/src/components/WorkspaceStrip";
import { liveText, setPersonalLanguage, useText } from "../../../../web/src/i18n";
import { statusText } from "../../../../web/src/text/status";
import { workspacePageText } from "../../../../web/src/text/workspacePage";
import "../../../../web/src/components/components.css";
import { first, INVITABLE, type Keys, list, MODEL_FOR, type ModelId, NAMES, T, type Who } from "./text";
// After the components, as WorkspacePage imports them, so the C2a rules win over the strip's own.
import "../../../../web/src/app/WorkspacePage.css";
import "../../../../web/src/app/WorkspaceHeader.css";
import "./round.css";

// Multiplayer conversations, round 5: the Moninpeli button on the C2a header.
// Jari 1.12.2026: round 4 used the old workspace header; the C2a header
// (Kuvake, Nimi and Ääni tiles with the action column on their right,
// until now behind the experimental flag workspace-header-c2a) becomes the
// standard one, so the round is redone on it. The front page is rendered as
// WorkspacePage writes it with that flag on, and only the Moninpeli action's
// place in the header's action column varies:
// 1 Sanana: a labelled Moninpeli button on the column's second
//   row under Uusi keskustelu; Uusi worktree becomes a small icon so the
//   header keeps its height. On a phone both words share the first row.
// 2 Kuvakkeena: a small icon button first in the small-button row, the
//   header otherwise as it is; an icon on the phone too.
// 3 Nuolena: a chevron joined to Uusi keskustelu opens a
//   menu with Uusi keskustelu and Moninpeli…
// Each continues into round 3's Ketä kutsut and the same new multiplayer
// conversation (a declined invitation is a line, the owner may write and the
// agent answers before anyone joins).
// Production pieces: AppShell, WorkspaceRail, AgentNavItem, WorkspaceNavRow,
// AccountShelf, WorkspaceStrip (C2a: headingPath and actions),
// WorkspaceActions (c2a), WorkspacePathCopy, WorkspaceIcon, WorkspaceIntro,
// WorkspaceGitLayer, HomeConversationGrid, AgentHeader, ConversationFrame,
// ConversationTimeline, UserMessage, AssistantMessage, Composer, ModelChip,
// ControlButton, ControlMenuItem, Checkbox, PersonAvatar and the front
// page's own CSS. WorkspacePage itself is an app component bound to the host
// store; its C2a markup is repeated here around those components. The
// round's control is placed into WorkspaceActions' group by a portal, so the
// group stays the production component. Every person, workspace and text is
// synthetic.
setPersonalLanguage("fi");

const params = new URLSearchParams(location.search);
const noop = () => {};
const REAL_NOW = Date.now();
const theme = initialTheme(["light", "dark"]) as "light" | "dark";
const pick = <V extends string>(v: string | null, all: readonly V[], d: V) =>
  (all as readonly string[]).includes(v ?? "") ? (v as V) : d;
const KEYS: Keys[] = ["own", "site", "none", "off"];
const current = { keys: pick(params.get("keys"), KEYS, "own") };
let toastSink: (m: string) => void = noop;
const Dir = React.createContext(0);
const wpt = liveText(workspacePageText);

// ---------- Synthetic host facts ----------

const WS: Workspace = {
  workspace_id: "ws_proto_yhdistys",
  path: T.fullPath,
  name: T.workspace,
  kind: "git_main_worktree",
  git_remote: "github",
  git_summary: { branch: "main", dirty_count: 0, github_repo: T.repo },
  visibility: "visible",
  mutation_state: "allowed",
  presence: "present",
  facts: [],
};
const ICON: WorkspaceIconModel = { name: T.workspace, glyph: { letters: "YS", hue: 150 }, show: { kind: "glyph" }, source: "derived" };
const PAGE: StartPage = { title: T.startTitle, body: T.startBody, goals: T.goals };
const SOURCES: ComposerSources = {
  commands: async () => ({ answered_by: "helper", commands: [] }),
  files: async () => ({
    files: [{ path: "data/jasenet.csv" }, { path: "sivut/tapahtumat.md" }, { path: "Makefile" }],
    matched: 3,
    truncated: false,
  }),
  workspaceName: T.workspace,
};
// The mic beside Send, as production shows it; pressing it is not part of the round.
const SPEECH = { onOpenSettings: () => toastSink(T.notHere) };

// ---------- The owner's multiplayer world (round 3) ----------

type Member = { who: Who; state: "invited" | "here" | "declined" };
type Item = { k: "line" | "me" | "agent"; id: string; text: string };
type World = { title: string; model: ModelId; members: Member[]; items: Item[]; seq: number; draft: string };

const newWorld = (model: ModelId, draft = ""): World => ({
  title: T.defaultTitle(first("aino")),
  model,
  members: [],
  items: [{ k: "line", id: "s0", text: T.lineStarted(T.modelShort[model], T.route[model]) }],
  seq: 1,
  draft,
});
const invite = (w: World, who: Who[]): World =>
  who.length
    ? {
        ...w,
        seq: w.seq + 1,
        members: [...w.members.filter((m) => !who.includes(m.who)), ...who.map((s) => ({ who: s, state: "invited" as const }))],
        items: [...w.items, { k: "line", id: `i${w.seq}`, text: T.lineInvited(list(who)) }],
      }
    : w;
const answer = (w: World, who: Who, state: "here" | "declined"): World => ({
  ...w,
  seq: w.seq + 1,
  members: w.members.map((m) => (m.who === who ? { ...m, state } : m)),
  items: [...w.items, { k: "line", id: `a${w.seq}`, text: state === "here" ? T.lineJoined(first(who)) : T.lineDeclined(first(who)) }],
});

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
    <span className="mp5-mark" data-testid="mp-mark">
      <Icon name="users" aria-hidden="true" />
      <span className="mp5-mark-text">{T.mpMark}</span>
    </span>
  );
}

function Window({ label, testId, onClose, children, alert = false }: { label: string; testId: string; onClose: () => void; children: ReactNode; alert?: boolean }) {
  return (
    <ModalOverlay isOpen isDismissable className="ah-overlay" onOpenChange={(o) => !o && onClose()}>
      <Modal className="ah-modal">
        <AriaDialog className="ah-dialog ah-helper-dialog mp5-dialog" role={alert ? "alertdialog" : "dialog"} aria-label={label} data-testid={testId}>
          {children}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}

function PeoplePicker({ chosen, setChosen, exclude = [], testId }: { chosen: Who[]; setChosen: (w: Who[]) => void; exclude?: Who[]; testId: string }) {
  const people = INVITABLE.filter((p) => !exclude.includes(p));
  return (
    <fieldset className="mp5-picker" data-testid={testId}>
      <legend className="ah-field-label">{T.inviteLabel}</legend>
      {people.length ? (
        <ul>
          {people.map((who) => (
            <li key={who}>
              <PersonAvatar subject={who} name={NAMES[who]} />
              <Checkbox
                data-testid={`pick-${who}`}
                label={NAMES[who]}
                checked={chosen.includes(who)}
                onChange={(on) => setChosen(on ? [...chosen, who] : chosen.filter((c) => c !== who))}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mp5-help">{T.pickerNone}</p>
      )}
      <p className="mp5-help">{T.pickerNote}</p>
    </fieldset>
  );
}

type Start = { model: ModelId; who: Who[] };

/** Ketä kutsut, round 3's chosen step: only whom to invite; the model is a line. */
function PeopleMenu({ keys, onStart, onClose }: { keys: Keys; onStart: (s: Start) => void; onClose: () => void }) {
  const [chosen, setChosen] = useState<Who[]>([]);
  const model = MODEL_FOR[keys === "site" ? "site" : "own"];
  return (
    <AriaDialog className="mp5-menu" aria-label={T.popTitle} data-testid="start-menu">
      <Heading slot="title" className="mp5-menu-title">
        {T.popTitle}
      </Heading>
      <PeoplePicker chosen={chosen} setChosen={setChosen} testId="start-people" />
      <p className="mp5-help mp5-model-line" data-testid="start-model-line">
        {T.modelFromSettings(T.models[model])}
      </p>
      <div className="ah-dialog-actions">
        <ControlButton size="row" variant="quiet" data-testid="start-cancel" onPress={onClose}>
          {T.cancel}
        </ControlButton>
        <ControlButton size="row" variant="primary" data-testid="start-confirm" onPress={() => onStart({ model, who: chosen })}>
          {T.startAndInvite(chosen.length)}
        </ControlButton>
      </div>
    </AriaDialog>
  );
}

function NoKeyDialog({ onClose }: { onClose: () => void }) {
  return (
    <Window label={T.noKeyTitle} testId="nokey-dialog" onClose={onClose} alert>
      <Heading slot="title">{T.noKeyTitle}</Heading>
      <p>{T.noKeyBody}</p>
      <div className="ah-dialog-actions">
        <ControlButton size="row" variant="quiet" data-testid="nokey-cancel" onPress={onClose}>
          {T.cancel}
        </ControlButton>
        <ControlButton
          size="row"
          variant="primary"
          data-testid="nokey-settings"
          autoFocus
          onPress={() => {
            onClose();
            toastSink(T.toSettings);
          }}
        >
          {T.openSettings}
        </ControlButton>
      </div>
    </Window>
  );
}

/** A slot inside a production element's DOM, so the round's control sits
 * among production's own controls without copying the component. */
function useSlot(root: React.RefObject<HTMLElement | null>, anchor: string, where: "before" | "after", on: boolean) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (!on) return;
    const at = root.current?.querySelector<HTMLElement>(anchor);
    if (!at) return;
    const el = document.createElement("span");
    el.className = "mp5-slot";
    at.parentElement!.insertBefore(el, where === "before" ? at : at.nextSibling);
    setSlot(el);
    return () => {
      el.remove();
      setSlot(null);
    };
  }, [root, anchor, where, on]);
  return slot;
}

// ---------- The frame ----------

const row = (agentId: string, title: string, detail: string, selected: boolean, mp: boolean): AgentNavModel => ({
  agentId: mp ? `mp-${agentId}` : agentId,
  href: `/workspaces/${T.workspace}?conversation=${agentId}`,
  title,
  workspaceId: T.workspace,
  workspaceName: T.workspace,
  changedAt: REAL_NOW - 120_000,
  activity: "idle",
  activityLabel: "",
  controlLabel: "",
  detail,
  selected,
});

function Rail({ rows, onRow, onWorkspace, front }: { rows: AgentNavModel[]; onRow: (id: string) => void; onWorkspace: () => void; front: boolean }) {
  const status = useText(statusText);
  const id = useId();
  return (
    <WorkspaceRail
      collapsed={false}
      serverLabel="Habitat"
      connectionLabel={status.connected}
      connectionTone="success"
      filterValue=""
      resultSummary="2"
      listState="ready"
      adaptive={{ places: [{ id: "home", testId: "home-link", label: "Etusivu", href: "/workspaces" }], search: { label: "Hae", keyHint: "/", onOpen: noop }, filter: false }}
      onToggle={noop}
      onFilter={noop}
      onRefresh={noop}
      sessionActions={<AccountShelf profile={{ name: NAMES.aino, email: "", avatar_url: "" }} onSettings={noop} onLogout={noop} />}
      now={
        <div
          style={{ display: "contents" }}
          onClickCapture={(e) => {
            const li = (e.target as HTMLElement).closest<HTMLElement>("[data-testid^='agent-item-']");
            if (li) onRow(li.dataset.testid!.slice("agent-item-".length));
          }}
        >
          <section className="ah-now" data-testid="rail-conversations" aria-labelledby={id}>
            <h2 className="ah-rail-section-head" id={id}>
              {T.workspace}
            </h2>
            <ul>
              {rows.map((r) => (
                <AgentNavItem key={r.agentId} {...r} now={REAL_NOW} />
              ))}
            </ul>
          </section>
        </div>
      }
    >
      <div style={{ display: "contents" }} onClickCapture={onWorkspace}>
        <WorkspaceNavRow name={T.workspace} href={`/workspaces/${T.workspace}`} selected={front} />
      </div>
      <WorkspaceNavRow name="kotikirjasto" href="/workspaces/kotikirjasto" />
    </WorkspaceRail>
  );
}

function Shell({ title, rail, children }: { title: string; rail: ReactNode; children: ReactNode }) {
  return (
    <StatusBellProvider items={[]}>
      <AppShell mobileTitle={title} rail={rail} main={children} />
    </StatusBellProvider>
  );
}

// ---------- The buttons: one per direction ----------

/** 1 Sanana sarakkeessa: a labelled secondary button on the column's second row. */
function WordButton({ keys, open, setOpen, onNoKey, onStart }: { keys: Keys; open: boolean; setOpen: (o: boolean) => void; onNoKey: () => void; onStart: (s: Start) => void }) {
  const button = (
    <ControlButton
      data-testid="mp-start"
      size="row"
      variant="secondary"
      className="mp5-word"
      aria-label={T.mpStartLabel}
      onPress={keys === "none" ? onNoKey : undefined}
    >
      <Icon name="users" />
      <span>{T.mpButton}</span>
    </ControlButton>
  );
  if (keys === "none") return button;
  return (
    <DialogTrigger isOpen={open} onOpenChange={setOpen}>
      {button}
      <Popover placement="bottom end" className="ah-popover mp5-popover" offset={6}>
        <PeopleMenu keys={keys} onStart={onStart} onClose={() => setOpen(false)} />
      </Popover>
    </DialogTrigger>
  );
}

/** 2 Kuvakkeena: a small icon button first in the small-button row, named and with a hint. */
function IconButton({ keys, open, setOpen, onNoKey, onStart }: { keys: Keys; open: boolean; setOpen: (o: boolean) => void; onNoKey: () => void; onStart: (s: Start) => void }) {
  const button = (
    <ControlButton
      data-testid="mp-start"
      size="row"
      variant="secondary"
      presentation="icon"
      className="mp5-icon"
      aria-label={T.mpStartLabel}
      title={T.mpHint}
      tooltip={T.mpHint}
      onPress={keys === "none" ? onNoKey : undefined}
    >
      <Icon name="users" />
    </ControlButton>
  );
  if (keys === "none") return button;
  return (
    <DialogTrigger isOpen={open} onOpenChange={setOpen}>
      {button}
      <Popover placement="bottom end" className="ah-popover mp5-popover" offset={6}>
        <PeopleMenu keys={keys} onStart={onStart} onClose={() => setOpen(false)} />
      </Popover>
    </DialogTrigger>
  );
}

/** 3 Uuden keskustelun nuoli: Uusi keskustelu keeps its one press; the chevron's menu holds Moninpeli. */
function SplitChevron({ keys, open, setOpen, onNew, onNoKey, onStart }: {
  keys: Keys;
  open: boolean;
  setOpen: (o: boolean) => void;
  onNew: () => void;
  onNoKey: () => void;
  onStart: (s: Start) => void;
}) {
  const [menu, setMenu] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <>
      <MenuTrigger isOpen={menu} onOpenChange={setMenu}>
        <ControlButton ref={ref} data-testid="mp-split" size="row" variant="primary" presentation="icon" className="mp5-split" aria-label={T.splitLabel}>
          <span aria-hidden="true" className="ah-menu-chevron" />
        </ControlButton>
        <Popover placement="bottom end" className="ah-popover ah-choice-popover mp5-split-menu">
          <Menu
            aria-label={T.splitLabel}
            onAction={(key) => {
              setMenu(false);
              if (key === "new") onNew();
              else if (keys === "none") onNoKey();
              else setOpen(true);
            }}
          >
            <ControlMenuItem id="new" data-testid="split-new" className="ah-single-choice-item" textValue={T.menuOrdinary}>
              <Icon name="plus" aria-hidden="true" />
              <span className="ah-choice-option">
                <Text slot="label">{T.menuOrdinary}</Text>
                <Text slot="description">{T.menuOrdinaryNote}</Text>
              </span>
            </ControlMenuItem>
            <ControlMenuItem id="mp" data-testid="split-mp" className="ah-single-choice-item" textValue={T.menuMp}>
              <Icon name="users" aria-hidden="true" />
              <span className="ah-choice-option">
                <Text slot="label">{T.menuMp}</Text>
                <Text slot="description">{T.menuMpNote}</Text>
              </span>
            </ControlMenuItem>
          </Menu>
        </Popover>
      </MenuTrigger>
      <Popover triggerRef={ref} isOpen={open} onOpenChange={setOpen} placement="bottom end" className="ah-popover mp5-popover" offset={6}>
        <PeopleMenu keys={keys} onStart={onStart} onClose={() => setOpen(false)} />
      </Popover>
    </>
  );
}

// ---------- The workspace's front page (production pieces) ----------

function FrontPage({ mp, slotButton, onNew, onGoal }: { mp?: World; slotButton?: { node: ReactNode; anchor: string; where: "before" | "after" }; onNew: () => void; onGoal: () => void }) {
  const archiveAction = useCardArchiveAction(undefined);
  const [git, setGit] = useState(false);
  const page = useRef<HTMLDivElement>(null);
  const slot = useSlot(page, `[data-testid='workspace-actions'] ${slotButton?.anchor ?? ""}`, slotButton?.where ?? "before", !!slotButton);
  const open: HomeConversation[] = [
    ...(mp ? [{ id: "mp-uusi", title: mp.title }] : []),
    ...T.open,
  ].map((c) => ({
    id: c.id,
    href: `/workspaces/${T.workspace}?conversation=${c.id}`,
    title: c.title,
    workspace: T.workspace,
    workspaceId: WS.workspace_id,
    browserSession: true,
    process: "daemon_managed_live",
    attention: "seen",
  }));
  // As WorkspacePage writes it with workspace-header-c2a on: no separate
  // head, the strip carries the path under the name and the action column.
  return (
    <div className="ah-workspace-page" ref={page} data-testid="workspace-page" data-header-c2a>
      <WorkspaceStrip
        headingPath={
          <div className="ws-heading-path" data-testid="workspace-path">
            <code title={T.fullPath}>{T.workspacePath}</code>
            <WorkspacePathCopy path={T.fullPath} inline />
          </div>
        }
        actions={
          <WorkspaceActions
            page
            c2a
            workspace={WS}
            onNew={onNew}
            onNewWorktree={() => toastSink(T.notHere)}
            onHide={() => toastSink(T.notHere)}
            settingsAvailable
            onDelete={() => toastSink(T.notHere)}
          />
        }
        workspaceId={WS.workspace_id}
        icon={<WorkspaceIcon icon={ICON} size="l" />}
        iconFrom="derived"
        name={T.workspace}
        folder={T.workspacePath}
        onRename={() => toastSink(T.notHere)}
        sound="kalimba"
        defaultSound="kalimba"
        length="short"
        enabled={false}
        onChooseSound={() => toastSink(T.notHere)}
        onPreview={noop}
      />
      {slot && slotButton ? createPortal(slotButton.node, slot) : null}
      <WorkspaceIntro page={PAGE} state="ready" onRetry={noop} onGoal={onGoal} onCreatePage={noop} />
      <div className="ah-workspace-git">
        <WorkspaceGitLayer label={wpt.gitLabel("main", 0)} title={`Git · ${T.workspace}`} open={git} onOpenChange={setGit}>
          <p role="status">{T.notHere}</p>
        </WorkspaceGitLayer>
        <span className="ah-workspace-summary" />
      </div>
      <section data-testid="open-conversations" aria-label={wpt.openConversations}>
        <h2>
          {wpt.open} <span>{open.length}</span>
        </h2>
        <HomeConversationGrid conversations={open} archiveAction={archiveAction} />
      </section>
    </div>
  );
}

// ---------- The new conversation's start view (production pieces) ----------

function Header({ title, model, mp }: { title: string; model: string; mp: boolean }) {
  return (
    <AgentHeader
      title={title}
      workspaceLabel={T.workspace}
      workspaceHref={`/workspaces/${T.workspace}`}
      activityLabel=""
      controlLabel=""
      detailsExpanded={false}
      onToggleDetails={noop}
      settings={{ model }}
      guideControl={mp ? <MpMark /> : undefined}
    />
  );
}

function NewConversation({ draft, setDraft }: { draft: string; setDraft: (v: string) => void }) {
  return (
    <ConversationFrame>
      <Header title={T.newConversation} model={T.ordinaryModel} mp={false} />
      <ConversationStream>
        <StartHere page={PAGE} state="ready" onRetry={noop} onGoal={() => toastSink(T.goalNotInRound)} />
      </ConversationStream>
      <Composer
        value={draft}
        onChange={setDraft}
        activity="idle"
        selectedWorkingMode="steer"
        onModeChange={noop}
        onSendNow={() => toastSink(T.notInRound)}
        onSteer={noop}
        onFollowUp={noop}
        sources={SOURCES}
        csrf="prototype"
        speech={SPEECH}
        modelPicker={
          <ModelChip compact model={T.ordinaryModel} thinking="medium" />
        }
      />
    </ConversationFrame>
  );
}

// ---------- The new multiplayer conversation (round 3's choices) ----------

function Thread({ items }: { items: Item[] }) {
  return (
    <ConversationTimeline
      state="ready"
      historyMode="pagedAccessible"
      onJumpToLatest={noop}
      emptyLabel={null}
      items={items.map((i) => ({
        id: i.id,
        kind: i.k === "me" ? "user" : i.k === "agent" ? "assistant" : undefined,
        content: (
          <div data-item={i.id}>
            {i.k === "line" ? (
              <Line>{i.text}</Line>
            ) : i.k === "me" ? (
              <UserMessage sourceText={i.text} onCopy={noop} time="14.02">
                <Markdown text={i.text} />
              </UserMessage>
            ) : (
              <div data-testid="agent-reply">
                <AssistantMessage streamState="complete" time="14.03" onCopy={noop}>
                  <Markdown text={i.text} />
                </AssistantMessage>
              </div>
            )}
          </div>
        ),
      }))}
    />
  );
}

function PeopleBand({ w, onInvite }: { w: World; onInvite: () => void }) {
  const live = w.members.filter((m) => m.state !== "declined");
  const here = 1 + live.filter((m) => m.state === "here").length;
  const invited = live.filter((m) => m.state === "invited").length;
  return (
    <div className="ah-mp-band mp5-band" data-testid="people-band">
      <span className="ah-mp-band-people">
        <span className="ah-mp-stack">
          <PersonAvatar subject="aino" name={NAMES.aino} presence="here" />
          {live.map((m) => (
            <PersonAvatar key={m.who} subject={m.who} name={NAMES[m.who]} presence={m.state === "here" ? "here" : "invited"} />
          ))}
        </span>
        <span data-testid="people-count">{T.present(here, invited)}</span>
      </span>
      <ControlButton data-testid="people-invite" size="row" variant="quiet" onPress={onInvite}>
        <Icon name="plus" />
        {T.invite}
      </ControlButton>
    </div>
  );
}

function MpConversation({ w, setW }: { w: World; setW: (f: (w: World) => World) => void }) {
  const [more, setMore] = useState(false);
  const [chosen, setChosen] = useState<Who[]>([]);
  const live = w.members.filter((m) => m.state !== "declined");
  const waiting = !w.members.some((m) => m.state === "here")
    ? !w.members.length
      ? T.waitingNoInvites
      : live.length
        ? T.waitingNobody
        : T.waitingAllDeclined
    : null;
  const send = () => {
    const text = w.draft.trim();
    if (!text) return;
    setW((x) => ({
      ...x,
      seq: x.seq + 2,
      draft: "",
      items: [...x.items, { k: "me", id: `m${x.seq}`, text }, { k: "agent", id: `r${x.seq}`, text: T.ownerReply }],
    }));
  };
  return (
    <ConversationFrame>
      <Header title={w.title} model={T.modelShort[w.model]} mp />
      <PeopleBand w={w} onInvite={() => setMore(true)} />
      <ConversationStream>
        <Thread items={w.items} />
      </ConversationStream>
      <Composer
        value={w.draft}
        onChange={(v) => setW((x) => ({ ...x, draft: v }))}
        activity="idle"
        selectedWorkingMode="steer"
        onModeChange={noop}
        onSendNow={send}
        onSteer={send}
        onFollowUp={send}
        sources={SOURCES}
        csrf="prototype"
        speech={SPEECH}
        modelPicker={<ModelChip compact model={T.modelShort[w.model]} />}
        beforeField={
          waiting ? (
            <p className="mp5-waiting" data-testid="owner-waiting" role="status">
              {waiting}
            </p>
          ) : undefined
        }
      />
      {more ? (
        <Window label={T.peopleTitle} testId="more-dialog" onClose={() => setMore(false)}>
          <Heading slot="title">{T.peopleTitle}</Heading>
          <PeoplePicker chosen={chosen} setChosen={setChosen} exclude={live.map((m) => m.who)} testId="more-people" />
          <div className="ah-dialog-actions">
            <ControlButton size="row" variant="quiet" onPress={() => setMore(false)}>
              {T.cancel}
            </ControlButton>
            <ControlButton
              size="row"
              variant="primary"
              data-testid="more-send"
              isDisabled={!chosen.length}
              onPress={() => {
                setW((x) => invite(x, chosen));
                setChosen([]);
                setMore(false);
              }}
            >
              {T.sendInvites}
            </ControlButton>
          </div>
        </Window>
      ) : null}
    </ConversationFrame>
  );
}

// ---------- The owner's scene ----------

type Open = "front" | "new" | "mp";
type Scene = { open: Open; pop: boolean; nokey: boolean; w?: World; draft: string };
const initialScene = (_d: number): Scene => ({ open: "front", pop: false, nokey: false, draft: "" });

function OwnerScene({ keys, s, setS }: { keys: Keys; s: Scene; setS: React.Dispatch<React.SetStateAction<Scene>> }) {
  const d = React.useContext(Dir);
  const setW = (f: (w: World) => World) => setS((x) => (x.w ? { ...x, w: f(x.w) } : x));
  const start = (st: Start) => setS((x) => ({ ...x, open: "mp", pop: false, w: invite(newWorld(st.model), st.who), draft: "" }));
  const setPop = (o: boolean) => setS((x) => ({ ...x, pop: o }));
  const noKey = () => setS((x) => ({ ...x, nokey: true }));
  const toNew = () => setS((x) => ({ ...x, open: "new", pop: false }));
  const on = keys !== "off";
  const props = { keys, open: s.pop, setOpen: setPop, onNoKey: noKey, onStart: start };
  const primary = "[data-testid='conversation-start']";
  const slotButton =
    !on || s.open !== "front"
      ? undefined
      : d === 0
        ? { node: <WordButton {...props} />, anchor: primary, where: "after" as const }
        : d === 1
          ? { node: <IconButton {...props} />, anchor: "[data-testid='open-github']", where: "before" as const }
          : { node: <SplitChevron {...props} onNew={toNew} />, anchor: primary, where: "after" as const };
  const w = s.w;
  const live = w ? w.members.filter((m) => m.state !== "declined") : [];
  const detail = live.some((m) => m.state === "here") ? T.railMpJoined(1 + live.filter((m) => m.state === "here").length) : T.railMp(live.length);
  const rows: AgentNavModel[] = [
    ...(w ? [row("uusi", w.title, detail, s.open === "mp", true)] : []),
    ...T.open.map((c) => row(c.id, c.title, T.railOrdinary, false, false)),
  ];
  const title = s.open === "front" ? T.workspace : s.open === "new" ? T.newConversation : (w?.title ?? "");
  return (
    <div
      className="mp5-scene"
      onClickCapture={(e) => {
        const a = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[href]");
        if (!a || a.closest(".ah-rail")) return;
        e.preventDefault();
        if (a.getAttribute("href")?.includes("mp-uusi")) setS((x) => ({ ...x, open: "mp" }));
        else toastSink(T.notHere);
      }}
    >
      <Shell
        title={title}
        rail={
          <Rail
            rows={rows}
            front={s.open === "front"}
            onWorkspace={() => setS((x) => ({ ...x, open: "front", pop: false }))}
            onRow={(id) => (id === "mp-uusi" ? setS((x) => ({ ...x, open: "mp", pop: false })) : toastSink(T.notHere))}
          />
        }
      >
        {s.open === "front" ? (
          <FrontPage mp={w} slotButton={slotButton} onNew={toNew} onGoal={() => toastSink(T.goalNotInRound)} />
        ) : s.open === "new" ? (
          <NewConversation draft={s.draft} setDraft={(v) => setS((x) => ({ ...x, draft: v }))} />
        ) : w ? (
          <MpConversation w={w} setW={setW} />
        ) : null}
        {s.nokey ? <NoKeyDialog onClose={() => setS((x) => ({ ...x, nokey: false }))} /> : null}
      </Shell>
    </div>
  );
}

// ---------- The review page ----------

function App({ direction }: { direction: number }) {
  const [keys, setKeysState] = useState<Keys>(current.keys);
  const [scene, setScene] = useState<Scene>(() => initialScene(direction));
  const [run, setRun] = useState(0);
  const [message, setMessage] = useState("");
  const bar = useRef<HTMLElement>(null);
  toastSink = setMessage;
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const set = () => document.documentElement.style.setProperty("--review-h", `${el.getBoundingClientRect().height}px`);
    set();
    const o = new ResizeObserver(set);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.lang = "fi";
  }, []);
  React.useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(""), 4000);
    return () => clearTimeout(t);
  }, [message]);
  const restart = () => {
    setScene(initialScene(direction));
    setRun((r) => r + 1);
  };
  const setKeys = (k: Keys) => {
    current.keys = k;
    setKeysState(k);
    restart();
  };
  const relaunch = (value: string) => {
    const p = new URLSearchParams(location.search);
    p.set("theme", value);
    p.set("v", String(direction + 1));
    p.set("keys", keys);
    location.search = p.toString();
  };
  const can = (who: Who) => scene.open === "mp" && scene.w?.members.find((m) => m.who === who)?.state === "invited";
  const act = (who: Who, state: "here" | "declined") => setScene((x) => (x.w ? { ...x, w: answer(x.w, who, state) } : x));
  return (
    <Dir.Provider value={direction}>
      <div className="ra-review" data-direction={direction} data-keys={keys} data-open={scene.open}>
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
            <label>
              {T.keys}{" "}
              <select data-testid="rq-keys" value={keys} onChange={(e) => setKeys(e.target.value as Keys)}>
                {KEYS.map((k) => (
                  <option key={k} value={k}>
                    {T.keyStates[k]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {T.theme}{" "}
              <select data-testid="rq-theme" value={theme} onChange={(e) => relaunch(e.target.value)}>
                <option value="light">{T.themes.light}</option>
                <option value="dark">{T.themes.dark}</option>
              </select>
            </label>
            <button type="button" className="ra-event" data-testid="event-ville" disabled={!can("ville")} onClick={() => act("ville", "here")}>
              {T.villeJoins}
            </button>
            <button type="button" className="ra-event" data-testid="event-maija" disabled={!can("maija")} onClick={() => act("maija", "declined")}>
              {T.maijaDeclines}
            </button>
            <button type="button" className="ra-event" data-testid="rq-front" disabled={scene.open === "front"} onClick={() => setScene((x) => ({ ...x, open: "front", pop: false }))}>
              {T.toFront}
            </button>
            <button type="button" className="ra-event" data-testid="rq-reset" onClick={restart}>
              {T.reset}
            </button>
          </div>
        </header>
        <div className="ra-stage">
          <MemoryRouter key={run} initialEntries={[`/workspaces/${T.workspace}`]}>
            <OwnerScene keys={keys} s={scene} setS={setScene} />
          </MemoryRouter>
        </div>
        {message ? (
          <p className="ra-toast" role="status" data-testid="rq-toast">
            {message}
          </p>
        ) : null}
      </div>
    </Dir.Provider>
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
