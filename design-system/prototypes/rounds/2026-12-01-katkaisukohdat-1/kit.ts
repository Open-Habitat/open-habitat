import type {ReactNode} from 'react';
import {pageRect, type Viewport} from './harness';

export type Finding = {ok: boolean; text: string; el?: Element};
export type Probe = (root: HTMLElement, vp: Viewport) => Finding[];
export type FrameSpec = {
  side: 'now' | 'next' | 'alt';
  w: number; h: number;
  /** What this side does, after the side's name. */
  label: string;
  render: (vp: Viewport) => ReactNode;
  /** The route the frame's router starts on. */
  route?: string;
  /** Clicked in order once the frame has mounted (open a drawer, a menu). */
  open?: string[];
  probes: Probe[];
};
export type Row = {id: string; title: string; frames: FrameSpec[]};
export type Case = {id: string; title: string; note: string; rows: Row[]};

const px = (n: number) => `${Math.round(n)} px`;
const shown = (el: Element | null): el is HTMLElement => {
  if (!el) return false;
  const style = getComputedStyle(el), r = el.getBoundingClientRect();
  return style.visibility !== 'hidden' && style.display !== 'none' && r.width > 0 && r.height > 0;
};

/** The part is at least this wide, or not on screen at all (hidden behind
 * the other surface on purpose). */
export const minWidth = (selector: string, name: string, min: number, why: string): Probe => (root) => {
  const el = root.querySelector(selector);
  if (!shown(el)) return [];
  const w = el.getBoundingClientRect().width;
  return [{ok: w >= min - 0.5, el, text: `${name} ${px(w)}${w >= min - 0.5 ? '' : `, ${why} ${min} px`}`}];
};

export const minHeight = (selector: string, name: string, min: number, why: string): Probe => (root) => {
  const el = root.querySelector(selector);
  if (!shown(el)) return [];
  const f = pageRect(root), r = el.getBoundingClientRect();
  const h = Math.max(0, Math.min(r.bottom, f.top + root.clientHeight) - Math.max(r.top, f.top));
  return [{ok: h >= min - 0.5, el, text: `${name} näkyy ${px(h)} korkeana${h >= min - 0.5 ? '' : `, ${why} ${min} px`}`}];
};

/** The control can be reached without scrolling the frame. */
export const reachable = (selector: string, name: string): Probe => (root) => {
  const el = root.querySelector(selector);
  if (!el) return [{ok: false, text: `${name} puuttuu`}];
  const f = pageRect(root), r = el.getBoundingClientRect();
  const ok = shown(el) && r.top >= f.top - 0.5 && r.bottom <= f.top + root.clientHeight + 0.5 && r.left >= f.left - 0.5 && r.right <= f.left + root.clientWidth + 0.5;
  return [{ok, el: shown(el) ? el : undefined, text: ok ? `${name} on näkyvissä` : `${name} ei ole näkyvissä vierittämättä`}];
};

/** A plain fact about the frame, with the side's own judgement. */
export const fact = (read: (root: HTMLElement, vp: Viewport) => Finding | undefined): Probe => (root, vp) => {
  const f = read(root, vp);
  return f ? [f] : [];
};

export const widthOf = (root: HTMLElement, selector: string): number | undefined => {
  const el = root.querySelector(selector);
  return shown(el) ? el.getBoundingClientRect().width : undefined;
};
export const isShown = (root: HTMLElement, selector: string) => shown(root.querySelector(selector));
