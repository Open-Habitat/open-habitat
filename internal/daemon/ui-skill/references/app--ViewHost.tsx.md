# app/ViewHost.tsx

Generated from web/src/app/ViewHost.tsx; do not edit.

```tsx
import {
  createContext,
  type ReactNode,
  type Ref,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { type AgentNotice, AgentNoticeCard } from "../components/AgentNotice";
import { ControlButton } from "../components/ControlElements";
import {
  type AssetControls,
  type AssetItem,
  assetEntries,
  assetId,
  ConversationAssets,
} from "../components/ConversationAssets";
import {
  FileOfferCard,
  offerDownload,
  singleItem,
} from "../components/FileOffer";
import { GuidePanel } from "../components/GuidePanel";
import { Icon } from "../components/Icon";
import { isImeKey } from "../components/ime";
import {
  activeShareNames,
  OfferActions,
  OfferSeen,
} from "../components/OfferCard";
import { OfferPanel } from "../components/OfferPanel";
import { OfferReplyButton } from "../components/ReplyQuote";
import { ShareVersions } from "../components/ShareFollow";
import {
  ViewOfferCard,
  type ViewOfferState,
  type ViewSummary,
  type ViewVisibility,
  viewDownload,
  viewFacts,
} from "../components/ViewOffer";
import {
  panelComposer,
  ViewHeader,
  ViewPanel,
  ViewSplit,
} from "../components/ViewPanel";
import { useText } from "../i18n";
import { factSeparator } from "../i18n/facts";
import { guideText } from "../text/guide";
import { openQuestionsText } from "../text/openQuestions";
import { viewPanelText } from "../text/viewPanel";
import { readStartPage, type StartGoal } from "./composerReads";
import {
  type FileOfferSummary,
  fetchOffer,
  noteOffer,
  offerTabPath,
  refreshOffers,
  resetFileOffers,
  useConversationOffers,
  useEarlierConversationOffers,
  useFileOffer,
  useFileOffers,
} from "./fileOffers";
import {
  type Guide,
  guideOwner as guideKey,
  readGuide,
  setGuide,
  useGuide,
} from "./goalGuide";
import { useItemFollow, useItemSharing } from "./internalShares";
import { offerReplyActive, useOfferReply } from "./offerReply";
import {
  type PanelSelection,
  panelKey,
  patchPanel,
  readPanel,
} from "./panelMemory";
import { readUntilAnswered } from "./readRetry";
import { ServerBrowserPanel } from "./ServerBrowser";
import {
  leaveBrowserView,
  openBrowserView,
  readServerBrowser,
  type SheetMode,
  suspendBrowserView,
  useServerBrowserState,
} from "./serverBrowser";
import { ShareGuideProvider } from "./shareGuide";
import {
  addressOf,
  defaultExpiry,
  isPaused,
  isPublic,
  refreshViewLinks,
  setViewDuration,
  setViewPublic,
  useViewAddressMark,
  useViewLinks,
  useViewLinksFreshness,
  useViewLinksUnknown,
} from "./viewLinks";
import {
  conversationViews,
  findView,
  listViews,
  mintViewURL,
  viewTabPath,
} from "./views";

// What an agent offers in a conversation, views (ADR 0032) and files, on one
// card that opens its item in the one right-hand panel beside the
// conversation; the same card closes it again (proto-offer-cards-consistent,
// Kortti, Viereen, Kulma). The conversation's chip beside the workers lists
// them (proto-conversation-assets) and opens them in the same panel. Nothing
// opens without a press, and the app never reads a view's content. One
// panel is open at a time, a started goal's guide (Opas) included: the
// conversation shown activates its guide owner, and the guide's open state
// lives in the tab's guide memory (goalGuide) so that a conversation created
// meanwhile takes it over. The person's server browser opens in the same
// panel (server-browser-frame round 4, Koko ikkuna) and widens it while the
// person drives; anything else opening there closes the browser's view,
// which gives the browser back when the person drives.

type OfferControls = {
  inheritPanel: (successor: string) => void;
  /** The installation offers views; undefined until its availability is read. */
  views: boolean | undefined;
  /** The item open in the panel. */
  openedId?: string;
  state: (id: string) => ViewOfferState;
  /** Open the item in the panel, or close it when it is the open one. */
  toggle: (item: AssetItem, opener: HTMLElement | null) => void;
  /** The item, or one file of a folder offer, in a tab of its own. */
  openTab: (item: AssetItem, path?: string) => void;
  /** The site's longest publication; absent where it shares nothing
   * publicly or the person's addresses are not known. */
  maxDays?: number;
  /** Publish or make private a view or a file offer, by its ID. */
  setPublic: (id: string, on: boolean) => void;
  setDuration: (id: string, days: number) => void;
  /** Why the last visibility change of an item did not go through. */
  problem: (id: string) => string | undefined;
  /** A card shows a view: the conversation's list knows it from now on. */
  noteView: (view: ViewSummary) => void;
  /** The views of one conversation that are known, newest first. */
  viewsOf: (conversationId: string) => ViewSummary[];
  /** Read one conversation's views (its chip is shown, or its list opened). */
  readViewsOf: (conversationId: string) => void;
};

const OfferContext = createContext<OfferControls | null>(null);

export function useViewOfferAvailability() {
  const controls = useContext(OfferContext);
  return controls ? controls.views : false;
}

type GuideControls = {
  /** The guide owner of the conversation shown now. */
  visible?: string;
  activate: (owner: string) => void;
  deactivate: (owner: string) => void;
  open: (owner: string, goal: StartGoal, page: string) => void;
  close: () => void;
};

const GuideContext = createContext<GuideControls | null>(null);

export const usePanelInheritance = () => useContext(OfferContext)?.inheritPanel;

type Opened =
  | {
      kind: "view";
      view: ViewSummary;
      src?: string;
      failed?: boolean;
      opener: HTMLElement | null;
    }
  | {
      kind: "file";
      offer: FileOfferSummary;
      /** The file of a folder offer shown now. */
      path?: string;
      opener: HTMLElement | null;
    };

type Resident =
  | Opened
  | { kind: "editor" }
  | { kind: "guide"; owner: string; guide: Guide }
  | { kind: "browser"; mode: SheetMode }
  | { kind: "questions"; opener: HTMLElement | null };

const QuestionsSlotContext = createContext<{
  host: HTMLElement | null;
  active: boolean;
  toggle: (opener: HTMLElement) => void;
  close: () => void;
  closeEmpty: () => void;
  reopen: (opener: HTMLElement) => boolean;
  revealConversation: () => void;
} | null>(null);
export const useQuestionsSlot = () => useContext(QuestionsSlotContext);

type EditorSlot = {
  scope?: string;
  requested: boolean;
  host: HTMLElement | null;
  active: boolean;
  expanded: boolean;
  setPresent: (present: boolean) => void;
  show: (stillWanted?: () => boolean) => true | Promise<boolean>;
  close: () => void;
  toggleExpanded: () => void;
  revealConversation: () => void;
  reportActivity: (working: boolean, label: string) => void;
};

const EditorSlotContext = createContext<EditorSlot | null>(null);
export const useEditorSlot = () => useContext(EditorSlotContext);

const openedId = (o: Opened) =>
  o.kind === "view" ? o.view.view_id : o.offer.offer_id;

function selectionOf(resident?: Resident): PanelSelection | undefined {
  switch (resident?.kind) {
    case "view":
      return {
        kind: "view",
        id: resident.view.view_id,
        conversation: resident.view.conversation_id,
      };
    case "file":
      return { kind: "file", id: resident.offer.offer_id, path: resident.path };
    case "browser":
      return resident.mode === "preview" ? undefined : { kind: "browser" };
    case "editor":
    case "questions":
      return { kind: resident.kind };
    case "guide":
      return { kind: "guide", title: resident.guide.goal.title };
    default:
      return undefined;
  }
}

// Below their sum the panel covers the conversation (ViewPanel.css).
const minPanel = 320;
// The guide is a narrow reading column, not a view.
const guidePanel = 400;
const minConversation = 360;
function panelBounds(total: number) {
  return { min: minPanel, max: Math.max(minPanel, total - minConversation) };
}

// The daemon names a view's output only when the view was offered in a
// conversation from a recorded source; file offers in a conversation record
// their sources, so a new share of either can follow later versions.
const viewCanFollow = (view: ViewSummary) =>
  !!view.conversation_id && !!view.source;
const fileCanFollow = (offer: FileOfferSummary) => !!offer.conversation_id;

/** Whether anyone with a view's or file offer's address may open it, as
 * the person's address store knows; absent where the site shares nothing
 * publicly. */
function useItemVisibility(
  id: string,
  controls: OfferControls | null,
  followable = true,
): ViewVisibility | undefined {
  const links = useViewLinks();
  const unknownList = useViewLinksUnknown();
  const mark = useViewAddressMark(id);
  const address = addressOf(links, id);
  const sharing = useItemSharing(id, followable);
  const follow = useItemFollow(id);
  const shown = !!controls?.maxDays && !!address && isPublic(address);
  const paused =
    address && isPaused(address) ? address.public_until : undefined;
  return controls && (controls.maxDays || sharing || follow || paused)
    ? {
        public: shown,
        until: shown ? address?.public_until : undefined,
        paused,
        expiredByRule: address?.state === "expired_by_rule",
        url: shown ? address?.share_url : undefined,
        maxDays: controls.maxDays ?? 0,
        sharing,
        follow,
        pending: mark === "busy",
        unknown: mark === "uncertain" || unknownList,
        onPublic: (on) => controls.setPublic(id, on),
        onDuration: (days) => controls.setDuration(id, days),
      }
    : undefined;
}

export function ViewHost({
  identity,
  csrf,
  scope,
  guideWorkspaceId,
  contextPage,
  preserveForward = false,
  questionsAllowed = true,
  children,
}: {
  /** The conversation or workspace surface behind the right-hand slot. */
  scope?: string;
  /** Workspace that supplies the conversation's authored start page. */
  guideWorkspaceId?: string;
  /** Location key of an explicitly addressed context page. */
  contextPage?: string;
  /** The current route was reached by browser history, not a new navigation. */
  preserveForward?: boolean;
  /** A worker view shares its parent's slot but not its questions. */
  questionsAllowed?: boolean;
  /** A new person drops the previous person's open item. The children are
   * never remounted for it: they own their own state. */
  identity?: string;
  csrf?: string;
  children: ReactNode;
}) {
  // Views exist only where the installation configures a view origin; until
  // the list answers, no view offer is shown.
  const [viewsAvailable, setViewsAvailable] = useState<boolean>();
  const enabled = viewsAvailable === true;
  // Each conversation's views as its own read last answered, and the views
  // its cards have shown since that read began, which it may not have
  // reached; a later read answers for those noted before it began, so a
  // removed view leaves the list.
  const [lists, setLists] = useState<Record<string, ViewSummary[]>>({});
  const [noted, setNoted] = useState<{ view: ViewSummary; at: number }[]>([]);
  const noteSeq = useRef(0);
  const listSeq = useRef<Record<string, number>>({});
  const [states, setStates] = useState<Record<string, ViewOfferState>>({});
  const t = useText(viewPanelText);
  const g = useText(guideText);
  const questionsText = useText(openQuestionsText);
  const [questionsHost, setQuestionsHost] = useState<HTMLDivElement | null>(
    null,
  );
  const [resident, setResident] = useState<Resident>();
  const residentRef = useRef<Resident | undefined>(undefined);
  const [previous, setPrevious] = useState<Resident>();
  const [concealed, setConcealed] = useState(false);
  // In a narrow split the addressed page takes precedence over a remembered
  // overlay. An explicit open from that page can cover it again, without
  // changing what is remembered just because the page was visited.
  const [panelOverContext, setPanelOverContext] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a newly addressed page starts in front of the panel.
  useLayoutEffect(() => setPanelOverContext(false), [contextPage, scope]);
  const [editorHost, setEditorHost] = useState<HTMLElement | null>(null);
  const [editorPresent, setEditorPresent] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [editorWidth, setEditorWidth] = useState<number>();
  const [editorActivity, setEditorActivity] = useState<{
    working: boolean;
    unread: boolean;
    label: string;
  }>();
  const focusConversation = useRef(false);
  // The room the split has to share, not the window's: the rail takes its
  // part of the window first, and the conversation keeps its own minimum.
  const [total, setTotal] = useState(() => window.innerWidth);
  const contextInFront =
    !!contextPage && !panelOverContext && total < minPanel + minConversation;
  // Until the person drags the divider the panel takes half the room.
  const [width, setWidth] = useState<number>();
  const [guideFor, setGuideFor] = useState<string>();
  const guide = useGuide(guideFor);
  const guideOpen =
    !!guide?.open && (!scope || guideFor === guideKey(identity ?? "", scope));
  const [guideWidth, setGuideWidth] = useState(guidePanel);
  const guideFocus = useRef<HTMLElement | null | undefined>(undefined);
  const guideOwner = useRef(guideFor);
  guideOwner.current = guideFor;
  // Another panel takes the place of the guide; the guide stays known.
  const displaceGuide = useCallback((owner: string) => {
    const current = readGuide(owner);
    if (current?.open) setGuide(owner, { ...current, open: false });
  }, []);
  const title = useRef<HTMLHeadingElement>(null);
  const browser = useServerBrowserState();
  const browserShown =
    !!browser.sheet && !!csrf && browser.key === `${identity}\u0000${csrf}`;
  const browserDrives =
    browserShown &&
    browser.sheet !== "preview" &&
    browser.status?.control === "person";
  // On a phone the browser covers the page like a sheet. A same-URL history
  // entry lets the phone's Back dismiss it, returning to the page beneath,
  // and closing it drops that entry again.
  const [phone, setPhone] = useState(
    () => window.matchMedia?.("(max-width: 800px)").matches ?? false,
  );
  useEffect(() => {
    const query = window.matchMedia?.("(max-width: 800px)");
    if (!query) return;
    const change = () => setPhone(query.matches);
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  }, []);
  // A live browser must remain reachable, including its give-back controls.
  const panelHidden = concealed || (contextInFront && !browserShown);
  const mintSeq = useRef(0);
  const leavingBrowser = useRef<Promise<boolean> | undefined>(undefined);
  const viewSeq = useRef(0);
  const links = useViewLinks();
  const [problems, setProblems] = useState<Record<string, string>>({});
  // A refusal that answers after another person signed in is not theirs.
  const person = useRef(0);

  const key = csrf ? panelKey(identity, scope) : undefined;
  const binding = useRef({ identity, csrf, key });
  const restored = useRef(false);
  const inheritTo = useRef<string | undefined>(undefined);
  const restoreAbort = useRef<AbortController | undefined>(undefined);
  const restoringBrowser = useRef(false);
  const inheritPanel = useCallback((successor: string) => {
    const { identity, key } = binding.current;
    if (!identity || !key) return;
    const target = panelKey(identity, successor);
    inheritTo.current = target;
    const memory = readPanel(key);
    patchPanel(
      target,
      memory.selection?.kind === "questions"
        ? { ...memory, selection: undefined }
        : memory,
    );
    const current = residentRef.current;
    if (current?.kind === "guide") {
      const guide = readGuide(current.owner);
      if (guide?.open) setGuide(guideKey(identity, successor), guide);
    }
  }, []);
  const conceal = useCallback((hidden: boolean) => {
    if (!hidden) setPanelOverContext(true);
    setConcealed(hidden);
    patchPanel(binding.current.key, { concealed: hidden });
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: identity is the trigger, not an input.
  useEffect(() => {
    viewSeq.current++;
    person.current++;
    setViewsAvailable(undefined);
    setLists({});
    setNoted([]);
    listSeq.current = {};
    setProblems({});
  }, [identity]);

  // The first page of the person's views says whether the installation
  // offers views at all; a conversation's chip reads its own views.
  const readViews = useCallback((signal?: AbortSignal) => {
    const seq = ++viewSeq.current;
    return listViews(signal).then((list) => {
      if (!signal?.aborted && seq === viewSeq.current)
        setViewsAvailable(list !== null);
      return list;
    });
  }, []);

  useEffect(() => {
    if (!csrf) return;
    const abort = new AbortController();
    void readUntilAnswered((signal) => readViews(signal), abort.signal)
      .then((list) => {
        if (list && !abort.signal.aborted)
          void refreshViewLinks(abort.signal).catch(() => {
            // Without the list no card offers a link.
          });
      })
      .catch(() => {
        // Aborted with the page or identity; a later read starts cleanly.
      });
    return () => abort.abort();
  }, [csrf, readViews]);

  useViewLinksFreshness(enabled);

  const setState = useCallback((id: string, state: ViewOfferState) => {
    setStates((before) => ({ ...before, [id]: state }));
  }, []);

  const updateResident = useCallback((next: Resident | undefined) => {
    residentRef.current = next;
    setResident(next);
  }, []);
  const transition = useCallback(
    (next: Resident | undefined) => {
      const before = residentRef.current;
      restoreAbort.current?.abort();
      restoringBrowser.current = false;
      const key = binding.current.key;
      // A reopened goal is activated by its header, after the route commit.
      const saved = next?.kind === "guide" ? readPanel(key) : undefined;
      const hidden =
        saved?.selection?.kind === "guide" && saved.concealed === true;
      setConcealed(hidden);
      patchPanel(key, { selection: selectionOf(next), concealed: hidden });
      if (before?.kind === "editor" && next?.kind === "editor") return;
      mintSeq.current++;
      if (before?.kind === "view") setState(before.view.view_id, "idle");
      if (
        before?.kind === "guide" &&
        before.owner === guideOwner.current &&
        next?.kind !== "guide"
      )
        displaceGuide(before.owner);
      setPrevious(
        !next
          ? undefined
          : before?.kind === "guide"
            ? { ...before, guide: readGuide(before.owner) ?? before.guide }
            : // A returned view needs a fresh handoff; do not keep the consumed URL.
              before?.kind === "view"
              ? { kind: "view", view: before.view, opener: before.opener }
              : before,
      );
      setExpanded(false);
      updateResident(next);
    },
    [displaceGuide, setState, updateResident],
  );
  const activate = useCallback(
    (
      next: Resident,
      stillWanted?: () => boolean,
      source: "action" | "guide-state" = "action",
    ) => {
      const show = () => {
        if (source === "action") setPanelOverContext(true);
        transition(next);
      };
      // Do not hide a browser the person still controls if give-back fails.
      const browser = readServerBrowser();
      const { identity, csrf } = binding.current;
      if (
        next.kind !== "browser" &&
        browser.sheet &&
        browser.key === `${identity}\u0000${csrf}`
      ) {
        const seq = ++mintSeq.current;
        if (!leavingBrowser.current) {
          const leave = leaveBrowserView().finally(() => {
            if (leavingBrowser.current === leave)
              leavingBrowser.current = undefined;
          });
          leavingBrowser.current = leave;
        }
        return leavingBrowser.current.then((ok) => {
          if (seq !== mintSeq.current) return false;
          if (!ok) {
            if (
              !readServerBrowser().sheet &&
              residentRef.current?.kind === "browser"
            )
              transition(undefined);
            return false;
          }
          if (stillWanted && !stillWanted()) {
            transition(undefined);
            return false;
          }
          show();
          return true;
        });
      }
      show();
      return true;
    },
    [transition],
  );
  const openView = useCallback(
    (
      view: ViewSummary,
      opener: HTMLElement | null,
      alreadyResident = false,
    ) => {
      if (!csrf) return;
      const next = { kind: "view", view, opener } as const;
      const load = () => {
        const seq = ++mintSeq.current;
        setState(view.view_id, "opening");
        void mintViewURL(csrf, view.view_id).then(
          (src) => {
            if (seq !== mintSeq.current) return;
            updateResident({ ...next, src });
            setState(view.view_id, "open");
          },
          () => {
            if (seq !== mintSeq.current) return;
            updateResident({ ...next, failed: true });
            setState(view.view_id, "failed");
          },
        );
      };
      if (alreadyResident) {
        updateResident(next);
        load();
      } else {
        const ready = activate(next);
        if (ready === true) load();
        else
          void ready.then((ok) => {
            if (ok && residentRef.current === next) load();
          });
      }
    },
    [csrf, setState, activate, updateResident],
  );
  const openFile = useCallback(
    (offer: FileOfferSummary, opener: HTMLElement | null, path?: string) =>
      void activate({ kind: "file", offer, path, opener }),
    [activate],
  );

  useLayoutEffect(() => {
    const before = binding.current;
    const sameSession = before.identity === identity && before.csrf === csrf;
    if (restored.current && sameSession && before.key === key) return;
    restored.current = true;
    binding.current = { identity, csrf, key };
    const inherit = sameSession && key && inheritTo.current === key;
    inheritTo.current = undefined;
    // A handoff keeps the actual pane (including a live frame), not just its ID.
    if (
      inherit &&
      residentRef.current &&
      residentRef.current.kind !== "questions"
    )
      return;

    restoreAbort.current?.abort();
    restoringBrowser.current = false;
    mintSeq.current++;
    leavingBrowser.current = undefined;
    const old = residentRef.current;
    if (!sameSession || before.key !== key) suspendBrowserView();
    if (old?.kind === "view") setState(old.view.view_id, "idle");
    if (!sameSession) setStates({});
    if (before.identity !== identity) resetFileOffers();
    updateResident(undefined);
    setPrevious(undefined);
    setExpanded(false);
    const saved = readPanel(key);
    setWidth(saved.width);
    setEditorWidth(saved.editorWidth);
    setGuideWidth(saved.guideWidth ?? guidePanel);
    setConcealed(!!saved.concealed);
    const item = saved.selection;
    if (!csrf || !item) return;
    if (item.kind === "editor") {
      updateResident({ kind: "editor" });
      return;
    }
    if (item.kind === "questions") {
      updateResident({ kind: "questions", opener: null });
      return;
    }
    if (item.kind === "browser") {
      restoringBrowser.current = true;
      return;
    }
    if (item.kind === "guide") return;
    const abort = new AbortController();
    restoreAbort.current = abort;
    const missing = () => {
      if (abort.signal.aborted) return;
      patchPanel(key, { selection: undefined, concealed: false });
      setConcealed(false);
    };
    if (item.kind === "view") {
      void findView(item.id, abort.signal, item.conversation).then(
        (view) => {
          if (abort.signal.aborted) return;
          if (view) openView(view, null, true);
          else missing();
        },
        () => {
          // A transport failure is not proof the view was removed.
        },
      );
    } else {
      void fetchOffer(item.id).then((offer) => {
        if (abort.signal.aborted) return;
        if (offer.state === "ready")
          updateResident({
            kind: "file",
            offer: offer.manifest.offer,
            path: item.path,
            opener: null,
          });
        else if (offer.state === "removed") missing();
      });
    }
  }, [identity, csrf, key, openView, setState, updateResident]);

  useLayoutEffect(() => {
    if (!csrf || !identity || !scope?.startsWith("pi:") || !guideWorkspaceId)
      return;
    const item = readPanel(key).selection;
    if (item?.kind !== "guide") return;
    const owner = guideKey(identity, scope);
    if (readGuide(owner)) return;
    const abort = new AbortController();
    restoreAbort.current = abort;
    // Resolve only the saved reference. Restoring a panel must not replay
    // the goal's action or depend on Pi being ready to discover commands.
    void readStartPage(guideWorkspaceId, abort.signal).then(
      (page) => {
        if (abort.signal.aborted || readGuide(owner)) return;
        const goals =
          page && "goals" in page
            ? page.goals.filter(
                (goal) => goal.title === item.title && goal.guide !== "none",
              )
            : [];
        if (page && "title" in page && goals.length === 1)
          setGuide(owner, { goal: goals[0], page: page.title, open: true });
        else {
          patchPanel(key, { selection: undefined, concealed: false });
          setConcealed(false);
        }
      },
      () => {
        // If the start page cannot be read, keep the reference for later.
      },
    );
    return () => abort.abort();
  }, [identity, csrf, key, scope, guideWorkspaceId]);

  const close = useCallback(() => {
    const before = residentRef.current;
    transition(undefined);
    if (
      before?.kind === "view" ||
      before?.kind === "file" ||
      before?.kind === "questions"
    ) {
      // The phone layer must be gone before the opener can take focus.
      focusReturn.current = { opener: before.opener };
    }
  }, [transition]);
  const focusReturn = useRef<{
    opener: HTMLElement | null;
    editor?: HTMLTextAreaElement;
    from?: Element | null;
  } | null>(null);
  const opened =
    resident?.kind === "view" || resident?.kind === "file"
      ? resident
      : undefined;
  const current = opened && !panelHidden ? openedId(opened) : undefined;
  const toggle = useCallback(
    (item: AssetItem, opener: HTMLElement | null) => {
      if (assetId(item) === current) close();
      else if (opened && assetId(item) === openedId(opened)) conceal(false);
      else if (item.kind === "view") openView(item.view, opener);
      else openFile(item.offer, opener);
    },
    [current, opened, close, conceal, openView, openFile],
  );

  // Resolve a view's address on the host in the new tab. Another tab may
  // have deleted it while this card was in the background; even a focus
  // refresh can still be in flight when the person presses the tab icon.
  const openTab = useCallback(
    (item: AssetItem, path?: string) => {
      if (item.kind === "view") {
        window.open(
          viewTabPath(item.view.view_id),
          "_blank",
          "noopener,noreferrer",
        );
        setState(item.view.view_id, "tab_requested");
      } else
        window.open(
          offerTabPath(item.offer.offer_id, path),
          "_blank",
          "noopener,noreferrer",
        );
    },
    [setState],
  );

  // The panel's title takes focus when an item opens, not when a folder
  // offer's panel moves between its files.
  const empty = !resident;
  useLayoutEffect(() => {
    if (current) title.current?.focus();
    else if (empty && focusReturn.current) {
      const { opener, editor, from } = focusReturn.current;
      focusReturn.current = null;
      if (
        from &&
        document.activeElement !== from &&
        document.activeElement !== document.body
      )
        return;
      if (editor?.isConnected && !editor.disabled && !editor.readOnly)
        editor.focus({ preventScroll: true });
      else if (opener?.isConnected) opener.focus();
      else if (opener || editor)
        document
          .querySelector<HTMLElement>(
            ".ah-view-conversation .ah-conversation-stream",
          )
          ?.focus({ preventScroll: true });
    }
  }, [current, empty]);

  const deactivateGuide = useCallback(
    (owner: string) =>
      setGuideFor((current) => (current === owner ? undefined : current)),
    [],
  );
  // The browser owns control and exit; the slot only observes its sheet.
  // biome-ignore lint/correctness/useExhaustiveDependencies: The observed sheet and binding trigger a fresh read at commit.
  useLayoutEffect(() => {
    // A preceding layout effect can have switched scopes and closed this
    // render's sheet. Observe the current sheet, not that stale snapshot.
    const live = readServerBrowser();
    const bound = live.key === `${identity}\u0000${csrf}`;
    if (restoringBrowser.current && !live.sheet) {
      // Do not open a remembered live sheet behind the addressed page.
      if (contextInFront || !bound || !live.status || live.busy) return;
      restoringBrowser.current = false;
      if (live.status.state === "running") {
        updateResident({ kind: "browser", mode: "view" });
        openBrowserView("view");
      } else transition(undefined);
      return;
    }
    if (live.sheet && bound) {
      restoringBrowser.current = false;
      const current = residentRef.current;
      if (current?.kind !== "browser") {
        setPanelOverContext(true);
        transition({ kind: "browser", mode: live.sheet });
      } else if (current.mode !== live.sheet) {
        setPanelOverContext(true);
        const next = { kind: "browser", mode: live.sheet } as const;
        if (current.mode === "preview")
          patchPanel(key, { selection: selectionOf(next) });
        updateResident(next);
      }
    } else if (residentRef.current?.kind === "browser") {
      // Give-back can publish a closed sheet before the waiting replacement
      // resumes. Keep the resident as the Back target in that case.
      if (!leavingBrowser.current) transition(undefined);
    }
  }, [
    browser.sheet,
    browser.key,
    browser.status?.state,
    browser.busy,
    contextInFront,
    identity,
    csrf,
    key,
    transition,
    updateResident,
  ]);
  useLayoutEffect(() => {
    if (resident?.kind === "browser" && resident.mode !== "preview")
      title.current?.focus();
  }, [resident]);
  // The person driving widens it; the strip narrows it again.
  useEffect(() => {
    if (browserDrives) setExpanded(true);
  }, [browserDrives]);

  useLayoutEffect(() => {
    const current = residentRef.current;
    if (guideOpen && guide && guideFor) {
      if (current?.kind !== "guide" || current.owner !== guideFor) {
        const stillWanted = () =>
          guideOwner.current === guideFor && readGuide(guideFor) === guide;
        const ready = activate(
          { kind: "guide", owner: guideFor, guide },
          stillWanted,
          "guide-state",
        );
        if (ready !== true)
          void ready.then((ok) => {
            if (!ok && stillWanted() && residentRef.current?.kind !== "guide")
              displaceGuide(guideFor);
          });
      }
    } else if (current?.kind === "guide") {
      if (current.owner !== guideFor && previous?.kind === "editor") {
        transition(previous);
        setPrevious(undefined);
      } else transition(undefined);
    }
  }, [
    guide,
    guideFor,
    guideOpen,
    activate,
    displaceGuide,
    previous,
    transition,
  ]);
  // A guide belongs to its conversation, including in the Back row.
  const guideShown =
    resident?.kind === "guide" && resident.owner === guideFor && guideOpen
      ? guide
      : undefined;
  const guideVisible = !!guideShown && !panelHidden;
  useEffect(() => {
    if (
      guideVisible &&
      (guideFocus.current !== undefined || total < minPanel + minConversation)
    )
      title.current?.focus();
  }, [guideVisible, total]);

  const guideControls = useMemo<GuideControls>(
    () => ({
      visible: guideVisible ? guideFor : undefined,
      activate: setGuideFor,
      deactivate: deactivateGuide,
      open: (owner, goal, page) => {
        guideFocus.current =
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null;
        conceal(false);
        if (
          residentRef.current?.kind !== "guide" ||
          residentRef.current.owner !== owner
        )
          setGuide(owner, { goal, page, open: true });
      },
      close: () => {
        const owner = guideOwner.current;
        const current = owner ? readGuide(owner) : undefined;
        if (owner && current) setGuide(owner, { ...current, open: false });
        const opener = guideFocus.current;
        guideFocus.current = undefined;
        if (opener) window.setTimeout(() => opener.focus(), 0);
      },
    }),
    [guideFor, guideVisible, deactivateGuide, conceal],
  );

  const linkList = typeof links === "object" ? links : undefined;
  const maxDays = linkList && linkList.maxDays > 0 ? linkList.maxDays : 0;
  const change = useCallback(
    (id: string, write: (csrf: string) => Promise<void>) => {
      if (!csrf) return;
      const at = person.current;
      setProblems(({ [id]: _, ...rest }) => rest);
      void write(csrf).catch((error: Error) => {
        if (at !== person.current) return;
        setProblems((before) => ({ ...before, [id]: error.message }));
      });
    },
    [csrf],
  );
  const setPublic = useCallback(
    (id: string, on: boolean) =>
      change(id, (csrf) => setViewPublic(csrf, id, on, defaultExpiry(maxDays))),
    [change, maxDays],
  );
  const setDuration = useCallback(
    (id: string, days: number) =>
      change(id, (csrf) => setViewDuration(csrf, id, days)),
    [change],
  );
  const noteView = useCallback((view: ViewSummary) => {
    const at = ++noteSeq.current;
    setNoted((before) =>
      before.some((n) => n.view.view_id === view.view_id)
        ? before
        : [{ view, at }, ...before],
    );
  }, []);
  const readViewsOf = useCallback(
    (conversationId: string) => {
      if (!enabled) return;
      const seq = (listSeq.current[conversationId] ?? 0) + 1;
      listSeq.current[conversationId] = seq;
      const at = person.current;
      const notedBefore = noteSeq.current;
      void conversationViews(conversationId).then(
        (list) => {
          if (
            at !== person.current ||
            listSeq.current[conversationId] !== seq ||
            !list
          )
            return;
          setLists((before) => ({ ...before, [conversationId]: list }));
          setNoted((before) =>
            before.filter(
              (n) =>
                n.view.conversation_id !== conversationId || n.at > notedBefore,
            ),
          );
        },
        () => {
          // The list keeps the views it knows.
        },
      );
    },
    [enabled],
  );
  const viewsOf = useCallback(
    (conversationId: string) => {
      if (!enabled) return [];
      const read = lists[conversationId] ?? [];
      const known = new Set(read.map((v) => v.view_id));
      return [
        ...read,
        ...noted
          .map((n) => n.view)
          .filter(
            (v) =>
              v.conversation_id === conversationId && !known.has(v.view_id),
          ),
      ];
    },
    [enabled, lists, noted],
  );
  const controls = useMemo<OfferControls>(
    () => ({
      inheritPanel,
      views: viewsAvailable,
      openedId: current,
      state: (id) => states[id] ?? "idle",
      toggle,
      openTab,
      maxDays: maxDays || undefined,
      setPublic,
      setDuration,
      problem: (id) => problems[id],
      noteView,
      viewsOf,
      readViewsOf,
    }),
    [
      inheritPanel,
      viewsAvailable,
      current,
      states,
      toggle,
      openTab,
      maxDays,
      setPublic,
      setDuration,
      problems,
      noteView,
      viewsOf,
      readViewsOf,
    ],
  );
  const showEditor = useCallback(
    (stillWanted?: () => boolean) => activate({ kind: "editor" }, stillWanted),
    [activate],
  );
  const closeEditor = useCallback(() => {
    if (residentRef.current?.kind === "editor") close();
    else setPrevious((p) => (p?.kind === "editor" ? undefined : p));
  }, [close]);
  const toggleExpanded = useCallback(
    () => setExpanded((before) => !before),
    [],
  );
  const revealConversation = useCallback(() => {
    const coversConversation = total < minPanel + minConversation;
    focusConversation.current = coversConversation || expanded;
    if (coversConversation) conceal(true);
    setExpanded(false);
  }, [conceal, expanded, total]);
  // Either narrowing the split or concealing its overlay can reveal the field.
  // biome-ignore lint/correctness/useExhaustiveDependencies: concealed is a commit trigger.
  useLayoutEffect(() => {
    if (!expanded && focusConversation.current) {
      focusConversation.current = false;
      panelComposer()?.focus({ preventScroll: true });
    }
  }, [expanded, concealed]);
  const reportActivity = useCallback(
    (working: boolean, label: string) => {
      setEditorActivity((before) => {
        const unread =
          expanded &&
          !!before &&
          (before.unread || (before.working && !working));
        return before?.working === working &&
          before.label === label &&
          before.unread === unread
          ? before
          : { working, unread, label };
      });
    },
    [expanded],
  );
  const editorActive =
    resident?.kind === "editor" && editorPresent && !panelHidden;
  const editorSlot = useMemo<EditorSlot>(
    () => ({
      scope,
      requested: resident?.kind === "editor",
      host: editorHost,
      active: editorActive,
      expanded,
      setPresent: setEditorPresent,
      show: showEditor,
      close: closeEditor,
      toggleExpanded,
      revealConversation,
      reportActivity,
    }),
    [
      scope,
      resident?.kind,
      editorHost,
      editorActive,
      expanded,
      showEditor,
      closeEditor,
      toggleExpanded,
      revealConversation,
      reportActivity,
    ],
  );

  const questionsActive =
    questionsAllowed && resident?.kind === "questions" && !panelHidden;
  const focusQuestionsOnOpen = useRef(false);
  const toggleQuestions = useCallback(
    (opener: HTMLElement) => {
      if (questionsActive) {
        focusQuestionsOnOpen.current = false;
        close();
      } else if (residentRef.current?.kind === "questions") {
        focusQuestionsOnOpen.current = true;
        conceal(false);
      } else {
        focusQuestionsOnOpen.current = true;
        const ready = activate({ kind: "questions", opener });
        if (ready !== true)
          void ready.then((ok) => {
            if (!ok) focusQuestionsOnOpen.current = false;
          });
      }
    },
    [activate, close, conceal, questionsActive],
  );
  useLayoutEffect(() => {
    if (!questionsActive || !focusQuestionsOnOpen.current) return;
    focusQuestionsOnOpen.current = false;
    title.current?.focus();
  }, [questionsActive]);
  const closeEmptyQuestions = useCallback(() => {
    if (residentRef.current?.kind !== "questions") return;
    close();
    // On a phone, closing the sheet must not raise the keyboard. On
    // desktop return to writing, but not if focus has already moved away.
    if (phone || window.matchMedia("(pointer: coarse)").matches) return;
    const from = document.activeElement;
    if (
      from !== document.body &&
      !from?.closest('[data-testid="open-questions-panel"]')
    ) {
      focusReturn.current = null;
      return;
    }
    const editor = panelComposer();
    if (editor instanceof HTMLTextAreaElement)
      focusReturn.current = { opener: null, editor, from };
  }, [close, phone]);
  const reopenQuestions = useCallback(
    (opener: HTMLElement) => {
      // A refused answer must not replace a panel the person then opened.
      if (!questionsAllowed || residentRef.current) return false;
      return activate({ kind: "questions", opener }) === true;
    },
    [activate, questionsAllowed],
  );
  const questionsSlot = useMemo(
    () => ({
      host: questionsHost,
      active: questionsActive,
      toggle: toggleQuestions,
      close,
      closeEmpty: closeEmptyQuestions,
      reopen: reopenQuestions,
      revealConversation,
    }),
    [
      questionsHost,
      questionsActive,
      toggleQuestions,
      close,
      closeEmptyQuestions,
      reopenQuestions,
      revealConversation,
    ],
  );

  // A phone's panel covers the page, so one same-URL history entry lets
  // Back close it (and give the browser back when it fails) before leaving
  // the conversation. Programmatic closes drop that entry again.
  const phoneSlotOpen =
    phone &&
    total < minPanel + minConversation &&
    !panelHidden &&
    (!!opened || !!guideShown || editorActive || questionsActive);
  // A remembered slot that becomes visible on Back/Forward must not push
  // a new entry: that would erase Forward (for instance, back to the
  // addressed context page). Explicit opens still get one stop.
  const phonePanelOpen =
    (phone && browserShown) ||
    (phoneSlotOpen && (!preserveForward || panelOverContext));
  const phonePanel = useRef({ browser: false, slot: false });
  phonePanel.current = {
    browser: browserShown && phone,
    slot: phoneSlotOpen,
  };
  const panelHistory = useRef<{ id: string; url: string } | undefined>(
    undefined,
  );
  const panelHistorySeq = useRef(0);
  const panelHistoryClosing = useRef<string | undefined>(undefined);
  const panelHistoryWanted = useRef(false);
  const pushPanelHistory = useCallback((kind: "browser" | "slot") => {
    const id = `${kind}-${++panelHistorySeq.current}`;
    panelHistory.current = { id, url: window.location.href };
    window.history.pushState({ ...window.history.state, ahPhonePanel: id }, "");
  }, []);
  useEffect(() => {
    const id = window.history.state?.ahPhonePanel;
    // Reloading an open slot on its own entry must not add another stop.
    if (!panelHistory.current && id && (phonePanelOpen || phoneSlotOpen)) {
      panelHistory.current = { id, url: window.location.href };
      return;
    }
    if (phonePanelOpen || (phoneSlotOpen && panelHistory.current)) {
      if (panelHistory.current) return;
      if (panelHistoryClosing.current) {
        panelHistoryWanted.current = true;
        return;
      }
      pushPanelHistory(phonePanel.current.browser ? "browser" : "slot");
      return;
    }
    panelHistoryWanted.current = false;
    const entry = panelHistory.current;
    if (!entry) return;
    panelHistory.current = undefined;
    if (id === entry.id && window.location.href === entry.url) {
      panelHistoryClosing.current = entry.id;
      window.history.back();
    }
  }, [phonePanelOpen, phoneSlotOpen, pushPanelHistory]);
  useEffect(() => {
    const pop = (event: PopStateEvent) => {
      const closing = panelHistoryClosing.current;
      if (closing) {
        panelHistoryClosing.current = undefined;
        if (event.state?.ahPhonePanel !== closing) {
          if (panelHistoryWanted.current) {
            if (phonePanel.current.browser && readServerBrowser().sheet)
              pushPanelHistory("browser");
            else if (phonePanel.current.slot) pushPanelHistory("slot");
          }
          panelHistoryWanted.current = false;
          return;
        }
      }
      const entry = panelHistory.current;
      if (!entry || event.state?.ahPhonePanel === entry.id) return;
      panelHistory.current = undefined;
      if (window.location.href !== entry.url) return;
      // The panel can change kind while the entry stays open: Back acts on
      // what covers the page now, not on the kind it had when pushed.
      if (phonePanel.current.browser) {
        if (!readServerBrowser().sheet) return;
        void leaveBrowserView().then((ok) => {
          if (ok || !readServerBrowser().sheet) return;
          // Give-back failed: keep the panel open and Back can try again.
          if (
            window.location.href === entry.url &&
            window.history.state?.ahPhonePanel === undefined
          ) {
            panelHistory.current = entry;
            window.history.pushState(
              { ...window.history.state, ahPhonePanel: entry.id },
              "",
            );
          }
        });
      } else if (phonePanel.current.slot) {
        const before = residentRef.current;
        // Just as with the conversation tab, keep the editor and its buffer
        // while showing the conversation beneath it.
        if (before?.kind === "editor") {
          revealConversation();
          return;
        }
        // The conversation keeps the item the panel showed.
        const selection =
          before?.kind === "view" || before?.kind === "file"
            ? selectionOf(before)
            : undefined;
        const key = binding.current.key;
        close();
        if (selection) patchPanel(key, { selection });
      }
    };
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, [pushPanelHistory, close, revealConversation]);

  const back =
    previous?.kind === "guide" && previous.owner !== guideFor
      ? undefined
      : previous;
  const returnToPrevious = () => {
    switch (back?.kind) {
      case "editor":
        showEditor();
        break;
      case "view":
        openView(back.view, back.opener);
        break;
      case "file":
        openFile(back.offer, back.opener, back.path);
        break;
      case "guide":
        setGuide(back.owner, { ...back.guide, open: true });
        break;
      case "browser":
        openBrowserView(back.mode);
        break;
      case "questions":
        void activate(back);
        break;
    }
  };
  const backTitle =
    back?.kind === "editor"
      ? t.editor
      : back?.kind === "view"
        ? back.view.title
        : back?.kind === "file"
          ? back.offer.title
          : back?.kind === "guide"
            ? g.guide
            : back?.kind === "questions"
              ? questionsText.title
              : t.browser;
  const bounds = panelBounds(total);
  const shown = Math.min(
    Math.max(
      guideShown
        ? guideWidth
        : editorActive
          ? (editorWidth ?? Math.round(total * 0.62))
          : (width ?? Math.round(total * 0.5)),
      bounds.min,
    ),
    bounds.max,
  );

  const content = (
    <OfferContext.Provider value={controls}>
      <GuideContext.Provider value={guideControls}>
        <EditorSlotContext.Provider value={editorSlot}>
          <ViewSplit
            open={
              !panelHidden &&
              (!!opened ||
                !!guideShown ||
                editorActive ||
                browserShown ||
                questionsActive)
            }
            residentBar={
              back || (resident && resident.kind !== "browser") ? (
                <div className="ah-slot-navigation">
                  {resident?.kind !== "browser" && (
                    <ControlButton
                      size="row"
                      variant="quiet"
                      data-testid="slot-conversation"
                      className="ah-slot-conversation"
                      onPress={revealConversation}
                    >
                      <Icon name="back" /> {t.conversation}
                    </ControlButton>
                  )}
                  {back && (
                    <ControlButton
                      size="row"
                      variant="quiet"
                      data-testid="slot-back"
                      onPress={returnToPrevious}
                    >
                      <Icon name="back" /> <span>{t.backTo(backTitle)}</span>
                    </ControlButton>
                  )}
                </div>
              ) : null
            }
            editorHost={setEditorHost}
            editorActive={editorActive}
            editorActivity={editorActive ? editorActivity : undefined}
            expanded={expanded}
            width={shown}
            min={bounds.min}
            max={bounds.max}
            onMeasure={setTotal}
            measureWhenClosed={!!contextPage}
            onResize={(next, commit) => {
              const clamped = Math.min(Math.max(next, bounds.min), bounds.max);
              if (guideShown) {
                setGuideWidth(clamped);
                if (commit) patchPanel(key, { guideWidth: clamped });
              } else if (editorActive) {
                setEditorWidth(clamped);
                if (commit) patchPanel(key, { editorWidth: clamped });
              } else {
                setWidth(clamped);
                if (commit) patchPanel(key, { width: clamped });
              }
            }}
            onReset={() => {
              if (guideShown) {
                setGuideWidth(guidePanel);
                patchPanel(key, { guideWidth: undefined });
              } else if (editorActive) {
                setEditorWidth(undefined);
                patchPanel(key, { editorWidth: undefined });
              } else {
                setWidth(undefined);
                patchPanel(key, { width: undefined });
              }
            }}
            onShowConversation={
              editorActive ? revealConversation : () => setExpanded(false)
            }
            panel={
              browserShown && csrf ? (
                <ServerBrowserPanel csrf={csrf} titleRef={title} />
              ) : opened?.kind === "view" ? (
                <OpenedViewPanel
                  opened={opened}
                  controls={controls}
                  expanded={expanded}
                  titleRef={title}
                  onToggleExpanded={() => setExpanded(!expanded)}
                  onReopen={() => openView(opened.view, opened.opener, true)}
                  onClose={close}
                />
              ) : opened?.kind === "file" ? (
                <OpenedFilePanel
                  opened={opened}
                  controls={controls}
                  expanded={expanded}
                  titleRef={title}
                  onToggleExpanded={() => setExpanded(!expanded)}
                  onSub={(path) => {
                    const next = { ...opened, path };
                    updateResident(next);
                    patchPanel(key, { selection: selectionOf(next) });
                  }}
                  onClose={close}
                />
              ) : questionsActive ? (
                // biome-ignore lint/a11y/noNoninteractiveElementInteractions: Escape from its controls closes the panel, as for other residents.
                <section
                  className="ah-view-pane"
                  data-testid="open-questions-panel"
                  aria-label={questionsText.title}
                  onKeyDown={(event) => {
                    if (
                      event.key === "Escape" &&
                      !isImeKey(event) &&
                      !event.defaultPrevented
                    ) {
                      event.preventDefault();
                      close();
                    }
                  }}
                >
                  <ViewHeader
                    mark={<Icon name="question" />}
                    title={questionsText.title}
                    expanded={expanded}
                    titleRef={title}
                    onToggleExpanded={toggleExpanded}
                    onClose={close}
                    closeLabel={questionsText.close}
                  />
                  <div
                    ref={setQuestionsHost}
                    className="ah-question-panel-body"
                  />
                </section>
              ) : guideShown ? (
                <GuidePanel
                  goal={guideShown.goal}
                  page={guideShown.page}
                  titleRef={title}
                  onClose={guideControls.close}
                />
              ) : null
            }
          >
            <QuestionsSlotContext.Provider value={questionsSlot}>
              {children}
            </QuestionsSlotContext.Provider>
          </ViewSplit>
        </EditorSlotContext.Provider>
      </GuideContext.Provider>
    </OfferContext.Provider>
  );
  return <ShareGuideProvider preview={current}>{content}</ShareGuideProvider>;
}

/** A view's own icons: publish, its own tab and its zip. */
function ViewActions({
  view,
  controls,
  label = view.title,
}: {
  view: ViewSummary;
  controls: OfferControls;
  label?: string;
}) {
  const visibility = useItemVisibility(
    view.view_id,
    controls,
    viewCanFollow(view),
  );
  return (
    <OfferActions
      label={label}
      itemId={view.view_id}
      publish={visibility}
      onTab={() => controls.openTab({ kind: "view", view })}
      download={viewDownload(view)}
    />
  );
}

/** A file offer's own icons in the list: publish, its own tab and its
 * download. */
function FileActions({
  item,
  controls,
  label,
}: {
  item: Extract<AssetItem, { kind: "file" }>;
  controls: OfferControls;
  label: string;
}) {
  const visibility = useItemVisibility(
    item.offer.offer_id,
    controls.views ? controls : null,
    fileCanFollow(item.offer),
  );
  return (
    <OfferActions
      label={label}
      itemId={item.offer.offer_id}
      publish={item.state.state === "ready" ? visibility : undefined}
      onTab={() => controls.openTab(item)}
      download={offerDownload(
        item.offer,
        singleItem(
          item.state.state === "ready" ? item.state.manifest : undefined,
        ),
      )}
    />
  );
}

function OpenedViewPanel({
  opened,
  controls,
  expanded,
  titleRef,
  onToggleExpanded,
  onReopen,
  onClose,
}: {
  opened: Extract<Opened, { kind: "view" }>;
  onReopen: () => void;
  controls: OfferControls;
  expanded: boolean;
  titleRef: Ref<HTMLHeadingElement>;
  onToggleExpanded: () => void;
  onClose: () => void;
}) {
  const visibility = useItemVisibility(
    opened.view.view_id,
    controls,
    viewCanFollow(opened.view),
  );
  const shown = visibility?.public && !visibility.unknown;
  return (
    <ViewPanel
      title={opened.view.title}
      facts={
        <>
          {viewFacts(opened.view).join(factSeparator())}
          {factSeparator()}
          <OfferSeen
            words
            until={shown ? visibility?.until : undefined}
            paused={visibility?.paused}
            expiredByRule={!visibility?.unknown && visibility?.expiredByRule}
            named={
              visibility?.sharing
                ? activeShareNames(visibility.sharing).length
                : 0
            }
          />
        </>
      }
      src={opened.src}
      failed={opened.failed}
      onReopen={onReopen}
      expanded={expanded}
      titleRef={titleRef}
      onToggleExpanded={onToggleExpanded}
      actions={<ViewActions view={opened.view} controls={controls} />}
      versions={
        <ShareVersions
          follow={visibility?.follow}
          onOpen={(id) => {
            const view = controls
              .viewsOf(opened.view.conversation_id ?? "")
              .find((v) => v.view_id === id);
            return (
              view &&
              (() => controls.toggle({ kind: "view", view }, opened.opener))
            );
          }}
        />
      }
      onClose={onClose}
    />
  );
}

function OpenedFilePanel({
  opened,
  controls,
  expanded,
  titleRef,
  onToggleExpanded,
  onSub,
  onClose,
}: {
  opened: Extract<Opened, { kind: "file" }>;
  controls: OfferControls;
  expanded: boolean;
  titleRef: Ref<HTMLHeadingElement>;
  onToggleExpanded: () => void;
  onSub: (path?: string) => void;
  onClose: () => void;
}) {
  const state = useFileOffer(opened.offer.offer_id);
  const visibility = useItemVisibility(
    opened.offer.offer_id,
    controls,
    fileCanFollow(opened.offer),
  );
  const offerId = opened.offer.offer_id;
  const reply = useOfferReply();
  const siblings = useConversationOffers(opened.offer.conversation_id);
  return (
    <OfferPanel
      versions={
        <ShareVersions
          follow={visibility?.follow}
          onOpen={(id) => {
            const offer = Array.isArray(siblings)
              ? siblings.find((o) => o.offer_id === id)
              : undefined;
            return (
              offer &&
              (() =>
                controls.toggle(
                  { kind: "file", offer, state: { state: "loading" } },
                  opened.opener,
                ))
            );
          }}
        />
      }
      rowReply={
        reply?.can(offerId)
          ? (item) => (
              <OfferReplyButton
                title={item.path}
                path={item.path}
                active={offerReplyActive(reply, offerId, item.path)}
                onReply={() => {
                  // On a phone the panel covers the conversation: the
                  // reply goes back to the field.
                  if (window.matchMedia("(max-width: 800px)").matches)
                    onClose();
                  reply.reply({ offerId, path: item.path });
                }}
              />
            )
          : undefined
      }
      offer={opened.offer}
      state={state}
      visibility={visibility}
      problem={controls.problem(opened.offer.offer_id)}
      path={opened.path}
      expanded={expanded}
      titleRef={titleRef}
      onToggleExpanded={onToggleExpanded}
      onSub={onSub}
      onTab={(path) =>
        controls.openTab({ kind: "file", offer: opened.offer, state }, path)
      }
      onClose={onClose}
    />
  );
}

/** A conversation notice: a view or file offer card, otherwise the plain
 * notice card. A view offer on an installation without views shows
 * nothing. */
export function NoticeEntry({ notice }: { notice: AgentNotice }) {
  const controls = useContext(OfferContext);
  const view = notice.view;
  if (notice.file_offer)
    return (
      <div className="ah-offer-row">
        <FileOfferEntry offer={notice.file_offer} controls={controls} />
      </div>
    );
  if (!view) return <AgentNoticeCard notice={notice} />;
  if (!controls?.views) return null;
  return (
    <div className="ah-offer-row">
      <ViewOfferEntry view={view} controls={controls} />
    </div>
  );
}

/** Question references are selectors, never an address or proof of ownership.
 * Resolve before showing a title or using either of the normal offer actions. */
export function QuestionOffer({
  id,
  conversation,
  conversations,
}: {
  id: string;
  conversation: string;
  /** The conversation and the handoff ancestors whose offers it may name. */
  conversations?: readonly string[];
}) {
  const allowed = conversations?.length ? conversations : [conversation];
  return id.startsWith("v") ? (
    <QuestionViewOffer
      key={`${conversation}:${id}`}
      id={id}
      conversations={allowed}
    />
  ) : (
    <QuestionFileOffer id={id} conversations={allowed} />
  );
}

function QuestionViewOffer({
  id,
  conversations,
}: {
  id: string;
  conversations: readonly string[];
}) {
  const [result, setResult] = useState<
    ViewSummary | "missing" | "unavailable"
  >();
  const key = conversations.join(",");
  // biome-ignore lint/correctness/useExhaustiveDependencies: key represents the ids.
  useEffect(() => {
    const request = new AbortController();
    void findView(id, request.signal).then(
      (view) => {
        if (!request.signal.aborted)
          setResult(
            view &&
              typeof view.conversation_id === "string" &&
              conversations.includes(view.conversation_id)
              ? view
              : "missing",
          );
      },
      () => {
        if (!request.signal.aborted) setResult("unavailable");
      },
    );
    return () => request.abort();
  }, [id, key]);
  return typeof result === "object" ? (
    <QuestionOfferActions
      item={{ kind: "view", view: result }}
      title={result.title}
    />
  ) : (
    <QuestionOfferStatus state={result ?? "loading"} />
  );
}

function QuestionFileOffer({
  id,
  conversations,
}: {
  id: string;
  conversations: readonly string[];
}) {
  const state = useFileOffer(id);
  if (state.state !== "ready")
    return (
      <QuestionOfferStatus
        state={state.state === "removed" ? "missing" : state.state}
      />
    );
  const offer = state.manifest.offer;
  if (!conversations.includes(offer.conversation_id))
    return <QuestionOfferStatus state="missing" />;
  return (
    <QuestionOfferActions
      item={{ kind: "file", offer, state }}
      title={offer.title}
    />
  );
}

function QuestionOfferStatus({
  state,
}: {
  state: "missing" | "loading" | "unavailable";
}) {
  const t = useText(openQuestionsText);
  return (
    <span
      className="ah-question-gone"
      data-testid="open-question-offer-status"
      role="status"
    >
      {state === "missing" && <Icon name="eye" />}
      {t.offerStatus[state]}
    </span>
  );
}

function QuestionOfferActions({
  item,
  title,
}: {
  item: AssetItem;
  title: string;
}) {
  const controls = useContext(OfferContext);
  const t = useText(openQuestionsText);
  if (!controls) return <QuestionOfferStatus state="unavailable" />;
  return (
    <span className="ah-question-offer">
      <button
        type="button"
        className="ah-question-link"
        data-testid="open-question-offer"
        onClick={(event) => controls.toggle(item, event.currentTarget)}
      >
        <Icon name={item.kind === "view" ? "eye" : "file"} />
        <span>{title}</span>
      </button>
      <button
        type="button"
        className="ah-question-link ah-question-tab"
        data-testid="open-question-offer-tab"
        aria-label={t.offerTab(title)}
        title={t.offerTab(title)}
        onClick={() => controls.openTab(item)}
      >
        <Icon name="external" />
      </button>
    </span>
  );
}

/** One view offer card. Every card of the same view shows the one address
 * state the person's store holds, and waits with the others while a change
 * to it is on its way. */
function ViewOfferEntry({
  view,
  controls,
}: {
  view: ViewSummary;
  controls: OfferControls;
}) {
  const visibility = useItemVisibility(
    view.view_id,
    controls,
    viewCanFollow(view),
  );
  const reply = useOfferReply();
  const noteView = controls.noteView;
  useEffect(() => {
    noteView(view);
  }, [view, noteView]);
  return (
    <ViewOfferCard
      view={view}
      state={controls.state(view.view_id)}
      open={controls.openedId === view.view_id}
      onToggle={(opener) => controls.toggle({ kind: "view", view }, opener)}
      onOpenTab={() => controls.openTab({ kind: "view", view })}
      visibility={visibility}
      problem={controls.problem(view.view_id)}
      reply={
        reply?.can(view.view_id) ? (
          <OfferReplyButton
            title={view.title}
            active={offerReplyActive(reply, view.view_id)}
            onReply={() => reply.reply({ offerId: view.view_id })}
          />
        ) : undefined
      }
    />
  );
}

/** A conversation's file offer card: it reads the offer's facts and opens
 * the offer beside the conversation. */
function FileOfferEntry({
  offer,
  controls,
}: {
  offer: FileOfferSummary;
  controls: OfferControls | null;
}) {
  const state = useFileOffer(offer.offer_id);
  const reply = useOfferReply();
  // An offer publishes only where views can: its public page is served on
  // the view namespace.
  const visibility = useItemVisibility(
    offer.offer_id,
    controls?.views ? controls : null,
    fileCanFollow(offer),
  );
  useEffect(() => {
    noteOffer(offer);
  }, [offer]);
  return (
    <FileOfferCard
      offer={offer}
      state={state}
      visibility={visibility}
      problem={controls?.problem(offer.offer_id)}
      open={controls?.openedId === offer.offer_id}
      onToggle={
        controls
          ? (opener) => controls.toggle({ kind: "file", offer, state }, opener)
          : undefined
      }
      onTab={
        controls
          ? () => controls.openTab({ kind: "file", offer, state })
          : undefined
      }
      reply={
        reply?.can(offer.offer_id) ? (
          <OfferReplyButton
            title={offer.title}
            active={offerReplyActive(reply, offer.offer_id)}
            onReply={() => reply.reply({ offerId: offer.offer_id })}
          />
        ) : undefined
      }
    />
  );
}

/** The conversation's views and files: the chip beside the workers above
 * the message field, and its list. Nothing (null) while there are none, so
 * the strip that holds it is not drawn empty. */
export function useAssetsControl(
  conversationId?: string,
  ancestors: readonly string[] = [],
  workspace?: string,
): ReactNode {
  const controls = useContext(OfferContext);
  const reply = useOfferReply();
  const list = useConversationOffers(conversationId);
  const earlier = useEarlierConversationOffers(ancestors);
  const offers = Array.isArray(list) ? list : [];
  const earlierOffers = earlier.flatMap((group) =>
    typeof group === "object" ? group.offers : [],
  );
  const allOffers = [...offers, ...earlierOffers];
  const states = useFileOffers(allOffers.map((o) => o.offer_id));
  const byId = new Map(
    allOffers.map((offer, i) => [offer.offer_id, states[i]]),
  );
  const links = useViewLinks();
  const readViewsOf = controls?.readViewsOf;
  const ancestorKey = ancestors.join(",");
  // biome-ignore lint/correctness/useExhaustiveDependencies: ancestorKey represents the ids.
  useEffect(() => {
    if (readViewsOf && conversationId) {
      readViewsOf(conversationId);
      ancestors.forEach(readViewsOf);
    }
  }, [readViewsOf, conversationId, ancestorKey]);
  if (!controls || !conversationId) return null;
  const entriesOf = (id: string, files: FileOfferSummary[]) =>
    assetEntries(
      controls.viewsOf(id),
      files.map((offer) => ({
        offer,
        state: byId.get(offer.offer_id) ?? { state: "loading" },
      })),
    );
  const entries = entriesOf(conversationId, offers);
  const groups = ancestors
    .map((id, i) => {
      const group = earlier[i];
      return {
        id,
        href: `/workspaces/${workspace}?conversation=${id}`,
        entries: entriesOf(id, typeof group === "object" ? group.offers : []),
        unavailable: group === "unavailable",
        position: i + 1,
      };
    })
    .filter((group) => group.entries.length || group.unavailable);
  if (!entries.length && !groups.length) return null;
  const assetControls: AssetControls = {
    openedId: controls.openedId,
    toggle: controls.toggle,
    href: (item) =>
      item.kind === "view"
        ? viewTabPath(item.view.view_id)
        : offerTabPath(item.offer.offer_id),
    until: (item) => {
      if (!controls.maxDays || !controls.views) return undefined;
      const address = addressOf(links, assetId(item));
      return address && isPublic(address)
        ? (address.public_until ?? undefined)
        : undefined;
    },
    actions: (item, label) =>
      item.kind === "view" ? (
        <ViewActions view={item.view} controls={controls} label={label} />
      ) : (
        <FileActions item={item} controls={controls} label={label} />
      ),
    reply: (item, label, closeList) => {
      const offerId = assetId(item);
      if (reply?.agent !== conversationId || !reply.can(offerId)) return null;
      return (
        <OfferReplyButton
          title={label}
          active={offerReplyActive(reply, offerId)}
          onReply={() => {
            closeList();
            reply.reply({ offerId });
          }}
        />
      );
    },
  };
  return (
    <ConversationAssets
      entries={entries}
      earlier={groups}
      unavailable={list === "unavailable"}
      controls={assetControls}
      onOpen={() => {
        for (const id of [conversationId, ...ancestors]) {
          refreshOffers(id);
          controls.readViewsOf(id);
        }
      }}
    />
  );
}

/** The conversation header's guide toggle (Opas). It makes the conversation
 * shown the guide's owner, and appears only while the conversation has a
 * start-page goal: started in this tab or recorded by Pi as a skill call. */
export function GuideHeaderControl({
  owner,
  goal,
  page,
}: {
  owner?: string;
  goal?: StartGoal;
  page?: string;
}) {
  const t = useText(guideText);
  const host = useContext(GuideContext);
  const guide = useGuide(owner);
  const activate = host?.activate;
  const deactivate = host?.deactivate;
  useEffect(() => {
    if (!owner || !activate || !deactivate) return;
    activate(owner);
    return () => deactivate(owner);
  }, [owner, activate, deactivate]);
  const shown = guide?.goal ?? goal;
  if (!host || !owner || !shown || shown.guide === "none") return null;
  const open = host.visible === owner;
  return (
    <ControlButton
      data-testid="guide-toggle"
      size="row"
      variant="quiet"
      className="ah-guide-toggle"
      aria-label={open ? t.hide : t.show}
      title={t.guideFor(shown.title)}
      aria-pressed={open}
      onPress={() =>
        open ? host.close() : host.open(owner, shown, guide?.page ?? page ?? "")
      }
    >
      <Icon name="scroll" />{" "}
      <span className="ah-guide-toggle-label">{t.guide}</span>
    </ControlButton>
  );
}

```
