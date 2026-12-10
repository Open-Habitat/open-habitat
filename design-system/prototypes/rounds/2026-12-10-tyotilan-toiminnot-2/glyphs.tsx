import {type ReactNode, useId} from 'react';
import {type Level, levelIndex, type Model} from './text';

// Three original glyph systems for a model: its family (provider), its tier
// within the family, and the thinking level. None uses a provider's logo.
// Every glyph is a 32-unit SVG coloured only through --mg-* custom
// properties (round.css), so it follows the theme and turns monochrome on a
// coloured button (`mono`). Under 21 px the systems draw a simplified form:
// thinner detail would blur into the shape at chip size.

export type Sys = 0 | 1 | 2;
type P = {m: Model; level: Level; size: number; mono?: boolean; className?: string};

const C = 16;
const ringR = 14;
const CIRC = 2 * Math.PI * ringR;
const poly = (n: number, r: number, cx = C, cy = C, rot = -90) =>
  Array.from({length: n}, (_, i) => {
    const a = ((rot + (360 / n) * i) * Math.PI) / 180;
    return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  }).join(' ');
const star = (cx: number, cy: number, ro: number, ri: number) =>
  Array.from({length: 10}, (_, i) => {
    const r = i % 2 ? ri : ro;
    const a = ((-90 + 36 * i) * Math.PI) / 180;
    return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  }).join(' ');

function Svg({p, children, label}: {p: P; children: ReactNode; label?: string}) {
  return (
    <svg
      className={`mg ${p.className ?? ''}`}
      data-fam={p.m.fam}
      data-mono={p.mono || undefined}
      data-small={p.size < 21 || undefined}
      width={p.size}
      height={p.size}
      viewBox="0 0 32 32"
      aria-hidden={label ? undefined : 'true'}
      role={label ? 'img' : undefined}
      aria-label={label}
    >
      {children}
    </svg>
  );
}

// ---------- 1 · Muoto: shape = family, fill = tier, arc = thinking ----------

const SHAPES: Record<Model['fam'], {el: (props: object) => ReactNode; top: number; bottom: number}> = {
  anthropic: {el: (q) => <circle cx={C} cy={C} r={8.6} {...q} />, top: 7.4, bottom: 24.6},
  openai: {el: (q) => <polygon points={poly(6, 9.6)} {...q} />, top: 6.4, bottom: 25.6},
  google: {el: (q) => <rect x={8.2} y={8.2} width={15.6} height={15.6} rx={3.4} {...q} />, top: 8.2, bottom: 23.8},
  deepseek: {el: (q) => <polygon points="16,6.6 25.4,23.6 6.6,23.6" {...q} />, top: 6.6, bottom: 23.6},
  unknown: {el: (q) => <circle cx={C} cy={C} r={8.6} {...q} />, top: 7.4, bottom: 24.6},
};
const FILL = [1, 0.62, 0.32, 0];

export function Ring({level, small}: {level: number; small: boolean}) {
  if (small) {
    return level ? (
      <circle className="mg-think" cx={C} cy={C} r={ringR} fill="none" strokeWidth={3.2} strokeLinecap="round"
        strokeDasharray={`${(CIRC * level) / 6} ${CIRC}`} transform={`rotate(-90 ${C} ${C})`} />
    ) : null;
  }
  const seg = CIRC / 6;
  const gap = 2.6;
  return (
    <g transform={`rotate(-90 ${C} ${C})`} fill="none" strokeWidth={2.2} strokeLinecap="butt">
      {Array.from({length: 6}, (_, i) => (
        <circle key={i} className={i < level ? 'mg-think' : 'mg-track'} cx={C} cy={C} r={ringR}
          strokeDasharray={`${seg - gap} ${CIRC}`} strokeDashoffset={-(i * seg + gap / 2)} />
      ))}
    </g>
  );
}

export function GlyphShape(p: P) {
  const id = useId().replace(/:/g, '');
  const small = p.size < 21;
  const s = SHAPES[p.m.fam];
  const sw = small ? 2.8 : 1.9;
  const frac = p.m.tier === null ? null : FILL[p.m.tier];
  const y = frac === null ? 0 : s.bottom - frac * (s.bottom - s.top);
  return (
    <Svg p={p}>
      <defs><clipPath id={`c${id}`}><rect x="0" y={y} width="32" height="32" /></clipPath></defs>
      {frac ? <g clipPath={`url(#c${id})`}>{s.el({className: 'mg-fill', strokeWidth: sw, strokeLinejoin: 'round'})}</g> : null}
      {s.el({className: 'mg-line', fill: 'none', strokeWidth: sw, strokeLinejoin: 'round', strokeDasharray: p.m.fam === 'unknown' ? '3 2.4' : undefined})}
      {frac === null ? <circle className="mg-dot" cx={C} cy={p.m.fam === 'deepseek' ? 18.2 : C} r={small ? 3 : 2.4} /> : null}
      <Ring level={levelIndex(p.level)} small={small} />
    </Svg>
  );
}

// ---------- 2 · Kuva: a pictogram per tier, thought dots for thinking ----------

function Picto({m, small, id}: {m: Model; small: boolean; id: string}) {
  const sw = small ? 2.6 : 1.9;
  const line = {className: 'mg-line', fill: 'none', strokeWidth: sw, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const};
  const cx = 13;
  const cy = 18;
  switch (m.tierName) {
    case 'Astra':
      return <polygon className="mg-fill" points={star(cx, cy, 10.5, 4.4)} strokeWidth={1.2} strokeLinejoin="round" />;
    case 'Sol':
      return (
        <g>
          <circle className="mg-fill" cx={cx} cy={cy} r={small ? 5.2 : 4.6} />
          {Array.from({length: small ? 4 : 8}, (_, i) => {
            const a = ((i * (small ? 90 : 45) + (small ? 45 : 0)) * Math.PI) / 180;
            return <line key={i} {...line} x1={cx + 7.2 * Math.cos(a)} y1={cy + 7.2 * Math.sin(a)} x2={cx + 10 * Math.cos(a)} y2={cy + 10 * Math.sin(a)} />;
          })}
        </g>
      );
    case 'Terra':
      return (
        <g>
          <circle {...line} cx={cx} cy={cy} r={9.2} />
          <line {...line} x1={cx - 9.2} y1={cy} x2={cx + 9.2} y2={cy} />
          <ellipse {...line} cx={cx} cy={cy} rx={small ? 3.6 : 4.2} ry={9.2} />
        </g>
      );
    case 'Luna':
      return (
        <g>
          <defs><mask id={`m${id}`}><rect width="32" height="32" fill="white" /><circle cx={cx + 4.6} cy={cy - 3.4} r={7.6} fill="black" /></mask></defs>
          <circle className="mg-fill" cx={cx} cy={cy} r={9.4} mask={`url(#m${id})`} />
        </g>
      );
    case 'Fable':
      return (
        <g>
          <path className="mg-soft" d="M13 11.5C10 9.8 6.2 9.7 3 10.8V26c3.2-1.1 7-1 10 .8 3-1.8 6.8-1.9 10-.8V10.8c-3.2-1.1-7-1-10 .7Z" />
          <path {...line} d="M13 11.5C10 9.8 6.2 9.7 3 10.8V26c3.2-1.1 7-1 10 .8 3-1.8 6.8-1.9 10-.8V10.8c-3.2-1.1-7-1-10 .7Z M13 11.5V26.8" />
        </g>
      );
    case 'Opus':
      return (
        <g>
          <rect className="mg-soft" x={4.5} y={7.5} width={17} height={21} rx={2} />
          <rect {...line} x={4.5} y={7.5} width={17} height={21} rx={2} />
          {(small ? [13, 18, 23] : [12, 15.5, 19, 22.5]).map((y) => <line key={y} {...line} x1={8.5} y1={y} x2={17.5} y2={y} />)}
        </g>
      );
    case 'Sonnet':
      return (
        <g>
          {(small ? [[9.5, 19], [14, 15], [21.5, 19], [26, 13]] : [[9, 19], [12.5, 16], [16, 19], [22, 17], [25.5, 12]]).map(([y, w]) => (
            <line key={y} {...line} x1={4} y1={y} x2={4 + w} y2={y} />
          ))}
        </g>
      );
    case 'Haiku':
      return (
        <g>
          {[[11.5, 9], [18, 18], [24.5, 9]].map(([y, w]) => <line key={y} {...line} strokeWidth={small ? 3 : 2.3} x1={4} y1={y} x2={4 + w} y2={y} />)}
        </g>
      );
    case 'Gemini':
      return (
        <g>
          <circle {...line} cx={9.6} cy={cy} r={6.4} />
          <circle {...line} cx={16.4} cy={cy} r={6.4} />
        </g>
      );
    case 'DeepSeek':
      return (
        <g>
          <path {...line} d="M3 15c2.5-3 5-3 7.5 0s5 3 7.5 0 5-3 6 -1" />
          <path {...line} d="M3 22c2.5-3 5-3 7.5 0s5 3 7.5 0 5-3 6 -1" />
        </g>
      );
    default:
      return <circle {...line} cx={cx} cy={cy} r={8.6} strokeDasharray="3 2.4" />;
  }
}

/** Three rising dots; each is first half (an outline), then whole, so six
 * steps fit three dots: minimal ◦, low •, medium •◦, high ••, xhigh ••◦,
 * max •••. */
export function Dots({level, small}: {level: number; small: boolean}) {
  const at = small ? [[22.2, 13, 2.4], [25.8, 8.4, 2.8], [29, 3.3, 2.9]] : [[22.8, 12.4, 2], [26.4, 8, 2.4], [29.4, 3.4, 2.6]];
  return (
    <g>
      {at.map(([x, y, r], i) => {
        const step = level - 2 * i;
        if (step <= 0) return null;
        return step === 1
          ? <circle key={i} className="mg-think-line" cx={x} cy={y} r={r - 0.6} fill="none" strokeWidth={small ? 1.6 : 1.2} />
          : <circle key={i} className="mg-think" cx={x} cy={y} r={r} />;
      })}
    </g>
  );
}

export function GlyphPicto(p: P) {
  const id = useId().replace(/:/g, '');
  const small = p.size < 21;
  return (
    <Svg p={p}>
      {/* The pictogram yields the top-right corner to the dots. */}
      <g transform="translate(1.6 3.4) scale(0.82)"><Picto m={p.m} small={small} id={id} /></g>
      <Dots level={levelIndex(p.level)} small={small} />
    </Svg>
  );
}

// ---------- 3 · Kirjain: tile = family, letter = tier, meter = thinking ----------

const WEIGHT = [800, 700, 600, 500];
function Tile({m, small}: {m: Model; small: boolean}) {
  const q = {className: 'mg-tile', strokeLinejoin: 'round' as const, strokeWidth: 1.6};
  switch (m.fam) {
    case 'anthropic': return <circle {...q} cx={12.5} cy={16} r={11.6} />;
    case 'openai': return <rect {...q} x={1} y={4.4} width={23} height={23.2} rx={5} />;
    case 'google': return <polygon {...q} strokeWidth={2.4} points="12.5,3.4 24.6,16 12.5,28.6 0.4,16" />;
    case 'deepseek': return <polygon {...q} points={poly(6, 12.6, 12.5, 16, 0)} />;
    default: return <rect className="mg-line" fill="none" strokeWidth={small ? 2.4 : 1.6} strokeDasharray="3 2.4" x={1.5} y={4.9} width={22} height={22.2} rx={5} />;
  }
}

export function Meter({level, small}: {level: number; small: boolean}) {
  if (small) {
    const h = (24 * level) / 6;
    return (
      <g>
        <rect className="mg-track-fill" x={26.6} y={4} width={5} height={24} rx={2} />
        {level ? <rect className="mg-think" x={26.6} y={28 - h} width={5} height={h} rx={2} /> : null}
      </g>
    );
  }
  return (
    <g>
      {Array.from({length: 6}, (_, i) => (
        <rect key={i} className={i < level ? 'mg-think' : 'mg-track-fill'} x={27.2} y={28 - (i + 1) * 3.2 - i * 0.96} width={4.4} height={3.2} rx={1} />
      ))}
    </g>
  );
}

export function GlyphLetter(p: P) {
  const small = p.size < 21;
  const letter = p.m.fam === 'unknown' ? '?' : p.m.tierName[0];
  const fs = (p.m.fam === 'google' ? 11 : 14.5) + (small ? 3 : 0);
  return (
    <Svg p={p}>
      <Tile m={p.m} small={small} />
      <text className={p.m.fam === 'unknown' ? 'mg-letter-line' : 'mg-letter'} x={12.5} y={16.6} textAnchor="middle" dominantBaseline="middle"
        fontSize={fs} fontWeight={p.m.tier === null ? 600 : WEIGHT[p.m.tier]}>{letter}</text>
      <Meter level={levelIndex(p.level)} small={small} />
    </Svg>
  );
}

export const GLYPHS = [GlyphShape, GlyphPicto, GlyphLetter] as const;
export function Glyph({sys, ...p}: P & {sys: Sys}) {
  const G = GLYPHS[sys];
  return <G {...p} />;
}

/** The thinking indicator alone, for the level control's segments. */
export function LevelMark({sys, level, size}: {sys: Sys; level: Level; size: number}) {
  const i = levelIndex(level);
  return (
    <svg className="mg mg-level" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" data-small={size < 21 || undefined}>
      {sys === 0 ? <Ring level={i} small={size < 21} /> : null}
      {sys === 0 && size < 21 ? <circle className="mg-track" cx={C} cy={C} r={ringR} fill="none" strokeWidth={3.2} opacity={i ? 0 : 1} /> : null}
      {sys === 1 ? <g transform="translate(-10 8)"><Dots level={i} small={size < 21} /></g> : null}
      {sys === 2 ? <g transform="translate(-13 0)"><Meter level={i} small={size < 21} /></g> : null}
    </svg>
  );
}
