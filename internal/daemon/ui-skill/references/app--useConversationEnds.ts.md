# app/useConversationEnds.ts

Generated from web/src/app/useConversationEnds.ts; do not edit.

```tsx
import {
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { conversationEndKey } from "../components/conversationEndKeys";
import { useExplainMode } from "../components/ExplainMode";
import { isImeKey } from "../components/ime";
import { isReadingIntro } from "./useReadingPosition";

export type ReadThrough = {
  undo: Promise<() => Promise<void>>;
  finish: (holdUnread?: boolean) => void;
};

type EndAction = { finish: ReadThrough["finish"]; timer?: number };
type ActionStatus =
  | "paging"
  | "oldest-unavailable"
  | "marking"
  | "undo"
  | "undoing"
  | "mark-failed"
  | "undo-failed";

const undoMs = 10000;
// Yield to paint and input between pages. One request may finish after Stop,
// but it never moves the reader or starts another request for this action.
const betweenPages = () =>
  new Promise<void>((done) => {
    requestAnimationFrame(() => window.setTimeout(done, 0));
  });

export function moveConversation(
  viewport: HTMLElement,
  top: number,
  animate: boolean,
) {
  viewport.scrollTo({
    top,
    behavior:
      animate &&
      Math.abs(viewport.scrollTop - top) <= viewport.clientHeight &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "smooth"
        : "instant",
  });
}

export function useConversationEnds({
  scope,
  feed,
  enabled,
  before,
  cut,
  loadOlder,
  atBeginning,
  atEnd,
  restorePlace,
  markRead,
}: {
  scope: string | undefined;
  feed: RefObject<HTMLElement | null>;
  enabled: boolean;
  before: string | undefined;
  cut?: boolean;
  loadOlder: (before: string) => Promise<string | undefined>;
  atBeginning: (viewport: HTMLElement) => void;
  atEnd: (viewport: HTMLElement, animate: boolean) => void;
  restorePlace?: (viewport: HTMLElement) => () => void;
  markRead?: () => ReadThrough | undefined;
}) {
  const explain = useExplainMode().on;
  const [readStatus, setReadStatus] =
    useState<Exclude<ActionStatus, "paging" | "oldest-unavailable">>();
  const [pageStatus, setPageStatus] = useState<
    "paging" | "oldest-unavailable"
  >();
  const status =
    pageStatus === "paging" ? pageStatus : (readStatus ?? pageStatus);
  const paging = useRef<object | undefined>(undefined);
  const [beginning, setBeginning] = useState<{
    token: object;
    viewport: HTMLElement;
    before?: string;
    failed: boolean;
  }>();
  const action = useRef<EndAction | undefined>(undefined);
  const undoAction = useRef<(() => void) | undefined>(undefined);
  const focusUndo = useRef(false);
  const current = useRef({
    enabled,
    before,
    cut,
    loadOlder,
    atBeginning,
    atEnd,
    restorePlace,
    markRead,
    explain,
  });
  current.current = {
    enabled,
    before,
    cut,
    loadOlder,
    atBeginning,
    atEnd,
    restorePlace,
    markRead,
    explain,
  };
  useLayoutEffect(() => {
    if (
      status !== "undo" ||
      !focusUndo.current ||
      document.activeElement !== feed.current
    )
      return;
    feed.current
      ?.closest(".ah-conversation-frame")
      ?.querySelector<HTMLElement>('[data-testid="undo-read-through"]')
      ?.focus({ preventScroll: true });
  }, [status, feed]);
  // The request can finish before React commits the prepended rows. Align
  // the first row only after the new left edge is mounted, or the pre-page
  // row would become the anchor and keep the real beginning off screen.
  useLayoutEffect(() => {
    if (!beginning || beginning.token !== paging.current) return;
    const viewport = feed.current;
    if (!enabled || viewport !== beginning.viewport) {
      paging.current = undefined;
      setBeginning(undefined);
      setPageStatus(undefined);
      return;
    }
    if (!beginning.failed && before !== beginning.before) return;
    paging.current = undefined;
    current.current.atBeginning(viewport);
    if (
      document.activeElement?.matches('[data-testid="stop-finding-beginning"]')
    )
      viewport.focus({ preventScroll: true });
    setBeginning(undefined);
    setPageStatus(beginning.failed ? "oldest-unavailable" : undefined);
  }, [before, beginning, enabled, feed]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: Invalidate async continuations at the route boundary before paint.
  useLayoutEffect(() => {
    setReadStatus(undefined);
    setPageStatus(undefined);
    setBeginning(undefined);
    return () => {
      paging.current = undefined;
      undoAction.current = undefined;
      const previous = action.current;
      action.current = undefined;
      window.clearTimeout(previous?.timer);
      previous?.finish();
    };
  }, [scope]);

  const cancel = () => {
    if (!paging.current) return;
    paging.current = undefined;
    if (
      document.activeElement?.matches('[data-testid="stop-finding-beginning"]')
    )
      feed.current?.focus({ preventScroll: true });
    setBeginning(undefined);
    setPageStatus(undefined);
  };
  const begin = async () => {
    const viewport = feed.current;
    if (!viewport || paging.current) return;
    const token = {};
    paging.current = token;
    let cursor = current.current.before;
    let failed = !cursor && !!current.current.cut;
    if (cursor) {
      if (document.activeElement?.matches('[data-testid="undo-read-through"]'))
        viewport.focus({ preventScroll: true });
      setPageStatus("paging");
    }
    const visited = new Set<string>();
    try {
      while (cursor && paging.current === token) {
        if (visited.has(cursor)) {
          failed = true;
          break;
        }
        visited.add(cursor);
        cursor = await current.current.loadOlder(cursor);
        if (cursor && paging.current === token) await betweenPages();
        if (
          paging.current === token &&
          (!current.current.enabled || feed.current !== viewport)
        ) {
          cancel();
          return;
        }
      }
    } catch {
      failed = true;
    }
    if (paging.current !== token) return;
    setBeginning({ token, viewport, before: cursor, failed });
  };
  const end = (focus?: "transcript" | "undo") => {
    const viewport = feed.current;
    const latest = current.current;
    if (!viewport || !latest.enabled || isReadingIntro(viewport)) return;
    cancel();
    setPageStatus(undefined);
    if (action.current) {
      latest.atEnd(viewport, false);
      return;
    }
    setReadStatus(undefined);
    const mark = latest.explain ? undefined : latest.markRead?.();
    const restore = mark && latest.restorePlace?.(viewport);
    focusUndo.current = focus === "undo";
    latest.atEnd(viewport, !mark);
    if (focus) viewport.focus({ preventScroll: true });
    if (!mark) return;
    setReadStatus("marking");
    const active: EndAction = { finish: mark.finish };
    action.current = active;
    const finish = (
      next?: "mark-failed" | "undo-failed",
      holdUnread?: boolean,
    ) => {
      if (action.current !== active) return;
      window.clearTimeout(active.timer);
      if (document.activeElement?.matches('[data-testid="undo-read-through"]'))
        viewport.focus({ preventScroll: true });
      action.current = undefined;
      undoAction.current = undefined;
      active.finish(holdUnread);
      setReadStatus(next);
    };
    void mark.undo.then(
      (undo) => {
        if (action.current !== active) return;
        setReadStatus("undo");
        undoAction.current = () => {
          window.clearTimeout(active.timer);
          undoAction.current = undefined;
          if (
            document.activeElement?.matches('[data-testid="undo-read-through"]')
          )
            viewport.focus({ preventScroll: true });
          setReadStatus("undoing");
          void undo().then(
            () => {
              if (action.current !== active) return;
              restore?.();
              finish(undefined, true);
            },
            () => finish("undo-failed", true),
          );
        };
        active.timer = window.setTimeout(() => finish(), undoMs);
      },
      () => finish("mark-failed", true),
    );
  };
  const commands = useRef({ begin, end, cancel });
  commands.current = { begin, end, cancel };
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      const viewport = feed.current;
      if (
        !current.current.enabled ||
        !viewport?.getClientRects().length ||
        viewport.hasAttribute("data-positioning-history") ||
        isReadingIntro(viewport)
      )
        return;
      if (event.defaultPrevented || isImeKey(event)) return;
      const direction = conversationEndKey(event);
      const cancelling = event.key === "Escape" && !!paging.current;
      if (!direction && !cancelling) return;
      const overlay =
        'dialog[open], [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';
      const target = event.target;
      if (
        !(target instanceof HTMLElement) ||
        target.closest(
          `${overlay}, .ah-terminal-surface, .sb-viewer, .ah-editor-pane, .cm-editor, iframe, [inert]`,
        ) ||
        [...document.querySelectorAll(overlay)].some(
          (node) =>
            !node.closest('[inert], [hidden], [aria-hidden="true"]') &&
            node.getClientRects().length,
        )
      )
        return;
      if (cancelling) {
        if (
          target.closest(
            'input, textarea, select, [role="textbox"], [contenteditable="true"]',
          ) &&
          !target.matches('[data-testid="message-input"]')
        )
          return;
        event.preventDefault();
        commands.current.cancel();
        return;
      }
      if (
        target.closest('input, textarea, select, [role="textbox"]') ||
        target.isContentEditable
      ) {
        if (
          !(target instanceof HTMLTextAreaElement) ||
          !target.matches('[data-testid="message-input"]') ||
          target.selectionStart !== target.selectionEnd ||
          target.selectionStart !==
            (direction === "start" ? 0 : target.value.length)
        )
          return;
      }
      event.preventDefault();
      if (event.repeat) return;
      if (direction === "start") void commands.current.begin();
      else commands.current.end();
    };
    document.addEventListener("keydown", keydown);
    return () => document.removeEventListener("keydown", keydown);
  }, [feed]);
  const replacesJump =
    status === "paging" ||
    status === "marking" ||
    status === "undo" ||
    status === "undoing";
  return {
    status,
    replacesJump,
    readPending: readStatus === "marking" || readStatus === "undoing",
    cancel,
    end: () => end("undo"),
    // The existing latest/reply pill also puts the reader back in the
    // transcript so Space and the other reading keys keep working there.
    endFromLatest: () => end("transcript"),
    undo: () => undoAction.current?.(),
  };
}

```
