import { useSyncExternalStore } from "react";
import { PRESETS, type Times } from "./times";
import type { Heard } from "./wonder";

// What the panel beside the product and the product share.
export const QUIET: Heard = { names: 0, tells: 0 };
type Lab = { times: Times[]; preset: string[]; heard: Heard; auto: boolean; open: boolean };
let lab: Lab = { times: PRESETS.map((p) => p[0].times), preset: PRESETS.map((p) => p[0].name), heard: QUIET, auto: true, open: document.documentElement.clientWidth > 1100 };
const listeners = new Set<() => void>();
export const setLab = (next: Partial<Lab>) => { lab = { ...lab, ...next }; for (const f of listeners) f(); };
export const getLab = () => lab;
export const useLab = () => useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, () => lab);
export const hear = (f: (h: Heard) => Heard) => setLab({ heard: f(lab.heard) });
