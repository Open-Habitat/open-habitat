import type { ReactNode } from "react";
import { Button, Link, RouterProvider } from "react-aria-components";
import { PLACE_ICONS } from "../../../../web/src/components/AdaptiveRail";
import { Icon } from "../../../../web/src/components/Icon";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { QuickTooltip } from "../../../../web/src/components/QuickTooltip";
import type { PlaceId } from "./data";

// The strip Kevyt and the plus, as in 2026-12-26-ilman-etusivua-1.

/** The browser's picture from round 1: a window, not a pointer. */
const WindowIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4.5" width="18" height="15" rx="2.5" /><path d="M3 9.5h18M6.2 7h.01M9 7h.01" />
  </svg>
);
/** Työtilat: two folders. The product draws a workspace as a folder; one
 * folder alone would read as files, and a pile as Tuotokset. */
const SpacesIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2.5 11a1.6 1.6 0 0 1 1.6-1.6h3.1l1.7 1.8h6a1.6 1.6 0 0 1 1.6 1.6v5.6a1.6 1.6 0 0 1-1.6 1.6H4.1a1.6 1.6 0 0 1-1.6-1.6z" />
    <path d="M7.5 6.2a1.6 1.6 0 0 1 1.6-1.6h3.1l1.7 1.8h6a1.6 1.6 0 0 1 1.6 1.6v5.6a1.6 1.6 0 0 1-1.6 1.6" />
  </svg>
);
export const Picture = ({ id }: { id: PlaceId }) => (id === "browser" ? <WindowIcon /> : id === "spaces" ? <SpacesIcon /> : <Icon name={id === "search" ? "search" : PLACE_ICONS[id]} />);

export function Spot({ id, name, said, href, current, pressed, onPress, picture, quiet }: { id: string; name?: string; said: string; href?: string; current?: boolean; pressed?: boolean; onPress: () => void; picture: ReactNode; quiet?: boolean }) {
  const body = <><span className="pl-pic">{picture}</span>{name ? <span className="pl-name">{name}</span> : null}</>;
  const common = { className: "pl-place", "data-testid": `place-${id}`, "aria-label": said, "data-quiet": quiet || undefined };
  const el = href ? <Link {...common} href={href} aria-current={current ? "page" : undefined}>{body}</Link> : <Button {...common} data-on={pressed || undefined} aria-pressed={pressed} onPress={onPress}>{body}</Button>;
  return <RouterProvider navigate={onPress}>{said !== name ? <QuickTooltip label={said}>{el}</QuickTooltip> : el}</RouterProvider>;
}

/** Tab goes through the strip as before; the arrows are a shortcut in it. */
export function arrows(e: React.KeyboardEvent<HTMLElement>) {
  const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  if ((!step && e.key !== "Home" && e.key !== "End") || e.altKey) return;
  const all = [...e.currentTarget.querySelectorAll<HTMLElement>(".pl-place")];
  const at = all.indexOf(document.activeElement as HTMLElement);
  if (at < 0) return;
  e.preventDefault();
  all[e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : (at + step! + all.length) % all.length]?.focus();
}

export const Plus = ({ id, look, here, onPress }: { id: string; look: "wide" | "square"; here: boolean; onPress: () => void }) => (
  <ControlButton id={id} data-testid={id} size="row" variant="primary" presentation={look === "square" ? "icon" : undefined} className="hb-plus" data-look={look} data-here={here || undefined} aria-current={here ? "page" : undefined} aria-label="Uusi keskustelu" title="Uusi keskustelu · Alt+N" onPress={onPress}>
    <Icon name="plus" />{look === "wide" ? <><span>Uusi keskustelu</span><kbd aria-hidden="true">Alt+N</kbd></> : null}
  </ControlButton>
);
