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

  it("sorts undated rows last", () => {
    const sorted = [{ time: 0 }, { time: 500 }, { time: 300 }].sort(
      byArchivedTime,
    );
    expect(sorted.map((x) => x.time)).toEqual([500, 300, 0]);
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

describe("the way back from a conversation", () => {
  beforeEach(() => clearWorkspacesViewForTests());

  it("remembers the clicked row and scroll per person and scope", async () => {
    const {
      readWorkspacePlace,
      rememberWorkspacePlace,
      rememberWorkspaceSearch,
      readWorkspaceSearch,
    } = await import("./workspacesPageState");
    rememberWorkspacePlace("alice", "list", "pi:1", 320);
    rememberWorkspacePlace("alice", "ws_one", "pi:2", 140);
    expect(readWorkspacePlace("alice", "list")).toEqual({
      id: "pi:1",
      top: 320,
    });
    expect(readWorkspacePlace("alice", "ws_one")).toEqual({
      id: "pi:2",
      top: 140,
    });
    expect(readWorkspacePlace("bob", "list")).toBeUndefined();
    rememberWorkspaceSearch("alice", "paketti");
    expect(readWorkspaceSearch("alice")).toBe("paketti");
    resetWorkspacesView();
    expect(readWorkspacePlace("alice", "list")).toBeUndefined();
    expect(readWorkspaceSearch("alice")).toBeUndefined();
  });

  it("remembers an archive row and an expanded search for the tab", async () => {
    const {
      readWorkspacePlace,
      rememberWorkspacePlace,
      rememberWorkspaceSearchExpanded,
      readWorkspaceSearchExpanded,
    } = await import("./workspacesPageState");
    rememberWorkspacePlace("alice", "list", "pi:3", 90, true);
    expect(readWorkspacePlace("alice", "list")).toEqual({
      id: "pi:3",
      top: 90,
      archive: true,
    });
    rememberWorkspaceSearchExpanded("alice", true);
    expect(readWorkspaceSearchExpanded("alice")).toBe(true);
    rememberWorkspaceSearchExpanded("alice", false);
    expect(readWorkspaceSearchExpanded("alice")).toBe(false);
    resetWorkspacesView();
    expect(readWorkspacePlace("alice", "list")).toBeUndefined();
  });
});
