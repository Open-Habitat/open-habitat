# components/Navigation.tsx

Generated from web/src/components/Navigation.tsx; do not edit.

```tsx
import {
  type CSSProperties,
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  Input,
  Label,
  type PressEvent,
  TextField,
} from "react-aria-components";
import {
  UNSAFE_DataRouterContext,
  useLocation,
  useNavigate,
} from "react-router";
import { textNow, useText } from "../i18n";
import { factSeparator, listComma } from "../i18n/facts";
import { explainModeText } from "../text/explainMode";
import { navigationText } from "../text/navigation";
import { newConversationText } from "../text/newConversation";
import { scheduledWakeText } from "../text/scheduledWake";
import { sectionFilterText } from "../text/sectionFilter";
import { serverBrowserText } from "../text/serverBrowser";
import { statusText } from "../text/status";
import {
  type RailPlace,
  RailPlaces,
  RailPlacesMeasure,
  type RailSearch,
  useAdaptiveRail,
  WorkspaceEdgeChips,
} from "./AdaptiveRail";
import { type ArchiveControlsProps, archiveAction } from "./ArchiveControls";
import { type AgentPresentation, waitSinceCaption } from "./agentPresentation";
import { altKey } from "./altKey";
import { ControlButton, ExternalLink, LinkRow } from "./ControlElements";
import {
  type ConversationNamePresentation,
  ConversationNameState,
  hasNameMark,
  namePhase,
} from "./ConversationNameState";
import { useExplainMode } from "./ExplainMode";
import {
  HabitatMark,
  type MarkAsk,
  type MarkState,
  type MarkWait,
} from "./HabitatMark";
import { HeaderActivity, useHeaderLayout } from "./HeaderLayout";
import { Icon } from "./Icon";
import { isImeKey } from "./ime";
import { agentMark, markWorkers } from "./markState";
import { NameEditor } from "./NameEditor";
import { type NewShellPlace, NewShellPlaces } from "./NewShellPlaces";
import { NoticeAreaProvider, NoticeSlot } from "./NoticeArea";
import { Menu } from "./Overlays";
import {
  activateHeaderControl,
  PhoneHeaderFacts,
  usePhoneHeaderReadout,
} from "./PhoneHeaderFacts";
import { Button, ListRow, RefreshIconButton } from "./Primitives";
import { TooltipButton, TooltipSide } from "./QuickTooltip";
import { type RailMotionState, RailStateMotion } from "./RailStateMotion";
import { relativeRecapAge, useMinuteNow } from "./RecapCard";
import { NarrowFace, RowFaces, useRowPeopleSaid } from "./RowFaces";
import { RailDrawerContext } from "./railDrawer";
import { RailBeyondChips, useRailRegions } from "./railRegions";
import { useRowPeople } from "./rowPeople";
import {
  keptDetail,
  NarrowedEmpty,
  type SectionChoice,
  SectionCount,
  SectionFilterMenu,
  type SectionView,
  type SectionWorkspace,
  sectionView,
} from "./SectionFilter";
import {
  BrowserRowMark,
  BrowserRowMarks,
  browserRowSaid,
} from "./ServerBrowser";
import type { StatusKind } from "./Status";
import { Badge, kindMark, StatusMark } from "./Status";
import { StatusBell } from "./StatusBell";
import type { AsyncState, Availability, Tone } from "./types";
import { useDetailsPopover } from "./useDetailsPopover";
import {
  type WorkspaceCardActions,
  WorkspaceIcon,
  WorkspaceIconButton,
  type WorkspaceIconModel,
} from "./WorkspaceIcon";
import { wakeFull, wakeShort } from "./wakeTime";

type AppShellProps = Parameters<typeof Shell>[0];

/** The authenticated frame. It holds the one notice area: the overlays'
 * notices and a page's own both reach the page's top bar through it. */
export function AppShell(props: AppShellProps) {
  return (
    <NoticeAreaProvider>
      <Shell {...props} />
    </NoticeAreaProvider>
  );
}

function Shell({
  className,
  modeBar,
  connection,
  rail,
  main,
  overlays,
  toast,
  mobileTitle,
  fallbackAccount,
  bell,
  navigationBadge = 0,
  newShell = false,
  newShellPlus,
}: {
  className?: string;
  /** The new shell: the old home link and front-page entry are gone. */
  newShell?: boolean;
  /** The new shell's plus in the phone's upper corner. */
  newShellPlus?: { onPress: () => void; unsent: boolean };
  /** A mode's bar above everything else (the explain mode). */
  modeBar?: ReactNode;
  /** The status bell on a page without a top bar: the phone's toolbar, and
   * beside the fallback account. */
  bell?: ReactNode;
  /** How many conversations wait for the person (Sinun vuorosi), on the
   * phone's menu button while the rail is out of sight. */
  navigationBadge?: number;
  connection?: ReactNode;
  mobileTitle?: string;
  fallbackAccount?: ReactNode;
  rail?: ReactNode;
  main: ReactNode;
  overlays?: ReactNode;
  toast?: ReactNode;
}) {
  const shell = useRef<HTMLDivElement>(null);
  const newT = useText(newConversationText);
  useEffect(() => {
    const viewport = window.visualViewport;
    const element = shell.current;
    if (!viewport || !element) return;
    // The tallest visible height at this width is the screen without the
    // keyboard; browser chrome moves it far less than a keyboard does.
    let width = 0;
    let tallest = 0;
    const update = () => {
      // Pinch zoom must keep its native pan/zoom behavior. The keyboard and
      // browser chrome resize/pan the visual viewport without changing scale.
      if (viewport.scale !== 1) return;
      if (window.innerWidth !== width) {
        width = window.innerWidth;
        tallest = 0;
      }
      tallest = Math.max(tallest, viewport.height);
      const keyboard = tallest - viewport.height > 150;
      element.style.setProperty("--ah-visible-height", `${viewport.height}px`);
      // Outside keyboard use, viewport scroll can be elastic overscroll.
      // Following that offset makes a swipe on inert chrome move the frame.
      element.style.setProperty(
        "--ah-visible-top",
        `${keyboard ? Math.max(0, viewport.offsetTop) : 0}px`,
      );
      element.toggleAttribute("data-keyboard", keyboard);
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, []);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openedAtKey, setOpenedAtKey] = useState("");
  const [mobileLayout, setMobileLayout] = useState(
    () => window.matchMedia?.("(max-width: 800px)").matches ?? false,
  );
  const location = useLocation();
  // The router moves first and React draws the new page after it, in a
  // transition that can take seconds on a slow phone. The drawer belongs to
  // where the router is: one opened while the page is still being drawn was
  // opened after the choice, and must not close when the page appears.
  const dataRouter = useContext(UNSAFE_DataRouterContext)?.router;
  const currentKey = () => dataRouter?.state.location.key ?? location.key;
  const drawerActive =
    mobileOpen && mobileLayout && openedAtKey === currentKey();
  useEffect(() => {
    const query = window.matchMedia?.("(max-width: 800px)");
    if (!query) return;
    const change = () => {
      setMobileLayout(query.matches);
      if (!query.matches) setMobileOpen(false);
    };
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  }, []);
  // Without a data router the rendered location is the only one there is.
  useEffect(() => {
    if (!dataRouter && location.key) setMobileOpen(false);
  }, [dataRouter, location.key]);
  // A quick Back can replace a navigation away before it ever renders, so
  // the rendered location would never show it. The router itself reports
  // every navigation, rendered or not. Back from an account sheet returns to
  // the same location key, so the drawer under it stays.
  useEffect(() => {
    if (!dataRouter || !mobileOpen) return;
    // It may have moved between the press and this effect.
    if (dataRouter.state.location.key !== openedAtKey) setMobileOpen(false);
    return dataRouter.subscribe((state) => {
      if (state.location.key !== openedAtKey) setMobileOpen(false);
    });
  }, [dataRouter, mobileOpen, openedAtKey]);
  useEffect(() => {
    if (!drawerActive) return;
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isImeKey(event)) {
        event.preventDefault();
        setMobileOpen(false);
        requestAnimationFrame(() => mobileTrigger.current?.focus());
      }
      if (event.key === "Tab") {
        const items = Array.from(
          mobileNav.current?.querySelectorAll<HTMLElement>(
            "a[href], button:not([disabled]), input:not([disabled])",
          ) ?? [],
        ).filter((item) => item.getClientRects().length > 0);
        const first = items[0];
        const last = items.at(-1);
        if (!first || !last) return;
        if (
          event.shiftKey &&
          (document.activeElement === first ||
            document.activeElement === mobileNav.current?.querySelector("nav"))
        ) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [drawerActive]);
  const mobileTrigger = useRef<HTMLButtonElement>(null);
  const mobileNav = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (drawerActive)
      mobileNav.current?.querySelector<HTMLElement>("nav")?.focus();
  }, [drawerActive]);
  const t = useText(navigationText);
  const closeMobile = () => {
    setMobileOpen(false);
    requestAnimationFrame(() => mobileTrigger.current?.focus());
  };
  const dismissDrawer = useCallback(() => setMobileOpen(false), []);
  return (
    <div
      ref={shell}
      className={`ah-app-shell${className ? ` ${className}` : ""}`}
    >
      <ExternalLink
        data-testid="skip-content"
        className="ah-skip"
        href="#main"
        onClick={(event) => {
          // A native fragment entry drops router state (including the view
          // beneath an open place). This link only moves keyboard focus.
          event.preventDefault();
          document.getElementById("main")?.focus();
        }}
      >
        {t.skip}
      </ExternalLink>
      {modeBar}
      {connection}
      <div
        className={`ah-shell-body${rail ? "" : " ah-shell-no-rail"}${drawerActive ? " ah-mobile-open" : ""}`}
      >
        {drawerActive ? (
          <ControlButton
            size="row"
            variant="quiet"
            className="ah-mobile-scrim"
            aria-label={t.closeMenu}
            onPress={closeMobile}
          />
        ) : null}
        {rail ? (
          <div className="ah-rail-slot" ref={mobileNav}>
            <RailDrawerContext.Provider value={dismissDrawer}>
              {rail}
            </RailDrawerContext.Provider>
            {drawerActive ? (
              <ControlButton
                data-testid="close-navigation"
                size="row"
                variant="quiet"
                className="ah-mobile-close"
                aria-label={t.closeNavigation}
                onPress={closeMobile}
              >
                <Icon name="back" />
              </ControlButton>
            ) : null}
          </div>
        ) : null}
        {fallbackAccount && !rail ? (
          <aside className="ah-fallback-account" aria-label={t.account}>
            {bell}
            {fallbackAccount}
          </aside>
        ) : null}
        <main id="main" tabIndex={-1} inert={drawerActive}>
          {rail || fallbackAccount ? (
            <div className="ah-mobile-toolbar">
              {rail ? (
                <ControlButton
                  data-testid="navigation-open"
                  size="row"
                  variant="quiet"
                  ref={mobileTrigger}
                  aria-label={
                    navigationBadge
                      ? t.openNavigationWaiting(navigationBadge)
                      : t.openNavigation
                  }
                  tooltip={t.openNavigation}
                  aria-expanded={drawerActive}
                  className="ah-navigation-open"
                  onPress={() => {
                    setOpenedAtKey(currentKey());
                    setMobileOpen(true);
                  }}
                >
                  <Icon name="menu" />
                  {navigationBadge ? (
                    <span
                      data-testid="navigation-badge"
                      className="ah-navigation-badge"
                      aria-hidden="true"
                    >
                      {navigationBadge}
                    </span>
                  ) : null}
                </ControlButton>
              ) : null}
              <span className="ah-mobile-title" title={mobileTitle}>
                {mobileTitle ?? t.home}
              </span>
              {bell}
              {rail &&
              !newShell &&
              location.pathname !== "/workspaces" &&
              (!/^\/workspaces\/ws_/.test(location.pathname) ||
                new URLSearchParams(location.search).has("conversation")) ? (
                <LinkRow
                  data-testid="home-link"
                  href="/workspaces"
                  aria-label={t.home}
                  tooltip={t.home}
                >
                  <Icon name="home" />
                </LinkRow>
              ) : null}
              {rail && newShellPlus ? (
                <ControlButton
                  data-testid="new-conversation-plus-phone"
                  data-unsent={newShellPlus.unsent || undefined}
                  size="row"
                  variant="primary"
                  presentation="icon"
                  className="ncp-phone-plus"
                  aria-label={newShellPlus.unsent ? newT.unsentAria : newT.plus}
                  aria-keyshortcuts="Alt+N"
                  title={`${newShellPlus.unsent ? newT.unsentAria : newT.plus} · ${altKey("N")}`}
                  onPress={() => {
                    setMobileOpen(false);
                    newShellPlus.onPress();
                  }}
                >
                  <Icon name="plus" />
                </ControlButton>
              ) : null}
            </div>
          ) : null}
          <NoticeSlot className="ah-notice-area-page" />
          {main}
        </main>
      </div>
      <div id="overlays">{overlays}</div>
      {toast}
    </div>
  );
}
/** Whether a status word, produced in either language, is one of these. */
const inLanguages = (
  text: string,
  words: (t: (typeof statusText)["fi"]) => string[],
) => [statusText.fi, statusText.en].some((t) => words(t).includes(text));
const uncertainStatus = (text: string) =>
  inLanguages(text, (t) => [t.control.unknown]) ||
  [navigationText.fi.stale, navigationText.en.stale].includes(text);
const readOnlyStatus = (text: string) =>
  inLanguages(text, (t) => [t.control.readOnly, t.readOnly]) ||
  text.toLowerCase() === statusText.fi.readOnly.toLowerCase() ||
  text.toLowerCase() === statusText.en.readOnly.toLowerCase();

export function NavLink({
  label,
  href,
  current = false,
  badgeText,
  statusText,
  displayStatusText,
  statusLabels,
  compactMark,
  leading,
  detail,
  oneLine = false,
  line,
  end,
}: {
  label: string;
  href: string;
  current?: "page" | false;
  badgeText?: string;
  statusText?: string;
  displayStatusText?: string;
  statusLabels?: string[];
  compactMark?: boolean;
  /** A decorative mark before the label; its meaning is in statusText. */
  leading?: ReactNode;
  /** A second line under the label: where the row lives and what it waits for. */
  detail?: string;
  /** Keep the row to one line: the detail is said, not shown. */
  oneLine?: boolean;
  /** A one-line row's short shown line under its label; decorative, as the
   * detail says the same. */
  line?: ReactNode;
  /** A short fact at the end of the line, such as the time. */
  end?: ReactNode;
}) {
  const statusId = useId();
  const detailId = useId();
  return (
    <LinkRow
      data-agent-title={label}
      current={Boolean(current)}
      kind="agent"
      aria-label={label}
      aria-describedby={
        [detail ? detailId : "", statusText ? statusId : ""]
          .filter(Boolean)
          .join(" ") || undefined
      }
      data-testid="agent-link"
      className="ah-nav-link"
      href={href}
    >
      {leading}
      {detail && oneLine ? (
        <>
          {line ? (
            <span className="ah-nav-text">
              <span className="ah-nav-label">{label}</span>
              <span className="ah-nav-detail" aria-hidden="true">
                {line}
              </span>
            </span>
          ) : (
            <span className="ah-nav-label">{label}</span>
          )}
          <span className="ah-visually-hidden" id={detailId}>
            {detail}
          </span>
        </>
      ) : detail ? (
        <span className="ah-nav-text">
          <span className="ah-nav-label">{label}</span>
          <span className="ah-nav-detail" id={detailId}>
            {detail}
          </span>
        </span>
      ) : (
        <span className="ah-nav-label">{label}</span>
      )}
      {statusText ? (
        <span id={statusId} className="ah-nav-status">
          {displayStatusText !== undefined ? (
            <>
              {displayStatusText ? (
                compactMark ? (
                  <NavMark mark={displayStatusText} />
                ) : (
                  <span aria-hidden="true">
                    <StatusMark
                      label={displayStatusText}
                      tone={
                        uncertainStatus(displayStatusText)
                          ? "warning"
                          : "neutral"
                      }
                      kind={
                        readOnlyStatus(displayStatusText)
                          ? "read-only"
                          : uncertainStatus(displayStatusText)
                            ? "unknown"
                            : "neutral"
                      }
                    />
                  </span>
                )
              ) : null}
              <span className="ah-visually-hidden">{statusText}</span>
            </>
          ) : (
            <StatusMark label={statusText} tone="neutral" />
          )}
        </span>
      ) : null}
      {statusLabels?.length ? (
        <span className="ah-nav-details">
          {statusLabels.map((text) => (
            <StatusMark
              key={text}
              label={text}
              tone={
                inLanguages(text, (t) => [
                  t.operation.disconnected,
                  t.rail.historyUnreadable,
                ])
                  ? "warning"
                  : "neutral"
              }
              kind={
                readOnlyStatus(text)
                  ? "read-only"
                  : inLanguages(text, (t) => [t.rail.historyUnreadable])
                    ? "error"
                    : "neutral"
              }
            />
          ))}
        </span>
      ) : null}
      {end}
      {badgeText ? <Badge label={badgeText} tone="warning" /> : null}
    </LinkRow>
  );
}
/** The rail's compact activity mark; its meaning is said in words beside it. */
function NavMark({ mark }: { mark: string }) {
  const state = (
    {
      "●": "waiting",
      "?": "waiting",
      "◌": "working",
      "○": "done",
      "◉": "background",
      "✓": "done",
      "–": "unknown",
    } as Record<string, MarkState>
  )[mark];
  return (
    <span className="ah-nav-mark" title={activityLabelForMark(mark)}>
      <HabitatMark state={state ?? "unknown"} size={14} />
    </span>
  );
}
function activityLabelForMark(mark: string) {
  const t = textNow(navigationText).marks;
  return (
    (
      {
        "●": t.reply,
        "?": t.asks,
        "◌": t.working,
        "○": t.waiting,
        "◉": t.background,
        "✓": t.done,
        "–": t.unknown,
      } as Record<string, string>
    )[mark] ?? t.unknown
  );
}
export interface AgentNavModel {
  agentId: string;
  href: string;
  title: string;
  /** The observed activity; the mark follows it rather than the label. */
  activity?: AgentPresentation["activity"];
  activityLabel: string;
  activityShortLabel?: string;
  controlLabel: string;
  attentionLabel?: string;
  /** What made the row the person's turn, when the agent did: a new reply
   * ("reply:<id>") or a question. A new key is what the attention sound
   * plays for (attention-sound). */
  readyKey?: string;
  /** The individual readiness keys of a state made of several parts, such as
   * each open question: a new part sounds once and retaining the row keeps
   * every part already seen. Overrides readyKey for the attention sound. */
  readyKeys?: readonly string[];
  operationLabel?: string;
  historyLabel?: string;
  /** When the conversation last changed (the host's changed_at), Unix ms. */
  changedAt?: number;
  /** When the oldest live wait started, Unix ms; overrides the row's age. */
  waitSince?: number;
  /** The next pending scheduled wake, Unix ms: while it is still ahead the
   * row's end shows a clock and the time instead of the age
   * (scheduled-wake). */
  wakeAt?: number;
  wakeSetAt?: number;
  /** The work ended in a failure the person has to look at: Pi crashed, the
   * turn ended in an error, or a worker run failed. */
  failed?: boolean;
  selected?: boolean;
  /** Shown although its section's workspace narrowing hides it, because it
   * is open. */
  kept?: boolean;
  priority?: number; // caller ranks native state; navigation only presents it
  finished?: boolean;
  depth?: number;
  presence?: "present" | "absent";
  stale?: boolean;
  spinoffWorking?: boolean;
  spinoffIdle?: boolean;
  spinoffWaited?: boolean;
  /** How many of the agent's sub-agents work and how many wait at their own
   * prompt: the mark draws them as dots, or as a wave from eight. */
  spinoffCounts?: { working: number; idle: number };
  /** How many processes of the conversation run (waited for, left running
   * or not waking the agent): the mark draws an arc of a spindle for each. */
  processCount?: number;
  /** What it waits for besides the person: the centre of the background
   * mark (direction 2 Merkissä). */
  waitTarget?: MarkWait;
  /** What the agent asks, when it asks: the mark's corner disc. */
  askKind?: MarkAsk;
  /** A pending command on this conversation (ADR 0023): dimmed, steady, marked. */
  pendingLabel?: string;
  /** A worktree agent (ADR 0025); merged when Git says its work is in the
   * base branch. */
  worktree?: {
    merged: boolean;
    /** What the worktree's work is, in words; absent after merging. */
    work?: { text: string; tone: "work" | "muted" };
  };
  /** The agent has asked the person something and waits for the answer. */
  question?: boolean;
  /** In Sinun vuorosi by the person's own hand: raised by them,
   * or a reply they have read and not yet
   * answered. */
  turnMark?: "raised" | "read";
  /** What the person can do with the conversation's place in Sinun vuorosi
   * now: raise it, lower a raise, or say Ei nyt to a reply. Absent while
   * the agent works or awaits an answer to a question. */
  turnAction?: "raise" | "lower" | "not_now";
  /** What the row says about itself beyond its title: workspace, state and
   * what it waits for. The one-line row says it but does not show it. */
  detail?: string;
  /** The workspace the row is grouped under in Käynnissä. */
  workspaceId?: string;
  /** The workspace's name, for the group heading and the narrow rail. */
  workspaceName?: string;
  /** The workspace's icon (workspace-icons, experimental): with it the row
   * leads with the icon's button and Käynnissä drops its group headings. */
  workspaceIcon?: WorkspaceIconModel;
}
/** Naming a conversation by hand. With shared state, close on submit and
 * let it present the outcome. Without it, `onSave` settles in the field. */
export interface ConversationRename {
  availability?: Availability;
  /** Keep the title button mounted while its availability is rechecked. */
  keepVisible?: boolean;
  onSave: (name: string) => Promise<void>;
  state?: ConversationNamePresentation;
  focusComposer?: () => boolean;
}
/** The rail rows' rename: why a row cannot be renamed now ("" when it can)
 * and the save itself. */
export interface RailRename {
  reason: (agentId: string) => string;
  save: (agentId: string, name: string, workspaceId?: string) => Promise<void>;
  state?: (
    agentId: string,
    workspaceId?: string,
  ) => ConversationNamePresentation;
}
/** The name being typed into a rail row, held by the rail rather than the
 * row. A row changes section when its conversation's state does (opening a
 * reply marks it read, a reply arrives, work starts), and a row in another
 * section's list is a new element, so state of its own would end the edit
 * and drop what was typed. */
type RailRenaming = {
  held?: { agentId: string; draft: string };
  hold: (held?: { agentId: string; draft: string }) => void;
};
const RailRenamingContext = createContext<RailRenaming | null>(null);
function useRailRenaming(agentId: string) {
  const rail = useContext(RailRenamingContext);
  // A row outside a rail (a story, a unit test) cannot move sections.
  const [own, setOwn] = useState<string>();
  const draft = rail
    ? rail.held?.agentId === agentId
      ? rail.held.draft
      : undefined
    : own;
  const setDraft = (next?: string) =>
    rail
      ? rail.hold(next === undefined ? undefined : { agentId, draft: next })
      : setOwn(next);
  return [draft, setDraft] as const;
}
/** The rail rows' up and down (raise-to-your-turn): raise a
 * quiet row, lower a raised one, or say Ei nyt to one waiting on a reply. */
export interface RailTurn {
  run: (agentId: string, action: "raise" | "lower" | "not_now") => void;
}
/** The rail rows' archive button: why a row cannot be archived now ("" when
 * it can) and the archive itself. */
export interface RailArchive {
  /** An unwritten conversation closes rather than entering the archive. */
  closes?: (agentId: string) => boolean;
  reason: (agentId: string) => string;
  /** leave moves the keyboard on, called when the row leaves the list. */
  run: (agentId: string, leave?: () => void) => void;
}
/** The rail's state ball (research-workmux-sidebar round 3, Ryhmät tiiviinä):
 * working includes waiting on background work, your turn is a question or an
 * unread reply, done waits for a message, failed needs a look. */
export type BallKind = "work" | "you" | "done" | "fail" | "unknown";
const ballLabel = (kind: BallKind) => textNow(navigationText).balls[kind];
export function ballOf(
  agent: Pick<
    AgentNavModel,
    | "failed"
    | "attentionLabel"
    | "question"
    | "turnMark"
    | "activity"
    | "activityLabel"
    | "spinoffWorking"
    | "spinoffIdle"
    | "waitTarget"
  >,
): BallKind {
  if (agent.failed) return "fail";
  // A raise is the person's own act, not the agent's state: the row's mark
  // goes on saying what the agent does (Jari 7.11.2026).
  if (agent.attentionLabel || agent.question || agent.turnMark === "read")
    return "you";
  const activity =
    agent.activity ??
    (/työ|käynnissä|working/i.test(agent.activityLabel)
      ? "working"
      : /odot|waiting/i.test(agent.activityLabel)
        ? "waiting"
        : undefined);
  if (
    activity === "working" ||
    activity === "waiting_background" ||
    agent.spinoffWorking
  )
    return "work";
  if (agent.spinoffIdle) return "you";
  if (agent.waitTarget) return "work";
  if (activity === "waiting" || activity === "closed") return "done";
  return "unknown";
}
/** The row's state as the Open Habitat mark (markState.agentMark). Its
 * meaning is said in words in the row's description. */
function RowMark({
  agent,
  size,
}: {
  agent: Parameters<typeof agentMark>[0] & {
    spinoffCounts?: AgentNavModel["spinoffCounts"];
    processCount?: number;
    waitTarget?: MarkWait;
    askKind?: MarkAsk;
  };
  size: number;
}) {
  const state = agentMark(agent);
  const wait =
    agent.waitTarget ??
    (state === "background" && agent.spinoffWorking ? "worker" : undefined);
  return (
    // The mark stands before the workspace icon, outside the row's link; a
    // press on it opens the row as a press on the title does. Keyboard and
    // assistive technology reach the same link, so the mark itself is not
    // a control.
    // biome-ignore lint/a11y/useKeyWithClickEvents: the row's link is the keyboard path.
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: a pointer shortcut to the row's link.
    // biome-ignore lint/a11y/noStaticElementInteractions: as above.
    <span
      className="ah-row-mark-hit"
      onClick={(event) =>
        event.currentTarget
          .closest(".ah-list-row")
          ?.querySelector<HTMLAnchorElement>("a.ah-nav-link")
          ?.click()
      }
    >
      <HabitatMark
        className="ah-row-mark"
        data-testid="rail-mark"
        state={state}
        size={size}
        workers={markWorkers(agent.spinoffCounts)}
        processes={agent.processCount}
        wait={wait}
        ask={agent.askKind}
      />
    </span>
  );
}
/** The row's short age of its last change: nyt, 4 min, 2 t, 3 pv. */
export function changeAge(at: number, now: number): string {
  const t = textNow(navigationText);
  const minutes = Math.max(0, Math.floor((now - at) / 60000));
  if (minutes < 1) return t.ageNow;
  if (minutes < 60) return t.ageMinutes(minutes);
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t.ageHours(hours);
  return t.ageDays(Math.floor(hours / 24));
}
/** One line: the state ball, the title and the time since the last change.
 * Everything else about the row is in its description and tooltip. */
export function AgentNavItem({
  agentId,
  href,
  title,
  activity,
  activityLabel,
  controlLabel,
  attentionLabel,
  operationLabel,
  historyLabel,
  changedAt,
  waitSince,
  wakeAt,
  wakeSetAt,
  failed,
  selected = false,
  kept = false,
  depth = 0,
  presence = "present",
  stale = false,
  spinoffWorking = false,
  spinoffIdle = false,
  spinoffWaited = false,
  spinoffCounts,
  processCount = 0,
  waitTarget,
  askKind,
  pendingLabel,
  worktree,
  question = false,
  turnMark,
  turnAction,
  detail,
  workspaceId,
  workspaceName,
  workspaceIcon,
  workspaceTag = false as boolean | "always",
  now = Date.now(),
  archive,
  rename,
  turn,
  card,
}: AgentNavModel & {
  /** Say the workspace's name quietly in the row (Hiljaiset without
   * icons, where no heading names it; the new shell's Sinun vuorosi always
   * while there is room). A row with an icon never does in the old rail:
   * the icon names the workspace and the title gets the room (Jari
   * 24.11.2026). */
  workspaceTag?: boolean | "always";
  now?: number;
  archive?: RailArchive;
  rename?: RailRename;
  turn?: RailTurn;
  card?: WorkspaceCardActions;
}) {
  const t = useText(navigationText);
  const archiveReasonId = useId();
  // Up raises a quiet row; down lowers a raised one or says Ei nyt to a
  // reply. The rail is the only place for them (Jari 7.11.2026).
  const turnRow = turn ? turnAction : undefined;
  const archiveReason = archive?.reason(agentId);
  const closes = archive?.closes?.(agentId) ?? false;
  const renameReason = rename?.reason(agentId);
  const [draft, setDraft] = useRailRenaming(agentId);
  const editing = draft !== undefined;
  // A saved name shows at once, until the snapshot's title changes.
  const [saved, setSaved] = useState<{ name: string; over: string }>();
  if (saved && saved.over !== title) setSaved(undefined);
  const nameState = rename?.state?.(agentId);
  const shownTitle = nameState
    ? (nameState.rejected?.name ??
      nameState.pending?.value ??
      nameState.confirmedName ??
      title)
    : saved && saved.over === title
      ? saved.name
      : title;
  const row = useRef<HTMLLIElement>(null);
  const focusRow = useRef(false);
  useLayoutEffect(() => {
    if (!editing && focusRow.current) {
      focusRow.current = false;
      row.current
        ?.querySelector<HTMLElement>(".ah-nav-link")
        ?.focus({ preventScroll: true });
    }
  }, [editing]);
  const ball = ballOf({
    failed,
    attentionLabel,
    question,
    turnMark,
    activity,
    activityLabel,
    spinoffWorking,
    spinoffIdle,
    waitTarget,
  });
  const ageAt = waitSince ?? changedAt;
  const age = ageAt !== undefined ? changeAge(ageAt, now) : undefined;
  // The browser works for this conversation: its mark takes the time's
  // place (server-browser-entry-points round 3).
  const browser = useContext(BrowserRowMarks).get(agentId);
  const people = useRowPeople(agentId);
  const peopleSaid = useRowPeopleSaid(people);
  const wakeWords = textNow(scheduledWakeText);
  // Only a wake still ahead takes the time's place: one whose moment has
  // passed has fired or is firing, and Habitat's line in the conversation
  // tells it; the row goes back to its age.
  const wake =
    wakeAt !== undefined && wakeAt > now
      ? {
          at: wakeAt,
          short: wakeShort(wakeAt, now),
          said: [
            wakeWords.waitsWake(wakeFull(wakeAt, now)),
            waitSinceCaption(wakeSetAt, now),
          ]
            .filter(Boolean)
            .join(factSeparator()),
        }
      : undefined;
  const said = [
    pendingLabel,
    browser ? browserRowSaid(textNow(serverBrowserText), browser) : null,
    detail ?? activityLabel,
    worktree ? (worktree.merged ? t.worktreeMerged : t.worktree) : null,
    worktree?.work?.text,
    spinoffWorking ? t.workerWorking : null,
    askKind === "permission" ? t.asksPermission : null,
    peopleSaid,
    spinoffIdle ? textNow(statusText).rail.workerWaiting : null,
    controlLabel,
    detail ? null : operationLabel,
    historyLabel,
    stale ? t.stale : null,
    presence === "absent" ? t.gone : null,
    waitSince !== undefined
      ? waitSinceCaption(waitSince, now)
      : changedAt !== undefined
        ? relativeRecapAge(changedAt, now)
        : null,
    wake?.said,
  ]
    .filter(Boolean)
    .join(factSeparator());
  return (
    <li
      ref={row}
      data-testid={`agent-item-${agentId}`}
      data-name-phase={editing ? undefined : namePhase(nameState)}
      data-ball={ball}
      data-kept={kept || undefined}
      title={`${shownTitle} · ${said}`}
      data-waiting={activity === "waiting_background"}
      data-has-history-warning={Boolean(historyLabel)}
      className={`ah-agent-item${spinoffWorking || spinoffIdle || spinoffWaited ? " ah-waiting-spinoff" : ""}${pendingLabel ? " ah-pending-item" : ""}`}
      style={{ "--ah-depth": depth } as React.CSSProperties}
    >
      <ListRow
        className="ah-sidebar-agent-row ah-now-row"
        indicator={
          // Wide rail B (Jari 14.11.2026): the mark in its own column at the
          // row's start, before the workspace icon.
          <>
            <RowMark
              size={20}
              agent={{
                failed,
                attentionLabel,
                question,
                turnMark,
                activity,
                spinoffWorking,
                spinoffIdle,
                spinoffCounts,
                processCount,
                waitTarget,
                askKind,
              }}
            />
            {workspaceIcon && workspaceId ? (
              <WorkspaceIconButton
                icon={workspaceIcon}
                workspaceId={workspaceId}
                actions={card}
              />
            ) : null}
          </>
        }
        trailing={
          !editing &&
          (archive || rename || turnRow || hasNameMark(nameState)) ? (
            <>
              {archive || rename || turnRow ? (
                <span
                  className="ah-nav-archive"
                  // The row's own description is a native title; over its
                  // buttons it would open below them, on the next row.
                  title=""
                  data-actions={
                    [archive, rename, turnRow].filter(Boolean).length
                  }
                >
                  {turn && turnRow ? (
                    <span>
                      <ControlButton
                        title={
                          turnRow === "raise"
                            ? t.raise
                            : turnRow === "lower"
                              ? t.lower
                              : t.notNow
                        }
                        data-testid={`rail-${turnRow === "not_now" ? "not-now" : turnRow}-conversation`}
                        variant="quiet"
                        size="inline"
                        aria-label={
                          turnRow === "raise"
                            ? t.raiseNamed(shownTitle)
                            : turnRow === "lower"
                              ? t.lowerNamed(shownTitle)
                              : t.notNowNamed(shownTitle)
                        }
                        onPress={() => turn.run(agentId, turnRow)}
                      >
                        <Icon name={turnRow === "raise" ? "top" : "bottom"} />
                      </ControlButton>
                    </span>
                  ) : null}
                  {rename ? (
                    <span>
                      <ControlButton
                        title={renameReason || t.rename}
                        data-testid="rail-rename-conversation"
                        variant="quiet"
                        size="inline"
                        aria-label={t.renameNamed(shownTitle)}
                        isDisabled={!!renameReason}
                        onPress={() => setDraft(shownTitle)}
                      >
                        <Icon name="pencil" />
                      </ControlButton>
                    </span>
                  ) : null}
                  {archive ? (
                    <span>
                      <ControlButton
                        title={archiveReason || (closes ? t.close : t.archive)}
                        data-testid={
                          closes
                            ? "rail-close-conversation"
                            : "rail-archive-conversation"
                        }
                        data-archive-agent={agentId}
                        variant="quiet"
                        size="inline"
                        aria-label={
                          closes
                            ? t.closeNamed(shownTitle)
                            : t.archiveNamed(shownTitle)
                        }
                        aria-describedby={
                          archiveReason ? archiveReasonId : undefined
                        }
                        isDisabled={!!archiveReason}
                        onPress={(event) => {
                          // The row leaves the list at once; keep the keyboard in
                          // the rail on the next row rather than on the page.
                          const row = (event.target as HTMLElement).closest(
                            "li",
                          );
                          const rows = [
                            ...(row
                              ?.closest(".ah-now")
                              ?.querySelectorAll<HTMLElement>(
                                ".ah-agent-item .ah-nav-link",
                              ) ?? []),
                          ];
                          const here = rows.findIndex((r) => row?.contains(r));
                          const next = row?.contains(document.activeElement)
                            ? (rows[here + 1] ?? rows[here - 1])
                            : undefined;
                          // Only once the row really leaves: an archive that
                          // asks first keeps focus here until it is answered.
                          archive.run(agentId, () => next?.focus());
                        }}
                      >
                        <Icon name={closes ? "cross" : "archive"} />
                      </ControlButton>
                    </span>
                  ) : null}
                  {archiveReason ? (
                    <span id={archiveReasonId} className="ah-visually-hidden">
                      {archiveReason}
                    </span>
                  ) : null}
                </span>
              ) : null}
              {nameState && (
                <ConversationNameState
                  state={nameState}
                  disabled={!!renameReason}
                  edit={() => setDraft(shownTitle)}
                />
              )}
            </>
          ) : undefined
        }
      >
        {editing && rename ? (
          <NameEditor
            value={shownTitle}
            draft={draft}
            onDraft={setDraft}
            label={t.conversationName}
            onSave={(name) => rename.save(agentId, name)}
            immediate={!!nameState}
            onClose={(name, enter) => {
              focusRow.current = !!enter;
              setDraft(undefined);
              if (name && !nameState) setSaved({ name, over: title });
            }}
          />
        ) : (
          <NavLink
            href={href}
            label={shownTitle}
            current={selected ? "page" : false}
            detail={said}
            oneLine
            line={
              worktree?.work && !worktree.merged ? (
                <span
                  className="ah-nav-work"
                  data-testid="worktree-work"
                  data-tone={worktree.work.tone}
                >
                  {worktree.work.text}
                </span>
              ) : undefined
            }
            leading={
              worktree ? (
                <Icon
                  name={worktree.merged ? "merge" : "worktree"}
                  className={`ah-nav-worktree${worktree.merged ? " merged" : ""}`}
                  aria-hidden="true"
                />
              ) : undefined
            }
            end={
              ((workspaceTag === "always" ||
                (workspaceTag && !workspaceIcon)) &&
                workspaceName) ||
              people ||
              wake ||
              browser ||
              (age !== undefined && ageAt !== undefined) ? (
                <>
                  {(workspaceTag === "always" ||
                    (workspaceTag && !workspaceIcon)) &&
                  workspaceName ? (
                    <span
                      className="ah-nav-workspace"
                      data-testid="rail-row-workspace"
                      aria-hidden="true"
                    >
                      {workspaceName}
                    </span>
                  ) : null}
                  {people ? <RowFaces people={people} /> : null}
                  {browser ? (
                    <BrowserRowMark state={browser} />
                  ) : hasNameMark(nameState) ? null : wake ? (
                    <time
                      className="ah-nav-time ah-nav-wake"
                      data-testid="rail-wake-time"
                      dateTime={new Date(wake.at).toISOString()}
                      title={wake.said}
                    >
                      <Icon
                        name="clock"
                        className="ah-nav-wake-icon"
                        aria-hidden="true"
                      />
                      {wake.short}
                    </time>
                  ) : age !== undefined && ageAt !== undefined ? (
                    <time
                      className="ah-nav-time"
                      dateTime={new Date(ageAt).toISOString()}
                    >
                      {age}
                    </time>
                  ) : null}
                </>
              ) : undefined
            }
          />
        )}
      </ListRow>
    </li>
  );
}
/** The strongest state among a workspace's agents, as one hint on its row. */
export interface WorkspaceHint {
  kind: "attention" | "working" | "background" | "waiting";
  count: number;
  /** The hint in words, for assistive technology and the pointer. */
  text: string;
}
function HintMark({ hint }: { hint: WorkspaceHint }) {
  return hint.kind === "attention" ? (
    <span className="ah-rail-count ah-rail-count-attention" aria-hidden="true">
      {hint.count}
    </span>
  ) : (
    <NavMark
      mark={
        hint.kind === "working" ? "◌" : hint.kind === "background" ? "◉" : "○"
      }
    />
  );
}
/** One workspace in the rail's alphabetical list. Its conversations are on
 * its own page; the row says only whether something there waits or runs. */
export function WorkspaceNavRow({
  name,
  href,
  selected = false,
  summary,
  hint,
  mutationState,
  workspaceMenu,
  icon,
}: {
  name: string;
  href: string;
  /** The workspace's icon in place of the folder (workspace-icons). */
  icon?: WorkspaceIconModel;
  selected?: boolean;
  summary?: string;
  hint?: WorkspaceHint;
  mutationState?: string;
  workspaceMenu?: ReactNode;
}) {
  const summaryId = useId();
  const description = [hint?.text, summary]
    .filter(Boolean)
    .join(factSeparator());
  return (
    <li
      className="ah-workspace ah-workspace-row"
      data-selected={selected || undefined}
      title={description ? `${name} · ${description}` : name}
    >
      <LinkRow
        data-workspace-name={name}
        current={selected}
        kind="nav"
        aria-describedby={description ? summaryId : undefined}
        data-testid={`workspace-${name}`}
        className="ah-workspace-link"
        href={href}
      >
        {icon ? (
          <WorkspaceIcon icon={icon} />
        ) : (
          <Icon
            name="folder"
            className="ah-workspace-icon"
            aria-hidden="true"
          />
        )}
        <span className="ah-nav-label">{name}</span>
        {hint ? <HintMark hint={hint} /> : null}
      </LinkRow>
      {description ? (
        <span className="ah-visually-hidden" id={summaryId}>
          {description}
        </span>
      ) : null}
      {mutationState ? (
        <StatusMark label={mutationState} tone="warning" />
      ) : null}
      {workspaceMenu}
    </li>
  );
}
function initials(name: string) {
  const parts = name.split(/[-_.\s]+/).filter(Boolean);
  return (parts.length > 1 ? parts.map((p) => p[0]).join("") : name)
    .slice(0, 2)
    .toLocaleUpperCase("fi");
}
/** A narrow rail's agent: its workspace's initials and its state ball. */
function NowDot(agent: AgentNavModel) {
  const ball = ballOf(agent);
  const markState = agentMark(agent);
  const people = useRowPeople(agent.agentId);
  const peopleSaid = useRowPeopleSaid(people);
  const status = [
    agent.pendingLabel,
    agent.detail ?? agent.activityLabel ?? ballLabel(ball),
    peopleSaid,
  ]
    .filter(Boolean)
    .join(factSeparator());
  return (
    <li data-testid={`agent-item-${agent.agentId}`} data-ball={ball}>
      <LinkRow
        kind="nav"
        current={agent.selected}
        href={agent.href}
        title={`${agent.title} · ${status}`}
        data-testid="agent-link"
        className="ah-now-dot"
      >
        {agent.workspaceIcon ? (
          <WorkspaceIcon icon={agent.workspaceIcon} size="m" />
        ) : (
          <span className="ah-now-dot-letters" aria-hidden="true">
            {initials(agent.workspaceName ?? agent.title)}
          </span>
        )}
        {/* Narrow rail N2 (Jari 14.11.2026): the habitat drawn round the
            workspace icon, which stands in the resident's place. */}
        <HabitatMark
          className="ah-now-dot-ring"
          data-testid="rail-mark"
          variant="ring"
          state={markState}
          workers={markWorkers(agent.spinoffCounts)}
          processes={agent.processCount}
          wait={
            agent.waitTarget ??
            (markState === "background" && agent.spinoffWorking
              ? "worker"
              : undefined)
          }
          ask={agent.askKind}
          size={40}
        />
        {people ? <NarrowFace people={people} /> : null}
        <span className="ah-visually-hidden">
          {agent.title}: {status}
        </span>
      </LinkRow>
    </li>
  );
}
/** Flat with icons; otherwise grouped by workspace. */
function RunningGroups({
  running,
  iconed,
  newShell = false,
  now,
  archive,
  rename,
  card,
}: {
  running: AgentNavModel[];
  iconed: boolean;
  newShell?: boolean;
  now: number;
  archive?: RailArchive;
  rename?: RailRename;
  card?: WorkspaceCardActions;
}) {
  const groups = new Map<string, { name: string; rows: AgentNavModel[] }>();
  for (const agent of running) {
    const key = agent.workspaceId ?? agent.workspaceName ?? "";
    const group = groups.get(key) ?? {
      name: agent.workspaceName ?? "",
      rows: [],
    };
    group.rows.push(agent);
    groups.set(key, group);
  }
  const ordered = [...groups.entries()].sort(([, a], [, b]) =>
    a.name.localeCompare(b.name, "fi"),
  );
  const row = (agent: AgentNavModel) => (
    <AgentNavItem
      key={agent.agentId}
      {...agent}
      workspaceTag={newShell && iconed ? "always" : false}
      now={now}
      archive={archive}
      rename={rename}
      card={card}
    />
  );
  if (iconed) return <ul>{running.map(row)}</ul>;
  return (
    <>
      {ordered.map(([key, g]) => {
        return (
          // biome-ignore lint/a11y/useSemanticElements: a list group, not a form fieldset.
          <div
            key={key}
            className="ah-now-group"
            data-testid={`rail-group-${g.name}`}
            role="group"
          >
            <h3 className="ah-now-group-head">
              <span className="ah-now-group-name">{g.name}</span>
              <span className="ah-rail-count">{g.rows.length}</span>
            </h3>
            <ul>{g.rows.map(row)}</ul>
          </div>
        );
      })}
    </>
  );
}
/** A section offers its workspace filter when its rows come from more than
 * one workspace, and while it is narrowed, so a narrowing never hides rows
 * without its control in sight. */
function filterable(
  rows: AgentNavModel[],
  view: SectionView,
  choice: SectionChoice | undefined,
): choice is SectionChoice {
  return (
    !!choice && rows.length > 0 && (view.places.length > 1 || !!view.workspace)
  );
}
/** What needs the person and what runs now, across every workspace (the
 * accepted Nyt sidebar), then Hiljaiset. Workers are listed as themselves,
 * not nested. */
export function NowSections({
  yours,
  running,
  quiet,
  collapsed = false,
  yoursChoice,
  runningChoice,
  workspaces,
  archive,
  rename,
  turn,
  card,
  newShell = false,
}: {
  yours: AgentNavModel[];
  running: AgentNavModel[];
  /** Sinun vuorosi rows name their workspace in the new shell, where the
   * rail no longer lists the workspaces under them. */
  newShell?: boolean;
  /** Each section's own workspace narrowing, as Hiljaiset's; absent where
   * the section offers none (a story). The narrow rail shows every row:
   * it has no heading to show the narrowing in. */
  yoursChoice?: SectionChoice;
  runningChoice?: SectionChoice;
  /** The listed workspaces, so a chosen one with nothing in the section
   * right now stays chosen. */
  workspaces?: readonly SectionWorkspace[];
  /** Hiljaiset (QuietSection), under Käynnissä; the narrow rail leaves it
   * out. */
  quiet?: ReactNode;
  collapsed?: boolean;
  /** Absent where the rail offers no archive (a story). */
  archive?: RailArchive;
  /** Absent where the rail offers no renaming (a story). */
  rename?: RailRename;
  /** Lowering a raise from Sinun vuorosi; absent while the feature is off. */
  turn?: RailTurn;
  /** The workspace icon card's actions, where rows carry icons. */
  card?: WorkspaceCardActions;
}) {
  const t = useText(navigationText);
  const shared = useText(sectionFilterText);
  const yoursId = useId();
  const runningId = useId();
  const yoursHead = useRef<HTMLHeadingElement>(null);
  const runningHead = useRef<HTMLHeadingElement>(null);
  const [heldName, holdName] = useState<RailRenaming["held"]>();
  const now = useMinuteNow();
  const iconed = [...yours, ...running].some((a) => a.workspaceIcon);
  const yoursView = sectionView(
    yours,
    yoursChoice?.workspace ?? null,
    workspaces,
  );
  const runningView = sectionView(
    running,
    runningChoice?.workspace ?? null,
    workspaces,
  );
  const withKept = (rows: AgentNavModel[]) =>
    rows.map((agent) =>
      agent.kept ? { ...agent, detail: keptDetail(agent, shared.kept) } : agent,
    );
  if (collapsed)
    return (
      <div className="ah-now-dots">
        <ul data-testid="rail-yours" aria-label={t.yourTurn}>
          {yours.map((agent) => (
            <NowDot key={agent.agentId} {...agent} />
          ))}
        </ul>
        {yours.length ? <hr /> : null}
        <ul data-testid="rail-running" aria-label={t.running}>
          {running.map((agent) => (
            <NowDot key={agent.agentId} {...agent} />
          ))}
        </ul>
        {running.length ? <hr /> : null}
      </div>
    );
  return (
    <RailRenamingContext.Provider value={{ held: heldName, hold: holdName }}>
      <section
        className={iconed ? "ah-now ah-now-iconed" : "ah-now"}
        data-testid="rail-yours"
        aria-labelledby={yoursId}
      >
        <h2
          className="ah-rail-section-head ah-section-filter-head"
          ref={yoursHead}
        >
          <span id={yoursId}>{t.yourTurn}</span>
          {!yours.length ? (
            <span
              className="ah-rail-empty"
              role="status"
              data-testid="rail-yours-empty"
            >
              {t.nothingWaits}
            </span>
          ) : null}
          <SectionCount
            testId="rail-yours-count"
            view={yoursView}
            total={yours.length}
            className="ah-rail-count ah-rail-count-attention"
          />
          {filterable(yours, yoursView, yoursChoice) ? (
            <SectionFilterMenu
              testId="rail-yours"
              label={shared.menu.yours}
              head={yoursHead}
              view={yoursView}
              total={yours.length}
              choice={yoursChoice}
            />
          ) : null}
        </h2>
        {yoursChoice ? (
          <NarrowedEmpty
            testId="rail-yours"
            view={yoursView}
            total={yours.length}
            choice={yoursChoice}
          />
        ) : null}
        {yoursView.shown.length ? (
          <ul>
            {withKept(yoursView.shown).map((agent) => (
              <AgentNavItem
                key={agent.agentId}
                {...agent}
                workspaceTag={newShell ? "always" : false}
                now={now}
                archive={archive}
                rename={rename}
                turn={turn}
                card={card}
              />
            ))}
          </ul>
        ) : null}
      </section>
      <section
        className={iconed ? "ah-now ah-now-iconed" : "ah-now"}
        data-testid="rail-running"
        aria-labelledby={runningId}
      >
        <h2
          className="ah-rail-section-head ah-section-filter-head"
          ref={runningHead}
        >
          <span id={runningId}>{t.running}</span>
          {!running.length ? (
            <span
              className="ah-rail-empty"
              role="status"
              data-testid="rail-running-empty"
            >
              {t.nothingRuns}
            </span>
          ) : null}
          <SectionCount
            testId="rail-running-count"
            view={runningView}
            total={running.length}
          />
          {filterable(running, runningView, runningChoice) ? (
            <SectionFilterMenu
              testId="rail-running"
              label={shared.menu.running}
              head={runningHead}
              view={runningView}
              total={running.length}
              choice={runningChoice}
            />
          ) : null}
        </h2>
        {runningChoice ? (
          <NarrowedEmpty
            testId="rail-running"
            view={runningView}
            total={running.length}
            choice={runningChoice}
          />
        ) : null}
        {runningView.shown.length ? (
          <RunningGroups
            running={withKept(runningView.shown)}
            iconed={iconed}
            newShell={newShell}
            now={now}
            archive={archive}
            rename={rename}
            card={card}
          />
        ) : null}
      </section>
      {quiet}
    </RailRenamingContext.Provider>
  );
}
export function WorkspaceRail({
  motion,
  phoneLayout = false,
  newShell = false,
  newShellPlaces = [],
  bell,
  collapsed,
  serverLabel,
  connectionLabel,
  connectionTone,
  homeCurrent = false,
  search,
  now,
  crowding,
  pages,
  adaptive,
  topAction,
  filterValue,
  resultSummary,
  onCreateWorkspace,
  listState,
  children,
  only,
  archived,
  clones,
  sessionActions,
  onToggle,
  onFilter,
  onRefresh,
}: {
  collapsed: boolean;
  newShell?: boolean;
  newShellPlaces?: readonly NewShellPlace[];
  /** The new shell's plus above the rail's title. */
  topAction?: ReactNode;
  serverLabel: string;
  connectionLabel: string;
  connectionTone?: Tone;
  homeCurrent?: boolean;
  /** The search door, above the conversations; it never scrolls. */
  search?: ReactNode;
  /** Sinun vuorosi and Käynnissä, above the workspaces (NowSections). In
   * the wide rail they share one region, which scrolls only when they do
   * not fit above Työtilat's floor. */
  now?: ReactNode;
  /** Hiljaiset's rows when open, and who hears whether the conversations
   * with Hiljaiset open would crowd the rail (it then folds itself). */
  crowding?: { quietRows: number; onChange: (crowded: boolean) => void };
  /** Rows under Etusivu that lead to pages of their own (Agentin käytössä).
   * In the adaptive rail, what stays under its places (Jaettu kanssasi). */
  pages?: ReactNode;
  /** Optional state-change presentation; no animation when absent/off. */
  motion?: RailMotionState;
  /** The phone drawer keeps full rows; desktop shares the available height. */
  phoneLayout?: boolean;
  /** Desktop places, search and workspace filter visibility. */
  adaptive: {
    places: readonly RailPlace[];
    search: RailSearch;
    filter: boolean;
  };
  filterValue: string;
  /** The number of listed workspaces, said beside the heading. */
  resultSummary: string;
  onCreateWorkspace?: () => void;
  listState: AsyncState | "source-absent" | "filtered-empty";
  /** WorkspaceNavRow items, alphabetically. */
  children?: ReactNode;
  /**
   * The person's only visible workspace (Jari 31.10.2026): a
   * list of one says nothing, so the rail names it quietly at its foot,
   * with the way to add more, instead of the Työtilat section. Adding is
   * offered while onCreateWorkspace is.
   */
  only?: { name: string; href: string; current: boolean; adding: boolean };
  archived?: ReactNode;
  /** Running and unfinished clones, above the workspaces. */
  clones?: ReactNode;
  sessionActions?: ReactNode;
  onToggle: () => void;
  onFilter: (value: string) => void;
  onRefresh: () => void;
  /** The status bell on a page without a top bar of its own. */
  bell?: ReactNode;
}) {
  const t = useText(navigationText);
  const newT = useText(newConversationText);
  const content = useRef<HTMLDivElement>(null);
  const region = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const nav = useRef<HTMLElement>(null);
  const fit = !phoneLayout && !collapsed ? adaptive : undefined;
  const alloc = useAdaptiveRail(nav, !!fit);
  const filterInput = (
    <>
      <TextField
        className="ah-rail-search"
        value={filterValue}
        onChange={onFilter}
      >
        <Label className="ah-visually-hidden">{t.filterWorkspaces}</Label>
        <Input
          data-testid="workspace-filter"
          placeholder={t.filterWorkspaces}
          autoComplete="off"
        />
      </TextField>
      {filterValue ? (
        <Button
          data-testid="clear-filter"
          label="×"
          ariaLabel={t.clearSearch}
          variant="quiet"
          size="row"
          onPress={() => onFilter("")}
        />
      ) : null}
    </>
  );
  const filterField = <div className="ah-rail-filter">{filterInput}</div>;
  const refresh = (
    <span className="ah-rail-refresh">
      <RefreshIconButton onPress={onRefresh} />
    </span>
  );
  const regions = useRailRegions({
    content,
    region,
    list,
    enabled: !collapsed,
    quietRows: crowding?.quietRows ?? 0,
    onCrowded: crowding?.onChange,
  });
  const rail = (
    <nav
      data-testid="workspace-navigation"
      data-rail-motion={motion?.enabled ? "" : undefined}
      aria-label={t.railLabel}
      aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Alt+Shift+ArrowUp Alt+Shift+ArrowDown"
      tabIndex={-1}
      ref={nav}
      className={
        collapsed
          ? `ah-rail ah-rail-collapsed${newShell ? " ah-rail-new-shell" : ""}`
          : fit
            ? `ah-rail ah-rail-adaptive${newShell ? " ah-rail-new-shell" : ""}`
            : `ah-rail${newShell ? " ah-rail-new-shell" : ""}`
      }
      data-step={fit ? (alloc?.step ?? 0) : undefined}
      data-ready={alloc ? "" : undefined}
      style={
        alloc
          ? ({
              "--ah-rail-conv-h": `${alloc.convPx}px`,
              "--ah-rail-ws-h": `${alloc.wsPx}px`,
            } as CSSProperties)
          : undefined
      }
    >
      {newShell && !phoneLayout && !collapsed ? (
        <NewShellPlaces places={newShellPlaces} layout="strip" />
      ) : null}
      <TooltipSide.Provider value="end">
        <header className="ah-rail-head">
          {topAction}
          <div className="ah-rail-title">
            {/* The server name leads to arrival in the new shell, and to the
                front page in the old one. */}
            <strong>
              <LinkRow
                href={newShell ? "/" : "/workspaces"}
                kind="header"
                data-testid="server-home"
                aria-label={
                  newShell ? serverLabel : `${serverLabel} · ${t.home}`
                }
                tooltip={newShell ? serverLabel : `${serverLabel} · ${t.home}`}
                className="ah-rail-server"
              >
                {collapsed ? "NAH" : serverLabel}
              </LinkRow>
            </strong>
            {collapsed ? (
              <span className="ah-rail-mobile-label">{t.workspaces}</span>
            ) : null}
            <span title={connectionLabel}>
              <StatusMark
                label={connectionLabel}
                tone={
                  connectionTone ??
                  (listState === "stale" ? "warning" : "neutral")
                }
              />
            </span>
            {fit ? bell : null}
            <Button
              data-testid={collapsed ? "navigation-open" : "close-navigation"}
              ariaLabel={collapsed ? t.openNavigation : t.closeNavigation}
              label={collapsed ? t.openNavigation : t.closeNavigation}
              icon={collapsed ? "forward" : "back"}
              variant="secondary"
              size="row"
              onPress={onToggle}
            />
          </div>
          {fit ? (
            <>
              <RailPlaces
                step={alloc?.step ?? 0}
                places={fit.places}
                search={fit.search}
              />
              <RailPlacesMeasure places={fit.places} search={fit.search} />
            </>
          ) : (
            <div className="ah-rail-home-row">
              <LinkRow
                href="/workspaces"
                data-testid="home-link"
                kind="home"
                current={homeCurrent}
                className="ah-rail-home"
                aria-label={collapsed ? t.home : undefined}
                tooltip={collapsed ? t.home : undefined}
              >
                <Icon name="home" />
                <span className="ah-rail-home-label">{t.home}</span>
              </LinkRow>
              {bell}
            </div>
          )}
          {pages}
          {newShell && (phoneLayout || collapsed) ? (
            <NewShellPlaces
              places={newShellPlaces}
              layout={phoneLayout ? "rows" : "flow"}
            />
          ) : null}
        </header>
        <div
          className={
            collapsed ? "ah-rail-content" : "ah-rail-content ah-rail-regions"
          }
          ref={content}
        >
          {newShell ? null : search}
          {collapsed ? (
            now
          ) : (
            <div
              className="ah-rail-convs"
              data-testid="rail-conversations"
              ref={region}
            >
              <RailBeyondChips
                edge="above"
                rows={regions.beyond.above}
                onJump={regions.jump}
              />
              {now}
              <RailBeyondChips
                edge="below"
                rows={regions.beyond.below}
                onJump={regions.jump}
              />
            </div>
          )}
          {newShell ? null : only && !collapsed ? (
            <section
              data-testid="rail-only-workspace"
              className="ah-rail-only"
              aria-label={t.yourWorkspace}
            >
              {clones}
              <LinkRow
                href={only.href}
                data-testid="rail-only-workspace-link"
                current={only.current}
                className="ah-rail-only-link"
              >
                <Icon name="folder" aria-hidden="true" />
                <span>{only.name}</span>
              </LinkRow>
              {onCreateWorkspace ? (
                <LinkRow
                  href="/workspaces/new"
                  data-testid="workspace-create"
                  current={only.adding}
                  className="ah-rail-only-add"
                >
                  {newShell ? null : <Icon name="plus" aria-hidden="true" />}
                  <span>{newShell ? newT.addWorkspace : t.addWorkspaces}</span>
                </LinkRow>
              ) : null}
              {archived}
            </section>
          ) : only ? null : collapsed ? (
            <ControlButton
              data-testid="rail-all-workspaces"
              size="row"
              variant="quiet"
              className="ah-now-expand"
              aria-label={t.showAllWorkspaces}
              onPress={onToggle}
            >
              <Icon name="folder" />
            </ControlButton>
          ) : (
            <section className="ah-rail-workspaces" aria-labelledby="rail-ws">
              <div className="ah-rail-section-head">
                <h2 id="rail-ws">
                  {t.workspaces}
                  <span
                    data-testid="workspace-summary"
                    className="ah-rail-count"
                    role="status"
                  >
                    {resultSummary}
                  </span>
                </h2>
                {fit ? (
                  <>
                    {fit.filter ? filterField : null}
                    {refresh}
                  </>
                ) : null}
                {onCreateWorkspace ? (
                  <ControlButton
                    data-testid="workspace-create"
                    size="row"
                    variant="quiet"
                    className={newShell ? "ah-rail-add-word" : undefined}
                    aria-label={t.newWorkspace}
                    title={t.newWorkspace}
                    onPress={onCreateWorkspace}
                  >
                    {newShell ? (
                      <span>{newT.addWorkspace}</span>
                    ) : (
                      <Icon name="folderPlus" />
                    )}
                  </ControlButton>
                ) : null}
              </div>
              {fit ? null : (
                <div className="ah-rail-filter">
                  {filterInput}
                  {refresh}
                </div>
              )}
              {/* Työtilat's own scrolling region: the heading, the new
                  workspace button and the filter above it stay put. */}
              <div
                className="ah-rail-ws-scroll"
                data-testid="rail-workspace-scroll"
                ref={list}
              >
                {clones}
                {listState === "loading" ? <p>{t.loadingWorkspaces}</p> : null}
                {listState === "empty" ? <p>{t.noWorkspaces}</p> : null}
                {listState === "filtered-empty" ? (
                  <p data-testid="filter-empty">{t.filterEmpty}</p>
                ) : null}
                {listState === "source-absent" ? (
                  <p>{t.folderMissing}</p>
                ) : null}
                {listState === "error" || listState === "unknown" ? (
                  <p>{t.workspacesUnavailable}</p>
                ) : (
                  <ul className="ah-workspace-list">{children}</ul>
                )}
                {listState === "error" || listState === "loading"
                  ? null
                  : archived}
              </div>
              {fit ? (
                <WorkspaceEdgeChips list={list} watch={alloc?.wsPx} />
              ) : null}
            </section>
          )}
        </div>
        {sessionActions ? (
          <footer className="ah-rail-foot">{sessionActions}</footer>
        ) : null}
      </TooltipSide.Provider>
    </nav>
  );
  return (
    <RailStateMotion root={nav} state={motion}>
      {rail}
    </RailStateMotion>
  );
}
/** Archived (hidden) workspaces, collapsed at the end of the rail like finished conversations. */
export function ArchivedWorkspaces({
  workspaces,
  onRestore,
  restoreReason,
  problem,
  forceOpen = false,
}: {
  workspaces: {
    id: string;
    name: string;
    href: string;
    selected?: boolean;
    pending?: boolean;
  }[];
  onRestore?: (id: string) => void;
  restoreReason?: string;
  problem?: string;
  /** Open while a filter is narrowing the list, so it finds them too. */
  forceOpen?: boolean;
}) {
  const t = useText(navigationText);
  // The header alone opens and closes the section, with one exception: going
  // to a workspace that was already hidden opens it so the current row is in
  // view. Hiding the current workspace does not, and leaving it never closes
  // the section; the hide notice says where the workspace went. Deriving
  // "open" from the selection on every render kept the header from closing
  // it while that workspace was current, and closed it by itself on
  // navigation.
  const selectedId = workspaces.find((w) => w.selected)?.id ?? null;
  const ids = workspaces.map((w) => w.id).join("\n");
  const [show, setShow] = useState(false);
  const [seen, setSeen] = useState({ selectedId, ids });
  if (seen.selectedId !== selectedId || seen.ids !== ids) {
    setSeen({ selectedId, ids });
    if (
      selectedId !== null &&
      selectedId !== seen.selectedId &&
      seen.ids.split("\n").includes(selectedId)
    )
      setShow(true);
  }
  if (!workspaces.length && !problem) return null;
  const open = show || forceOpen;
  return (
    <section
      data-testid="archived-workspaces"
      className="ah-rail-archived"
      aria-label={t.hiddenWorkspaces}
    >
      {workspaces.length ? (
        <ControlButton
          data-testid="toggle-archived"
          size="inline"
          className="ah-rail-group-toggle"
          variant="quiet"
          aria-expanded={open}
          onPress={() => setShow(!open)}
        >
          <span aria-hidden="true" className="ah-disclosure-chevron" />
          {t.hidden}
          <span className="ah-rail-count">{workspaces.length}</span>
        </ControlButton>
      ) : null}
      {open && workspaces.length ? (
        <ul>
          {workspaces.map((w) => (
            <li key={w.id} className="ah-archived-row">
              <LinkRow
                data-workspace-name={w.name}
                current={w.selected}
                kind="workspace"
                data-testid={`workspace-${w.name}`}
                className="ah-workspace-link"
                href={w.href}
              >
                {w.name}
              </LinkRow>
              <ControlButton
                data-testid={`restore-workspace-${w.name}`}
                variant="quiet"
                size="inline"
                aria-label={t.restoreNamed(w.name)}
                title={restoreReason || t.restoreHint}
                isDisabled={!onRestore || !!restoreReason || w.pending}
                onPress={() => onRestore?.(w.id)}
              >
                {w.pending ? t.restoring : t.restore}
              </ControlButton>
            </li>
          ))}
        </ul>
      ) : null}
      {problem ? (
        <p className="ah-inline-error" role="alert">
          {problem}
        </p>
      ) : null}
    </section>
  );
}
export function AgentHeader({
  title,
  titleState,
  activityLabel,
  activityDetail,
  activityControl,
  activityAnimated = false,
  activityKind = "neutral",
  activityMark,
  controlKind = "neutral",
  controlLabel,
  workspaceLabel,
  workspaceHref,
  detailsExpanded,
  onToggleDetails: toggleDetails,
  rename,
  archive,
  editorControl,
  guideControl,
  settings,
  contextIndicator,
  modelPicker,
  emptyConversation = false,
  gitStatus,
  openMachines,
  terminal,
  detailsFacts,
  detailsExtra,
}: {
  title: string;
  titleState?: string;
  activityLabel: string;
  /** The running turn's phase and duration, in the activity's tooltip. */
  activityDetail?: string;
  activityControl?: ReactNode;
  activityAnimated?: boolean;
  activityKind?: StatusKind;
  /** The agent's state as the mark; derived from the kind when absent. */
  activityMark?: MarkState;
  controlKind?: StatusKind;
  controlLabel: string;
  workspaceLabel: string;
  workspaceHref: string;
  detailsExpanded: boolean;
  onToggleDetails: () => void;
  /** The conversation's archive action; in the menu in a compact header. */
  archive?: ArchiveControlsProps;
  /** The workspace editor's controls (Rinnakkain), where it is offered. */
  editorControl?: ReactNode;
  /** The started goal's guide toggle (Opas), where the conversation has one. */
  guideControl?: ReactNode;
  archiveReason?: string;
  settings?: { model?: string; thinking?: string };
  /** How full the model's context is (Rengas), just before the model. */
  contextIndicator?: ReactNode;
  modelPicker?: ReactNode;
  emptyConversation?: boolean;
  /** The workspace's Git status chip, beside the model (Yläpalkissa). */
  gitStatus?: ReactNode;
  /** The person's own computers this conversation used that have an SSH
   * connection open now (Yhteys auki). */
  openMachines?: readonly string[];
  /** The browser shell's toggle (Paneeli). */
  terminal?: ReactNode;
  detailsFacts?: { label: string; value: string; copy?: boolean }[];
  detailsExtra?: ReactNode;
  /** Name the conversation by hand: the title becomes a field. */
  rename?: ConversationRename;
}) {
  const t = useText(navigationText);
  const explainText = useText(explainModeText);
  const [editing, setEditing] = useState(false);
  // A saved name shows at once, until the host's title changes from what
  // it was when the name was saved.
  const [saved, setSaved] = useState<{ name: string; over: string }>();
  if (saved && saved.over !== title) setSaved(undefined);
  const nameState = rename?.state;
  const shownTitle = nameState
    ? (nameState.rejected?.name ??
      nameState.pending?.value ??
      nameState.confirmedName ??
      title)
    : saved && saved.over === title
      ? saved.name
      : title;
  const renameReason =
    rename?.availability && "reason" in rename.availability
      ? rename.availability.reason
      : undefined;
  const canRename = !!rename && !renameReason;
  const showRename = canRename || !!rename?.keepVisible;
  // An empty label means no state to show (for example while messages wait
  // for Pi to start); the header then carries no mark at all.
  const visibleActivity = !!activityLabel || !!activityControl;
  const visibleControl = controlKind === "read-only";
  const navigate = useNavigate();
  const archiving = archive ? archiveAction(archive) : undefined;
  const frame = useRef<HTMLElement>(null);
  const topline = useRef<HTMLDivElement>(null);
  const detailsButton = useRef<HTMLButtonElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const readingActions = useRef<HTMLDivElement>(null);
  const transferFocus = useRef(false);
  const onCompactChange = useCallback((compact: boolean) => {
    const active = document.activeElement;
    transferFocus.current = compact
      ? active === detailsButton.current ||
        !!readingActions.current?.contains(active)
      : active === menuButton.current;
  }, []);
  const { phone, narrow, words } = useHeaderLayout(frame, onCompactChange);
  const compact = phone || narrow;
  const focusTitle = useRef(false);
  useLayoutEffect(() => {
    if (!editing && focusTitle.current) {
      focusTitle.current = false;
      frame.current
        ?.querySelector<HTMLElement>(".ah-title-rename")
        ?.focus({ preventScroll: true });
    }
  }, [editing]);
  const { panel: detailsPanel, toggleFrom: toggleDetailsFrom } =
    useDetailsPopover(
      detailsExpanded,
      toggleDetails,
      frame,
      compact ? menuButton : detailsButton,
    );
  const onToggleDetails = ({ target }: PressEvent) =>
    toggleDetailsFrom(target instanceof HTMLElement ? target : null);
  useLayoutEffect(() => {
    if (!transferFocus.current) return;
    transferFocus.current = false;
    // Move only focus the replaced control lost, not focus elsewhere.
    if (document.activeElement !== document.body) return;
    (compact ? menuButton : detailsButton).current?.focus();
  }, [compact]);
  const phoneReadout = usePhoneHeaderReadout(topline);
  const explain = useExplainMode();
  const detailsId = useId();
  // Where the panel buttons are not beside the title (a phone, or a column a
  // panel has narrowed), the menu opens them by pressing the real control.
  const panelActions = compact
    ? phoneReadout.actions.map((action) => ({
        id: action.id,
        label: action.label,
        availability: action.disabled
          ? { state: "disabled" as const, reason: action.label }
          : undefined,
        run: () => activateHeaderControl(topline, action.selector),
      }))
    : [];
  const fallbackModel =
    settings?.model || settings?.thinking
      ? t.modelSummary(
          settings.model ?? t.modelUnknown,
          settings.thinking ?? t.thinkingFallback,
        )
      : undefined;
  // Compact columns still need a menu for actions that have no other place.
  const headerMenu = [
    ...panelActions,
    { id: "explain", label: explainText.entry, run: explain.start },
    ...(phone
      ? [
          {
            id: "workspace",
            label: t.openWorkspace,
            run: () => navigate(workspaceHref),
          },
        ]
      : []),
    {
      id: "details",
      label: t.details,
      run: () => toggleDetailsFrom(menuButton.current),
    },
    ...(rename
      ? [
          {
            id: "rename",
            label: t.rename,
            availability: rename.availability ?? { state: "enabled" as const },
            // After the menu has closed and handed focus back to its
            // trigger, so the field keeps it.
            run: () => setTimeout(() => setEditing(true)),
          },
        ]
      : []),
    ...(archiving
      ? [
          {
            id: archiving.id,
            label: archiving.label,
            availability: archiving.reason
              ? { state: "disabled" as const, reason: archiving.reason }
              : undefined,
            run: archiving.run,
          },
        ]
      : []),
  ];
  const mark = activityMark ?? kindMark(activityKind, activityAnimated);
  return (
    <header
      data-activity={activityKind}
      data-mark={mark}
      data-control={controlKind}
      data-narrow={narrow || undefined}
      data-header-actions={compact ? undefined : words ? "words" : "icons"}
      className="ah-agent-header"
      ref={frame}
    >
      <div className="ah-agent-topline" ref={topline}>
        <div className="ah-title-row" data-testid="conversation-title">
          {editing && rename ? (
            <NameEditor
              value={shownTitle}
              label={t.conversationName}
              onSave={rename.onSave}
              immediate={!!nameState}
              onClose={(name, enter) => {
                if (enter)
                  focusTitle.current = phone || !rename.focusComposer?.();
                setEditing(false);
                if (name && !nameState) setSaved({ name, over: title });
              }}
            />
          ) : (
            <h1
              data-testid="workspace-title"
              title={showRename ? undefined : shownTitle}
            >
              {showRename ? (
                <TooltipButton
                  type="button"
                  className="ah-title-rename"
                  data-testid="conversation-rename"
                  title={renameReason || t.rename}
                  aria-disabled={!canRename || undefined}
                  onClick={canRename ? () => setEditing(true) : undefined}
                >
                  <span
                    className={compact ? undefined : "ah-title-rename-text"}
                    data-name-phase={namePhase(nameState)}
                  >
                    {shownTitle}
                  </span>
                  {compact ? null : (
                    <Icon name="pencil" className="ah-title-pencil" />
                  )}
                </TooltipButton>
              ) : (
                <span data-name-phase={namePhase(nameState)}>{shownTitle}</span>
              )}
            </h1>
          )}
          {!editing && nameState && (
            <ConversationNameState
              state={nameState}
              disabled={!canRename}
              edit={() => setEditing(true)}
            />
          )}
          <PhoneHeaderFacts
            row={topline}
            readout={phoneReadout}
            workspace={workspaceLabel}
            onWorkspace={() => navigate(workspaceHref)}
            showModel={!emptyConversation}
            onDetails={toggleDetailsFrom}
            activity={
              visibleActivity ? (
                <StatusMark
                  label={activityLabel}
                  kind={activityKind}
                  mark={mark}
                  tone="info"
                />
              ) : undefined
            }
          />
        </div>
        {visibleActivity
          ? (activityControl ?? (
              <HeaderActivity
                label={activityLabel}
                detail={activityDetail}
                mark={mark}
                kind={activityKind}
              />
            ))
          : null}
        {visibleControl ? (
          <StatusMark
            data-testid="read-only-indicator"
            label={t.readOnly}
            tone="neutral"
            kind="read-only"
          />
        ) : null}
        {guideControl}
        {compact ? null : (
          <ControlButton
            data-testid="header-details"
            ref={detailsButton}
            size="row"
            className="ah-topbar-icon"
            variant="quiet"
            aria-label={t.details}
            aria-expanded={detailsExpanded}
            aria-controls={detailsExpanded ? detailsId : undefined}
            onPress={onToggleDetails}
          >
            <Icon name="info" />
          </ControlButton>
        )}
        {editorControl}
        {terminal}
        <StatusBell />
        {compact ? (
          <Menu
            label={t.conversationActions}
            trigger={<Icon name="more" />}
            triggerPresentation="icon"
            triggerClassName="ah-header-more"
            triggerTestId="conversation-menu"
            buttonRef={menuButton}
            popoverClassName="ah-header-menu"
            placement="bottom end"
            heading={<p className="ah-header-full-title">{shownTitle}</p>}
            items={headerMenu}
            onAction={(id) => headerMenu.find((item) => item.id === id)?.run()}
          />
        ) : null}
        <div className="ah-head-read">
          <LinkRow
            kind="header"
            data-testid="conversation-workspace"
            className="ah-header-workspace"
            href={workspaceHref}
          >
            {workspaceLabel}
          </LinkRow>
          {gitStatus}
          {contextIndicator}
          {modelPicker ??
            (settings?.model || settings?.thinking ? (
              <ControlButton
                data-testid="conversation-details"
                data-model={settings?.model}
                data-thinking={settings?.thinking}
                data-menu-summary={fallbackModel}
                size="inline"
                presentation="pill"
                className="ah-set-chip ah-set-compact"
                aria-label={t.openDetails(fallbackModel ?? "")}
                title={fallbackModel}
                aria-expanded={detailsExpanded}
                onPress={onToggleDetails}
              >
                <span className="ah-set-model">
                  {settings.model ?? t.modelUnknown}
                </span>
              </ControlButton>
            ) : null)}
          {openMachines?.length ? (
            <span
              className="ah-machine-open"
              data-testid="machine-open"
              title={t.machineOpen(openMachines.join(listComma()))}
            >
              <i className="ah-machine-open-dot" aria-hidden="true" />
              <span className="ah-visually-hidden">{t.machineOpenPrefix}</span>
              <span className="ah-machine-open-name">
                {openMachines.join(listComma())}
              </span>
            </span>
          ) : null}
          {compact ? null : (
            <div className="ah-header-primary-actions" ref={readingActions}>
              <ControlButton
                data-testid="header-explain"
                size="inline"
                variant="quiet"
                aria-label={explainText.shortEntry}
                aria-pressed={explain.on}
                tooltip={explainText.shortEntry}
                onPress={explain.toggle}
              >
                <Icon name="explain" />
                {words ? explainText.shortEntry : null}
              </ControlButton>
              {archiving ? (
                <ControlButton
                  data-testid={`header-${archiving.id}`}
                  data-archive-state={archive?.state}
                  size="inline"
                  variant="quiet"
                  aria-label={archiving.label}
                  tooltip={archiving.reason || archiving.label}
                  isDisabled={!!archiving.reason}
                  onPress={archiving.run}
                >
                  <Icon
                    name={archiving.id === "close" ? "cross" : archiving.id}
                  />
                  {words ? archiving.label : null}
                </ControlButton>
              ) : null}
            </div>
          )}
        </div>
      </div>
      <NoticeSlot priority={1} className="ah-notice-area-header" />
      {titleState ? <StatusMark label={titleState} tone="info" /> : null}
      {detailsExpanded ? (
        <section
          id={detailsId}
          data-testid="conversation-details"
          className="ah-details-popover"
          aria-label={t.details}
          ref={detailsPanel}
        >
          <h2>{t.details}</h2>
          {detailsExtra}
          <dl className="ah-facts">
            {(
              detailsFacts ?? [
                { label: t.factWorkspace, value: workspaceLabel },
                { label: t.factModel, value: settings?.model ?? t.unknown },
                {
                  label: t.factThinking,
                  value: settings?.thinking ?? t.unknown,
                },
                { label: t.factControl, value: controlLabel },
                { label: t.factStarted, value: t.unknown },
              ]
            ).map((fact) => (
              <div key={fact.label}>
                <dt>{fact.label}</dt>
                <dd>
                  <span>{fact.value}</span>
                  {fact.copy ? (
                    <ControlButton
                      variant="quiet"
                      size="inline"
                      aria-label={t.copy(fact.label)}
                      title={t.copy(fact.label)}
                      onPress={() =>
                        void navigator.clipboard?.writeText(fact.value)
                      }
                    >
                      <Icon name="copy" />
                    </ControlButton>
                  ) : null}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}
    </header>
  );
}
export function AgentFacts({
  facts,
}: {
  facts: {
    label: string;
    value: string;
    state?: "confirmed" | "unknown" | "unavailable" | "conflicting";
    observedAt?: string;
    source?: string;
  }[];
}) {
  const t = useText(navigationText);
  return (
    <dl className="ah-facts">
      {facts.map((fact) => (
        <div key={fact.label}>
          <dt>{fact.label}</dt>
          <dd>
            <span>{fact.value}</span>
            {fact.state && fact.state !== "confirmed" ? (
              <StatusMark
                label={
                  fact.state === "unknown"
                    ? t.unknown
                    : fact.state === "unavailable"
                      ? t.unavailable
                      : t.conflicting
                }
                tone="warning"
              />
            ) : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}

```
