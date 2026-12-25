# components/ViewPanel.tsx

Generated from web/src/components/ViewPanel.tsx; do not edit.

```tsx
import "./ViewPanel.css";
import "./Editor.css";
import {
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  type Ref,
  type RefCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { liveText } from "../i18n";
import { viewPanelText } from "../text/viewPanel";
import { isDarkTheme } from "../theme";
import { ControlButton } from "./ControlElements";
import { HabitatMark } from "./HabitatMark";
import { Icon } from "./Icon";
import { isImeKey } from "./ime";
import { type OfferKind, OfferMark } from "./OfferCard";
import { useKeepReadingPlace } from "./useKeepReadingPlace";

const txt = liveText(viewPanelText);

export const panelComposer = () =>
  document.querySelector<HTMLElement>(
    ".ah-view-conversation .ah-composer textarea, .ah-view-conversation textarea",
  );

/** A view's content: a sandboxed frame on the view's own host, scripts but
 * nothing else. The panel and the own tab both show a view this way, so the
 * top-level page is always the app's: a browser that blocks third-party
 * cookies keys that on the top-level site, and the view's sandboxed document
 * as the top-level page would make every request it sends a third-party one,
 * so its own stylesheets and scripts would not load. */
type ViewFrameProps = { src: string; title: string; onReopen: () => void };

export function ViewFrame(props: ViewFrameProps) {
  return <RecoverableViewFrame key={props.src} {...props} />;
}

/** The view starts in the theme Habitat is showing. The frame inherits the
 * root's `color-scheme` (theme.ts), which the browser carries into the
 * view's `prefers-color-scheme` where it supports that for frames, and live.
 * `#ah-theme=light|dark` is the same fact for a view, or a browser, that does
 * not: a fragment is never sent to the view host, survives its redirects, and
 * tells the view only light or dark. It is fixed when the frame opens, since
 * the hand-off URL is single-use. */
function themedViewURL(src: string): string {
  const url = new URL(src, window.location.href);
  url.hash = `ah-theme=${isDarkTheme() ? "dark" : "light"}`;
  return url.href;
}

/** Whether a window is the view's own or framed somewhere inside it. */
function within(source: MessageEventSource | null, view: Window): boolean {
  // A frame removed since it wrote has no parent, and no source either.
  let at = source as Window | null;
  while (at && at !== view) at = at.parent === at ? null : at.parent;
  return at === view;
}

function RecoverableViewFrame({
  src: handoff,
  title,
  onReopen,
}: ViewFrameProps) {
  const [src] = useState(() => themedViewURL(handoff));
  const frame = useRef<HTMLIFrameElement>(null);
  // A missing answer means the view's document was replaced, normally because
  // it navigated somewhere the app's frame-src refuses.
  const [left, setLeft] = useState(false);
  // The view's policy refused a frame somewhere in it. The view stays, since
  // the person's own work may be in it.
  const [partMissing, setPartMissing] = useState(false);
  const check = useRef<{ challenge: string; timer?: number } | undefined>(
    undefined,
  );
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      const view = frame.current?.contentWindow;
      if (!view || event.origin !== "null") return;
      if (event.data?.type === "oh-view-frame-blocked") {
        if (within(event.source, view)) setPartMissing(true);
        return;
      }
      if (
        event.source === view &&
        check.current &&
        event.data?.type === "oh-view-status" &&
        event.data.challenge === check.current.challenge
      )
        window.clearTimeout(check.current.timer);
    };
    window.addEventListener("message", receive);
    return () => {
      window.removeEventListener("message", receive);
      window.clearTimeout(check.current?.timer);
    };
  }, []);
  const loaded = () => {
    window.clearTimeout(check.current?.timer);
    const challenge = crypto.randomUUID();
    check.current = {
      challenge,
      timer: window.setTimeout(() => setLeft(true), 3000),
    };
    // An opaque document needs '*'; the payload carries no authority or data.
    // A fresh challenge rejects queued replies from the previous document.
    frame.current?.contentWindow?.postMessage(
      { type: "oh-view-check", challenge },
      "*",
    );
  };
  return left ? (
    <div
      className="ah-view-frame-status"
      data-testid="view-blocked"
      role="status"
    >
      <p>{txt.navigationBlocked}</p>
      <ControlButton
        data-testid="reopen-view"
        size="row"
        onPress={onReopen}
        autoFocus
      >
        {txt.reopen}
      </ControlButton>
    </div>
  ) : (
    <>
      {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: load observes document replacement, not user interaction. */}
      <iframe
        ref={frame}
        onLoad={loaded}
        data-testid="view-frame"
        src={src}
        title={txt.frame(title)}
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
        allow=""
      />
      {partMissing ? (
        <p
          className="ah-view-frame-note"
          data-testid="view-part-blocked"
          role="status"
        >
          {txt.partBlocked}
        </p>
      ) : null}
    </>
  );
}

/** The panel's own controls, as in the editor's header (EditorHeader): they
 * stay reachable even while the conversation is hidden. The item's own icons
 * (publish, own tab, download) are the same row its card carries. */
export function ViewHeader({
  kind = "view",
  mark,
  title,
  facts,
  expanded,
  titleRef,
  onToggleExpanded,
  actions,
  closeLabel = txt.close,
  onClose,
}: {
  kind?: OfferKind;
  mark?: ReactNode;
  title: string;
  /** Kind, size and who sees it, under the title. */
  facts?: ReactNode;
  expanded: boolean;
  titleRef?: Ref<HTMLHeadingElement>;
  onToggleExpanded: () => void;
  actions?: ReactNode;
  closeLabel?: string;
  onClose: () => void;
}) {
  return (
    <header
      className="ah-editor-header ah-offer-pane-head"
      data-testid="view-header"
    >
      {mark ?? <OfferMark kind={kind} size="s" />}
      <span className="ah-offer-pane-title">
        <h2 ref={titleRef} tabIndex={-1} className="ah-view-title">
          {title}
        </h2>
        {facts ? <span className="ah-offer-facts">{facts}</span> : null}
      </span>
      <span className="ah-editor-controls">
        {actions}
        <ControlButton
          data-testid="expand-view"
          size="row"
          variant="quiet"
          aria-label={expanded ? txt.restoreSplit : txt.expand}
          title={expanded ? txt.restoreSplitHint : txt.expand}
          aria-pressed={expanded}
          onPress={onToggleExpanded}
        >
          <Icon name={expanded ? "forward" : "back"} />
        </ControlButton>
        <ControlButton
          data-testid="close-view"
          size="row"
          variant="quiet"
          aria-label={closeLabel}
          title={closeLabel}
          onPress={onClose}
        >
          <Icon name="cross" />
        </ControlButton>
      </span>
    </header>
  );
}

/** The right-hand panel. The content runs in a frame on its own origin with
 * scripts but without same-origin rights; nothing here reads or reaches it. */
export function ViewPanel({
  title,
  facts,
  src,
  failed,
  onReopen,
  expanded,
  titleRef,
  onToggleExpanded,
  actions,
  versions,
  onClose,
}: {
  title: string;
  facts?: ReactNode;
  /** The shared output's versions, above the content. */
  versions?: ReactNode;
  /** The one-time URL on the view's host; absent while it is being minted. */
  src?: string;
  failed?: boolean;
  onReopen: () => void;
  expanded: boolean;
  titleRef?: Ref<HTMLHeadingElement>;
  onToggleExpanded: () => void;
  actions?: ReactNode;
  onClose: () => void;
}) {
  const keyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape" && !isImeKey(event) && !event.defaultPrevented) {
      event.preventDefault();
      onClose();
    }
  };
  return (
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: Escape from the panel's own controls closes it, as in the editor.
    <section
      className="ah-view-pane"
      aria-label={txt.panel(title)}
      data-testid="view-panel"
      onKeyDown={keyDown}
    >
      <ViewHeader
        title={title}
        facts={facts}
        expanded={expanded}
        titleRef={titleRef}
        onToggleExpanded={onToggleExpanded}
        actions={actions}
        onClose={onClose}
      />
      {versions}
      <div className="ah-view-frame">
        {src && !failed ? (
          <ViewFrame key={src} src={src} title={title} onReopen={onReopen} />
        ) : (
          <p className="ah-view-frame-status" role="status">
            {failed ? txt.failed : txt.opening}
          </p>
        )}
      </div>
    </section>
  );
}

/** The conversation on the left, the view panel on the right behind a divider
 * the person can drag or move with the arrows. Expanding hides the
 * conversation behind a strip; on a phone the panel covers the conversation.
 * The conversation stays mounted, so opening a view never reloads it. */
export function ViewSplit({
  open,
  expanded,
  width,
  min,
  max,
  panel,
  residentBar,
  editorHost,
  editorActive,
  editorActivity,
  children,
  onMeasure,
  measureWhenClosed,
  onResize,
  onReset,
  onShowConversation,
}: {
  open: boolean;
  expanded: boolean;
  /** The panel's width in pixels. */
  width: number;
  min: number;
  max: number;
  panel: ReactNode;
  residentBar?: ReactNode;
  editorHost?: RefCallback<HTMLElement>;
  editorActive?: boolean;
  editorActivity?: { working: boolean; unread: boolean; label: string };
  children: ReactNode;
  /** The room the split has, in pixels: the window less the rail, which is
   * what the panel and the conversation share. */
  onMeasure?: (total: number) => void;
  measureWhenClosed?: boolean;
  onResize: (width: number, commit: boolean) => void;
  onReset: () => void;
  onShowConversation: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const conversation = useRef<HTMLDivElement>(null);
  useKeepReadingPlace(conversation);
  const drag = useRef<{ x: number; width: number; next?: number } | null>(null);
  useEffect(() => {
    const element = root.current;
    const parent = element?.parentElement;
    if (
      !element ||
      !parent ||
      !onMeasure ||
      typeof ResizeObserver === "undefined"
    )
      return;
    // The closed split uses display: contents. Its parent still reports the
    // available width, so a foreground page can reveal the split on resize.
    const observer = new ResizeObserver((entries) => {
      const width =
        element.clientWidth ||
        entries.find((entry) => entry.target === parent)?.contentRect.width;
      if (width) onMeasure(width);
    });
    observer.observe(element);
    if (measureWhenClosed) observer.observe(parent);
    return () => observer.disconnect();
  }, [measureWhenClosed, onMeasure]);
  const pointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, width };
    root.current?.classList.add("ah-view-dragging");
  };
  const pointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    // The panel is on the right: dragging left widens it.
    if (start) {
      start.next = start.width - (event.clientX - start.x);
      onResize(start.next, false);
    }
  };
  const pointerUp = () => {
    if (drag.current?.next !== undefined) onResize(drag.current.next, true);
    drag.current = null;
    root.current?.classList.remove("ah-view-dragging");
  };
  const keyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 96 : 32;
    let next: number | undefined;
    if (event.key === "ArrowLeft") next = width + step;
    else if (event.key === "ArrowRight") next = width - step;
    else if (event.key === "Home") next = max;
    else if (event.key === "End") next = min;
    else return;
    event.preventDefault();
    onResize(next, true);
  };
  return (
    <div
      ref={root}
      className={`ah-view-split${open ? " ah-view-open" : ""}${open && expanded ? " ah-view-expanded" : ""}`}
      style={{ "--ah-view-width": `${width}px` } as React.CSSProperties}
    >
      <div
        ref={conversation}
        className="ah-view-conversation"
        inert={open && expanded}
      >
        <div className="ah-view-page">{children}</div>
      </div>
      {open && expanded ? (
        <button
          data-testid="view-show-conversation"
          type="button"
          className="ah-editor-strip"
          aria-label={
            editorActivity
              ? txt.showConversationState(
                  editorActivity.unread ? txt.newReply : editorActivity.label,
                )
              : txt.showConversation
          }
          title={txt.showConversationHint}
          onClick={onShowConversation}
        >
          {editorActivity && (
            <HabitatMark
              state={
                editorActivity.unread
                  ? "waiting"
                  : editorActivity.working
                    ? "working"
                    : "idle"
              }
              size={14}
            />
          )}
          <span className="ah-editor-strip-label">{txt.conversation}</span>
        </button>
      ) : null}
      {open && !expanded ? (
        // biome-ignore lint/a11y/useSemanticElements: A focusable, adjustable window splitter has no native element; this is the ARIA separator pattern.
        <div
          data-testid="resize-view"
          className="ah-view-divider"
          role="separator"
          aria-orientation="vertical"
          aria-label={txt.width}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={width}
          aria-valuetext={txt.pixels(width)}
          tabIndex={0}
          title={txt.dragHint}
          onPointerDown={pointerDown}
          onPointerMove={pointerMove}
          onPointerUp={pointerUp}
          onPointerCancel={pointerUp}
          onDoubleClick={onReset}
          onKeyDown={keyDown}
        />
      ) : null}
      <div className="ah-view-slot" hidden={!open}>
        {residentBar}
        <section
          ref={editorHost}
          className="ah-editor-pane"
          data-testid="editor-pane"
          aria-label={txt.editor}
          tabIndex={-1}
          hidden={!editorActive}
        />
        {!editorActive && panel}
      </div>
    </div>
  );
}

```
