import { useLayoutEffect, useRef, useState } from "react";

export const workPhaseDelayMs = 800;
export const workSilenceMs = 5000;

export type WorkPreview =
  | { kind: "empty" }
  | { kind: "thinking"; sentence?: string }
  | { kind: "command"; name: string; command?: string; silenceSince?: number }
  | { kind: "output"; line: string; silenceSince?: number };

const emptyPreview: WorkPreview = { kind: "empty" };

type WorkPhase = {
  key: string;
  activity: string;
  preview?: WorkPreview;
  replying?: boolean;
};

export function latestThought(text: string): string | undefined {
  const parts = text
    .replace(/^\s*(?:#{1,6}\s+|>\s*|[-*+]\s+)/gm, "")
    .replace(/\*\*|__|`/g, "")
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim().replace(/\s+/g, " "))
    .filter(Boolean);
  const last = parts.at(-1);
  // Don't replace a readable sentence with the first few characters of the next.
  return last && last.length < 12 && !/[.!?]$/.test(last)
    ? (parts.at(-2) ?? last)
    : last;
}

// Strip terminal control strings and escape sequences before finding the last
// visible line. This is a preview, not a cursor-positioning terminal emulator.
export function latestOutput(text: string): string | undefined {
  const controls =
    // biome-ignore lint/suspicious/noControlCharactersInRegex: ESC and BEL delimit terminal controls.
    /\x1b(?:\][^\x07\x1b]*(?:\x07|\x1b\\|$)|[PX^_][^\x1b]*(?:\x1b\\|$)|\[[0-?]*[ -/]*(?:[@-~]|$)|[ -/]*[@-_])/g;
  const lines = text.replace(controls, "").split("\n");
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i].split("\r").findLast((part) => part.trim());
    if (line)
      return line
        .trim()
        .replace(/(\S)\1{9,}/gu, (_, fill: string) => `${fill.repeat(3)}…`)
        .replace(/\s{2,}|\t/g, " ");
  }
  return undefined;
}

export function silenceSeconds(since: number, now: number): number | undefined {
  const elapsed = now - since;
  return elapsed >= workSilenceMs ? Math.floor(elapsed / 1000) : undefined;
}

/** Debounce phase identity, not output or text deltas. Keep the last accepted
 * preview while a new candidate proves itself (or while the answer streams).
 * This belongs to the live turn, not either of its history/stream renderers. */
export function useLiveWork(scope: string | undefined, phase: WorkPhase) {
  const key =
    scope === undefined ? undefined : JSON.stringify([scope, phase.key]);
  const [gate, setGate] = useState({ key, ready: false });
  const ready = key !== undefined && gate.key === key && gate.ready;
  if (gate.key !== key) setGate({ key, ready: false });
  useLayoutEffect(() => {
    if (key === undefined) return;
    const timer = window.setTimeout(
      () => setGate({ key, ready: true }),
      workPhaseDelayMs,
    );
    return () => window.clearTimeout(timer);
  }, [key]);

  const accepted = useRef<{
    scope: string;
    activity?: string;
    preview?: WorkPreview;
  }>(undefined);
  const previous =
    accepted.current?.scope === scope ? accepted.current : undefined;
  const activity = ready ? phase.activity : previous?.activity;
  const retained = previous?.preview;
  const preview: WorkPreview | undefined =
    ready && phase.preview
      ? phase.preview
      : retained?.kind === "command" || retained?.kind === "output"
        ? retained.silenceSince === undefined
          ? retained
          : { ...retained, silenceSince: undefined }
        : ready &&
            phase.replying &&
            !(retained?.kind === "thinking" && retained.sentence)
          ? emptyPreview
          : retained;
  useLayoutEffect(() => {
    accepted.current =
      scope === undefined ? undefined : { scope, activity, preview };
  }, [scope, activity, preview]);
  return { activity, preview };
}
