import {
  createContext,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { textNow } from "../i18n";
import { conversationFrameText } from "../text/conversationFrame";
import { ConversationTimeFormats } from "./ConversationTimes";
import { conversationEndsAria } from "./conversationEndKeys";

const FloatingControls = createContext<HTMLElement | null>(null);
const ConversationPane = createContext<{
  boundaryElement?: HTMLElement;
  maxWidth?: number;
}>({});
const containerPadding = 12;

/** Header overlays collide with the conversation, not the adjacent panes. */
export function useConversationPane() {
  return { ...useContext(ConversationPane), containerPadding };
}

/** Viewport-height conversation composition. The caller owns history anchoring and focus. */
export function ConversationFrame({
  children,
  className,
  view,
  testId,
  terminalDock,
}: {
  children: ReactNode;
  className?: string;
  testId?: string;
  terminalDock?: "open" | "maximized";
  /** Which state of the conversation the frame shows (creation, loading,
   * opened); the frame itself stays through them. */
  view?: string;
}) {
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const [width, setWidth] = useState<number>();
  const [floating, setFloating] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (!root || typeof ResizeObserver === "undefined") return;
    let composer: Element | null = null;
    let dock: Element | null = null;
    let header: Element | null = null;
    const measure = () => {
      setWidth(root.clientWidth);
      for (const [name, element] of [
        ["--ah-frame-height", root],
        ["--ah-composer-height", composer],
        ["--ah-dock-height", dock],
        ["--ah-header-height", header],
      ] as const) {
        root.style.setProperty(
          name,
          `${element?.getBoundingClientRect().height ?? 0}px`,
        );
      }
    };
    const size = new ResizeObserver(measure);
    const attach = () => {
      const nextComposer = root.querySelector(
        ":scope > .ah-composer-stack, :scope > .ah-composer",
      );
      const nextDock = root.querySelector(":scope > .ah-terminal-dock");
      const nextHeader = root.querySelector(":scope > .ah-agent-header");
      if (
        composer === nextComposer &&
        dock === nextDock &&
        header === nextHeader
      )
        return;
      size.disconnect();
      size.observe(root);
      composer = nextComposer;
      dock = nextDock;
      header = nextHeader;
      if (composer) size.observe(composer);
      if (dock) size.observe(dock);
      if (header) size.observe(header);
      measure();
    };
    const changes = new MutationObserver(attach);
    changes.observe(root, { childList: true });
    attach();
    return () => {
      changes.disconnect();
      size.disconnect();
    };
  }, [root]);
  const pane = useMemo(
    () => ({
      boundaryElement: root ?? undefined,
      maxWidth: width === undefined ? undefined : width - 2 * containerPadding,
    }),
    [root, width],
  );
  return (
    <section
      className={`ah-conversation-frame ah-reading-view${className ? ` ${className}` : ""}`}
      data-view={view}
      data-testid={testId}
      data-terminal-dock={terminalDock}
      ref={setRoot}
    >
      <ConversationPane.Provider value={pane}>
        <FloatingControls.Provider value={floating}>
          {children}
        </FloatingControls.Provider>
      </ConversationPane.Provider>
      <div className="ah-floating-controls" ref={setFloating} />
    </section>
  );
}

/** Floating actions belong to the frame, not the scrolling timeline. */
export function ConversationFloatingAction({
  children,
}: {
  children: ReactNode;
}) {
  const target = useContext(FloatingControls);
  return target ? createPortal(children, target) : null;
}

/** The only scrolling region; the application may attach its history ref and onScroll. */
export function ConversationStream({
  children,
  streamRef,
  onScroll,
  label,
  onPointerDown,
  endKeys,
}: {
  children: ReactNode;
  label?: string;
  endKeys?: boolean;
  streamRef?: React.Ref<HTMLElement>;
  onScroll?: () => void;
  onPointerDown?: React.PointerEventHandler<HTMLElement>;
}) {
  return (
    <section
      data-testid="conversation-stream"
      className="ah-conversation-stream"
      tabIndex={-1}
      aria-label={label ?? textNow(conversationFrameText).conversation}
      aria-keyshortcuts={endKeys ? conversationEndsAria : undefined}
      ref={streamRef}
      onScroll={onScroll}
      onPointerDown={onPointerDown}
    >
      <ConversationTimeFormats>{children}</ConversationTimeFormats>
    </section>
  );
}
