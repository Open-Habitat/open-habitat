import "./ModelGlyph.css";
import type { CSSProperties, ReactNode } from "react";
import type { ModelChoice } from "./ModelPicker";
import {
  type GlyphSides,
  modelGlyphProvider,
  modelGlyphSides,
} from "./modelPresentation";
import { ProviderMark } from "./ProviderMark";

export const thinkingLevels = [
  "off",
  "minimal",
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
] as const;

const levelIndex = (level?: string) =>
  Math.max(0, thinkingLevels.indexOf(level as (typeof thinkingLevels)[number]));

// The frame's inner edge stays put and its weight grows outward, so the
// picture never shrinks as thinking rises. Off is a hairline in muted ink,
// not a faint track, because the frame also carries the tier.
const weightBig = [0.8, 1.3, 1.8, 2.3, 2.8, 3.3, 3.9];
const weightSmall = [1.2, 1.8, 2.4, 3.0, 3.6, 4.2, 4.8];
const inradius: Record<number, number> = {
  0: 9.4,
  3: 6.2,
  4: 8.2,
  5: 8.8,
  6: 9.2,
};

type Pt = readonly [number, number];
const points = (n: number, radius: number, cx: number, cy: number): Pt[] => {
  // Point up, except the square, which sits flat.
  const start = n === 4 ? -45 : -90;
  return Array.from({ length: n }, (_, i) => {
    const a = ((start + (360 / n) * i) * Math.PI) / 180;
    return [cx + radius * Math.cos(a), cy + radius * Math.sin(a)] as const;
  });
};
const pointList = (list: readonly Pt[]) =>
  list.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");

/** A regular polygon of `sides` with the given inradius, vertically centred
 * on `cy0`; also where its centre is, which is where the picture goes. */
function shape(sides: number, inr: number, cy0: number) {
  const cx = 16;
  if (!sides) return { circle: true as const, r: inr, cx, cy: cy0 };
  const outer = inr / Math.cos(Math.PI / sides);
  const ys = points(sides, outer, 0, 0).map(([, y]) => y);
  const cy = cy0 - (Math.min(...ys) + Math.max(...ys)) / 2;
  return {
    circle: false as const,
    points: pointList(points(sides, outer, cx, cy)),
    cx,
    cy,
  };
}

function Frame({
  sides,
  level,
  small,
}: {
  sides: GlyphSides;
  level: number;
  small: boolean;
}) {
  const w = (small ? weightSmall : weightBig)[level];
  const s = shape(sides, inradius[sides] + w / 2, 16 + (sides === 3 ? 0.4 : 0));
  const common = {
    className: level ? "mg-think" : "mg-off",
    fill: "none",
    strokeWidth: w,
    strokeLinejoin: "round" as const,
  };
  return s.circle ? (
    <circle cx={s.cx} cy={s.cy} r={s.r} {...common} />
  ) : (
    <polygon points={s.points} {...common} />
  );
}

export type ModelGlyphProps = {
  /** The model as `provider/id` or a bare id; undefined draws the unknown one. */
  model?: string;
  /** The catalog, for the provider of a bare id. */
  models?: readonly ModelChoice[];
  thinking?: string;
  /** Pixels; under 21 the glyph draws its small, heavier form. */
  size?: number;
  /** One colour (the text's), for a filled button. */
  mono?: boolean;
  className?: string;
};

/** Rinnalla: a full-size mark, clear space, then the smaller Kehys frame.
 * Decorative: the control says the name and thinking level in words. */
export function ModelGlyph({
  model,
  models,
  thinking,
  size = 16,
  mono,
  className,
}: ModelGlyphProps) {
  const provider = modelGlyphProvider(model, models);
  const sides = modelGlyphSides(model);
  const small = size < 21;
  const attributes = {
    className: `mg${className ? ` ${className}` : ""}`,
    "data-provider": provider,
    "data-sides": sides,
    "data-mono": mono || undefined,
  };
  const frame = (
    <Frame sides={sides} level={levelIndex(thinking)} small={small} />
  );
  if (provider !== "unknown") {
    return (
      <span
        {...attributes}
        aria-hidden="true"
        className={`${attributes.className} mg-beside`}
        style={{ "--mg-size": `${size}px` } as CSSProperties}
      >
        <ProviderMark provider={provider} mono={mono} />
        <svg className="mg-frame" viewBox="0 0 32 32" aria-hidden="true">
          {frame}
        </svg>
      </span>
    );
  }
  // Without a mark, keep the original dashed picture inside its frame.
  const inner = shape(sides, inradius[sides], 16 + (sides === 3 ? 0.4 : 0));
  // The picture fills the frame's incircle; the triangle's is the smallest.
  const half = (sides === 3 ? 5.2 : inradius[sides] * 0.78) + (small ? 0.3 : 0);
  const k = half / 12;
  // Picture strokes stay near 1.7 px at 48 px and 1.5 px at 16 px.
  const sw = ((small ? 3.0 : 1.9) * (32 / size) * (small ? 0.5 : 0.62)) / k;
  return (
    <svg
      {...attributes}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
    >
      {frame}
      <g
        transform={`translate(${(inner.cx - 12 * k).toFixed(2)} ${(inner.cy - 12 * k).toFixed(2)}) scale(${k.toFixed(4)})`}
      >
        <circle
          className="mg-off"
          fill="none"
          cx={12}
          cy={12}
          r={8.5}
          strokeWidth={sw}
          strokeLinecap="round"
          strokeDasharray={`${sw * 1.6} ${sw * 1.4}`}
        />
      </g>
    </svg>
  );
}

/** The thinking level alone, as the frame's weight on a square: for the
 * level control's segments. */
export function ThinkingMark({
  level,
  size = 16,
}: {
  level: string;
  size?: number;
}): ReactNode {
  return (
    <svg
      className="mg mg-level"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
    >
      <Frame sides={4} level={levelIndex(level)} small={size < 21} />
    </svg>
  );
}
