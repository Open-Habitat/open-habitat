# components/HeaderLayout.tsx

Generated from web/src/components/HeaderLayout.tsx; do not edit.

```tsx
import { type RefObject, useEffect, useLayoutEffect, useState } from "react";
import type { MarkState } from "./HabitatMark";
import { isImeKey } from "./ime";
import type { StatusKind } from "./Status";
import { StatusMark } from "./Status";

/** The column width below which Opas, Rinnakkain and Paneeli leave the
 * header for the ⋯ menu, as on a phone. A fixed width, not a measurement of the content, so the
 * same width always gives the same header: measuring the content is what
 * once left the title no room at all. */
export const NARROW_COLUMN = 520;
const WORDS_COLUMN = 760;

export type HeaderLayout = {
  /** The phone header: the title with its readout button under it. Unset
   * in a test DOM without layout, which lists every action in the menu. */
  phone: boolean;
  /** A desktop column too narrow for the panel buttons beside the title. */
  narrow: boolean;
  /** Room for the primary actions' names and the Git branch name. */
  words: boolean;
};

/** Which header the conversation draws: the phone's media query, and below
 * it the width of the column the header sits in (a panel opened beside the
 * conversation narrows it as much as a small window does). */
export function useHeaderLayout(
  header: RefObject<HTMLElement | null>,
  onCompactChange: (compact: boolean) => void,
): HeaderLayout {
  const [layout, setLayout] = useState<HeaderLayout>({
    phone: typeof window.matchMedia !== "function",
    narrow: false,
    words: false,
  });
  useLayoutEffect(() => {
    const element = header.current;
    if (
      !element ||
      typeof window.matchMedia !== "function" ||
      typeof ResizeObserver === "undefined"
    )
      return;
    const phone = window.matchMedia("(max-width: 800px)");
    let wasCompact: boolean | undefined;
    const read = () => {
      const width = element.clientWidth;
      const next = {
        phone: phone.matches,
        narrow: !phone.matches && width < NARROW_COLUMN,
        words: !phone.matches && width >= WORDS_COLUMN,
      };
      const compact = next.phone || next.narrow;
      if (wasCompact !== undefined && compact !== wasCompact)
        onCompactChange(compact);
      wasCompact = compact;
      setLayout((previous) =>
        previous.phone === next.phone &&
        previous.narrow === next.narrow &&
        previous.words === next.words
          ? previous
          : next,
      );
    };
    read();
    const resize = new ResizeObserver(read);
    resize.observe(element);
    phone.addEventListener("change", read);
    return () => {
      resize.disconnect();
      phone.removeEventListener("change", read);
    };
  }, [header, onCompactChange]);
  return layout;
}

/** The conversation's activity as a dot (no pill, no words in the row). The
 * state shows as text on hover, keyboard focus and a tap, and is always the
 * dot's accessible name. */
export function HeaderActivity({
  label,
  detail,
  mark,
  kind,
}: {
  label: string;
  /** The turn's phase and duration, "Ajattelee · 2 min 14 s". */
  detail?: string;
  mark: MarkState;
  kind: StatusKind;
}) {
  const [open, setOpen] = useState(false);
  const text = detail ? `${label} · ${detail}` : label;
  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (
        !(event.target instanceof Element) ||
        !event.target.closest(".ah-header-activity")
      )
        setOpen(false);
    };
    document.addEventListener("pointerdown", close, true);
    return () => document.removeEventListener("pointerdown", close, true);
  }, [open]);
  return (
    <button
      type="button"
      className="ah-header-activity"
      data-testid="header-activity"
      data-open={open || undefined}
      aria-label={text}
      onClick={() => setOpen(!open)}
      onBlur={() => setOpen(false)}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !isImeKey(event)) setOpen(false);
      }}
    >
      <StatusMark label={label} tone="info" kind={kind} mark={mark} />
      <span className="ah-header-tip" aria-hidden="true">
        {text}
      </span>
    </button>
  );
}

```
