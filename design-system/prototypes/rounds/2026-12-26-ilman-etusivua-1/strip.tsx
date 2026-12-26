import type { ReactNode } from "react";
import { Button, Link, RouterProvider } from "react-aria-components";
import { PLACE_ICONS } from "../../../../web/src/components/AdaptiveRail";
import { Icon } from "../../../../web/src/components/Icon";
import { QuickTooltip } from "../../../../web/src/components/QuickTooltip";

// The strip's parts from 2026-12-26-tyotilat-reunassa-4, without Etusivu.

export type PlaceId = "spaces" | "shares" | "schedules" | "browser" | "resources" | "search";
export const PLACES: { id: PlaceId; label: string; short: string; href?: string }[] = [
  { id: "spaces", label: "Työtilat", short: "Työtilat", href: "/spaces" },
  { id: "shares", label: "Tuotokset", short: "Tuotokset", href: "/shares" },
  { id: "schedules", label: "Ajastukset", short: "Ajastukset", href: "/schedules" },
  { id: "browser", label: "Palvelimen selain", short: "Selain" },
  { id: "resources", label: "Agentin käytössä", short: "Käytössä", href: "/resources" },
  { id: "search", label: "Haku", short: "Haku" },
];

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

export function Spot({ id, name, said, href, current, onPress, picture, quiet }: { id: string; name?: string; said: string; href?: string; current?: boolean; onPress: () => void; picture: ReactNode; quiet?: boolean }) {
  const body = <><span className="pl-pic">{picture}</span>{name ? <span className="pl-name">{name}</span> : null}</>;
  const common = { className: "pl-place", "data-testid": `place-${id}`, "aria-label": said, "data-quiet": quiet || undefined };
  const el = href ? <Link {...common} href={href} aria-current={current ? "page" : undefined}>{body}</Link> : <Button {...common} onPress={onPress}>{body}</Button>;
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

export const FIND_FROM = 12; // the product's own limit for its filter field

/** Enter takes the first hit, with Shift a new conversation in it; the arrows
 * walk the rows. */
export function listKeys(e: React.KeyboardEvent<HTMLElement>) {
  const rows = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-space]")];
  const at = rows.indexOf(document.activeElement as HTMLElement);
  const inField = (e.target as HTMLElement).tagName === "INPUT";
  if (e.key === "Enter" && (inField || (at >= 0 && e.shiftKey))) {
    const row = rows[Math.max(0, at)];
    if (!row) return;
    e.preventDefault();
    (e.shiftKey ? row.closest("li")!.querySelector<HTMLElement>("[data-start]")! : row).click();
  } else if (e.key === "ArrowDown" || (e.key === "ArrowUp" && at >= 0)) {
    e.preventDefault();
    const next = rows[at + (e.key === "ArrowDown" ? 1 : -1)];
    (next ?? (e.key === "ArrowUp" ? e.currentTarget.querySelector<HTMLElement>("input") : null))?.focus();
  }
}
export const Find = ({ term, setTerm, phone }: { term: string; setTerm: (t: string) => void; phone: boolean }) => (
  <div className="pl-find"><Icon name="search" /><input data-testid="space-find" type="text" autoFocus={!phone} autoComplete="off" aria-label="Etsi työtilaa" placeholder="Etsi työtilaa" value={term} onChange={(e) => setTerm(e.target.value)} />{term ? <button type="button" aria-label="Tyhjennä" onClick={() => setTerm("")}><Icon name="cross" /></button> : null}</div>
);
