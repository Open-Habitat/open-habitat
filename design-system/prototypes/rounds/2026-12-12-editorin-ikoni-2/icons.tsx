import { type ReactNode, type SVGProps, useId } from "react";
import { Icon } from "../../../../web/src/components/Icon";

// Candidate editor icons on the family's 24-unit grid: 1.8 stroke, round caps
// and joins. A nib is a solid shape with its slit and breather hole cut out
// (a mask), because an outlined nib turns to mush at 16 px. Original
// drawings, not any editor's logo.

export type DirId =
  | "now"
  | "r1"
  | "n1"
  | "n2"
  | "n3"
  | "n4"
  | "k1"
  | "k2"
  | "k3"
  | "c1"
  | "c2";

// A pen nib pointing down: flat top, shoulders, straight taper to the tip.
const NIB = "M9.3 2.8h5.4L17.8 9.2 12 21.8 6.2 9.2z";

// The nib filled, its slit and hole cut out. `tf` places it on the grid.
function SolidNib({ tf }: { tf?: string }) {
  const id = `nib${useId().replace(/\W/g, "")}`;
  return (
    <>
      <defs>
        <mask id={id} maskUnits="userSpaceOnUse" x="-4" y="-4" width="32" height="32">
          <rect x="-4" y="-4" width="32" height="32" fill="#fff" stroke="none" />
          <g transform={tf}>
            <path d="M12 23v-11.6" stroke="#000" strokeWidth="1.5" />
            <circle cx="12" cy="9.6" r="1.1" fill="#000" stroke="none" />
          </g>
        </mask>
      </defs>
      <g mask={`url(#${id})`}>
        <path transform={tf} fill="currentColor" strokeWidth="1.6" d={NIB} />
      </g>
    </>
  );
}

const paths: Record<Exclude<DirId, "now">, () => ReactNode> = {
  // Round 1's Kursori, kept as the reference every new drawing is judged by.
  r1: () => (
    <>
      <path d="M3.5 8h6.5M3.5 12h4.5M3.5 16h6.5" />
      <path d="M16.5 4v16M14 4h5M14 20h5" />
    </>
  ),
  // Nib, solid.
  n1: () => <SolidNib />,
  // Nib, outlined, with slit and hole.
  n2: () => (
    <>
      <path d={NIB} />
      <path d="M12 20.5v-9.3" />
      <circle cx="12" cy="9.6" r="1.1" />
    </>
  ),
  // Nib tilted as in a hand, a line of ink under its tip.
  n3: () => (
    <>
      <SolidNib tf="rotate(42 12 12) translate(1.6 -1.6) scale(.85)" />
      <path d="M3.5 21.2h8" />
    </>
  ),
  // Nib upright above a line of handwriting.
  n4: () => (
    <>
      <SolidNib tf="translate(2.4 -1.8) scale(.78)" />
      <path d="M3 20.5c1.6-1.8 2.8-1.8 4 0s2.6 1.8 4 0 2.8-1.8 4 0 2.6 1.8 4 0" strokeWidth="1.5" />
    </>
  ),
  // Caret in the middle of a line of text.
  k1: () => (
    <>
      <path d="M3 9h7M3 15h7" />
      <path d="M16 9h5M16 15h3" />
      <path d="M13 4v16M11 4h4M11 20h4" />
    </>
  ),
  // Full lines, caret at the end of the last, short one.
  k2: () => (
    <>
      <path d="M4 4.5h16M4 8.5h16M4 15.5h6" />
      <path d="M14 12v8M12.5 12h3M12.5 20h3" />
    </>
  ),
  // Selected text ending at the caret.
  k3: () => (
    <>
      <rect x="3" y="5.5" width="10" height="5" rx="1" fill="currentColor" fillOpacity=".3" stroke="none" />
      <path d="M15 4v8M13.5 4h3M13.5 12h3" />
      <path d="M3 16h14M3 20h8" />
    </>
  ),
  // Lines of text, a solid nib where the caret would be.
  c1: () => (
    <>
      <path d="M3 8h5M3 12h4M3 16h5" />
      <SolidNib tf="translate(6.4 1) scale(.82)" />
    </>
  ),
  // Lines of text, a tilted nib writing the last line.
  c2: () => (
    <>
      <path d="M3 5h9M3 10h6" />
      <SolidNib tf="rotate(42 12 12) translate(4.6 -.4) scale(.72)" />
      <path d="M3 21h9" />
    </>
  ),
};

export function Glyph({
  id,
  size = 18,
  ...rest
}: { id: DirId; size?: number } & Omit<SVGProps<SVGSVGElement>, "children">) {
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
      {paths[id]()}
    </svg>
  );
}
