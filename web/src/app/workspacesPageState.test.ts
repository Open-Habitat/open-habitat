import { beforeEach, describe, expect, it } from "vitest";
import {
  byArchivedTime,
  clearWorkspacesViewForTests,
  daysBack,
  groupArchive,
  initialWorkspacesView,
  PAGE_STEP,
  readWorkspacesView,
  resetWorkspacesView,
  stretchOf,
  workspaceAge,
  writeWorkspacesView,
} from "./workspacesPageState";

const NOW = Date.parse("2026-12-18T09:40:00");

describe("the archive's days, weeks and months", () => {
  it("groups today and yesterday by day and past weeks into stretches", () => {
    const now = Date.parse("2026-12-18T12:00:00");
    expect(daysBack(Date.parse("2026-12-18T08:00:00"), now)).toBe(0);
    expect(daysBack(Date.parse("2026-12-17T08:00:00"), now)).toBe(1);
    expect(stretchOf(Date.parse("2026-12-18T08:00:00"), now).kind).toBe(
      "thisWeek",
    );
    expect(stretchOf(Date.parse("2026-12-11T08:00:00"), now).kind).toBe(
      "lastWeek",
    );
    const old = stretchOf(Date.parse("2026-11-10T08:00:00"), now);
    expect(old).toMatchObject({ kind: "month", year: 2026, month: 10 });
  });

  it("keeps newest first and groups consecutive rows without reordering", () => {
    const items = [
      { id: "a", time: Date.parse("2026-12-18T08:00:00") },
      { id: "b", time: Date.parse("2026-12-18T07:00:00") },
      { id: "c", time: Date.parse("2026-12-11T08:00:00") },
      { id: "d", time: Date.parse("2026-11-10T08:00:00") },
    ];
    const groups = groupArchive(items, NOW);
    expect(groups.map((g) => g.stretch.kind)).toEqual([
      "thisWeek",
      "lastWeek",
      "month",
    ]);
    expect(groups[0].days).toHaveLength(1);
    expect(groups[0].days[0].items.map((x) => x.id)).toEqual(["a", "b"]);
  });

  it("sorts undated rows last and formats workspace ages", () => {
    const sorted = [{ time: 0 }, { time: 500 }, { time: 300 }].sort(
      byArchivedTime,
    );
    expect(sorted.map((x) => x.time)).toEqual([500, 300, 0]);
    expect(workspaceAge(undefined, NOW)).toEqual({ unit: "new" });
    expect(workspaceAge(NOW - 5 * 60_000, NOW)).toEqual({
      unit: "minutes",
      n: 5,
    });
    expect(workspaceAge(NOW - 20 * 86_400_000, NOW)).toEqual({
      unit: "weeks",
      n: 2,
    });
  });
});

describe("the page remembers its place in this tab", () => {
  beforeEach(() => clearWorkspacesViewForTests());

  it("hands back the view for the same person and resets for another", () => {
    const view = {
      ...initialWorkspacesView(),
      q: "pakettiauto",
      ws: "ws_one",
      more: PAGE_STEP + 60,
      last: "pi:1",
      top: 320,
    };
    writeWorkspacesView("alice", view);
    expect(readWorkspacesView("alice")).toEqual(view);
    expect(readWorkspacesView("bob")).toBeUndefined();
  });

  it("starts anew when Työtilat is pressed again", () => {
    writeWorkspacesView("alice", { ...initialWorkspacesView(), top: 100 });
    resetWorkspacesView();
    expect(readWorkspacesView("alice")).toBeUndefined();
  });
});
