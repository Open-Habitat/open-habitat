# app/placeNavigation.ts

Generated from web/src/app/placeNavigation.ts; do not edit.

```tsx
import {
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  type Location,
  UNSAFE_DataRouterContext,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router";

export const isPlace = (path: string) =>
  path === "/shares" ||
  path === "/schedules" ||
  path === "/server" ||
  path === "/resources";

/** The return location is navigation state, not a second selected conversation. */
export function placeBackground(
  location: Pick<Location, "pathname"> & Partial<Pick<Location, "state">>,
): Location | undefined {
  const background = location.state?.placeBackground as Location | undefined;
  return isPlace(location.pathname) &&
    typeof background?.pathname === "string" &&
    (background.pathname.startsWith("/workspaces") ||
      background.pathname.startsWith("/agents/"))
    ? background
    : undefined;
}

/** Measure the place, not the window: the rail can give room back at the same viewport width. */
export function useCompactPlace(splitWidth: number, initiallyCompact = false) {
  const page = useRef<HTMLElement>(null);
  const [compact, setCompact] = useState(initiallyCompact);
  useLayoutEffect(() => {
    const element = page.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const measure = () => setCompact(element.clientWidth < splitWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [splitWidth]);
  return [page, compact] as const;
}

export function usePlaceSearchParams() {
  const [params, update] = useSearchParams();
  const { state } = useLocation();
  const set = (next: Parameters<typeof update>[0], { replace = true } = {}) =>
    update(next, { replace, state });
  return [params, set] as const;
}

export function usePlaceNavigation(
  backdrop?: (route: Location) => Location | undefined,
  home?: string,
) {
  const fallback = home ?? "/";
  const route = useLocation();
  const rendered = backdrop?.(route) ?? route;
  const router = useContext(UNSAFE_DataRouterContext)?.router;
  const navigate = useNavigate();
  return (href: string) => {
    // A transition can commit in the router before the rail rerenders. Read
    // the whole committed entry (including its state) when the action runs.
    const active = router?.state.location ?? route;
    const location = backdrop?.(active) ?? active;
    // Don't reverse the click's intent while the control still shows the
    // previous route: a stale open must not close, or a stale close reopen.
    const closing = location.pathname === href;
    if (closing !== (rendered.pathname === href)) return;
    if (closing) {
      const background = placeBackground(location);
      // Resolve the return explicitly: Settings or a linked detail may have
      // added history entries since this place opened. Back could reopen them.
      void navigate(background ?? fallback, {
        replace: true,
        // The restored entry is a replacement, not the original context
        // entry whose close control could safely go Back.
        state: background?.state?.contextFrom
          ? { ...background.state, contextFrom: false }
          : background?.state,
      });
    } else if (isPlace(location.pathname)) {
      // The places share one history entry: Back closes the whole visit.
      void navigate(href, { replace: true, state: location.state });
    } else {
      void navigate(href, { state: { placeBackground: location } });
    }
  };
}

export function usePlaceEscape(enabled: boolean, home?: string) {
  const location = useLocation();
  const open = usePlaceNavigation(undefined, home);
  const previous = useRef(location);
  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = location;
    if (!enabled || before.pathname === location.pathname) return;
    if (isPlace(location.pathname)) {
      // The place may still be loading. Focus its stable container, not a
      // heading that might only appear after the host replies.
      document
        .querySelector<HTMLElement>(".ah-place-layer")
        ?.focus({ preventScroll: true });
    } else if (isPlace(before.pathname)) {
      const background = placeBackground(before);
      const fallback = home ?? "/";
      if (location.pathname !== (background?.pathname ?? fallback)) return;
      document
        .querySelector<HTMLElement>(
          `[data-testid="rail-${before.pathname.slice(1)}"]`,
        )
        ?.focus({ preventScroll: true });
    }
  }, [enabled, location, home]);
  useEffect(() => {
    if (!enabled || !isPlace(location.pathname)) return;
    const onKey = (event: KeyboardEvent) => {
      if (
        event.code !== "Escape" ||
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      )
        return;
      // Inner dialogs, menus and editors own Escape before the place does.
      if (
        document.querySelector(
          '[role="dialog"]:not([inert] *), [role="menu"], [role="listbox"]',
        )
      )
        return;
      if (
        event.target instanceof Element &&
        event.target.closest(
          'input, textarea, [contenteditable="true"], .cm-editor, .ah-terminal-surface, iframe',
        )
      )
        return;
      event.preventDefault();
      open(location.pathname);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [enabled, location.pathname, open]);
}

```
