# components/NewShellPlaces.tsx

Generated from web/src/components/NewShellPlaces.tsx; do not edit.

```tsx
import type { KeyboardEvent, ReactNode } from "react";
import { useText } from "../i18n";
import { newShellText } from "../text/newShell";
import { BrowserWaitPlaceButton } from "./BrowserWait";
import { LinkRow } from "./ControlElements";
import { Icon } from "./Icon";
import { QuickTooltip } from "./QuickTooltip";
import { useDismissRailDrawer } from "./railDrawer";
import "./NewShellPlaces.css";

/** One place in the new shell's edge strip, or a row in the phone drawer. */
export type NewShellPlace = {
  id: string;
  testId: string;
  label: string;
  shortLabel: string;
  icon: ReactNode;
  href?: string;
  onNavigate?: (href: string) => void;
  onOpen?: () => void;
  current?: boolean;
  /** A count beside the name (Outputs' new shares, Schedules' count). */
  count?: string;
  /** A state worth a mark (the person's browser). */
  state?: string;
  /** The browser's short state, shown at the end of a phone row. */
  stateText?: ReactNode;
  /** The browser's waiting text and the place name it begins with. */
  wait?: { flag: string; name: string; restored?: boolean };
  /** A warning worth a red dot, with its words in the accessible name. */
  alert?: string;
  said?: string;
};

/** The browser's picture from the chosen round: a window, not a pointer. */
export function BrowserWindowIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="4.5" width="18" height="15" rx="2.5" />
      <path d="M3 9.5h18M6.2 7h.01M9 7h.01" />
    </svg>
  );
}

/** Työtilat: two folders. The product draws a workspace as a folder; one
 * folder alone reads as files and a pile as Outputs. */
export function SpacesIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M2.5 11a1.6 1.6 0 0 1 1.6-1.6h3.1l1.7 1.8h6a1.6 1.6 0 0 1 1.6 1.6v5.6a1.6 1.6 0 0 1-1.6 1.6H4.1a1.6 1.6 0 0 1-1.6-1.6z" />
      <path d="M7.5 6.2a1.6 1.6 0 0 1 1.6-1.6h3.1l1.7 1.8h6a1.6 1.6 0 0 1 1.6 1.6v5.6a1.6 1.6 0 0 1-1.6 1.6" />
    </svg>
  );
}

const marked = (state?: string) => state === "agent" || state === "person";

/** Arrow keys move within the strip; Tab already walks it in order. */
function arrows(event: KeyboardEvent<HTMLElement>) {
  const step = ({ ArrowDown: 1, ArrowUp: -1 } as Record<string, number>)[
    event.key
  ];
  if (
    (!step && event.key !== "Home" && event.key !== "End") ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey
  )
    return;
  const all = [
    ...event.currentTarget.querySelectorAll<HTMLElement>(".ah-nsp-place"),
  ];
  const at = all.indexOf(document.activeElement as HTMLElement);
  if (at < 0) return;
  event.preventDefault();
  const next =
    event.key === "Home"
      ? all[0]
      : event.key === "End"
        ? all[all.length - 1]
        : all[(at + (step ?? 0) + all.length) % all.length];
  next?.focus();
}

export function NewShellPlaces({
  places,
  layout,
}: {
  places: readonly NewShellPlace[];
  /** strip: the desktop edge; flow: the collapsed rail; rows: the phone drawer. */
  layout: "strip" | "flow" | "rows";
}) {
  const t = useText(newShellText);
  const dismissDrawer = useDismissRailDrawer();
  const picture = (p: NewShellPlace) => (
    <span className="ah-nsp-pic">
      {p.icon}
      {p.count ? <span className="ah-nsp-count">{p.count}</span> : null}
      {marked(p.state) ? (
        <span className="ah-nsp-dot" data-state={p.state} />
      ) : null}
      {p.alert ? <span className="alarm-dot" aria-hidden="true" /> : null}
    </span>
  );
  const body = (p: NewShellPlace) =>
    layout === "rows" ? (
      <>
        {picture(p)}
        <span className="ah-nsp-name">{p.label}</span>
        {p.stateText !== undefined ? (
          <span className="ah-nsp-state">{p.stateText}</span>
        ) : null}
      </>
    ) : (
      <>
        {picture(p)}
        <span className="ah-nsp-name">
          {p.state === "ask" ? p.stateText : p.shortLabel}
        </span>
      </>
    );
  return (
    // biome-ignore lint/a11y/useSemanticElements: a group of links and buttons, not a form fieldset.
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: the strip's arrow keys move focus among its places.
    <div
      className={`ah-nsp ah-nsp-${layout}`}
      role="group"
      aria-label={t.places.group}
      onKeyDown={layout === "rows" ? undefined : arrows}
    >
      {places.map((p) => {
        const said = p.said ?? p.label;
        const className = "ah-nsp-place";
        if (p.href) {
          return (
            <LinkRow
              key={p.id}
              href={p.href}
              onNavigate={p.onNavigate}
              kind="home"
              current={p.current}
              className={className}
              data-testid={p.testId}
              aria-label={said}
              tooltip={layout === "rows" ? undefined : said}
            >
              {body(p)}
            </LinkRow>
          );
        }
        if (p.wait) {
          const waitButton = (
            <BrowserWaitPlaceButton
              key={p.id}
              place={{ ...p, wait: p.wait }}
              layout={layout}
              said={said}
              className={className}
              onClick={() => {
                dismissDrawer();
                p.onOpen?.();
              }}
            />
          );
          return layout === "rows" ? (
            waitButton
          ) : (
            <QuickTooltip key={p.id} label={said}>
              {waitButton}
            </QuickTooltip>
          );
        }
        const button = (
          <button
            key={p.id}
            type="button"
            className={className}
            data-testid={p.testId}
            aria-label={said}
            title={layout === "rows" ? undefined : said}
            data-state={p.state}
            onMouseDown={(event) => {
              // Search returns focus to the control it was opened from.
              // Keep a draft's caret as that origin for a primary mouse press.
              if (
                p.id === "search" &&
                event.button === 0 &&
                document.activeElement?.matches(".ah-composer textarea")
              )
                event.preventDefault();
            }}
            onClick={() => {
              // Search is a modal over the drawer and returns focus to this
              // button when it closes. Other panels need the drawer out of the way.
              if (p.id !== "search") dismissDrawer();
              p.onOpen?.();
            }}
          >
            {body(p)}
          </button>
        );
        return layout === "rows" ? (
          button
        ) : (
          <QuickTooltip key={p.id} label={said}>
            {button}
          </QuickTooltip>
        );
      })}
    </div>
  );
}

/** What a place's icon is in the strip: production icons where they exist. */
export function placeIcon(id: string): ReactNode {
  if (id === "spaces") return <SpacesIcon />;
  if (id === "browser") return <BrowserWindowIcon />;
  if (id === "server") return <Icon name="server" />;
  if (id === "search") return <Icon name="search" />;
  if (id === "shares") return <Icon name="outputs" />;
  if (id === "schedules") return <Icon name="clock" />;
  if (id === "resources") return <Icon name="access" />;
  if (id === "home") return <Icon name="home" />;
  return <Icon name="folder" />;
}

export { marked as placeMarked };

```
