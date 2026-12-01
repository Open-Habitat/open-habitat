import React, { type ReactNode, useId, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../../design-system/styles.css";
import "../../../../web/src/app.css";
import { personHue } from "../../../../web/src/app/multiplayer";
import { AccountShelf } from "../../../../web/src/components/Account";
import { AssistantMessage, Composer, ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import type { ComposerSources } from "../../../../web/src/components/composer/Composer";
import { Icon } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { ConversationLine, ParticipantMessage, PersonAvatar, SharedViewer } from "../../../../web/src/components/Multiplayer";
import { AgentHeader, AgentNavItem, type AgentNavModel, AppShell, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { setPersonalLanguage, useText } from "../../../../web/src/i18n";
import { statusText } from "../../../../web/src/text/status";
import { multiplayerText } from "../../../../web/src/text/multiplayer";
import "../../../../web/src/components/components.css";
import { CONVO, type Entry, NAMES, ROLE, SUBJECT, T, type Viewer, type Who } from "./text";
import "./round.css";

// Multiplayer message author, round 1. Jari 1.12.2026: the multiplayer
// message keeps its author-colour stripe for now, but how the author is
// presented is prototyped. The conversation, the agent's replies
// (AssistantMessage), Habitat's lines (ConversationLine), the header, the
// people band and the composer are production; only the people's messages
// vary:
// 1 Kasvot: others on the left with a colour-ring avatar beside the bubble,
//   consecutive messages of one person under one avatar; own on the right
//   as production's UserMessage.
// 2 Nimirivi: every person's message, own included, in one column; a name
//   row with a colour dot above each bubble, shaped like the agent's head.
// 3 Raita: production's stripe refined: a thinner author-colour stripe
//   runs unbroken beside one person's consecutive messages, the name once
//   at its start, no avatar and no bubble; own on the right.
// design.md allows a stripe that carries information, such as a shared
// conversation's author colour. "Näytä nykyinen tuotanto" draws
// production's ParticipantMessage for comparison.
setPersonalLanguage("fi");

const params = new URLSearchParams(location.search);
const noop = () => {};
const REAL_NOW = Date.now();
const theme = initialTheme(["light", "dark"]) as "light" | "dark";
const VIEWERS: Viewer[] = ["aino", "ville"];
const startViewer: Viewer = (VIEWERS as string[]).includes(params.get("as") ?? "") ? (params.get("as") as Viewer) : "aino";
let toastSink: (m: string) => void = noop;

const SOURCES: ComposerSources = {
  commands: async () => ({ answered_by: "helper", commands: [] }),
  files: async () => ({ files: [{ path: "sivut/kevatkokous.md" }], matched: 1, truncated: false }),
  workspaceName: T.workspace,
};
const SPEECH = { onOpenSettings: () => toastSink(T.notHere) };

// ---------- The people's message, one per direction ----------

type Shown = { who: Who; own: boolean; cont: boolean; at: string; text: string; id: string };

function Name({ m }: { m: Shown }) {
  const t = useText(multiplayerText);
  return (
    <>
      <strong className="mpk-name">{m.own ? T.you : NAMES[m.who]}</strong>
      {ROLE[m.who] !== "participant" ? (
        <span className="ah-mp-role" data-role={ROLE[m.who]}>
          {t.roles[ROLE[m.who]]}
        </span>
      ) : null}
      <time>{m.at}</time>
    </>
  );
}

const hue = (w: Who) => ({ "--ah-mp-hue": personHue(SUBJECT[w]) }) as React.CSSProperties;

/** 1 Kasvot: avatar in a gutter beside the bubble; a continuation keeps the gutter empty. */
function Faces({ m }: { m: Shown }) {
  return (
    <div className="mpk-row" data-cont={m.cont || undefined}>
      <span className="mpk-gutter">{m.cont ? null : <PersonAvatar subject={SUBJECT[m.who]} name={NAMES[m.who]} />}</span>
      <article className="ah-message mpk-bubble" data-testid="person-message" data-who={m.who} style={hue(m.who)}>
        {m.cont ? (
          <header className="mpk-sr">
            <strong>{NAMES[m.who]}</strong>
            <time>{m.at}</time>
          </header>
        ) : (
          <header>
            <Name m={m} />
          </header>
        )}
        <div className="ah-prose">
          <Markdown text={m.text} />
        </div>
      </article>
    </div>
  );
}

/** 2 Nimirivi: the name row above the bubble, every time, own included. */
function NameRow({ m }: { m: Shown }) {
  return (
    <div className="mpk-named" data-own={m.own || undefined} style={hue(m.who)}>
      <header className="mpk-head">
        <span className="mpk-dot" aria-hidden="true" />
        <Name m={m} />
      </header>
      <article className="ah-message mpk-bubble" data-testid="person-message" data-who={m.who} aria-label={m.own ? T.you : NAMES[m.who]}>
        <div className="ah-prose">
          <Markdown text={m.text} />
        </div>
      </article>
    </div>
  );
}

/** 3 Raita: the stripe beside a run of one person's messages; the name at the run's start. */
function Stripe({ m }: { m: Shown }) {
  return (
    <article className="mpk-stripe" data-cont={m.cont || undefined} data-testid="person-message" data-who={m.who} style={hue(m.who)}>
      <header className={m.cont ? "mpk-sr" : "mpk-head"}>
        <Name m={m} />
      </header>
      <div className="ah-prose">
        <Markdown text={m.text} />
      </div>
    </article>
  );
}

function Own({ m }: { m: Shown }) {
  return (
    <div data-testid="person-message" data-who={m.who} data-own="">
      <UserMessage sourceText={m.text} onCopy={noop} time={m.at}>
        <Markdown text={m.text} />
      </UserMessage>
    </div>
  );
}

// ---------- The conversation ----------

function items(direction: number, viewer: Viewer, baseline: boolean) {
  let prev: Who | undefined;
  return CONVO.map((e: Entry) => {
    const id = e.id;
    if (e.k !== "msg") prev = undefined;
    if (e.k === "note")
      return {
        id,
        kind: "habitat-line",
        content: (
          <p className="ah-mp-line" role="note" data-testid="habitat-line" data-kind={id === "d1" ? "declined-invite" : "note"}>
            <span className="ah-mp-line-mark" aria-hidden="true" />
            {e.text[viewer]}
          </p>
        ),
      };
    if (e.k === "member" || e.k === "continue")
      return {
        id,
        kind: "habitat-line",
        content: (
          <ConversationLine
            fact={
              e.k === "member"
                ? { line_id: id, kind: "membership", event: e.event, subject: SUBJECT[e.who], display_name: NAMES[e.who] }
                : { line_id: id, kind: "continue", mode: "tools", subject: SUBJECT[e.who], display_name: NAMES[e.who] }
            }
          />
        ),
      };
    if (e.k === "agent")
      return {
        id,
        kind: "assistant",
        content: (
          <div data-testid="agent-reply">
            <AssistantMessage streamState="complete" time={e.at} onCopy={noop}>
              <Markdown text={e.text} />
            </AssistantMessage>
          </div>
        ),
      };
    const m: Shown = { id, who: e.who, own: e.who === viewer, cont: prev === e.who, at: e.at, text: e.text };
    prev = e.who;
    // Today's production: the owner's messages are UserMessage (in a
    // participant's view with the owner's name, from SharedViewer), the
    // others' are ParticipantMessage with its stripe.
    if (baseline)
      return m.who === "aino"
        ? { id, kind: "user", content: <Own m={m} /> }
        : {
            id,
            kind: "participant",
            content: (
              <div data-testid="person-message" data-who={m.who}>
                <ParticipantMessage fact={{ message_id: id, subject: SUBJECT[m.who], display_name: NAMES[m.who], role: ROLE[m.who] === "full_rights" ? "full_rights" : "participant", text: m.text }} at={m.at} />
              </div>
            ),
          };
    if (m.own && direction !== 1) return { id, kind: "user", content: <Own m={m} /> };
    return {
      id,
      kind: "participant",
      content: direction === 0 ? <Faces m={m} /> : direction === 1 ? <NameRow m={m} /> : <Stripe m={m} />,
    };
  });
}

function PeopleBand({ viewer }: { viewer: Viewer }) {
  const present: Who[] = ["aino", "ville", "juha"];
  return (
    <div className="ah-mp-band" data-testid="people-band">
      <span className="ah-mp-band-people">
        <span className="ah-mp-stack">
          {present.map((w) => (
            <PersonAvatar key={w} subject={SUBJECT[w]} name={NAMES[w]} presence="here" />
          ))}
        </span>
        <span>{T.present(present.length)}</span>
      </span>
      {viewer === "aino" ? (
        <ControlButton size="row" variant="quiet" onPress={() => toastSink(T.notHere)}>
          <Icon name="plus" />
          {T.invite}
        </ControlButton>
      ) : null}
    </div>
  );
}

function MpMark() {
  return (
    <span className="mpk-mark" data-testid="mp-mark">
      <Icon name="users" aria-hidden="true" />
      <span className="mpk-mark-text">{T.mpMark}</span>
    </span>
  );
}

function Conversation({ direction, viewer, baseline }: { direction: number; viewer: Viewer; baseline: boolean }) {
  const [draft, setDraft] = useState("");
  const shared = baseline && viewer === "ville" ? { subject: SUBJECT.ville, owner: NAMES.aino, share: "proto", agentId: "mp-kevat", revision: "1" } : undefined;
  return (
    <SharedViewer.Provider value={shared}>
    <ConversationFrame>
      <AgentHeader
        title={T.convTitle}
        workspaceLabel={T.workspace}
        workspaceHref={`/workspaces/${T.workspace}`}
        activityLabel=""
        controlLabel=""
        detailsExpanded={false}
        onToggleDetails={noop}
        settings={{ model: T.model }}
        guideControl={<MpMark />}
      />
      <PeopleBand viewer={viewer} />
      <ConversationStream>
        <div className="mpk-thread" data-direction={baseline ? "now" : direction}>
          <ConversationTimeline state="ready" historyMode="pagedAccessible" onJumpToLatest={noop} emptyLabel={null} items={items(direction, viewer, baseline)} />
        </div>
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
        speech={SPEECH}
        modelPicker={<ModelChip compact model={T.model} />}
      />
    </ConversationFrame>
    </SharedViewer.Provider>
  );
}

// ---------- The frame ----------

const row = (agentId: string, title: string, detail: string, selected: boolean): AgentNavModel => ({
  agentId,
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

function Rail({ viewer }: { viewer: Viewer }) {
  const status = useText(statusText);
  const id = useId();
  const rows = [row("mp-kevat", T.convTitle, T.railMp, true), ...(viewer === "aino" ? T.open.map((c) => row(c.id, c.title, T.railOrdinary, false)) : [])];
  return (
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
      sessionActions={<AccountShelf profile={{ name: NAMES[viewer], email: "", avatar_url: "" }} onSettings={noop} onLogout={noop} />}
      now={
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
      }
    >
      <WorkspaceNavRow name={T.workspace} href={`/workspaces/${T.workspace}`} />
    </WorkspaceRail>
  );
}

// ---------- The review page ----------

function App({ direction }: { direction: number }) {
  const [viewer, setViewer] = useState<Viewer>(startViewer);
  const [baseline, setBaseline] = useState(params.get("now") === "1");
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
  const relaunch = (value: string) => {
    const p = new URLSearchParams(location.search);
    p.set("theme", value);
    p.set("v", String(direction + 1));
    p.set("as", viewer);
    if (baseline) p.set("now", "1");
    else p.delete("now");
    location.search = p.toString();
  };
  return (
    <div className="ra-review" data-direction={direction} data-viewer={viewer} data-baseline={baseline || undefined}>
      <header className="ra-bar" ref={bar}>
        <strong className="ra-title">{T.title}</strong>
        <p className="ra-intro" data-testid="rq-intro">
          {T.intro}
        </p>
        <ol className="ra-lines" data-testid="direction-lines">
          {T.lines.map((l, i) => (
            <li key={l} data-current={(!baseline && i === direction) || undefined}>
              <strong>{T.directions[i]}</strong> <span className="ra-long">{l}</span>
              <span className="ra-short">{T.short[i]}</span>
            </li>
          ))}
        </ol>
        <div className="ra-controls">
          <label>
            {T.viewer}{" "}
            <select data-testid="rq-viewer" value={viewer} onChange={(e) => setViewer(e.target.value as Viewer)}>
              {VIEWERS.map((v) => (
                <option key={v} value={v}>
                  {T.viewers[v]}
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
          <label>
            <input type="checkbox" data-testid="rq-baseline" checked={baseline} onChange={(e) => setBaseline(e.target.checked)} /> {T.baseline}
          </label>
        </div>
      </header>
      <div
        className="ra-stage"
        onClickCapture={(e) => {
          const a = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[href]");
          if (!a) return;
          e.preventDefault();
          toastSink(T.notHere);
        }}
      >
        <MemoryRouter initialEntries={[`/workspaces/${T.workspace}`]}>
          <StatusBellProvider items={[]}>
            <AppShell mobileTitle={T.convTitle} rail={<Rail viewer={viewer} />} main={<Conversation direction={direction} viewer={viewer} baseline={baseline} />} />
          </StatusBellProvider>
        </MemoryRouter>
      </div>
      {message ? (
        <p className="ra-toast" role="status" data-testid="rq-toast">
          {message}
        </p>
      ) : null}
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
