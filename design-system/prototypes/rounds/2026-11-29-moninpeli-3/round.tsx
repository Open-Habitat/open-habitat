import React, { type ReactNode, useId, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Dialog as AriaDialog, DialogTrigger, Heading, Modal, ModalOverlay, Popover } from "react-aria-components";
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
import "../../../../web/src/components/HelperArchive.css";
import { Icon } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { PersonAvatar } from "../../../../web/src/components/Multiplayer";
import {
  AgentHeader,
  AgentNavItem,
  type AgentNavModel,
  AppShell,
  WorkspaceNavRow,
  WorkspaceRail,
} from "../../../../web/src/components/Navigation";
import { PageNotice } from "../../../../web/src/components/PageNotice";
import { Checkbox } from "../../../../web/src/components/Primitives";
import "../../../../web/src/components/Settings.css";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { setPersonalLanguage, useText } from "../../../../web/src/i18n";
import { statusText } from "../../../../web/src/text/status";
import "../../../../web/src/components/components.css";
import { first, INVITABLE, type Keys, list, MODELS, type ModelId, NAMES, T, type Who } from "./text";
import "./round.css";

// Multiplayer conversations, round 3, area 2 of 5: starting one (Jari
// 29.11.2026: one area per round; configuration was chosen as direction 3,
// Oma osio, so the model comes from Settings › Moninpeli and the feature stays
// experimental, forbiddable server-wide). One axis: how much the Moninpeli
// button asks before the conversation exists.
// 1 Heti: nothing; the conversation opens on the settings model and the
//   invitations go from a panel at its start.
// 2 Ketä kutsut: a menu beside the button asks only whom to invite.
// 3 Ikkuna: a dialog asks name, model, people and a note for the invitees.
// The same in all three: the labelled Moninpeli button beside Uusi
// keskustelu, the convert path from an ordinary conversation's header, the
// no-key dialog, the invite under Jaettu kanssasi with Liity / Kieltäydy,
// and the owner's waiting state. The running conversation is area 3 and is
// not drawn. Production pieces: AppShell, WorkspaceRail, AgentNavItem,
// AgentHeader, ConversationFrame, ConversationTimeline, UserMessage,
// AssistantMessage, Composer, PageNotice, Checkbox, PersonAvatar, the
// ah-mp-band / ah-mp-line / ah-mp-invite classes and production's dialog
// structure. Every person and text is synthetic.
setPersonalLanguage("fi");

const params = new URLSearchParams(location.search);
const noop = () => {};
const REAL_NOW = Date.now();
const theme = initialTheme(["light", "dark"]) as "light" | "dark";
const pick = <V extends string>(v: string | null, all: readonly V[], d: V) =>
  (all as readonly string[]).includes(v ?? "") ? (v as V) : d;
type View = "owner" | "guest";
const KEYS: Keys[] = ["own", "site", "none", "off"];
const current = {
  view: pick(params.get("view"), ["owner", "guest"] as const, "owner") as View,
  keys: pick(params.get("keys"), KEYS, "own"),
};
let toastSink: (m: string) => void = noop;
const Dir = React.createContext(0);
const modelsFor = (k: Keys): ModelId[] => (k === "own" || k === "site" ? MODELS[k] : []);

// ---------- The owner's world ----------

type Member = { who: Who; state: "invited" | "here" | "declined" };
type Item = { k: "line" | "me" | "agent"; id: string; text: string };
type World = { title: string; model: ModelId; converted: boolean; members: Member[]; items: Item[]; seq: number };

function newWorld(model: ModelId, title: string, converted = false): World {
  const items: Item[] = converted
    ? [
        { k: "me", id: "o1", text: "Poista jäsenrekisteristä kaksoiskappaleet ja merkitse eronneet." },
        { k: "agent", id: "o2", text: "Poistin 14 kaksoiskappaletta ja merkitsin 6 eronnutta tiedostoon `data/jasenet.csv`." },
        { k: "line", id: "c0", text: T.lineConverted(T.modelShort[model], T.route[model]) },
      ]
    : [{ k: "line", id: "s0", text: T.lineStarted(T.modelShort[model], T.route[model]) }];
  return { title, model, converted, members: [], items, seq: 1 };
}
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
    <span className="mp3-mark" data-testid="mp-mark">
      <Icon name="users" aria-hidden="true" />
      <span className="mp3-mark-text">{T.mpMark}</span>
    </span>
  );
}

function Window({ label, testId, onClose, children, alert = false }: { label: string; testId: string; onClose: () => void; children: ReactNode; alert?: boolean }) {
  return (
    <ModalOverlay isOpen isDismissable className="ah-overlay" onOpenChange={(o) => !o && onClose()}>
      <Modal className="ah-modal">
        <AriaDialog className="ah-dialog ah-helper-dialog mp3-dialog" role={alert ? "alertdialog" : "dialog"} aria-label={label} data-testid={testId}>
          {children}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}

/** Whom to invite: people on the server who accept invitations, minus those already invited. */
function PeoplePicker({ chosen, setChosen, exclude = [], testId }: { chosen: Who[]; setChosen: (w: Who[]) => void; exclude?: Who[]; testId: string }) {
  const people = INVITABLE.filter((p) => !exclude.includes(p));
  return (
    <fieldset className="mp3-picker" data-testid={testId}>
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
        <p className="mp3-help">{T.pickerNone}</p>
      )}
      <p className="mp3-help">{T.pickerNote}</p>
    </fieldset>
  );
}

function ModelSelect({ keys, model, setModel, testId }: { keys: Keys; model: ModelId; setModel: (m: ModelId) => void; testId: string }) {
  const id = useId();
  return (
    <div className="mp3-field">
      <label className="ah-field-label" htmlFor={id}>
        {T.modelLabel}
      </label>
      <select id={id} className="ah-native-select" data-testid={testId} value={model} onChange={(e) => setModel(e.target.value as ModelId)}>
        {modelsFor(keys).map((m) => (
          <option key={m} value={m}>
            {T.models[m]}
          </option>
        ))}
      </select>
      <p className="mp3-help">{T.modelHelp}</p>
    </div>
  );
}

// ---------- The frame ----------

const row = (agentId: string, title: string, detail: string, selected: boolean, mp: boolean, attention?: string): AgentNavModel => ({
  agentId: mp ? `mp-${agentId}` : agentId,
  href: `/workspaces/${T.workspace}?conversation=${agentId}`,
  title,
  workspaceId: T.workspace,
  workspaceName: T.workspace,
  changedAt: REAL_NOW - 120_000,
  activity: attention ? "waiting" : "idle",
  activityLabel: "",
  controlLabel: "",
  attentionLabel: attention,
  detail,
  selected,
});

function Rail({ who, rows, onRow, shared }: { who: Who; rows: AgentNavModel[]; onRow?: (id: string) => void; shared?: AgentNavModel[] }) {
  const status = useText(statusText);
  const id = useId();
  const sid = useId();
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
      sessionActions={<AccountShelf profile={{ name: NAMES[who], email: "", avatar_url: "" }} onSettings={noop} onLogout={noop} />}
      now={
        // biome-ignore lint/a11y/noStaticElementInteractions: the rows' own links are the controls; this only routes them in the round.
        <div
          style={{ display: "contents" }}
          onClickCapture={(e) => {
            const li = (e.target as HTMLElement).closest<HTMLElement>("[data-testid^='agent-item-']");
            if (li && onRow) onRow(li.dataset.testid!.slice("agent-item-".length));
          }}
        >
          {shared?.length ? (
            <section className="ah-now" data-testid="rail-shared" aria-labelledby={sid}>
              <h2 className="ah-rail-section-head" id={sid}>
                {T.sharedWithYou}
              </h2>
              <ul>
                {shared.map((r) => (
                  <AgentNavItem key={r.agentId} {...r} now={REAL_NOW} />
                ))}
              </ul>
            </section>
          ) : null}
          {rows.length ? (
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
          ) : null}
        </div>
      }
    >
      <WorkspaceNavRow name="kotikirjasto" href="/workspaces/kotikirjasto" />
      <WorkspaceNavRow name={T.workspace} href={`/workspaces/${T.workspace}`} selected={who === "aino"} />
    </WorkspaceRail>
  );
}

function Shell({ title, rail, children }: { title: string; rail: ReactNode; children: ReactNode }) {
  return (
    <StatusBellProvider items={[]}>
      <AppShell
        mobileTitle={title}
        rail={rail}
        main={
          <div className="mp3-main" id="main" data-testid="main">
            {children}
          </div>
        }
      />
    </StatusBellProvider>
  );
}

function Header({ title, model, mp, extra }: { title: string; model: string; mp: boolean; extra?: ReactNode }) {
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
      guideControl={
        mp || extra ? (
          <span className="mp3-head-extra">
            {mp ? <MpMark /> : null}
            {extra}
          </span>
        ) : undefined
      }
    />
  );
}

// ---------- Starting: the three directions ----------

type Start = { model: ModelId; who: Who[]; title?: string; saate?: string };

/** 2 Ketä kutsut: the menu beside the button. */
function PeopleMenu({ keys, onStart, onClose }: { keys: Keys; onStart: (s: Start) => void; onClose: () => void }) {
  const [chosen, setChosen] = useState<Who[]>([]);
  const model = modelsFor(keys)[0];
  return (
    <AriaDialog className="mp3-menu" aria-label={T.popTitle} data-testid="start-menu">
      <Heading slot="title" className="mp3-menu-title">
        {T.popTitle}
      </Heading>
      <PeoplePicker chosen={chosen} setChosen={setChosen} testId="start-people" />
      <p className="mp3-help mp3-model-line" data-testid="start-model-line">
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

/** 3 Ikkuna: the full start dialog. */
function StartDialog({ keys, onStart, onClose }: { keys: Keys; onStart: (s: Start) => void; onClose: () => void }) {
  const [model, setModel] = useState<ModelId>(modelsFor(keys)[0]);
  const [title, setTitle] = useState("");
  const [saate, setSaate] = useState("");
  const [chosen, setChosen] = useState<Who[]>([]);
  return (
    <Window label={T.startTitle} testId="start-dialog" onClose={onClose}>
      <Heading slot="title">{T.startTitle}</Heading>
      <p>{T.startLead}</p>
      <label className="mp3-field">
        <span className="ah-field-label">{T.nameLabel}</span>
        <input className="mp3-input" data-testid="start-name" value={title} placeholder={T.defaultTitle(first("aino"))} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <ModelSelect keys={keys} model={model} setModel={setModel} testId="start-model" />
      <PeoplePicker chosen={chosen} setChosen={setChosen} testId="start-people" />
      <label className="mp3-field">
        <span className="ah-field-label">{T.saateLabel}</span>
        <textarea className="mp3-input" rows={2} data-testid="start-saate" value={saate} onChange={(e) => setSaate(e.target.value)} />
        <span className="mp3-help">{T.saateHelp}</span>
      </label>
      <div className="ah-dialog-actions">
        <ControlButton size="row" variant="quiet" data-testid="start-cancel" onPress={onClose}>
          {T.cancel}
        </ControlButton>
        <ControlButton
          size="row"
          variant="primary"
          data-testid="start-confirm"
          onPress={() => onStart({ model, who: chosen, title: title.trim() || undefined, saate: saate.trim() || undefined })}
        >
          {T.start}
        </ControlButton>
      </div>
    </Window>
  );
}

/** Converting an ordinary conversation: the confirmation carries what the direction asks at start. */
function ConvertDialog({ keys, onConvert, onClose }: { keys: Keys; onConvert: (s: Start) => void; onClose: () => void }) {
  const d = React.useContext(Dir);
  const [model, setModel] = useState<ModelId>(modelsFor(keys)[0]);
  const [chosen, setChosen] = useState<Who[]>([]);
  const [saate, setSaate] = useState("");
  return (
    <Window label={T.convertTitle} testId="convert-dialog" onClose={onClose} alert>
      <Heading slot="title">{T.convertTitle}</Heading>
      <p>{T.convertLead}</p>
      <p className="mp3-warn" data-testid="convert-model">
        {T.convertModel(`${T.modelShort[model]} (${T.route[model]})`)}
      </p>
      {d === 2 ? <ModelSelect keys={keys} model={model} setModel={setModel} testId="convert-model-select" /> : null}
      {d > 0 ? <PeoplePicker chosen={chosen} setChosen={setChosen} testId="convert-people" /> : null}
      {d === 2 ? (
        <label className="mp3-field">
          <span className="ah-field-label">{T.saateLabel}</span>
          <textarea className="mp3-input" rows={2} value={saate} onChange={(e) => setSaate(e.target.value)} />
        </label>
      ) : null}
      <div className="ah-dialog-actions">
        <ControlButton size="row" variant="quiet" data-testid="convert-cancel" onPress={onClose}>
          {T.cancel}
        </ControlButton>
        <ControlButton size="row" variant="primary" data-testid="convert-confirm" onPress={() => onConvert({ model, who: chosen, saate: saate.trim() || undefined })}>
          {T.convert}
        </ControlButton>
      </div>
    </Window>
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

/** The labelled Moninpeli button; in direction 2 it carries its menu. */
function MpButton({ place, keys, menuOpen, setMenuOpen, onPress, onStart }: {
  place: "workspace" | "conversation";
  keys: Keys;
  menuOpen: boolean;
  setMenuOpen: (o: boolean) => void;
  onPress: () => void;
  onStart: (s: Start) => void;
}) {
  const d = React.useContext(Dir);
  const label = place === "workspace" ? T.mpStartLabel : T.mpConvertLabel;
  const button = (
    <ControlButton data-testid={place === "workspace" ? "mp-start" : "mp-convert"} size="row" variant={place === "workspace" ? "secondary" : "quiet"} aria-label={label} onPress={onPress}>
      <Icon name="users" />
      {T.mpButton}
    </ControlButton>
  );
  if (d !== 1 || place !== "workspace" || keys === "none") return button;
  return (
    <DialogTrigger isOpen={menuOpen} onOpenChange={setMenuOpen}>
      {button}
      <Popover placement="bottom end" className="ah-popover mp3-popover" offset={6}>
        <PeopleMenu keys={keys} onStart={onStart} onClose={() => setMenuOpen(false)} />
      </Popover>
    </DialogTrigger>
  );
}

// ---------- The owner's pages ----------

function WorkspacePage({ mp, onNew, onOpenMp, onOpenOrdinary, button }: { mp?: World; onNew: () => void; onOpenMp: () => void; onOpenOrdinary: () => void; button: ReactNode }) {
  return (
    <div className="mp3-ws" data-testid="workspace-page">
      <header className="mp3-ws-head">
        <div className="mp3-ws-title">
          <h1 data-testid="workspace-title">{T.workspace}</h1>
          <p>
            <code>{T.workspacePath}</code>
          </p>
        </div>
        <div className="mp3-ws-actions" data-testid="ws-actions">
          <ControlButton size="row" variant="primary" data-testid="conversation-start" onPress={onNew}>
            <Icon name="plus" />
            {T.newConversation}
          </ControlButton>
          {button}
        </div>
      </header>
      <h2 className="mp3-h2">{T.conversations}</h2>
      <ul className="mp3-ws-list" data-testid="ws-conversations">
        {mp && !mp.converted ? (
          <li>
            <button type="button" data-testid="ws-open-mp" onClick={onOpenMp}>
              <Icon name="users" aria-hidden="true" />
              <span>{mp.title}</span>
            </button>
            <MpMark />
          </li>
        ) : null}
        <li>
          <button type="button" data-testid="ws-open-ordinary" onClick={onOpenOrdinary}>
            <Icon name={mp?.converted ? "users" : "message"} aria-hidden="true" />
            <span>{T.ordinaryTitle}</span>
          </button>
          {mp?.converted ? <MpMark /> : null}
        </li>
      </ul>
    </div>
  );
}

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

/** 1 Heti: the panel at the start of a new multiplayer conversation. */
function InvitePanel({ keys, w, setW, onHide }: { keys: Keys; w: World; setW: (f: (w: World) => World) => void; onHide: () => void }) {
  const [chosen, setChosen] = useState<Who[]>([]);
  const fresh = w.items.length === 1;
  return (
    <section className="mp3-panel" data-testid="invite-panel" aria-label={T.panelTitle}>
      <h2>{T.panelTitle}</h2>
      <p className="mp3-help">{T.panelLead}</p>
      <PeoplePicker chosen={chosen} setChosen={setChosen} exclude={w.members.map((m) => m.who)} testId="panel-people" />
      {fresh ? (
        <ModelSelect
          keys={keys}
          model={w.model}
          setModel={(m) => setW((x) => ({ ...x, model: m, items: [{ k: "line", id: "s0", text: T.lineStarted(T.modelShort[m], T.route[m]) }] }))}
          testId="panel-model"
        />
      ) : null}
      <div className="mp3-panel-actions">
        <ControlButton size="row" variant="quiet" data-testid="panel-hide" onPress={onHide}>
          {T.hidePanel}
        </ControlButton>
        <ControlButton size="row" variant="primary" data-testid="panel-send" isDisabled={!chosen.length} onPress={() => {
            setW((x) => invite(x, chosen));
            onHide();
          }}>
          {T.sendInvites}
        </ControlButton>
      </div>
    </section>
  );
}

function PeopleBand({ w, onInvite }: { w: World; onInvite: () => void }) {
  const live = w.members.filter((m) => m.state !== "declined");
  const here = 1 + live.filter((m) => m.state === "here").length;
  const invited = live.filter((m) => m.state === "invited").length;
  return (
    <div className="ah-mp-band mp3-band" data-testid="people-band">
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

function MpConversation({ keys, w, setW }: { keys: Keys; w: World; setW: (f: (w: World) => World) => void }) {
  const d = React.useContext(Dir);
  const [draft, setDraft] = useState("");
  const [panel, setPanel] = useState(d === 0 && !w.converted);
  const [more, setMore] = useState(false);
  const [chosen, setChosen] = useState<Who[]>([]);
  const live = w.members.filter((m) => m.state !== "declined");
  const showPanel = panel && d === 0;
  const waiting = !w.members.some((m) => m.state === "here")
    ? !w.members.length
      ? showPanel
        ? null
        : T.waitingNoInvites
      : live.length
        ? T.waitingNobody
        : T.waitingAllDeclined
    : null;
  const send = () => {
    const text = draft.trim();
    if (!text) return;
    setW((x) => ({
      ...x,
      seq: x.seq + 2,
      items: [...x.items, { k: "me", id: `m${x.seq}`, text }, { k: "agent", id: `r${x.seq}`, text: T.ownerReply }],
    }));
    setDraft("");
  };
  return (
    <ConversationFrame>
      <Header title={w.converted ? T.ordinaryTitle : w.title} model={T.modelShort[w.model]} mp />
      <PeopleBand w={w} onInvite={() => (d === 0 ? setPanel(true) : setMore(true))} />
      <ConversationStream>
        <Thread items={w.items} />
        {showPanel ? <InvitePanel keys={keys} w={w} setW={setW} onHide={() => setPanel(false)} /> : null}
      </ConversationStream>
      <Composer
        value={draft}
        onChange={setDraft}
        activity="idle"
        selectedWorkingMode="steer"
        onModeChange={noop}
        onSendNow={send}
        onSteer={send}
        onFollowUp={send}
        idlePlaceholder={T.placeholder}
        beforeField={
          waiting ? (
            <p className="mp3-waiting" data-testid="owner-waiting" role="status">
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

function OrdinaryConversation({ button }: { button: ReactNode }) {
  const [draft, setDraft] = useState("");
  const w = newWorld("gpt", T.ordinaryTitle, true);
  return (
    <ConversationFrame>
      <Header title={T.ordinaryTitle} model={T.ordinaryModel} mp={false} extra={button} />
      <ConversationStream>
        <Thread items={w.items.slice(0, 2)} />
      </ConversationStream>
      <Composer value={draft} onChange={setDraft} activity="idle" selectedWorkingMode="steer" onModeChange={noop} onSendNow={noop} onSteer={noop} onFollowUp={noop} idlePlaceholder={T.placeholder} />
    </ConversationFrame>
  );
}

type Open = "workspace" | "ordinary" | "mp";
type OwnerState = { open: Open; dialog?: "start" | "convert" | "nokey"; menu: boolean; w?: World };

/** What the default view shows: the direction's start step, already open. */
function initialOwner(d: number, keys: Keys): OwnerState {
  if (keys === "off") return { open: "workspace", menu: false };
  if (keys === "none") return { open: "workspace", menu: false, dialog: "nokey" };
  if (d === 0) return { open: "mp", menu: false, w: newWorld(modelsFor(keys)[0], T.defaultTitle(first("aino"))) };
  if (d === 1) return { open: "workspace", menu: true };
  return { open: "workspace", menu: false, dialog: "start" };
}

function OwnerScene({ keys, s, setS }: { keys: Keys; s: OwnerState; setS: React.Dispatch<React.SetStateAction<OwnerState>> }) {
  const d = React.useContext(Dir);
  const setW = (f: (w: World) => World) => setS((x) => (x.w ? { ...x, w: f(x.w) } : x));
  const start = (st: Start) => {
    const w = newWorld(st.model, st.title ?? T.defaultTitle(first("aino")));
    setS({ open: "mp", menu: false, w: invite(w, st.who) });
  };
  const convert = (st: Start) => setS({ open: "mp", menu: false, w: invite(newWorld(st.model, T.ordinaryTitle, true), st.who) });
  const press = (place: "workspace" | "conversation") => {
    if (keys === "none") return setS((x) => ({ ...x, dialog: "nokey" }));
    if (place === "conversation") return setS((x) => ({ ...x, dialog: "convert" }));
    if (d === 0) return start({ model: modelsFor(keys)[0], who: [] });
    if (d === 2) return setS((x) => ({ ...x, dialog: "start" }));
  };
  const button = (place: "workspace" | "conversation") =>
    keys === "off" ? null : (
      <MpButton place={place} keys={keys} menuOpen={s.menu} setMenuOpen={(o) => setS((x) => ({ ...x, menu: o }))} onPress={() => press(place)} onStart={start} />
    );
  const w = s.w;
  const converted = w?.converted;
  const live = w ? w.members.filter((m) => m.state !== "declined") : [];
  const detail = live.some((m) => m.state === "here") ? T.railMpJoined(1 + live.filter((m) => m.state === "here").length) : T.railMp(live.length);
  const rows: AgentNavModel[] = [
    ...(w && !converted ? [row("uusi", w.title, detail, s.open === "mp", true)] : []),
    converted ? row("jasen", T.ordinaryTitle, detail, s.open === "mp", true) : row("jasen", T.ordinaryTitle, T.railOrdinary, s.open === "ordinary", false),
  ];
  const title = s.open === "workspace" ? T.workspace : s.open === "ordinary" ? T.ordinaryTitle : (w?.title ?? "");
  return (
    <Shell
      title={title}
      rail={
        <Rail
          who="aino"
          rows={rows}
          onRow={(id) => setS((x) => ({ ...x, open: id === "jasen" ? "ordinary" : "mp", menu: false }))}
        />
      }
    >
      {s.open === "workspace" ? (
        <WorkspacePage
          mp={w}
          button={button("workspace")}
          onNew={() => toastSink(T.notInRound)}
          onOpenMp={() => setS((x) => ({ ...x, open: "mp" }))}
          onOpenOrdinary={() => setS((x) => ({ ...x, open: converted ? "mp" : "ordinary" }))}
        />
      ) : s.open === "ordinary" ? (
        <OrdinaryConversation button={button("conversation")} />
      ) : w ? (
        <MpConversation key={`${w.title}-${converted}`} keys={keys} w={w} setW={setW} />
      ) : null}
      {s.dialog === "nokey" ? (
        <NoKeyDialog onClose={() => setS((x) => ({ ...x, dialog: undefined }))} />
      ) : s.dialog === "start" ? (
        <StartDialog keys={keys} onClose={() => setS((x) => ({ ...x, dialog: undefined }))} onStart={start} />
      ) : s.dialog === "convert" ? (
        <ConvertDialog keys={keys} onClose={() => setS((x) => ({ ...x, dialog: undefined }))} onConvert={convert} />
      ) : null}
    </Shell>
  );
}

// ---------- The invitee ----------

type Guest = "invited" | "joined" | "declined";

function GuestScene({ g, setG }: { g: Guest; setG: (g: Guest) => void }) {
  const d = React.useContext(Dir);
  const title = d === 2 ? T.namedTitle : T.defaultTitle(first("aino"));
  const shared =
    g === "declined"
      ? []
      : [row("kevat", title, g === "invited" ? `${first("aino")} · ${T.inviteBadge}` : `${first("aino")} · ${T.mpMark}`, true, true, g === "invited" ? T.inviteBadge : undefined)];
  return (
    <Shell title={g === "declined" ? T.toAll : title} rail={<Rail who="ville" rows={[]} shared={shared} />}>
      {g === "invited" ? (
        <section className="ah-mp-invite mp3-invite" data-testid="invite-page" aria-labelledby="mp3-invite-h">
          <h1 id="mp3-invite-h">
            <PersonAvatar subject="aino" name={NAMES.aino} /> {T.invitedBy(NAMES.aino)}
          </h1>
          <p className="mp3-invite-title">
            <strong data-testid="invite-title">{title}</strong> <MpMark />
          </p>
          {d === 2 ? (
            <blockquote className="mp3-saate" data-testid="invite-saate">
              <PersonAvatar subject="aino" name={NAMES.aino} />
              <span>{T.saate}</span>
            </blockquote>
          ) : null}
          <p>{T.inviteWhose(first("aino"), T.workspace)}</p>
          <p>{T.inviteCost}</p>
          <p className="mp3-help">{T.inviteHistory}</p>
          <div className="mp3-invite-actions" data-testid="invite-actions">
            <ControlButton size="row" variant="primary" data-testid="invite-join" onPress={() => setG("joined")}>
              {T.join}
            </ControlButton>
            <ControlButton size="row" variant="quiet" data-testid="invite-decline" onPress={() => setG("declined")}>
              {T.decline}
            </ControlButton>
          </div>
          <p className="mp3-help">{T.inviteLater}</p>
        </section>
      ) : (
        <div className="mp3-invite" data-testid={`guest-${g}`}>
          <PageNotice
            tone={g === "joined" ? "success" : "neutral"}
            title={g === "joined" ? T.joined(title) : T.declined}
            description={g === "joined" ? T.joinedNext : T.declinedNext(first("aino"))}
          />
        </div>
      )}
    </Shell>
  );
}

// ---------- The review page ----------

function App({ direction }: { direction: number }) {
  const [view, setViewState] = useState<View>(current.view);
  const [keys, setKeysState] = useState<Keys>(current.keys);
  const [owner, setOwner] = useState<OwnerState>(() => initialOwner(direction, current.keys));
  const [guest, setGuest] = useState<Guest>("invited");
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
  const restart = (k = keys) => {
    setOwner(initialOwner(direction, k));
    setGuest("invited");
    setRun((r) => r + 1);
  };
  const setView = (v: View) => {
    current.view = v;
    setViewState(v);
  };
  const setKeys = (k: Keys) => {
    current.keys = k;
    setKeysState(k);
    restart(k);
  };
  const relaunch = (value: string) => {
    const p = new URLSearchParams(location.search);
    p.set("theme", value);
    p.set("v", String(direction + 1));
    p.set("view", view);
    p.set("keys", keys);
    location.search = p.toString();
  };
  const member = (who: Who) => owner.w?.members.find((m) => m.who === who);
  const can = (who: Who) => view === "owner" && owner.open === "mp" && member(who)?.state === "invited";
  const act = (who: Who, state: "here" | "declined") => setOwner((x) => (x.w ? { ...x, w: answer(x.w, who, state) } : x));
  return (
    <Dir.Provider value={direction}>
      <div className="ra-review" data-direction={direction} data-view={view} data-keys={keys} data-open={owner.open}>
        <header className="ra-bar" ref={bar}>
          <strong className="ra-title">{T.title}</strong>
          <p className="ra-intro" data-testid="rq-intro">
            {T.intro}
          </p>
          <div className="ra-controls">
            <div className="ra-views" role="group" aria-label={T.view}>
              {(["owner", "guest"] as View[]).map((v) => (
                <button key={v} type="button" data-testid={`rq-view-${v}`} aria-pressed={view === v} onClick={() => setView(v)}>
                  {T.views[v]}
                </button>
              ))}
            </div>
            {view === "owner" ? (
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
            ) : null}
            <label>
              {T.theme}{" "}
              <select data-testid="rq-theme" value={theme} onChange={(e) => relaunch(e.target.value)}>
                <option value="light">{T.themes.light}</option>
                <option value="dark">{T.themes.dark}</option>
              </select>
            </label>
            {view === "owner" ? (
              <>
                <button type="button" className="ra-event" data-testid="event-ville" disabled={!can("ville")} onClick={() => act("ville", "here")}>
                  {T.villeJoins}
                </button>
                <button type="button" className="ra-event" data-testid="event-maija" disabled={!can("maija")} onClick={() => act("maija", "declined")}>
                  {T.maijaDeclines}
                </button>
              </>
            ) : null}
            <button type="button" className="ra-event" data-testid="rq-reset" onClick={() => restart()}>
              {T.reset}
            </button>
          </div>
          <ol className="ra-lines" data-testid="direction-lines">
            {T.lines.map((l, i) => (
              <li key={l} data-current={i === direction || undefined}>
                <strong>{T.directions[i]}</strong> {l}
              </li>
            ))}
          </ol>
        </header>
        <div className="ra-stage">
          <MemoryRouter key={`${run}-${view}`} initialEntries={[`/workspaces/${T.workspace}`]}>
            {view === "owner" ? <OwnerScene keys={keys} s={owner} setS={setOwner} /> : <GuestScene g={guest} setG={setGuest} />}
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
