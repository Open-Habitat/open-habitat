import type {ReactNode} from 'react';
import {type Level, levelIndex, type Model} from './text';

// Round 3: a model glyph in three layers.
//   1. Provider: its picture from round 2's direction Kuva (Anthropic the
//      open book, OpenAI the star, Google the twins, DeepSeek the waves),
//      always in the provider's colour. None is a provider's logo.
//   2. Tier: a polygon, triangle for the lightest model up to a hexagon for
//      the most capable (tier 3 → 3 sides, 0 → 6). A family the product
//      ranks no tiers for gets a circle: no corners to count.
//   3. Thinking: line graphics in neutral ink, off … max = 0 … 6.
// The variations differ only in how the layers sit together:
//   0 Kehys   polygon as a frame round the picture; thinking = frame weight.
//   1 Tausta  polygon as a tinted backdrop; thinking = concentric rings.
//   2 Merkki  picture alone, polygon as a corner badge; thinking = a count
//             of short lines.
// Every glyph is a 32-unit SVG coloured only through --mg-* custom
// properties (round.css), so it follows the theme and turns monochrome on
// the green button (`mono`). Under 21 px each variation draws its small form,
// named where it is drawn.

export type Sys = 0 | 1 | 2;
type P = {m: Model; level: Level; size: number; mono?: boolean; className?: string; dim?: boolean};

const SIDES = [6, 5, 4, 3];
export const sidesOf = (m: Model) => (m.tier === null ? 0 : SIDES[m.tier]);

const pts = (n: number, R: number, cx: number, cy: number) => {
  // Point up, except the square, which sits flat.
  const rot = n === 4 ? -45 : -90;
  return Array.from({length: n}, (_, i) => {
    const a = ((rot + (360 / n) * i) * Math.PI) / 180;
    return [cx + R * Math.cos(a), cy + R * Math.sin(a)] as const;
  });
};
const ptsStr = (p: readonly (readonly [number, number])[]) => p.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');

/** A regular polygon of `sides` with inradius `inr`, its incentre placed so
 * the shape is vertically centred on `cy0`. Returns the points and the
 * incentre (where the picture goes). 0 sides is a circle. */
function shape(sides: number, inr: number, cx = 16, cy0 = 16) {
  if (!sides) return {circle: true as const, r: inr, cx, cy: cy0};
  const R = inr / Math.cos(Math.PI / sides);
  const raw = pts(sides, R, 0, 0);
  const ys = raw.map(([, y]) => y);
  const cy = cy0 - (Math.min(...ys) + Math.max(...ys)) / 2;
  return {circle: false as const, points: ptsStr(pts(sides, R, cx, cy)), cx, cy};
}
function Shape({s, ...q}: {s: ReturnType<typeof shape>} & Record<string, unknown>) {
  return s.circle ? <circle cx={s.cx} cy={s.cy} r={s.r} {...q} /> : <polygon points={s.points} {...q} />;
}

// ---------- Layer 1: the provider's picture ----------

const star = (cx: number, cy: number, ro: number, ri: number) =>
  Array.from({length: 10}, (_, i) => {
    const r = i % 2 ? ri : ro;
    const a = ((-90 + 36 * i) * Math.PI) / 180;
    return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  }).join(' ');

/** The provider's picture in a 24-unit box centred on (12, 12). `sw` is the
 * stroke in screen-relative units (already divided by the scale). */
function Picture({m, sw}: {m: Model; sw: number}) {
  const line = {className: 'mg-pic-line', fill: 'none', strokeWidth: sw, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const};
  switch (m.fam) {
    case 'anthropic': {
      const d = 'M12 6.2C9 4.4 5.2 4.3 2 5.4V20.4c3.2-1.1 7-1 10 .8 3-1.8 6.8-1.9 10-.8V5.4c-3.2-1.1-7-1-10 .8Z';
      return <g><path className="mg-pic-soft" d={d} /><path {...line} d={`${d} M12 6.2V21.2`} /></g>;
    }
    case 'openai':
      return <polygon className="mg-pic-fill" points={star(12, 12.9, 11.2, 4.7)} strokeWidth={sw * 0.5} strokeLinejoin="round" />;
    case 'google':
      return <g><circle {...line} cx={8.4} cy={12} r={6.6} /><circle {...line} cx={15.6} cy={12} r={6.6} /></g>;
    case 'deepseek':
      return (
        <g>
          <path {...line} d="M1.5 8.5c2.6-3.2 5.2-3.2 7.8 0s5.2 3.2 7.8 0 4.6-3 5.4-1.4" />
          <path {...line} d="M1.5 16.5c2.6-3.2 5.2-3.2 7.8 0s5.2 3.2 7.8 0 4.6-3 5.4-1.4" />
        </g>
      );
    default:
      return <circle {...line} cx={12} cy={12} r={8.5} strokeDasharray={`${sw * 1.6} ${sw * 1.4}`} />;
  }
}
/** The picture placed with its centre at (cx, cy), `r` half its width. */
function Pic({m, cx, cy, r, px}: {m: Model; cx: number; cy: number; r: number; px: number}) {
  const k = r / 12;
  // Picture strokes stay near 1.7 screen px at 48 px and 1.5 px at 16 px.
  const sw = (px >= 21 ? 1.9 : 3.0) * (32 / px) * (px >= 21 ? 0.62 : 0.5) / k;
  return <g transform={`translate(${(cx - 12 * k).toFixed(2)} ${(cy - 12 * k).toFixed(2)}) scale(${k.toFixed(4)})`}><Picture m={m} sw={sw} /></g>;
}

function Svg({p, children}: {p: P; children: ReactNode}) {
  return (
    <svg className={`mg ${p.className ?? ''}`} data-fam={p.m.fam} data-mono={p.mono || undefined} data-small={p.size < 21 || undefined}
      data-dim={p.dim || undefined} width={p.size} height={p.size} viewBox="0 0 32 32" aria-hidden="true">
      {children}
    </svg>
  );
}

// ---------- 1 · Kehys: polygon frame, thinking = its weight ----------

// The frame's inner edge stays put and its weight grows outward, so the
// picture never shrinks; off is a hairline in muted ink, never the faint track colour, because
// the frame also carries the tier and must not vanish when thinking is off.
const W_BIG = [0.8, 1.3, 1.8, 2.3, 2.8, 3.3, 3.9];
const W_SMALL = [1.2, 1.8, 2.4, 3.0, 3.6, 4.2, 4.8];
const INR = {0: 9.4, 3: 6.2, 4: 8.2, 5: 8.8, 6: 9.2} as Record<number, number>;

export function Frame({sides, level, small}: {sides: number; level: number; small: boolean}) {
  const w = (small ? W_SMALL : W_BIG)[level];
  const s = shape(sides, INR[sides] + w / 2, 16, 16 + (sides === 3 ? 0.4 : 0));
  return <Shape s={s} className={level ? 'mg-think' : 'mg-off'} fill="none" strokeWidth={w} strokeLinejoin="round" />;
}
export function GlyphFrame(p: P) {
  const small = p.size < 21;
  const n = sidesOf(p.m);
  const lv = levelIndex(p.level);
  const inner = shape(n, INR[n], 16, 16 + (n === 3 ? 0.4 : 0));
  // The picture fills the frame's incircle; the triangle's is the smallest.
  const r = (n === 3 ? 5.2 : INR[n] * 0.78) + (small ? 0.3 : 0);
  return (
    <Svg p={p}>
      <Frame sides={n} level={lv} small={small} />
      <Pic m={p.m} cx={inner.cx} cy={inner.cy} r={r} px={p.size} />
    </Svg>
  );
}

// ---------- 2 · Tausta: tinted polygon backdrop, thinking = rings ----------

const B_INR = {0: 10.2, 3: 6.0, 4: 8.4, 5: 9.0, 6: 9.4} as Record<number, number>;
/** Concentric rings outside the backdrop, one per level. Under 21 px six
 * rings cannot part, so the small form is one ring whose weight grows. */
export function Rings({level, small}: {level: number; small: boolean}) {
  if (small) {
    return level ? <circle className="mg-think" cx={16} cy={16} r={14.4} fill="none" strokeWidth={W_SMALL[level] - 0.4} /> : null;
  }
  return (
    <g fill="none">
      {Array.from({length: level}, (_, i) => <circle key={i} className="mg-think" cx={16} cy={16} r={11.4 + i * 0.98} strokeWidth={0.56} />)}
    </g>
  );
}
export function GlyphBack(p: P) {
  const small = p.size < 21;
  const n = sidesOf(p.m);
  const lv = levelIndex(p.level);
  // The backdrop is inscribed in one circle for every tier, so the rings
  // round it are the same whatever the polygon.
  const s = shape(n, n ? B_INR[n] : 10.2, 16, n === 3 ? 17 : 16);
  return (
    <Svg p={p}>
      <Shape s={s} className="mg-back" strokeLinejoin="round" strokeWidth={small ? 1.6 : 1} />
      <Pic m={p.m} cx={16} cy={16} r={small ? 7.8 : 7.4} px={p.size} />
      <Rings level={lv} small={small} />
    </Svg>
  );
}

// ---------- 3 · Merkki: picture, corner badge, thinking = line count ----------

/** Short lines above the badge, one per level. Under 21 px six lines would
 * be one pixel apart, so the small form is three lines, each first short
 * and then long (six steps), as round 2's thought dots were half and whole. */
export function Lines({level, small, x = 25.2, base = 16.6}: {level: number; small: boolean; x?: number; base?: number}) {
  if (small) {
    return (
      <g>
        {[0, 1, 2].map((i) => {
          const step = level - 2 * i;
          if (step <= 0) return null;
          const y = base - 1 - i * 4.8;
          return <line key={i} className="mg-think" x1={step === 1 ? x + 3.2 : x - 0.6} x2={31} y1={y} y2={y} strokeWidth={2.4} strokeLinecap="round" />;
        })}
      </g>
    );
  }
  return (
    <g>
      {Array.from({length: level}, (_, i) => {
        const y = base - i * 2.6;
        return <line key={i} className="mg-think" x1={x} x2={31} y1={y} y2={y} strokeWidth={1.25} strokeLinecap="round" />;
      })}
    </g>
  );
}
const BADGE = {0: 5.2, 3: 3.6, 4: 4.6, 5: 4.9, 6: 5.1} as Record<number, number>;
export function Badge({sides, small, cx = 25.2, cy = 25.2}: {sides: number; small: boolean; cx?: number; cy?: number}) {
  const inr = BADGE[sides] + (small ? 0.7 : 0);
  const s = shape(sides, inr, cx, cy);
  return (
    <g>
      <Shape s={s} className="mg-halo" fill="none" strokeWidth={small ? 4 : 3} strokeLinejoin="round" />
      <Shape s={s} className="mg-badge" strokeWidth={small ? 1.2 : 0.8} strokeLinejoin="round" />
    </g>
  );
}
export function GlyphBadge(p: P) {
  const small = p.size < 21;
  const n = sidesOf(p.m);
  return (
    <Svg p={p}>
      <Pic m={p.m} cx={12.4} cy={13.2} r={small ? 11 : 10.6} px={p.size} />
      <Lines level={levelIndex(p.level)} small={small} />
      <Badge sides={n} small={small} />
    </Svg>
  );
}

export const GLYPHS = [GlyphFrame, GlyphBack, GlyphBadge] as const;
export function Glyph({sys, ...p}: P & {sys: Sys}) {
  const G = GLYPHS[sys];
  return <G {...p} />;
}

/** One layer alone, for the layer key: the picture, the tier shape, or the
 * thinking lines, drawn as the variation draws them. */
export function Layer({sys, layer, m, level = 'off', size}: {sys: Sys; layer: 'pic' | 'tier' | 'think'; m: Model; level?: Level; size: number}) {
  const small = size < 21;
  const n = sidesOf(m);
  const lv = levelIndex(level);
  let body: ReactNode = null;
  if (layer === 'pic') body = <Pic m={m} cx={16} cy={16} r={10.6} px={size} />;
  else if (layer === 'tier') {
    if (sys === 0) body = <Shape s={shape(n, INR[n] + 1, 16, 16)} className="mg-think" fill="none" strokeWidth={small ? 2.4 : 1.8} strokeLinejoin="round" />;
    else if (sys === 1) body = <Shape s={shape(n, n ? B_INR[n] + 1.4 : 11.4, 16, n === 3 ? 17.2 : 16)} className="mg-back" strokeWidth={1} strokeLinejoin="round" />;
    else body = <Badge sides={n} small={small} cx={16} cy={16} />;
  } else if (sys === 0) body = <Frame sides={4} level={lv} small={small} />;
  else if (sys === 1) body = lv ? <Rings level={lv} small={small} /> : <circle className="mg-track" cx={16} cy={16} r={11.4} fill="none" strokeWidth={0.56} strokeDasharray="1.4 1.4" />;
  else body = lv ? <Lines level={lv} small={small} x={9} base={small ? 25 : 23} /> : <line className="mg-track" x1={9} x2={23} y1={23} y2={23} strokeWidth={1.25} strokeDasharray="1.6 1.6" />;
  return (
    <svg className="mg" data-fam={m.fam} data-small={small || undefined} width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">{body}</svg>
  );
}

/** The thinking indicator alone, for the level control's segments. */
export function LevelMark({sys, level, size}: {sys: Sys; level: Level; size: number}) {
  const i = levelIndex(level);
  const small = size < 21;
  return (
    <svg className="mg mg-level" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" data-small={small || undefined}>
      {sys === 0 ? <Frame sides={4} level={i} small={small} /> : null}
      {sys === 1 ? (i ? <Rings level={i} small={small} /> : <circle className="mg-track" cx={16} cy={16} r={14.4} fill="none" strokeWidth={2} />) : null}
      {sys === 2 ? (i ? <Lines level={i} small={small} x={6} base={small ? 26 : 23} /> : <line className="mg-track" x1={6} x2={26} y1={25} y2={25} strokeWidth={2.4} strokeLinecap="round" />) : null}
    </svg>
  );
}
