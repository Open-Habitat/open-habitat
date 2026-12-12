import { type ReactNode, type SVGProps, useId } from "react";
import { Icon } from "../../../../web/src/components/Icon";

// Candidate editor icons on the family's 24-unit grid: 1.8 stroke, round caps
// and joins. Round 3: a fist holding a pen (the nib is recognised only with a
// hand), and more Kursori drawings. Solid shapes with slits cut out by a mask,
// because outlines turn to mush at 16 px. Original drawings, not any
// editor's logo or icon set.

export type DirId =
  | "now"
  | "r1"
  | "n3"
  | "h1"
  | "h2"
  | "h3"
  | "k4"
  | "k5"
  | "k6"
  | "k7"
  | "k8"
  | "k9";

const maskId = (raw: string) => `m${raw.replace(/\W/g, "")}`;

// A pen nib pointing down-left, tip at (tx, ty); the slit is cut out.
function Nib({ tx, ty }: { tx: number; ty: number }) {
  const id = maskId(useId());
  const k = 0.7071;
  const len = 5;
  const hw = 2.3;
  const bx = tx + len * k;
  const by = ty - len * k;
  const a = `${(bx + hw * k).toFixed(2)} ${(by + hw * k).toFixed(2)}`;
  const b = `${(bx - hw * k).toFixed(2)} ${(by - hw * k).toFixed(2)}`;
  const sx = tx + len * 0.72 * k;
  const sy = ty - len * 0.72 * k;
  return (
    <>
      <defs>
        <mask id={id} maskUnits="userSpaceOnUse" x="-6" y="-6" width="36" height="36">
          <rect x="-6" y="-6" width="36" height="36" fill="#fff" stroke="none" />
          <path d={`M${tx + 0.5} ${ty - 0.5}L${sx.toFixed(2)} ${sy.toFixed(2)}`} stroke="#000" strokeWidth=".7" strokeLinecap="butt" />
        </mask>
      </defs>
      <g mask={`url(#${id})`}>
        <path d={`M${tx} ${ty}L${a}L${b}z`} fill="currentColor" strokeWidth="1.2" />
      </g>
    </>
  );
}

const Barrel = ({ d }: { d: string }) => <path d={d} strokeWidth="2.6" strokeLinecap="butt" />;

// A fist seen from the front, four knuckles on top, drawn at (x, y) with scale s.
// The finger gaps are cut out.
function Fist({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  const id = maskId(useId());
  return (
    <>
      <defs>
        <mask id={id} maskUnits="userSpaceOnUse" x="-6" y="-6" width="36" height="36">
          <rect x="-6" y="-6" width="36" height="36" fill="#fff" stroke="none" />
          <path
            d={`M${x + 3 * s} ${y + s}v${3 * s}M${x + 6 * s} ${y + s}v${3 * s}M${x + 9 * s} ${y + s}v${3 * s}`}
            stroke="#000"
            strokeWidth=".9"
            strokeLinecap="butt"
          />
        </mask>
      </defs>
      <g mask={`url(#${id})`}>
        <path
          transform={`translate(${x} ${y}) scale(${s})`}
          fill="currentColor"
          strokeWidth="1"
          d="M0 5.5V.4a1.5 1.5 0 0 1 3 0 1.5 1.5 0 0 1 3 0 1.5 1.5 0 0 1 3 0 1.5 1.5 0 0 1 3 0v5.1c0 2.7-2.2 4.7-5.7 4.7S0 8.2 0 5.5z"
        />
      </g>
    </>
  );
}

const paths: Record<Exclude<DirId, "now">, () => ReactNode> = {
  // Round 1's Kursori, the reference every new drawing is judged by.
  r1: () => (
    <>
      <path d="M3.5 8h6.5M3.5 12h4.5M3.5 16h6.5" />
      <path d="M16.5 4v16M14 4h5M14 20h5" />
    </>
  ),
  // Round 2's recommendation: a tilted solid nib over a line of ink.
  n3: () => {
    const id = maskId(useId());
    const tf = "rotate(42 12 12) translate(1.6 -1.6) scale(.85)";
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
          <path transform={tf} fill="currentColor" strokeWidth="1.6" d="M9.3 2.8h5.4L17.8 9.2 12 21.8 6.2 9.2z" />
        </g>
        <path d="M3.5 21.2h8" />
      </>
    );
  },
  // Fist, solid, holding a pen with its nib at the lower left.
  h1: () => (
    <>
      <Nib tx={3} ty={21} />
      <Barrel d="M7.4 16.6L12.6 11.4" />
      <Fist x={9.5} y={8.2} />
    </>
  ),
  // The same, smaller fist, a line of ink under the tip.
  h2: () => (
    <>
      <Nib tx={3} ty={19} />
      <Barrel d="M7.4 14.6L13.4 8.6" />
      <Fist x={11.5} y={5.3} s={0.85} />
      <path d="M3 22.2h9" strokeWidth="1.5" />
    </>
  ),
  // Fist in outline, the family's line weight.
  h3: () => (
    <>
      <Nib tx={3} ty={21} />
      <Barrel d="M7.4 16.6L11.5 12.5" />
      <path
        strokeWidth="1.6"
        d="M9.5 14.2V9.2a1.5 1.5 0 0 1 3 0 1.5 1.5 0 0 1 3 0 1.5 1.5 0 0 1 3 0 1.5 1.5 0 0 1 3 0v5c0 2.7-2.2 4.7-5.7 4.7S9.5 16.9 9.5 14.2z"
      />
      <path strokeWidth="1.4" d="M12.5 9.7v2.6M15.5 9.7v2.6M18.5 9.7v2.6" />
    </>
  ),
  // I-beam alone, tall.
  k4: () => <path d="M12 4v16M8.5 4h7M8.5 20h7" />,
  // Text lines; an insertion caret under the end of a line.
  k5: () => (
    <>
      <path d="M3 6h14M3 11h18M3 16h9" />
      <path d="M13.5 21l2.5-3.5 2.5 3.5" />
    </>
  ),
  // Caret in a text box.
  k6: () => (
    <>
      <rect x="2.5" y="6.5" width="19" height="11" rx="2" />
      <path d="M6 12h4M14 9v6" />
    </>
  ),
  // Four lines of different lengths, a tall heavy cursor beside them.
  k7: () => (
    <>
      <path d="M3.5 6h6M3.5 10h8M3.5 14h5M3.5 18h7" />
      <path d="M17.5 3.5v17" strokeWidth="2.4" />
    </>
  ),
  // Three long lines, an I-beam in the middle one.
  k8: () => (
    <>
      <path d="M3 5.5h18M3 18.5h13M3 12h8" />
      <path d="M15 8.5v7M13.5 8.5h3M13.5 15.5h3" />
    </>
  ),
  // Three light lines, a solid block cursor.
  k9: () => (
    <>
      <path d="M3.5 8h7M3.5 12h5M3.5 16h7" strokeWidth="1.6" />
      <rect x="14.5" y="4.5" width="4" height="15" rx="1" fill="currentColor" strokeWidth="1" />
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
