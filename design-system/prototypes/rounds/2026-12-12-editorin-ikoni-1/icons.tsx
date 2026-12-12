import type { ReactNode, SVGProps } from "react";
import { Icon } from "../../../../web/src/components/Icon";

// Candidate editor icons on the family's 24-unit grid: 1.8 stroke, round caps
// and joins, no fill (a filled area only for an open state). Original
// drawings, not any editor's logo.

export type DirId = "now" | "caret" | "rows" | "side" | "nib" | "braces";

const paths: Record<Exclude<DirId, "now">, (on: boolean) => ReactNode> = {
  // Text lines and a text caret; no outline at all.
  caret: () => (
    <>
      <path d="M3.5 8h6.5M3.5 12h4.5M3.5 16h6.5" />
      <path d="M16.5 4v16M14 4h5M14 20h5" />
    </>
  ),
  // The current window frame with a gutter and lines instead of brackets.
  rows: () => (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M9 4v16M12.5 9h5M12.5 12.5h3M12.5 16h5" />
      <path d="M6 9h.01M6 12.5h.01M6 16h.01" strokeWidth="2.4" />
    </>
  ),
  // A window split in two; the editor's half fills in when it is open.
  side: (on) => (
    <>
      {on ? <path d="M14 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5z" fill="currentColor" fillOpacity=".28" /> : null}
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M14 4v16M6.5 9h4M6.5 12.5h4" />
    </>
  ),
  // A fountain-pen nib.
  nib: () => (
    <>
      <path d="M12 22 6 10l3-7h6l3 7z" />
      <path d="M12 22v-9" />
      <circle cx="12" cy="10.5" r="1.4" />
    </>
  ),
  braces: () => (
    <>
      <path d="M9 4c-2.4 0-3 1-3 3v2c0 1.5-.8 3-2 3 1.2 0 2 1.5 2 3v2c0 2 .6 3 3 3" />
      <path d="M15 4c2.4 0 3 1 3 3v2c0 1.5.8 3 2 3-1.2 0-2 1.5-2 3v2c0 2-.6 3-3 3" />
    </>
  ),
};

export function Glyph({
  id,
  size = 18,
  on = false,
  ...rest
}: { id: DirId; size?: number; on?: boolean } & Omit<SVGProps<SVGSVGElement>, "children">) {
  if (id === "now") return <Icon name="editor" width={size} height={size} {...rest} />;
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...rest}
    >
      {paths[id](on)}
    </svg>
  );
}
