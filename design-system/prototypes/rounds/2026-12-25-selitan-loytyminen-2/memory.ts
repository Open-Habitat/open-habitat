import type { CardId } from "../../../../web/src/components/explainParts";

/** What the product would remember of this person, in this browser only. */
export type Memory = {
  /** Times Explain mode has been opened. */
  uses: number;
  /** Explanations of a part that came by themselves and were read. */
  seen: Partial<Record<CardId, number>>;
  /** Presses of the part: who presses it knows it. */
  pressed: Partial<Record<CardId, number>>;
  /** Explanations in a row that came by themselves and were left at once. */
  hasty: number;
  /** The explanations that come by themselves have stopped for good. */
  silent: boolean;
};
export const FRESH: Memory = { uses: 0, seen: {}, pressed: {}, hasty: 0, silent: false };
/** Weeks later: these are in daily use, the others have never been pressed. */
export const WEEKS: Memory = { ...FRESH, pressed: { V06: 3, S34: 3, S03: 3, S09: 3, S21: 3, Y02: 3, SR01: 3, Y11: 3 } as Memory["pressed"] };

export const READ = 1000;
export const HASTY = 700;
export const HASTY_MAX = 5;
export const ROW_USES = 3;

export function hush(m: Memory, id: CardId): string | undefined {
  if (m.silent) return "kaikki vaiti: viisi selitystä peräkkäin ohitettiin heti";
  if ((m.pressed[id] ?? 0) >= 3) return "vaiti: olet painanut tätä kolmesti";
  if ((m.seen[id] ?? 0) >= 2) return "vaiti: olet lukenut tämän kahdesti";
}
