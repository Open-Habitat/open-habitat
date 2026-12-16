import {type ReactNode, useId} from 'react';
import claude from './logos/claude-spark-clay.svg?raw';
import deepseekColor from './logos/deepseek-color.svg?raw';
import deepseek from './logos/deepseek.svg?raw';
import geminiColor from './logos/gemini-color.svg?raw';
import gemini from './logos/gemini.svg?raw';
import grok from './logos/grok.svg?raw';
import kimiColor from './logos/kimi-color.svg?raw';
import kimi from './logos/kimi.svg?raw';
import minimaxColor from './logos/minimax-color.svg?raw';
import minimax from './logos/minimax.svg?raw';
import openai from './logos/openai.svg?raw';
import qwenColor from './logos/qwen-color.svg?raw';
import qwen from './logos/qwen.svg?raw';
import zai from './logos/zai.svg?raw';
import {type Fam, type Level, levelIndex, type Model} from './text';

// The provider's own mark (logos/SOURCES.md) where round 3's picture was.
// Three directions differ in how the mark meets the Kehys layers:
//   0 Kehyksessä  mark inside the tier polygon; thinking = frame weight.
//   1 Rinnalla    mark alone with clear space; an empty Kehys frame beside
//                 it carries tier and thinking.
//   2 Sanoin      mark alone; tier is in the model's name and thinking is
//                 written as a word. No frame.
// The colour of the mark is a page switch (brand / ink), so each direction
// can be judged both ways. High contrast always draws ink.

export type Sys = 0 | 1 | 2;
export type Tone = 'brand' | 'ink';

type Art = {vb: string; body: string};
const parse = (raw: string): Art => ({
  vb: /viewBox="([^"]+)"/.exec(raw)![1],
  body: raw.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<title>[\s\S]*?<\/title>/, ''),
});
// Claude's official file is Clay only; its ink form swaps the fill, which
// is exactly the recolouring Anthropic's terms forbid (said in the page).
const ART: Record<Exclude<Fam, 'unknown'>, {brand: Art; ink: Art}> = {
  anthropic: {brand: parse(claude), ink: parse(claude.replace(/fill="#D97757"/g, 'fill="currentColor"'))},
  openai: {brand: parse(openai), ink: parse(openai)},
  google: {brand: parse(geminiColor), ink: parse(gemini)},
  deepseek: {brand: parse(deepseekColor), ink: parse(deepseek)},
  moonshot: {brand: parse(kimiColor), ink: parse(kimi)},
  minimax: {brand: parse(minimaxColor), ink: parse(minimax)},
  qwen: {brand: parse(qwenColor), ink: parse(qwen)},
  xai: {brand: parse(grok), ink: parse(grok)},
  zai: {brand: parse(zai), ink: parse(zai)},
};

/** The mark as a nested SVG at (x, y) of side `s` in the parent's units.
 * Gradient ids are made unique per instance, so a hidden copy never takes
 * the gradient with it. */
function Mark({fam, tone, x, y, s}: {fam: Fam; tone: Tone; x: number; y: number; s: number}) {
  const id = useId().replace(/:/g, '');
  if (fam === 'unknown') {
    return <circle className="pg-unknown" cx={x + s / 2} cy={y + s / 2} r={s * 0.38} fill="none" strokeWidth={s * 0.09} strokeDasharray={`${s * 0.14} ${s * 0.12}`} />;
  }
  const art = ART[fam][tone];
  const body = art.body.replace(/_R_0_/g, id);
  // biome-ignore lint/security/noDangerouslySetInnerHtml: committed, round-local SVG files.
  return <svg className="pg-mark" x={x} y={y} width={s} height={s} viewBox={art.vb} dangerouslySetInnerHTML={{__html: body}} />;
}

const pts = (n: number, R: number, cx: number, cy: number) => {
  const rot = n === 4 ? -45 : -90;
  return Array.from({length: n}, (_, i) => {
    const a = ((rot + (360 / n) * i) * Math.PI) / 180;
    return [cx + R * Math.cos(a), cy + R * Math.sin(a)] as const;
  });
};
const ptsStr = (p: readonly (readonly [number, number])[]) => p.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
function shape(sides: number, inr: number, cx = 16, cy0 = 16) {
  if (!sides) return {circle: true as const, r: inr, cx, cy: cy0};
  const R = inr / Math.cos(Math.PI / sides);
  const ys = pts(sides, R, 0, 0).map(([, y]) => y);
  const cy = cy0 - (Math.min(...ys) + Math.max(...ys)) / 2;
  return {circle: false as const, points: ptsStr(pts(sides, R, cx, cy)), cx, cy};
}
function Shape({s, ...q}: {s: ReturnType<typeof shape>} & Record<string, unknown>) {
  return s.circle ? <circle cx={s.cx} cy={s.cy} r={s.r} {...q} /> : <polygon points={s.points} {...q} />;
}

const SIDES = [6, 5, 4, 3];
export const sidesOf = (m: Model) => (m.tier === null ? 0 : SIDES[m.tier]);

// Kehys as production draws it (ModelGlyph.tsx): the inner edge stays put
// and weight grows outward; off is a muted hairline.
const W_BIG = [0.8, 1.3, 1.8, 2.3, 2.8, 3.3, 3.9];
const W_SMALL = [1.2, 1.8, 2.4, 3.0, 3.6, 4.2, 4.8];
const INR: Record<number, number> = {0: 9.4, 3: 6.2, 4: 8.2, 5: 8.8, 6: 9.2};

export function Frame({sides, level, small}: {sides: number; level: number; small: boolean}) {
  const w = (small ? W_SMALL : W_BIG)[level];
  const s = shape(sides, INR[sides] + w / 2, 16, 16 + (sides === 3 ? 0.4 : 0));
  return <Shape s={s} className={level ? 'pg-think' : 'pg-off'} fill="none" strokeWidth={w} strokeLinejoin="round" />;
}

type P = {m: Model; level: Level; size: number; tone: Tone; mono?: boolean; className?: string; dim?: boolean};

function Svg({p, w = p.size, vb = '0 0 32 32', children}: {p: P; w?: number; vb?: string; children: ReactNode}) {
  return (
    <svg className={`pg ${p.className ?? ''}`} data-fam={p.m.fam} data-tone={p.mono ? 'mono' : p.tone} data-dim={p.dim || undefined}
      width={w} height={p.size} viewBox={vb} aria-hidden="true">
      {children}
    </svg>
  );
}

/** 1 · Kehyksessä: the mark sits in the frame's incircle. */
function GlyphIn(p: P) {
  const small = p.size < 21;
  const n = sidesOf(p.m);
  const inner = shape(n, INR[n], 16, 16 + (n === 3 ? 0.4 : 0));
  const half = (n === 3 ? 5.2 : INR[n] * 0.8) + (small ? 0.4 : 0);
  return (
    <Svg p={p}>
      <Frame sides={n} level={levelIndex(p.level)} small={small} />
      <Mark fam={p.m.fam} tone={p.mono ? 'ink' : p.tone} x={inner.cx - half} y={inner.cy - half} s={half * 2} />
    </Svg>
  );
}

/** 2 · Rinnalla: the mark at full size, then clear space, then the tier
 * frame at about two thirds of the mark's height. The viewBox is wider
 * than tall: 32 for the mark, 4 of clear space, 22 for the frame. */
function GlyphBeside(p: P) {
  const small = p.size < 21;
  const n = sidesOf(p.m);
  const k = 22 / 32;
  return (
    <Svg p={p} w={(p.size * 58) / 32} vb="0 0 58 32">
      <Mark fam={p.m.fam} tone={p.mono ? 'ink' : p.tone} x={1} y={1} s={30} />
      <g transform={`translate(36 ${16 - 16 * k}) scale(${k})`}>
        <Frame sides={n} level={levelIndex(p.level)} small={small} />
      </g>
    </Svg>
  );
}

/** 3 · Sanoin: the mark alone. The words travel with the control. */
function GlyphAlone(p: P) {
  return (
    <Svg p={p}>
      <Mark fam={p.m.fam} tone={p.mono ? 'ink' : p.tone} x={1} y={1} s={30} />
    </Svg>
  );
}

export const GLYPHS = [GlyphIn, GlyphBeside, GlyphAlone] as const;
export function Glyph({sys, ...p}: P & {sys: Sys}) {
  const G = GLYPHS[sys];
  return <G {...p} />;
}

/** The provider alone, where no model is meant (Settings › Tekoäly, the
 * picker's route headers). Kehyksessä keeps the mark in a circle, its
 * provider-only frame; the other two show it bare. */
export function ProviderMark({sys, fam, tone, size}: {sys: Sys; fam: Fam; tone: Tone; size: number}) {
  return (
    <svg className="pg pg-provider" data-fam={fam} data-tone={tone} width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      {sys === 0 ? <circle className="pg-off" cx={16} cy={16} r={14.6} fill="none" strokeWidth={size < 26 ? 1.6 : 1.1} /> : null}
      {sys === 0 ? <Mark fam={fam} tone={tone} x={7} y={7} s={18} /> : <Mark fam={fam} tone={tone} x={1} y={1} s={30} />}
    </svg>
  );
}

/** The thinking level alone, for the level control's segments (1 and 2). */
export function LevelMark({level, size}: {level: Level; size: number}) {
  return (
    <svg className="pg pg-level" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <Frame sides={4} level={levelIndex(level)} small={size < 21} />
    </svg>
  );
}

/** The tier frame alone, for the layer key. */
export function TierMark({m, size}: {m: Model; size: number}) {
  return (
    <svg className="pg" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <Shape s={shape(sidesOf(m), INR[sidesOf(m)] + 1, 16, 16)} className="pg-think" fill="none" strokeWidth={size < 21 ? 2.4 : 1.8} strokeLinejoin="round" />
    </svg>
  );
}
