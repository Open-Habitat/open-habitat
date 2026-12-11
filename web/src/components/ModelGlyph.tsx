import "./ModelGlyph.css";
import type { ReactNode } from "react";
import type { ModelChoice } from "./ModelPicker";
import {
  type GlyphProvider,
  type GlyphSides,
  modelGlyphProvider,
  modelGlyphSides,
} from "./modelPresentation";

/** A model in three layers (design round "Kehys"): the provider's own
 * picture, the model's tier as a polygon frame round it (hexagon for the
 * provider's most capable family down to a triangle; a circle where the
 * product ranks no tiers), and the thinking level as the frame's weight.
 * The pictures are original glyphs, not any provider's logo. Colours come
 * from tokens through `--mg-*` in ModelGlyph.css, so the glyph follows the
 * theme and turns single-colour on a filled button (`mono`). */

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

function star(cx: number, cy: number, outer: number, inner: number) {
  return pointList(
    Array.from({ length: 10 }, (_, i) => {
      const r = i % 2 ? inner : outer;
      const a = ((-90 + 36 * i) * Math.PI) / 180;
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
    }),
  );
}

/** The provider's picture in a 24-unit box; `sw` is the stroke width in
 * that box's units. */
function Picture({ provider, sw }: { provider: GlyphProvider; sw: number }) {
  const line = {
    className: "mg-pic-line",
    fill: "none",
    strokeWidth: sw,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  switch (provider) {
    case "anthropic": {
      // An open book.
      const d =
        "M12 6.2C9 4.4 5.2 4.3 2 5.4V20.4c3.2-1.1 7-1 10 .8 3-1.8 6.8-1.9 10-.8V5.4c-3.2-1.1-7-1-10 .8Z";
      return (
        <g>
          <path className="mg-pic-soft" d={d} />
          <path {...line} d={`${d} M12 6.2V21.2`} />
        </g>
      );
    }
    case "openai":
      // A five-pointed star.
      return (
        <polygon
          className="mg-pic-fill"
          points={star(12, 12.9, 11.2, 4.7)}
          strokeWidth={sw * 0.5}
          strokeLinejoin="round"
        />
      );
    case "google":
      // Two interlocking circles, the twins.
      return (
        <g>
          <circle {...line} cx={8.4} cy={12} r={6.6} />
          <circle {...line} cx={15.6} cy={12} r={6.6} />
        </g>
      );
    case "deepseek":
      // Two waves.
      return (
        <g>
          <path
            {...line}
            d="M1.5 8.5c2.6-3.2 5.2-3.2 7.8 0s5.2 3.2 7.8 0 4.6-3 5.4-1.4"
          />
          <path
            {...line}
            d="M1.5 16.5c2.6-3.2 5.2-3.2 7.8 0s5.2 3.2 7.8 0 4.6-3 5.4-1.4"
          />
        </g>
      );
    default:
      // A model of no known provider: a dashed circle.
      return (
        <circle
          {...line}
          cx={12}
          cy={12}
          r={8.5}
          strokeDasharray={`${sw * 1.6} ${sw * 1.4}`}
        />
      );
  }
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

/** Decorative: the name and thinking level are always said in words by the
 * control that holds the glyph. */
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
  const inner = shape(sides, inradius[sides], 16 + (sides === 3 ? 0.4 : 0));
  // The picture fills the frame's incircle; the triangle's is the smallest.
  const half = (sides === 3 ? 5.2 : inradius[sides] * 0.78) + (small ? 0.3 : 0);
  const k = half / 12;
  // Picture strokes stay near 1.7 px at 48 px and 1.5 px at 16 px.
  const sw = ((small ? 3.0 : 1.9) * (32 / size) * (small ? 0.5 : 0.62)) / k;
  return (
    <svg
      className={`mg${className ? ` ${className}` : ""}`}
      data-provider={provider}
      data-sides={sides}
      data-mono={mono || undefined}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
    >
      <Frame sides={sides} level={levelIndex(thinking)} small={small} />
      <g
        transform={`translate(${(inner.cx - 12 * k).toFixed(2)} ${(inner.cy - 12 * k).toFixed(2)}) scale(${k.toFixed(4)})`}
      >
        <Picture provider={provider} sw={sw} />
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
