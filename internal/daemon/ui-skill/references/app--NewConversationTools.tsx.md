# app/NewConversationTools.tsx

Generated from web/src/app/NewConversationTools.tsx; do not edit.

```tsx
import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent as Press,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ControlButton } from "../components/ControlElements";
import { Icon } from "../components/Icon";
import { isImeKey } from "../components/ime";
import {
  WorkspaceIcon,
  type WorkspaceIconModel,
} from "../components/WorkspaceIcon";
import { useText } from "../i18n";
import { newConversationText } from "../text/newConversation";
import { newWorkspaceMarksText } from "../text/newWorkspaceMarks";
import type { ConversationDraft } from "./useConversationDraft";
import { useDraftValue } from "./useConversationDraft";
import type { WorkspaceQuickChoices } from "./workspaceQuickChoices";
import {
  addQuickItem,
  completedWorkspaceToken,
  editList,
  makeDefaultQuickItem,
  matchingWorkspaces,
  moveQuickItem,
  type PlaceWhy,
  type PlaceWorkspace,
  placeRows,
  quickIds,
  removeQuickItem,
  type WorkspaceToken,
  withoutWorkspaceToken,
  workspaceTokenAt,
} from "./workspaceQuickChoicesState";
import "./NewConversationTools.css";

function useOrder(
  count: number,
  onMove: (from: number, to: number) => void,
  said: (i: number) => string,
) {
  const box = useRef<HTMLUListElement>(null);
  const [drag, setDrag] = useState<{
    from: number;
    to: number;
    dy: number;
    h: number;
  }>();
  const again = useRef<number>(undefined);
  useLayoutEffect(() => {
    if (again.current === undefined) return;
    box.current
      ?.querySelectorAll<HTMLElement>(".ncp-handle")
      [again.current]?.focus();
    again.current = undefined;
  });
  const put = (from: number, to: number) => {
    if (to < 0 || to >= count || to === from) return;
    again.current = to;
    onMove(from, to);
  };
  const start = (e: Press<HTMLElement>, from: number) => {
    if (e.button || count < 2) return;
    const rows = [
      ...(box.current?.querySelectorAll<HTMLElement>(".ncp-edit-row") ?? []),
    ].map((r) => r.getBoundingClientRect());
    const y = e.clientY;
    let last = { from, to: from, dy: 0, h: rows[from].height };
    const moved = (m: PointerEvent) => {
      m.preventDefault();
      const dy = m.clientY - y;
      const mid = rows[from].top + rows[from].height / 2 + dy;
      last = {
        ...last,
        dy,
        to: rows.filter((r, i) => i !== from && r.top + r.height / 2 < mid)
          .length,
      };
      setDrag(last);
    };
    const end = (drop: boolean) => () => {
      document.removeEventListener("pointermove", moved);
      document.removeEventListener("pointerup", up);
      document.removeEventListener("pointercancel", cancel);
      setDrag(undefined);
      if (drop) put(from, last.to);
    };
    const up = end(true);
    const cancel = end(false);
    document.addEventListener("pointermove", moved, { passive: false });
    document.addEventListener("pointerup", up);
    document.addEventListener("pointercancel", cancel);
  };
  const style = (i: number) => {
    if (!drag) return;
    if (i === drag.from)
      return {
        transform: `translateY(${drag.dy}px)`,
        zIndex: 2,
        position: "relative" as const,
      };
    return {
      transform: `translateY(${
        i > drag.from && i <= drag.to
          ? -drag.h
          : i < drag.from && i >= drag.to
            ? drag.h
            : 0
      }px)`,
      transition: "transform 140ms ease-out",
    };
  };
  const handle = (i: number) => (
    <button
      type="button"
      className="ncp-handle"
      title={said(i)}
      aria-label={said(i)}
      onPointerDown={(e) => start(e, i)}
      onKeyDown={(e) => {
        const to = {
          ArrowUp: i - 1,
          ArrowDown: i + 1,
          Home: 0,
          End: count - 1,
        }[e.key];
        if (to !== undefined) {
          e.preventDefault();
          put(i, to);
        }
      }}
    >
      <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        {[4, 8, 12].flatMap((y) =>
          [6, 10].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.2" />),
        )}
      </svg>
    </button>
  );
  return { box, style, handle };
}

type Dialog =
  | { kind: "more"; begin?: string }
  | { kind: "edit"; adding?: boolean };

function CycleFocus({ event }: { event: KeyboardEvent<HTMLElement> }) {
  if (event.key === "Tab") {
    const all = [
      ...event.currentTarget.querySelectorAll<HTMLElement>(
        "button:not(:disabled), input:not(:disabled)",
      ),
    ].filter((x) => x.tabIndex >= 0);
    const at = all.indexOf(document.activeElement as HTMLElement);
    event.preventDefault();
    all[(at + (event.shiftKey ? -1 : 1) + all.length) % all.length]?.focus();
  }
}

export function NewConversationTools({
  identity,
  draft,
  workspaceId,
  why,
  fromId,
  fromName,
  workspaces,
  newWorkspaceIds = [],
  icons,
  choices,
  loading,
  saving,
  error,
  resumed,
  kept,
  keyHint,
  onChoose,
  onStartBlank,
  onRestoreKept,
  saveList,
  answerOffer,
}: {
  identity: string;
  draft: ConversationDraft;
  workspaceId: string;
  why?: PlaceWhy;
  fromId?: string;
  fromName?: string;
  workspaces: readonly PlaceWorkspace[];
  newWorkspaceIds?: readonly string[];
  icons?: ReadonlyMap<string, WorkspaceIconModel>;
  choices?: WorkspaceQuickChoices;
  loading: boolean;
  saving: boolean;
  error?: string;
  resumed: boolean;
  kept?: string;
  keyHint: string;
  onChoose: (id: string, text: string) => void;
  onStartBlank: () => void;
  onRestoreKept?: (currentText: string) => void;
  saveList: (list: string[] | null) => Promise<boolean>;
  answerOffer: (workspaceId: string, answer: "add" | "no") => Promise<boolean>;
}) {
  const t = useText(newConversationText);
  const freshText = useText(newWorkspaceMarksText);
  const text = useDraftValue(draft, (value) => value);
  // The draft changes with input, before the place buttons repaint. Read it
  // at activation so a press cannot move an older render's text.
  const choosePlace = (id: string) => onChoose(id, draft.get());
  const all = workspaces;
  const visible = useMemo(() => all.filter((w) => !w.hidden && !w.gone), [all]);
  const byId = useMemo(() => new Map(all.map((w) => [w.id, w])), [all]);
  const current = byId.get(workspaceId) ?? {
    id: workspaceId,
    name: workspaceId,
  };
  const one = visible.length <= 1;
  const quick = quickIds(choices, visible);
  const rest = visible.filter((w) => !quick.includes(w.id));
  const freshRank = new Map(newWorkspaceIds.map((id, i) => [id, i]));
  const freshRest = newWorkspaceIds.filter((id) =>
    rest.some((w) => w.id === id),
  );
  const [pressedPlace, setPressedPlace] = useState<string>();
  // The same press must choose the workspace whose name was on the button
  // when it began, even if a newer clone arrives before release.
  const freshPlace =
    pressedPlace ??
    (freshRest.includes(workspaceId) ? workspaceId : freshRest[0]);
  const [dialog, setDialog] = useState<Dialog>();
  const [pointer, setPointer] = useState(false);
  const [said, setSaid] = useState("");
  const [before, setBefore] = useState<{ list: string[] | null }>();
  const [localList, setLocalList] = useState<string[]>([]);
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDialogElement>(null);
  const placeRef = useRef<HTMLDivElement>(null);
  const fiveRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<CSSProperties>();

  useEffect(() => {
    setLocalList(editList(choices, visible));
  }, [choices, visible]);

  // The list opens where its buttons are: beside the place above the five
  // buttons on a wide screen (above them when there is room), and as a bottom
  // sheet on a phone, like the product's other sheets.
  useLayoutEffect(() => {
    if (!dialog) {
      setBox(undefined);
      return;
    }
    const viewport = window.visualViewport;
    const measure = () => {
      const anchor = fiveRef.current;
      const place = placeRef.current;
      if (!anchor || !place) return;
      const a = anchor.getBoundingClientRect();
      const whole = place.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let next: CSSProperties;
      if (vw <= 800) {
        // Others replaces the quick rows while the keyboard is up. Keep
        // its picker in the same visible area, not behind that keyboard.
        const visibleHeight = viewport?.scale === 1 ? viewport.height : vh;
        const visibleTop =
          viewport?.scale === 1 ? Math.max(0, viewport.offsetTop) : 0;
        next = {
          left: 8,
          width: vw - 16,
          bottom: Math.max(0, vh - visibleHeight - visibleTop) + 8,
          maxHeight: visibleHeight - 16,
        };
      } else {
        const width = Math.min(560, whole.width);
        const left = Math.max(8, Math.min(whole.left, vw - width - 8));
        const above = a.top - 14;
        const below = vh - a.bottom - 14;
        next =
          above > 330 || above > below
            ? {
                left,
                width,
                bottom: vh - a.top + 6,
                maxHeight: Math.min(above, 450),
              }
            : {
                left,
                width,
                top: a.bottom + 6,
                maxHeight: Math.min(below, 450),
              };
      }
      setBox((old) =>
        JSON.stringify(old) === JSON.stringify(next) ? old : next,
      );
    };
    measure();
    const timer = window.setInterval(measure, 100);
    window.addEventListener("resize", measure);
    viewport?.addEventListener("resize", measure);
    viewport?.addEventListener("scroll", measure);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("resize", measure);
      viewport?.removeEventListener("resize", measure);
      viewport?.removeEventListener("scroll", measure);
    };
  }, [dialog]);
  const dialogStyle: CSSProperties = box ?? {};

  const changeList = async (next: string[], message: string) => {
    const previous = choices?.list ?? null;
    setBefore({ list: previous });
    setLocalList(next);
    setSaid(message);
    const ok = await saveList(next);
    if (!ok) {
      setLocalList(editList(choices, visible));
      setSaid(t.saveFailed);
    }
  };
  const resetList = async () => {
    const previous = choices?.list ?? null;
    setBefore({ list: previous });
    setLocalList(quick);
    setSaid(t.resetDone);
    const ok = await saveList(null);
    if (!ok) {
      setLocalList(editList(choices, visible));
      setSaid(t.saveFailed);
    }
  };

  /* ---------- Rows in a dialog ---------- */
  const rows = placeRows({
    choices,
    visible,
    current: current.id,
    query: dialog?.kind === "more" ? (dialog.begin ?? "") : "",
  });
  const moreTerm = dialog?.kind === "more" ? (dialog.begin ?? "") : "";
  const moreRows = [
    ...rows.quick,
    ...[...rows.usual, ...rows.other].sort(
      (a, b) =>
        (freshRank.get(a.id) ?? newWorkspaceIds.length) -
        (freshRank.get(b.id) ?? newWorkspaceIds.length),
    ),
  ];

  /* ---------- # in the first message ---------- */
  const [token, setToken] = useState<WorkspaceToken>();
  const [hashCursor, setHashCursor] = useState<{
    token: WorkspaceToken;
    index: number;
  }>();
  const hashRows = useMemo(
    () => (token ? matchingWorkspaces(visible, choices, token.term) : []),
    [token, visible, choices],
  );
  const hashIndex = Math.min(
    hashCursor && hashCursor.token === token ? hashCursor.index : 0,
    Math.max(0, hashRows.length - 1),
  );
  const hashList = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const list = hashList.current;
    const active = hashRows[hashIndex] && list?.children.item(hashIndex);
    if (!list || !active) return;
    // The caret remains in the message: the browser won't scroll the active
    // match into view itself. Leave room for its outer ring at either edge.
    const row = active.getBoundingClientRect();
    const viewport = list.getBoundingClientRect();
    const room =
      parseFloat(getComputedStyle(list).paddingBlockStart) + list.clientTop;
    if (row.top < viewport.top + room)
      list.scrollTop += row.top - viewport.top - room;
    else if (row.bottom > viewport.bottom - room)
      list.scrollTop += row.bottom - viewport.bottom + room;
  }, [hashIndex, hashRows]);
  const passed = useRef<{ start: number; term: string } | undefined>(undefined);
  const state = useRef({
    textarea: undefined as HTMLTextAreaElement | undefined,
    text,
    token,
    hashRows,
    hashIndex,
    visible,
    workspaceId,
  });
  state.current = {
    ...state.current,
    text,
    token,
    hashRows,
    hashIndex,
    visible,
    workspaceId,
  };
  const chooseToken = useCallback(
    (id: string) => {
      const current = state.current;
      const token = current.token;
      if (!token) return;
      const currentText = draft.get();
      const next = withoutWorkspaceToken(currentText, token);
      setToken(undefined);
      passed.current = undefined;
      if (id !== current.workspaceId) {
        onChoose(id, next.text);
        return;
      }
      draft.change(next.text);
      requestAnimationFrame(() => {
        const el = state.current.textarea;
        el?.focus({ preventScroll: true });
        el?.setSelectionRange(next.caret, next.caret);
      });
    },
    [draft, onChoose],
  );
  const chooseRef = useRef(chooseToken);
  chooseRef.current = chooseToken;
  // Bind the token controls before the new field takes its first key.
  // biome-ignore lint/correctness/useExhaustiveDependencies: listeners follow the mounted field and its place.
  useLayoutEffect(() => {
    const host = root.current?.closest(".ah-conversation-frame");
    const textarea = host?.querySelector<HTMLTextAreaElement>(
      '[data-testid="message-input"]',
    );
    if (!textarea || one) return;
    state.current.textarea = textarea;
    const look = () => {
      if (document.activeElement !== textarea) return;
      const value = textarea.value;
      const caret = textarea.selectionStart;
      const next = workspaceTokenAt(value, caret);
      if (!next) {
        const done = completedWorkspaceToken(
          value,
          caret,
          state.current.visible,
        );
        if (
          !passed.current ||
          !done ||
          done.token.start !== passed.current.start ||
          !done.token.term.startsWith(passed.current.term)
        )
          passed.current = undefined;
        setToken(undefined);
        return;
      }
      if (passed.current) {
        if (
          next.start === passed.current.start &&
          next.term.startsWith(passed.current.term)
        ) {
          setToken(undefined);
          return;
        }
        passed.current = undefined;
      }
      setToken((old) => {
        if (
          old?.start === next.start &&
          old?.end === next.end &&
          old?.term === next.term
        )
          return old;
        return next;
      });
    };
    const keys = (e: globalThis.KeyboardEvent) => {
      setPointer(false);
      const current = state.current;
      if (!current.token || e.isComposing) return;
      const list = current.hashRows;
      const stop = () => {
        e.preventDefault();
        e.stopPropagation();
      };
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (!list.length) return;
        stop();
        setHashCursor({
          token: current.token,
          index:
            (current.hashIndex +
              (e.key === "ArrowDown" ? 1 : -1) +
              list.length) %
            list.length,
        });
      } else if (e.key === "Enter" || e.key === "Tab") {
        if (e.shiftKey) return;
        if (list[current.hashIndex]) {
          stop();
          chooseRef.current(list[current.hashIndex].id);
        }
      } else if (e.key === "Escape") {
        stop();
        if (current.token)
          passed.current = {
            start: current.token.start,
            term: current.token.term,
          };
        setToken(undefined);
      }
    };
    const close = () => {
      window.setTimeout(() => {
        if (document.activeElement !== textarea) setToken(undefined);
      }, 160);
    };
    textarea.addEventListener("input", look);
    textarea.addEventListener("keyup", look);
    textarea.addEventListener("click", look);
    textarea.addEventListener("select", look);
    textarea.addEventListener("focus", look);
    textarea.addEventListener("blur", close);
    textarea.addEventListener("keydown", keys, true);
    look();
    return () => {
      textarea.removeEventListener("input", look);
      textarea.removeEventListener("keyup", look);
      textarea.removeEventListener("click", look);
      textarea.removeEventListener("select", look);
      textarea.removeEventListener("focus", look);
      textarea.removeEventListener("blur", close);
      textarea.removeEventListener("keydown", keys, true);
    };
  }, [draft, onChoose, one]);
  // React's draft change also refreshes the token. Complete a whole name
  // and space in that commit, before the next character can go to the
  // departed workspace's field or turn the choice back into plain text.
  // biome-ignore lint/correctness/useExhaustiveDependencies: follows the draft text and the visible workspaces.
  useLayoutEffect(() => {
    const el = state.current.textarea;
    if (!el) return;
    if (document.activeElement !== el) {
      setToken(undefined);
      return;
    }
    const caret = el.selectionStart;
    const done = completedWorkspaceToken(text, caret, state.current.visible);
    if (done) {
      if (
        passed.current &&
        done.token.start === passed.current.start &&
        done.token.term.startsWith(passed.current.term)
      ) {
        setToken(undefined);
        return;
      }
      const chosen = withoutWorkspaceToken(text, done.token);
      if (done.id !== state.current.workspaceId) {
        onChoose(done.id, chosen.text);
        return;
      }
      draft.change(chosen.text);
      requestAnimationFrame(() => {
        el.focus({ preventScroll: true });
        el.setSelectionRange(chosen.caret, chosen.caret);
      });
      return;
    }
    const next = workspaceTokenAt(text, caret);
    if (!next) {
      setToken(undefined);
      return;
    }
    if (passed.current) {
      if (
        next.start === passed.current.start &&
        next.term.startsWith(passed.current.term)
      ) {
        setToken(undefined);
        return;
      }
      passed.current = undefined;
    }
    setToken((old) =>
      old?.start === next.start &&
      old?.end === next.end &&
      old?.term === next.term
        ? old
        : next,
    );
  }, [text]);

  const dialogKind = dialog?.kind;
  const addingPlace = dialogKind === "edit" && !!dialog?.adding;
  useEffect(() => {
    if (!dialogKind) return;
    const id = requestAnimationFrame(() => {
      if (dialogKind === "edit" && !addingPlace) {
        panel.current
          ?.querySelector<HTMLElement>('[data-testid="ncp-done"]')
          ?.focus();
        return;
      }
      panel.current
        ?.querySelector<HTMLElement>("input, button:not(:disabled)")
        ?.focus();
    });
    return () => cancelAnimationFrame(id);
  }, [dialogKind, addingPlace]);

  const moreTrigger = useRef<HTMLButtonElement>(null);
  const freshMoreTrigger = useRef<HTMLButtonElement>(null);
  const openedMoreFrom = useRef<"all" | "new">("all");
  const openMore = (from: "all" | "new") => {
    openedMoreFrom.current = from;
    setDialog({ kind: "more" });
  };
  const closeMore = () => {
    setDialog(undefined);
    requestAnimationFrame(() => {
      const trigger =
        openedMoreFrom.current === "new" ? freshMoreTrigger.current : undefined;
      (trigger ?? moreTrigger.current)?.focus({ preventScroll: true });
    });
  };
  const keysDialog = (e: KeyboardEvent<HTMLElement>) => {
    e.stopPropagation();
    if (e.key === "Escape" && !isImeKey(e)) {
      e.preventDefault();
      if (dialogKind === "more") closeMore();
      else setDialog(undefined);
    } else {
      CycleFocus({ event: e });
    }
  };

  const iconOf = (id: string, size: "s" | "m" | "l" = "m") =>
    icons?.get(id) ? (
      <WorkspaceIcon icon={icons.get(id) as WorkspaceIconModel} size={size} />
    ) : (
      <Icon name="folder" />
    );
  const nameOf = (id: string) => byId.get(id)?.name ?? id;
  const awayLabel = (id: string) =>
    byId.get(id)?.gone === "trash"
      ? t.trash
      : byId.get(id)?.gone === "missing"
        ? t.missing
        : t.hidden;

  /* ---------- Edit list ---------- */
  const list = localList.length ? localList : editList(choices, visible);
  const listHasRoom = list.length < 5;
  const drag = useOrder(
    list.length,
    (from, to) => {
      const next = moveQuickItem(list, from, to);
      void changeList(
        next,
        to === 0
          ? t.defaultChanged(nameOf(next[0]))
          : t.moved(nameOf(list[from]), to + 1, next.length),
      );
    },
    (i) => t.drag(nameOf(list[i]), i + 1, list.length),
  );
  const addHeading = dialog?.kind === "edit" && dialog.adding;
  const addRows = placeRows({
    choices,
    visible,
    skip: list,
    query: "",
  });
  const addAll = [...addRows.quick, ...addRows.usual, ...addRows.other];

  return (
    <div
      ref={root}
      className="ncp-tools"
      data-identity={identity}
      data-pointer={pointer || undefined}
      onPointerMoveCapture={(e) => {
        if (e.pointerType === "mouse") setPointer(true);
      }}
      onKeyDownCapture={() => setPointer(false)}
      onFocusCapture={(e) => {
        if (e.target.matches(":focus-visible")) setPointer(false);
      }}
    >
      {resumed ? (
        <div className="ncp-line">
          <span>{t.resume}</span>
          <ControlButton
            size="inline"
            variant="quiet"
            data-testid="ncp-start-blank"
            onPress={() => {
              draft.change("");
              onStartBlank();
            }}
          >
            {t.startBlank}
          </ControlButton>
        </div>
      ) : null}
      {kept && onRestoreKept ? (
        <div className="ncp-line" data-testid="ncp-kept-draft">
          <span>{t.kept}</span>
          <ControlButton
            size="inline"
            variant="quiet"
            data-testid="ncp-restore-kept"
            onPress={() => {
              const currentText = draft.get();
              draft.change(kept);
              onRestoreKept(currentText);
            }}
          >
            {t.restoreKept}
          </ControlButton>
        </div>
      ) : null}
      {!one ? (
        <div
          ref={placeRef}
          className="ncp-place"
          data-testid="place"
          data-workspace={workspaceId}
        >
          <div className="ncp-heading">
            <p className="ncp-lead">{t.lead}</p>
            <div className="ncp-name" key={workspaceId}>
              <span className="ncp-name-icon" aria-hidden="true">
                {iconOf(workspaceId, "l")}
              </span>
              <span className="ncp-name-icon-short" aria-hidden="true">
                {iconOf(workspaceId, "s")}
              </span>
              <h2 title={current.name}>{current.name}</h2>
            </div>
          </div>
          <div className="ncp-why">
            {fromName ? (
              <>
                <p role="status">
                  {freshRank.has(workspaceId)
                    ? freshText.noConversations
                    : t.changed(fromName)}
                </p>
                {fromId ? (
                  <ControlButton
                    size="inline"
                    variant="quiet"
                    className="ncp-link"
                    data-testid="ncp-undo-place"
                    onPress={() => choosePlace(fromId)}
                  >
                    {t.undo}
                  </ControlButton>
                ) : null}
              </>
            ) : (
              <p role="status">
                {freshRank.has(workspaceId)
                  ? freshText.noConversations
                  : why === "here"
                    ? t.here
                    : why === "usual"
                      ? t.usual
                      : why === "home" && !(choices?.list && quick[0])
                        ? t.home
                        : ""}
              </p>
            )}
            <span className="ncp-key">{t.keys(keyHint)}</span>
          </div>
          {choices?.offer && visible.some((w) => w.id === choices.offer) ? (
            <div className="ncp-offer" data-testid="place-offer">
              <p>{t.offer(nameOf(choices.offer))}</p>
              <div className="ncp-offer-actions">
                <ControlButton
                  size="inline"
                  variant="quiet"
                  className="ncp-link"
                  data-testid="place-offer-add"
                  isDisabled={saving || !listHasRoom}
                  title={!listHasRoom ? t.full : undefined}
                  onPress={() => {
                    if (!choices?.offer) return;
                    void answerOffer(choices.offer, "add");
                  }}
                >
                  {t.add}
                </ControlButton>
                <ControlButton
                  size="inline"
                  variant="quiet"
                  className="ncp-link"
                  data-testid="place-offer-no"
                  isDisabled={saving}
                  aria-label={
                    choices.offer ? t.offerNo(nameOf(choices.offer)) : t.no
                  }
                  onPress={() => {
                    if (!choices?.offer) return;
                    void answerOffer(choices.offer, "no");
                  }}
                >
                  {t.no}
                </ControlButton>
              </div>
            </div>
          ) : null}
          {/* biome-ignore lint/a11y/useSemanticElements: a group of buttons, not a form fieldset. */}
          {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: arrow keys and digits move among the buttons. */}
          <div
            ref={fiveRef}
            className="ncp-five"
            role="group"
            aria-label={t.places}
            onKeyDown={(e) => {
              const allButtons = [
                ...e.currentTarget.querySelectorAll<HTMLElement>(".ncp-go"),
              ];
              const shown = allButtons.filter(
                (button) => getComputedStyle(button).display !== "none",
              );
              const at = shown.indexOf(document.activeElement as HTMLElement);
              if (e.key === "Escape") {
                (document.activeElement as HTMLElement)?.blur();
                return;
              }
              if (at < 0) return;
              const step = {
                ArrowRight: 1,
                ArrowDown: 1,
                ArrowLeft: -1,
                ArrowUp: -1,
              }[e.key];
              if (step) {
                e.preventDefault();
                shown[(at + step + shown.length) % shown.length]?.focus();
              } else if (!e.altKey && !e.ctrlKey && !e.metaKey) {
                if (/^[1-9]$/.test(e.key)) {
                  const index = Number(e.key) - 1;
                  const id = quick[index];
                  if (id && shown.includes(allButtons[index])) {
                    e.preventDefault();
                    choosePlace(id);
                  }
                }
              }
            }}
          >
            {quick.map((id, i) => (
              <ControlButton
                key={id}
                size="inline"
                variant="secondary"
                className="ncp-go"
                data-testid={`place-${id}`}
                title={nameOf(id)}
                data-new-workspace={freshRank.has(id) || undefined}
                aria-pressed={id === workspaceId}
                aria-label={
                  freshRank.has(id)
                    ? freshText.newPlace(nameOf(id))
                    : id === quick[0]
                      ? `${nameOf(id)}, ${t.defaultBadge}`
                      : nameOf(id)
                }
                onPress={() => {
                  if (id !== workspaceId) choosePlace(id);
                }}
              >
                <span className="ncp-mark" aria-hidden="true">
                  {iconOf(id, "s")}
                  <b>{i + 1}</b>
                </span>
                <span className="ncp-btn-name">{nameOf(id)}</span>
                {freshRank.has(id) ? (
                  <small className="ncp-new-badge">{freshText.badge}</small>
                ) : null}
              </ControlButton>
            ))}
            <ControlButton
              size="inline"
              variant="secondary"
              className="ncp-go ncp-more"
              ref={moreTrigger}
              data-testid="place-more"
              aria-haspopup="dialog"
              aria-expanded={
                dialogKind === "more" && openedMoreFrom.current === "all"
              }
              onPress={() => openMore("all")}
            >
              <span className="ncp-more-full">
                {rest.length ? t.more(rest.length) : t.moreNew}
              </span>
              <span className="ncp-more-short">
                {t.more(visible.filter((w) => w.id !== workspaceId).length)}
              </span>
            </ControlButton>
            {freshPlace ? (
              <div className="ncp-new-place">
                <ControlButton
                  size="inline"
                  variant="secondary"
                  className="ncp-go"
                  data-testid="new-place"
                  data-new-workspace
                  title={nameOf(freshPlace)}
                  aria-pressed={freshPlace === workspaceId}
                  aria-label={freshText.newPlace(nameOf(freshPlace))}
                  onPressChange={(pressed) =>
                    setPressedPlace(pressed ? freshPlace : undefined)
                  }
                  onPress={() => {
                    if (
                      freshPlace !== workspaceId &&
                      rest.some((w) => w.id === freshPlace)
                    ) {
                      choosePlace(freshPlace);
                    }
                  }}
                >
                  {iconOf(freshPlace, "s")}
                  <span className="ncp-btn-name">{nameOf(freshPlace)}</span>
                  <small className="ncp-new-badge">{freshText.badge}</small>
                </ControlButton>
                {freshRest.length > 1 ? (
                  <ControlButton
                    size="inline"
                    variant="secondary"
                    className="ncp-go ncp-more ncp-new-more"
                    ref={freshMoreTrigger}
                    data-testid="new-places-more"
                    aria-haspopup="dialog"
                    aria-expanded={
                      dialogKind === "more" && openedMoreFrom.current === "new"
                    }
                    onPress={() => openMore("new")}
                  >
                    {freshText.moreNew(freshRest.length - 1)}
                  </ControlButton>
                ) : null}
              </div>
            ) : null}
          </div>
          <div className="ncp-home">
            <p>
              {choices?.list && quick[0]
                ? t.defaultClosed(nameOf(quick[0]))
                : t.byUse}
            </p>
            {loading ? (
              <span role="status">{t.loading}</span>
            ) : (
              <ControlButton
                size="inline"
                variant="quiet"
                className="ncp-link"
                data-testid="place-edit"
                aria-haspopup="dialog"
                onPress={() => {
                  setDialog({ kind: "edit" });
                  setSaid("");
                }}
              >
                {t.edit}
              </ControlButton>
            )}
          </div>
          {error ? (
            <p className="ncp-error" data-testid="ncp-error" role="status">
              {t.saveFailed}
            </p>
          ) : null}
        </div>
      ) : null}

      {token && hashRows.length && !one ? (
        <div
          ref={hashList}
          className="ncp-hash"
          data-testid="hash-list"
          role="listbox"
          aria-label={t.rowsLabel}
          style={hashStyle(state.current.textarea)}
          onPointerDown={(e) => e.preventDefault()}
          onMouseDown={(e) => e.preventDefault()}
        >
          {hashRows.map((w, i) => (
            <button
              key={w.id}
              type="button"
              role="option"
              aria-selected={i === hashIndex}
              className="ncp-hash-row"
              data-current={w.id === workspaceId || undefined}
              data-on={i === hashIndex || undefined}
              tabIndex={-1}
              onPointerMove={(e) => {
                // Opening or scrolling the list can move rows under a
                // stationary cursor. Only pointer motion changes the target.
                if (e.pointerType === "mouse" && i !== hashIndex)
                  setHashCursor({ token, index: i });
              }}
              onClick={() => chooseToken(w.id)}
            >
              {iconOf(w.id)}
              <span className="ncp-hash-name">{w.name}</span>
              <small>
                {w.id === workspaceId
                  ? t.selectedNow
                  : t.lastUsed(choices?.usage[w.id]?.last_used_days)}
              </small>
            </button>
          ))}
          <p className="ncp-hash-tip">{t.hashTip(token.term)}</p>
        </div>
      ) : null}

      {dialog?.kind === "more" ? (
        <>
          <div
            className="ncp-veil"
            onPointerDown={(e) => {
              e.preventDefault();
              closeMore();
            }}
          />
          <dialog
            open
            ref={panel}
            className="ncp-dialog"
            style={dialogStyle}
            aria-label={t.places}
            onKeyDown={keysDialog}
          >
            <label className="ncp-find">
              <Icon name="search" />
              <input
                autoComplete="off"
                spellCheck={false}
                aria-label={t.searchLabel}
                placeholder={t.searchLabel}
                value={moreTerm}
                onChange={(e) =>
                  setDialog({ kind: "more", begin: e.target.value })
                }
              />
            </label>
            <div className="ncp-rows" role="listbox" aria-label={t.rowsLabel}>
              {moreRows.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  role="option"
                  aria-selected={w.id === workspaceId}
                  className="ncp-row"
                  onClick={() => {
                    if (w.id === workspaceId) closeMore();
                    else {
                      setDialog(undefined);
                      choosePlace(w.id);
                    }
                  }}
                >
                  {iconOf(w.id)}
                  <span>{w.name}</span>
                  <small
                    className={
                      freshRank.has(w.id) ? "ncp-new-badge" : undefined
                    }
                  >
                    {freshRank.has(w.id)
                      ? freshText.badge
                      : w.id === workspaceId
                        ? t.selectedNow
                        : w.hidden
                          ? t.hidden
                          : t.lastUsed(choices?.usage[w.id]?.last_used_days)}
                  </small>
                </button>
              ))}
              {moreTerm && !moreRows.length ? (
                <p className="ncp-none">{t.notFound}</p>
              ) : null}
            </div>
            <ControlButton
              size="row"
              variant="secondary"
              className="ncp-close"
              onPress={closeMore}
            >
              {t.close}
            </ControlButton>
          </dialog>
        </>
      ) : null}

      {dialog?.kind === "edit" ? (
        <>
          <div
            className="ncp-veil"
            onPointerDown={(e) => {
              e.preventDefault();
              setDialog(undefined);
            }}
          />
          {addHeading ? (
            <dialog
              open
              ref={panel}
              className="ncp-dialog ncp-add"
              style={dialogStyle}
              aria-labelledby="ncp-add-title"
              onKeyDown={keysDialog}
            >
              <h2 id="ncp-add-title">{t.addHeading}</h2>
              <div className="ncp-rows" role="listbox" aria-label={t.rowsLabel}>
                {addAll.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    role="option"
                    aria-selected={false}
                    className="ncp-row"
                    onClick={() => {
                      const next = addQuickItem(list, w.id);
                      setDialog({ kind: "edit" });
                      void changeList(next, t.added(nameOf(w.id)));
                    }}
                  >
                    {iconOf(w.id)}
                    <span>{w.name}</span>
                  </button>
                ))}
              </div>
              <ControlButton
                size="row"
                variant="secondary"
                onPress={() => setDialog({ kind: "edit" })}
              >
                {t.close}
              </ControlButton>
            </dialog>
          ) : (
            <dialog
              open
              ref={panel}
              className="ncp-dialog ncp-edit"
              style={dialogStyle}
              aria-labelledby="ncp-edit-title"
              onKeyDown={keysDialog}
            >
              <header className="ncp-edit-head">
                <div>
                  <h2 id="ncp-edit-title">{t.editTitle}</h2>
                  <p>{choices?.list ? t.editIntroOwn : t.editIntroUse}</p>
                </div>
                <ControlButton
                  size="row"
                  variant="primary"
                  data-testid="ncp-done"
                  onPress={() => setDialog(undefined)}
                >
                  {t.done}
                </ControlButton>
              </header>
              <ul
                ref={drag.box}
                className="ncp-edit-rows"
                aria-label={t.editTitle}
              >
                {list.map((id, i) => (
                  <li key={id} className="ncp-edit-item">
                    {list.length > 5 && i === 5 ? (
                      <p className="ncp-group">{t.noRoom}</p>
                    ) : null}
                    <div
                      className="ncp-edit-row"
                      data-away={
                        byId.get(id)?.hidden || byId.get(id)?.gone
                          ? true
                          : undefined
                      }
                      style={drag.style(i)}
                    >
                      {drag.handle(i)}
                      {iconOf(id)}
                      <span className="ncp-edit-name">{nameOf(id)}</span>
                      <small>
                        {byId.get(id)?.gone || byId.get(id)?.hidden
                          ? awayLabel(id)
                          : t.lastUsed(choices?.usage[id]?.last_used_days)}
                      </small>
                      {i === 0 ? (
                        <b className="ncp-badge">{t.defaultBadge}</b>
                      ) : byId.get(id)?.gone || byId.get(id)?.hidden ? (
                        <span />
                      ) : (
                        <ControlButton
                          size="inline"
                          variant="quiet"
                          data-testid={`place-default-${id}`}
                          onPress={() =>
                            void changeList(
                              makeDefaultQuickItem(list, id),
                              t.defaultChanged(nameOf(id)),
                            )
                          }
                        >
                          {t.makeDefault}
                        </ControlButton>
                      )}
                      <ControlButton
                        size="inline"
                        variant="quiet"
                        presentation="icon"
                        data-testid={`place-remove-${id}`}
                        aria-label={t.removeNamed(nameOf(id))}
                        title={t.removeNamed(nameOf(id))}
                        isDisabled={list.length <= 1 || saving}
                        onPress={() =>
                          void changeList(
                            removeQuickItem(list, id),
                            t.removed(nameOf(id)),
                          )
                        }
                      >
                        <Icon name="cross" />
                      </ControlButton>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="ncp-said" role="status">
                {said ? <p>{said}</p> : null}
                {before ? (
                  <ControlButton
                    size="inline"
                    variant="quiet"
                    data-testid="ncp-undo-list"
                    onPress={() => {
                      const prior = before.list;
                      setBefore(undefined);
                      if (prior) {
                        void changeList(prior, t.undone);
                      } else {
                        void resetList();
                      }
                    }}
                  >
                    {t.undo}
                  </ControlButton>
                ) : null}
              </div>
              <footer className="ncp-edit-foot">
                <ControlButton
                  size="inline"
                  variant="secondary"
                  className="ncp-edit-btn"
                  data-testid="place-add"
                  isDisabled={!listHasRoom || saving}
                  title={!listHasRoom ? t.full : undefined}
                  onPress={() => setDialog({ kind: "edit", adding: true })}
                >
                  <Icon name="plus" />
                  {t.addNamed}
                </ControlButton>
                <ControlButton
                  size="inline"
                  variant="secondary"
                  className="ncp-edit-btn"
                  data-testid="place-restore"
                  isDisabled={!choices?.list || saving}
                  onPress={() => void resetList()}
                >
                  {t.restoreUsed}
                </ControlButton>
              </footer>
            </dialog>
          )}
        </>
      ) : null}
    </div>
  );
}

function hashStyle(anchor: HTMLTextAreaElement | undefined) {
  if (!anchor || typeof window === "undefined") return undefined;
  const rect = anchor.getBoundingClientRect();
  const phone = window.matchMedia?.("(max-width: 800px)")?.matches ?? false;
  if (phone)
    return {
      left: 8,
      right: 8,
      bottom: Math.max(8, window.innerHeight - rect.top + 6),
      maxHeight: 320,
    };
  const width = Math.min(460, Math.max(260, rect.width));
  return {
    left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)),
    width,
    bottom: Math.max(8, window.innerHeight - rect.top + 6),
    maxHeight: Math.min(360, Math.max(160, rect.top - 16)),
  };
}

```
