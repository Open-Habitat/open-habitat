# components/ServerBrowser.tsx

Generated from web/src/components/ServerBrowser.tsx; do not edit.

```tsx
import {
  type CSSProperties,
  createContext,
  type ReactNode,
  type Ref,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { Menu, MenuTrigger, Popover, Separator } from "react-aria-components";
import type { BrowserRowState } from "../app/browserConversations";
import type { BrowserSummary } from "../app/serverBrowser";
import type { BrowserVisits } from "../app/turnBrowserVisits";
import { formatDate, useText } from "../i18n";
import { serverBrowserText } from "../text/serverBrowser";
import { ControlButton, ControlMenuItem } from "./ControlElements";
import controls from "./Controls.module.css";
import { Icon } from "./Icon";
import { useDismissRailDrawer } from "./railDrawer";
import { Surface } from "./Surface";
import "./Multiplayer.css";
import { ServiceFailureRow } from "./ServiceFailureRow";
import "./ServerBrowser.css";
import "./TurnChanges.css";
import { colon, factSeparator, listComma } from "../i18n/facts";
import { isImeKey } from "./ime";

type Text = typeof serverBrowserText.fi;

// The person's server browser in three places (server-browser-entry-points
// round 3, direction 2 Kortti, Jari 22.11.2026): the rail's Oma selain row,
// the browser mark on the row of the conversation the browser works for, and
// one Selain card under the turn that used it, which changes state in place
// and becomes the visit record. Another conversation shows nothing of the
// browser. Every icon here is the `browser` window of Icon.tsx.

const clock = (at: number) =>
  formatDate(at, { hour: "numeric", minute: "2-digit" });

/** What the rail says about the browser: the short state at the end of
 * Oma selain (`shown`) and the whole sentence for its accessible name
 * (`said`). The adaptive rail's places say the same in each step. */
export function browserRailWords(
  txt: Text,
  summary: BrowserSummary,
  windows: number,
  busy?: string,
  conversation?: string,
): { shown: ReactNode; said: string } {
  const count = txt.windows(windows);
  switch (summary.kind) {
    case "unavailable":
      return { shown: txt.rail.unavailable, said: txt.rail.said.unavailable };
    case "stopped":
      return busy === "start"
        ? { shown: txt.rail.starting, said: txt.rail.said.starting }
        : { shown: txt.rail.stopped, said: txt.rail.said.stopped };
    case "agent":
      return {
        shown: (
          <>
            <Icon name="agent" />
            {`${txt.rail.agent} · ${count}`}
          </>
        ),
        said: txt.rail.said.agent(count),
      };
    case "ask":
      return {
        shown: txt.rail.ask,
        said: conversation
          ? txt.rail.said.ask(conversation)
          : txt.rail.said.askUnknown,
      };
    case "person":
      return {
        shown: (
          <>
            <Icon name="user" />
            {txt.rail.control}
          </>
        ),
        said: txt.rail.said.control,
      };
    default:
      return { shown: count, said: txt.rail.said.idle(count) };
  }
}

/** The rail's Oma selain: a plain row like Tuotokset, with the browser's
 * short state at its end. It opens the live view rather than a page, so it
 * is a button with the home row's look. */
export function BrowserRailRow({
  summary,
  windows,
  busy,
  conversation,
  collapsed = false,
  onOpen,
}: {
  summary: BrowserSummary;
  windows: number;
  busy?: string;
  /** The conversation the open request belongs to, when one is known. */
  conversation?: string;
  /** The desktop rail is a strip of icons: the state is a mark, not words. */
  collapsed?: boolean;
  onOpen: () => void;
}) {
  const txt = useText(serverBrowserText);
  const dismissDrawer = useDismissRailDrawer();
  if (summary.kind === "off") return null;
  const { shown, said } = browserRailWords(
    txt,
    summary,
    windows,
    busy,
    conversation,
  );
  const marked =
    summary.kind === "agent" ||
    summary.kind === "ask" ||
    summary.kind === "person";
  return (
    <div className="ah-rail-home-row">
      <button
        type="button"
        className={`${controls.link} ${controls.home} ah-rail-home sb-rail-item`}
        data-testid="browser-rail-row"
        data-state={summary.kind}
        aria-label={said}
        onClick={() => {
          dismissDrawer();
          onOpen();
        }}
      >
        <Icon name="browser" />
        <span className="ah-rail-home-label">{txt.ownBrowser}</span>
        {collapsed && marked ? (
          <span className="ah-place-dot" data-state={summary.kind} />
        ) : null}
        <span
          className="sb-rail-state"
          data-testid="browser-rail-state"
          aria-hidden="true"
        >
          {shown}
        </span>
      </button>
    </div>
  );
}

/** Each conversation's browser state for its row in the rail, by agent id. */
export const BrowserRowMarks = createContext<
  ReadonlyMap<string, BrowserRowState>
>(new Map());

/** The words a conversation row adds to its description. */
export function browserRowSaid(txt: Text, state: BrowserRowState) {
  return txt.row.said[state];
}

/** The mark at the end of a conversation's row, in the place of its time: a
 * quiet window while its agent works in the browser; bordered with the word
 * when the conversation waits for the person there. The row's description
 * says it in words. */
export function BrowserRowMark({ state }: { state: BrowserRowState }) {
  const txt = useText(serverBrowserText);
  return (
    <span
      className="sb-rowmark"
      data-testid="row-browser"
      data-state={state}
      aria-hidden="true"
    >
      <Icon name={state === "control" ? "user" : "browser"} />
      {state === "ask"
        ? txt.row.ask
        : state === "control"
          ? txt.row.control
          : null}
    </span>
  );
}

const host = (origin: string) => {
  try {
    return new URL(origin).host;
  } catch {
    return origin;
  }
};

function Sites({ sites }: { sites: string[] }) {
  return (
    <span className="sb-card-sites">
      {sites.map((o) => (
        <code key={o}>{host(o)}</code>
      ))}
    </span>
  );
}

function counts(txt: Text, v: BrowserVisits, live: boolean) {
  const s = v.summary;
  const parts = [txt.card.pages(s.pageCount)];
  if (s.downloadCount) parts.push(txt.card.downloads(s.downloadCount));
  if (!live && s.actionCount) parts.push(txt.card.actions(s.actionCount));
  const line = parts.join(factSeparator());
  return live ? txt.card.soFar(line) : line;
}

/** The opened card: the accepted visit-record list (pages by site, downloads,
 * actions) and the span the person controlled the browser. Owner only. */
function VisitDetail({
  visits,
  live,
  agentWindow,
  tabsClosed,
  you,
}: {
  visits: BrowserVisits;
  live: boolean;
  agentWindow?: string;
  tabsClosed?: boolean;
  you?: { from: number; to?: number };
}) {
  const txt = useText(serverBrowserText);
  const d = visits.detail;
  if (!d) return null;
  const bySite = new Map<string, typeof d.pages>();
  for (const p of d.pages)
    bySite.set(p.origin, [...(bySite.get(p.origin) ?? []), p]);
  const folders = [...new Set(d.downloads.map((x) => x.targetFolder))];
  return (
    <div className="sb-card-detail" data-testid="browser-card-detail">
      {live && agentWindow ? (
        <p className="sb-card-tab">
          <Icon name="agent" />
          {txt.card.inWindow(agentWindow)}
        </p>
      ) : !live && tabsClosed ? (
        <p className="sb-card-tab">
          <Icon name="check" />
          {txt.card.tabsClosed}
        </p>
      ) : null}
      {d.pages.length ? (
        <section>
          <h4 className="sb-card-h">
            <Icon name="browser" />
            {txt.card.sectionPages}{" "}
            <span className="sb-card-n">{d.pages.length}</span>
          </h4>
          {[...bySite.entries()].map(([origin, pages]) => (
            <div key={origin} className="sb-card-site">
              <p className="sb-card-site-head">
                <code>{host(origin)}</code>{" "}
                <span className="sb-card-n">
                  {txt.card.pages(pages.length)}
                </span>
              </p>
              <ol className="sb-card-rows">
                {pages.map((p, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: a revisit repeats the call's page
                  <li key={`${p.callId}-${i}`}>
                    <time>{p.at !== undefined ? clock(p.at) : ""}</time>
                    <span className="sb-card-title">{p.title || p.path}</span>
                    <code className="sb-card-path">{p.path}</code>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </section>
      ) : null}
      {d.downloads.length ? (
        <section>
          <h4 className="sb-card-h">
            <Icon name="download" />
            {txt.card.sectionDownloads}{" "}
            <span className="sb-card-n">{d.downloads.length}</span>
          </h4>
          {folders.map((folder) => (
            <div key={folder} className="sb-card-site">
              <p className="sb-card-saved">{txt.card.savedTo(folder)}</p>
              <ul className="sb-card-files">
                {d.downloads
                  .filter((x) => x.targetFolder === folder)
                  .map((x, i) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: a name may repeat across calls
                    <li key={`${x.callId}-${i}`}>
                      <Icon name="file" />
                      <code>{x.fileName}</code>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </section>
      ) : null}
      {d.actions.length ? (
        <section>
          <h4 className="sb-card-h">
            <Icon name="pencil" />
            {txt.card.sectionActions}{" "}
            <span className="sb-card-n">{d.actions.length}</span>
          </h4>
          <ol className="sb-card-rows">
            {d.actions.map((a, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: one call is one action
              <li key={`${a.callId}-${i}`}>
                <time>{a.at !== undefined ? clock(a.at) : ""}</time>
                <span className="sb-card-title">{txt.card.action[a.kind]}</span>
                <code className="sb-card-path">
                  {a.files?.join(listComma()) ??
                    a.selector ??
                    (a.page ? host(a.page.origin) + a.page.path : "")}
                </code>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
      {you ? (
        <section>
          <h4 className="sb-card-h">
            <Icon name="user" />
            {txt.card.sectionYou}
          </h4>
          <p className="sb-card-saved" data-testid="browser-card-you">
            {you.to !== undefined
              ? txt.card.youSpan(clock(you.from), clock(you.to))
              : txt.card.youNow(clock(you.from))}
          </p>
        </section>
      ) : null}
      <p className="sb-card-coverage">{txt.card.coverage}</p>
    </div>
  );
}

export type BrowserCardState = "working" | "ask" | "control" | "done";

/** What a finished turn's newest card offers for the browser: an open/start/
 * watch press, the word that the browser is already open beside, or the
 * reason a rule keeps it off. */
export type BrowserCardDoneAction =
  | {
      kind: "open" | "start" | "watch";
      onPress: () => void;
      busy?: boolean;
    }
  | { kind: "visible" }
  | { kind: "reason"; text: string };

/** The Selain card under the turn that used the browser, the size of
 * Muutokset. Live, it is *Selain nyt* while the agent works, highlighted
 * with the agent's request and Ota ohjaus ja hoida when it asks, and carries
 * Anna takaisin while the person controls; finished, it is the visit record,
 * and only the conversation's newest card keeps the browser action. It opens
 * to the visit so far. A participant sees the summary only: the browser and
 * its sign-ins are the owner's. */
export function BrowserTurnCard({
  state,
  visits,
  request,
  agentWindow,
  tabsClosed,
  you,
  busy,
  doneAction,
  onLook,
  onTake,
  onGiveBack,
}: {
  state: BrowserCardState;
  visits: BrowserVisits;
  /** The agent's request, in its own words. */
  request?: string;
  /** The title of the window the agent works in. */
  agentWindow?: string;
  tabsClosed?: boolean;
  you?: { from: number; to?: number };
  busy?: boolean;
  doneAction?: BrowserCardDoneAction;
  onLook?: () => void;
  onTake?: () => void;
  onGiveBack?: () => void;
}) {
  const txt = useText(serverBrowserText);
  const [open, setOpen] = useState(false);
  const body = useId();
  const s = visits.summary;
  const live = state !== "done";
  const owner = !!visits.detail;
  const title =
    state === "working"
      ? txt.card.live
      : state === "ask"
        ? txt.card.ask
        : state === "control"
          ? txt.card.control
          : txt.card.record;
  const meta = (
    <span className="ah-tc-meta sb-card-meta" data-testid="browser-card-meta">
      {state === "ask" && request ? (
        // The agent's own words, as text.
        <span className="sb-card-says" data-testid="browser-card-request">
          {request}
        </span>
      ) : state === "control" ? (
        <span className="sb-card-says">{txt.card.controlMeta}</span>
      ) : (
        <>
          {s.sites.length ? <Sites sites={s.sites} /> : null}
          <span>{counts(txt, visits, live)}</span>
          {s.startedAt !== undefined ? (
            <span className="sb-card-when">
              {clock(s.startedAt)}–
              {!live && s.endedAt !== undefined ? clock(s.endedAt) : ""}
            </span>
          ) : null}
        </>
      )}
    </span>
  );
  const head = (
    <>
      <Icon name={state === "control" ? "user" : "browser"} />
      <span className="ah-tc-line">
        <span className="ah-tc-title">{title}</span>
        {meta}
      </span>
    </>
  );
  return (
    <Surface
      as="section"
      pad="none"
      state={state === "ask" || state === "control" ? "attention" : undefined}
      className="ah-turn-changes sb-card"
      data-testid="browser-card"
      data-state={state}
      data-open={open || undefined}
      aria-label={title}
    >
      <div className="ah-tc-head sb-card-head">
        {owner ? (
          <button
            type="button"
            className="ah-tc-toggle"
            data-testid="browser-card-toggle"
            aria-expanded={open}
            aria-controls={open ? body : undefined}
            aria-label={`${txt.card.show}: ${title}`}
            onClick={() => setOpen(!open)}
          >
            <span aria-hidden="true" className="ah-disclosure-chevron" />
            {head}
          </button>
        ) : (
          <div className="ah-tc-toggle sb-card-plain">{head}</div>
        )}
        {owner && live ? (
          <span className="sb-card-actions">
            {state === "working" ? (
              <ControlButton
                size="inline"
                data-testid="browser-card-look"
                onPress={onLook}
              >
                <Icon name="eye" />
                {txt.card.look}
              </ControlButton>
            ) : state === "ask" ? (
              <>
                <ControlButton
                  size="inline"
                  variant="primary"
                  data-testid="browser-card-take"
                  isDisabled={busy}
                  onPress={onTake}
                >
                  <Icon name="user" />
                  {txt.card.take}
                </ControlButton>
                <ControlButton
                  size="inline"
                  data-testid="browser-card-look"
                  onPress={onLook}
                >
                  <Icon name="eye" />
                  {txt.card.lookFirst}
                </ControlButton>
              </>
            ) : (
              <>
                <ControlButton
                  size="inline"
                  data-testid="browser-card-open"
                  onPress={onLook}
                >
                  {txt.card.open}
                </ControlButton>
                <ControlButton
                  size="inline"
                  variant="primary"
                  data-testid="browser-card-give-back"
                  isDisabled={busy}
                  onPress={onGiveBack}
                >
                  <Icon name="agent" />
                  {txt.card.giveBack}
                </ControlButton>
              </>
            )}
          </span>
        ) : owner && state === "done" && doneAction ? (
          <span className="sb-card-actions">
            {doneAction.kind === "reason" ? (
              <span
                className="sb-card-reason"
                data-testid="browser-card-reason"
              >
                {doneAction.text}
              </span>
            ) : doneAction.kind === "visible" ? (
              <span
                className="sb-card-visible"
                data-testid="browser-card-visible"
              >
                {txt.card.visible}
              </span>
            ) : (
              <ControlButton
                size="inline"
                data-testid="browser-card-open"
                data-action={doneAction.kind}
                isDisabled={doneAction.busy}
                onPress={doneAction.onPress}
              >
                <Icon name={doneAction.kind === "watch" ? "eye" : "browser"} />
                {doneAction.kind === "start"
                  ? txt.card.startBrowser
                  : doneAction.kind === "watch"
                    ? txt.card.watchBrowser
                    : txt.card.openBrowser}
              </ControlButton>
            )}
          </span>
        ) : null}
      </div>
      {open && owner ? (
        <div id={body} className="ah-tc-body sb-card-body">
          <VisitDetail
            visits={visits}
            live={live}
            agentWindow={agentWindow}
            tabsClosed={tabsClosed}
            you={you}
          />
        </div>
      ) : null}
    </Surface>
  );
}

/** Habitat's line in the conversation when the person gives the browser
 * back after the agent's request. */
export function BrowserGaveBackLine({ at }: { at: number }) {
  const txt = useText(serverBrowserText);
  return (
    <p
      className="ah-mp-line sb-gave-back"
      role="note"
      data-testid="browser-gave-back"
    >
      <span className="ah-mp-line-mark" aria-hidden="true" />
      {txt.card.gaveBack(clock(at))}
    </p>
  );
}

/** Who the agent is for the turn controls, as the app layer reads the host. */
export type FrameAgent = "idle" | "busy" | "waits";

/** A toast, with the one press it may offer (the clipboard route of a paste
 * that could not be typed, or a copy the browser did not let through). */
export type FrameToast = {
  text: string;
  notSent?: boolean;
  action?: { label: string; run: () => void };
};

/** The live view in the right-hand panel (server-browser-frame round 4,
 * Koko ikkuna): a slim bar, the agent's request when it asks, and the frame
 * with the whole remote Chrome window in it. Habitat's bar has nothing
 * about tabs: Chrome's own tab strip, address bar, history and bookmarks
 * are in the picture. */
export function BrowserPanel({
  bar,
  says,
  control,
  children,
}: {
  bar: ReactNode;
  /** The agent's request, in its own words, while the agent drives. */
  says?: string;
  control?: "person" | "agent";
  children: ReactNode;
}) {
  const txt = useText(serverBrowserText);
  return (
    <section
      className="ah-view-pane sb-pane"
      aria-label={txt.ownBrowser}
      data-testid="browser-view"
      data-mode={control === "person" ? "control" : "view"}
    >
      {bar}
      {says ? (
        <section
          className="sb-says"
          data-testid="browser-says"
          aria-label={txt.frame.says}
          // biome-ignore lint/a11y/noNoninteractiveTabindex: the bounded request region must be keyboard-scrollable
          tabIndex={0}
        >
          <b>
            {txt.frame.says}
            {colon()}
          </b>
          <span>{says}</span>
        </section>
      ) : null}
      {children}
    </section>
  );
}

/** The bar: what this is, who drives, the phone's keyboard while the person
 * drives, ⋯, and one end action: Valmis while the person drives (gives the
 * browser back, empties the remote clipboard and closes), × while the agent
 * does (only closes), Peru while a take waits for the agent's step. */
export function BrowserBar({
  titleRef,
  control,
  agent,
  waiting,
  running,
  busy,
  keysOn,
  popup,
  mac,
  onTake,
  onGiveKeep,
  onClip,
  onClosePopup,
  onStop,
  onDone,
  onClose,
  onCancelWait,
  onKeys,
}: {
  titleRef?: Ref<HTMLHeadingElement>;
  control: "person" | "agent";
  agent: FrameAgent;
  waiting: boolean;
  /** The browser runs: the turn, the keyboard and ⋯ are shown. */
  running: boolean;
  busy?: boolean;
  keysOn: boolean;
  /** A popup is in front, which has no close control of its own. */
  popup: boolean;
  /** The person's machine uses ⌘ for shortcuts. */
  mac: boolean;
  onTake: () => void;
  onGiveKeep: () => void;
  onClip: (op: "cut" | "copy" | "paste") => void;
  onClosePopup: () => void;
  onStop: () => void;
  onDone: () => void;
  onClose: () => void;
  onCancelWait: () => void;
  onKeys: () => void;
}) {
  const txt = useText(serverBrowserText);
  const mine = control === "person";
  const turn = waiting
    ? txt.frame.waiting
    : mine
      ? txt.frame.you
      : agent === "busy"
        ? txt.frame.agentBusy
        : agent === "waits"
          ? txt.frame.agentWaits
          : txt.frame.agent;
  const mod = (k: string) => (mac ? `⌘${k}` : `Ctrl+${k}`);
  const clip = (id: "cut" | "copy" | "paste", label: string, key: string) => (
    <ControlMenuItem
      id={id}
      textValue={label}
      data-testid={`browser-menu-${id}`}
    >
      <span className="sb-menu-label">{label}</span>
      <kbd className="sb-kbd">{mod(key)}</kbd>
    </ControlMenuItem>
  );
  return (
    <div className="sb-bar" data-testid="browser-bar">
      <h2
        className="sb-bar-title"
        ref={titleRef}
        tabIndex={-1}
        data-testid="browser-bar-title"
      >
        <Icon name="browser" />
        <span>{txt.ownBrowser}</span>
      </h2>
      <div className="sb-bar-end" data-testid="browser-bar-end">
        {running ? (
          <span
            className="sb-turn"
            data-testid="browser-turn"
            data-control={control}
            title={turn}
          >
            <Icon name={mine ? "user" : "agent"} />
            <strong>{turn}</strong>
          </span>
        ) : null}
        {running && mine ? (
          <ControlButton
            size="row"
            variant="quiet"
            presentation="icon"
            className="sb-phone-only"
            data-testid="browser-keys"
            aria-pressed={keysOn}
            aria-label={txt.bar.keys}
            title={txt.bar.keys}
            onPress={onKeys}
          >
            <Icon name="key" />
          </ControlButton>
        ) : null}
        {running ? (
          <MenuTrigger>
            <ControlButton
              size="row"
              variant="quiet"
              presentation="icon"
              data-testid="browser-more"
              aria-label={txt.bar.more}
              title={txt.bar.more}
            >
              <Icon name="more" />
            </ControlButton>
            <Popover placement="bottom end" className="ah-popover sb-more">
              <Menu
                aria-label={txt.bar.more}
                onAction={(key) => {
                  if (key === "cut" || key === "copy" || key === "paste")
                    onClip(key);
                  else if (key === "take") onTake();
                  else if (key === "keep") onGiveKeep();
                  else if (key === "popup") onClosePopup();
                  else if (key === "stop") onStop();
                }}
              >
                {mine ? (
                  <ControlMenuItem
                    id="keep"
                    textValue={txt.menu.giveKeep}
                    data-testid="browser-menu-give-keep"
                    isDisabled={busy}
                  >
                    <Icon name="agent" />
                    <span className="sb-menu-text">{txt.menu.giveKeep}</span>
                  </ControlMenuItem>
                ) : (
                  <ControlMenuItem
                    id="take"
                    textValue={txt.menu.take}
                    data-testid="browser-menu-take"
                    isDisabled={busy || waiting}
                  >
                    <Icon name="user" />
                    <span className="sb-menu-text">{txt.menu.take}</span>
                  </ControlMenuItem>
                )}
                <Separator className="sb-menu-sep" />
                {clip("cut", txt.menu.cut, "X")}
                {clip("copy", txt.menu.copy, "C")}
                {clip("paste", txt.menu.paste, "V")}
                <Separator className="sb-menu-sep" />
                {popup ? (
                  <ControlMenuItem
                    id="popup"
                    textValue={txt.menu.closePopup}
                    data-testid="browser-menu-close-popup"
                    isDisabled={busy}
                  >
                    <Icon name="cross" />
                    <span className="sb-menu-text">{txt.menu.closePopup}</span>
                  </ControlMenuItem>
                ) : null}
                <ControlMenuItem
                  id="stop"
                  textValue={txt.stop}
                  danger
                  data-testid="browser-stop"
                  isDisabled={busy}
                >
                  <Icon name="stop" />
                  <span className="sb-menu-text">{txt.stop}</span>
                </ControlMenuItem>
              </Menu>
              <p className="sb-menu-note" data-testid="browser-truth">
                {txt.truth}
              </p>
              <p
                className="sb-menu-note sb-desk-only"
                data-testid="browser-own-keys"
              >
                {txt.menu.ownKeys(mac)}
              </p>
            </Popover>
          </MenuTrigger>
        ) : null}
        {waiting ? (
          <ControlButton
            size="inline"
            data-testid="browser-cancel-wait"
            onPress={onCancelWait}
          >
            <Icon name="cross" />
            <span>{txt.frame.cancel}</span>
          </ControlButton>
        ) : running && mine ? (
          <ControlButton
            size="inline"
            variant="primary"
            data-testid="browser-done"
            aria-label={txt.bar.doneHint}
            title={txt.bar.doneHint}
            isDisabled={busy}
            onPress={onDone}
          >
            <Icon name="check" />
            <span>{txt.frame.done}</span>
          </ControlButton>
        ) : (
          <ControlButton
            size="row"
            variant="quiet"
            presentation="icon"
            data-testid="browser-close"
            aria-label={txt.bar.closeHint}
            title={txt.bar.closeHint}
            onPress={onClose}
          >
            <Icon name="cross" />
          </ControlButton>
        )}
      </div>
    </div>
  );
}

/** The frame around the live picture (Kehys): its border is the turn
 * (solid accent: the person, dashed: the agent). The picture itself is
 * `children`; the app layer owns noVNC and every decision. The hint sits at
 * the picture's bottom edge, since its top is Chrome's own tab strip. */
export function BrowserFrame({
  control,
  agent,
  waiting,
  mid,
  idle,
  toast,
  children,
  onTakeNow,
  onTakeAfter,
  onMidCancel,
  onKeep,
}: {
  control: "person" | "agent";
  agent: FrameAgent;
  waiting: boolean;
  /** The mid-step question, where the click landed (fractions). */
  mid?: { x: number; y: number };
  /** Seconds before the browser goes back to the agent by itself. */
  idle?: number;
  toast?: FrameToast;
  children: ReactNode;
  onTakeNow: () => void;
  onTakeAfter: () => void;
  onMidCancel: () => void;
  onKeep: () => void;
}) {
  const txt = useText(serverBrowserText);
  // Escape answers the question; otherwise it goes to the page.
  useEffect(() => {
    if (!mid) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || isImeKey(e)) return;
      e.stopPropagation();
      e.preventDefault();
      onMidCancel();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [mid, onMidCancel]);
  const mine = control === "person";
  return (
    <div
      className="sb-frame"
      data-testid="browser-frame"
      data-control={control}
      data-agent={agent}
      data-waiting={waiting || undefined}
    >
      <div className="sb-frame-screen">
        {children}
        {!mine && !waiting && !mid && !toast ? (
          <div className="sb-canvas-hint" aria-hidden="true">
            <Icon name={agent === "busy" ? "agent" : "user"} />
            <span>
              {agent === "busy" ? txt.frame.hintBusy : txt.frame.hintAgent}
            </span>
          </div>
        ) : null}
        {mid ? (
          <div
            className="sb-mid"
            role="alertdialog"
            aria-labelledby="sb-mid-title"
            aria-describedby="sb-mid-text"
            data-testid="browser-mid-step"
            // Near the click, kept inside the picture.
            style={
              {
                "--sb-mid-x": `${Math.min(Math.max(mid.x, 0), 0.6) * 100}%`,
                "--sb-mid-y": `${Math.min(Math.max(mid.y, 0), 0.55) * 100}%`,
              } as CSSProperties
            }
          >
            <strong id="sb-mid-title">
              <Icon name="warning" />
              {txt.frame.midTitle}
            </strong>
            <p id="sb-mid-text">{txt.frame.midText}</p>
            <div className="sb-actions">
              <ControlButton
                size="row"
                variant="primary"
                data-testid="browser-take-now"
                autoFocus
                onPress={onTakeNow}
              >
                {txt.frame.takeNow}
              </ControlButton>
              <ControlButton
                size="row"
                data-testid="browser-take-after"
                onPress={onTakeAfter}
              >
                {txt.frame.takeAfter}
              </ControlButton>
              <ControlButton
                size="row"
                variant="quiet"
                data-testid="browser-mid-cancel"
                onPress={onMidCancel}
              >
                {txt.frame.cancel}
              </ControlButton>
            </div>
          </div>
        ) : null}
        <div className="sb-frame-foot">
          {idle !== undefined && mine ? (
            <div className="sb-idle" data-testid="browser-idle">
              <span>{txt.frame.idle(idle)}</span>
              <ControlButton
                size="row"
                data-testid="browser-keep"
                onPress={onKeep}
              >
                {txt.frame.keep}
              </ControlButton>
            </div>
          ) : null}
          {toast?.notSent ? (
            <ServiceFailureRow
              className="sb-failure-toast"
              status="info"
              announce="status"
              data-testid="browser-toast"
              message={toast.text}
            />
          ) : (
            <p
              className="sb-toast"
              role="status"
              aria-live="polite"
              data-testid="browser-toast"
            >
              {toast?.text ?? ""}
              {toast?.action ? (
                <button
                  type="button"
                  className="sb-toast-action"
                  data-testid="browser-toast-action"
                  onClick={toast.action.run}
                >
                  {toast.action.label}
                </button>
              ) : null}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/** The phone's keyboard: a picture cannot raise the system keyboard, so the
 * bar's key button focuses this invisible field. Nothing stays in it; each
 * character goes to the remote page as a keystroke, as a desktop keyboard's
 * would, so a password shows only as the page's own masked field. */
export function BrowserPhoneKeys({
  on,
  onText,
  onKey,
  onPaste,
}: {
  on: boolean;
  onText: (text: string) => void;
  onKey: (key: "Backspace" | "Enter") => void;
  onPaste: (text: string) => void;
}) {
  const txt = useText(serverBrowserText);
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (on) ref.current?.focus({ preventScroll: true });
  }, [on]);
  if (!on) return null;
  return (
    <>
      <textarea
        ref={ref}
        className="sb-ime"
        data-testid="browser-ime"
        aria-label={txt.bar.keysOn}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        value=""
        onPointerDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Backspace" || e.key === "Enter") {
            e.preventDefault();
            onKey(e.key);
          }
        }}
        onPaste={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (e.nativeEvent.isTrusted)
            onPaste(e.clipboardData.getData("text/plain"));
        }}
        onChange={(e) => {
          if (e.target.value) onText(e.target.value);
        }}
      />
      <p className="sb-ime-note" data-testid="browser-ime-note">
        <Icon name="key" />
        {txt.bar.keysOn}
      </p>
    </>
  );
}

```
