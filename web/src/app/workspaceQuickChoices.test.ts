import { afterEach, describe, expect, it, vi } from "vitest";
import {
  loadWorkspaceQuickChoices,
  type WorkspaceQuickChoices,
} from "./workspaceQuickChoices";
import {
  addQuickItem,
  allPlaceWorkspaces,
  completedWorkspaceToken,
  editList,
  fold,
  guessQuickChoices,
  makeDefaultQuickItem,
  matchingWorkspaces,
  moveQuickItem,
  placeRows,
  quickIds,
  removeQuickItem,
  resolvePlace,
  visiblePlaceWorkspaces,
  withLockedOrder,
  withoutWorkspaceToken,
  workspaceTokenAt,
} from "./workspaceQuickChoicesState";

const choices = (
  patch: Partial<WorkspaceQuickChoices> = {},
): WorkspaceQuickChoices => ({
  schema_version: 1,
  list: null,
  answered: [],
  quick: ["ws_talous", "ws_koti"],
  default: "ws_talous",
  offer: null,
  usage: {
    ws_talous: { days_used: 9, last_used_days: 0 },
    ws_koti: { days_used: 4 },
  },
  ...patch,
});

const workspaces = [
  {
    workspace_id: "ws_talous",
    name: "talous",
    display_name: "Talous",
    visibility: "visible",
  },
  { workspace_id: "ws_koti", name: "kotisivu", visibility: "visible" },
  { workspace_id: "ws_mokki", name: "kesamokki", visibility: "visible" },
  { workspace_id: "ws_piilo", name: "piilo", visibility: "hidden" },
];

describe("quick choices", () => {
  it("suggests the open workspace, else the default with its reason", () => {
    const visible = visiblePlaceWorkspaces(workspaces);
    expect(
      resolvePlace({ choices: choices(), visible, contextWs: "ws_koti" }),
    ).toEqual({ ws: "ws_koti", why: "here" });
    expect(resolvePlace({ choices: choices(), visible })).toEqual({
      ws: "ws_talous",
      why: "usual",
    });
    expect(
      resolvePlace({
        choices: choices({ list: ["ws_talous", "ws_koti"] }),
        visible,
      }),
    ).toEqual({ ws: "ws_talous", why: "home" });
    expect(
      resolvePlace({
        choices: choices({ quick: ["ws_piilo"], default: "ws_piilo" }),
        visible,
      }),
    ).toEqual({ ws: "ws_talous", why: "usual" });
  });

  it("keeps hidden workspaces out of the buttons and the rows", () => {
    const visible = visiblePlaceWorkspaces(workspaces);
    expect(
      quickIds(choices({ quick: ["ws_piilo", "ws_koti"] }), visible),
    ).toEqual(["ws_koti"]);
    const rows = placeRows({ choices: choices(), visible });
    expect(rows.quick.map((w) => w.id)).toEqual(["ws_talous", "ws_koti"]);
    expect(rows.usual.map((w) => w.id)).toEqual([]);
    expect(rows.other.map((w) => w.id)).toEqual(["ws_mokki"]);
  });

  it("orders, adds, removes and defaults a list within one to five", () => {
    expect(moveQuickItem(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
    expect(makeDefaultQuickItem(["a", "b", "c"], "c")).toEqual(["c", "b", "a"]);
    expect(addQuickItem(["a", "b"], "c")).toEqual(["a", "b", "c"]);
    expect(addQuickItem(["a", "b", "c", "d", "e"], "f")).toEqual([
      "a",
      "b",
      "c",
      "d",
      "e",
    ]);
    expect(removeQuickItem(["a"], "a")).toEqual(["a"]);
    expect(removeQuickItem(["a", "b"], "a")).toEqual(["b"]);
    expect(
      editList(
        choices({ list: ["ws_koti"] }),
        visiblePlaceWorkspaces(workspaces),
      ),
    ).toEqual(["ws_koti"]);
  });

  it("folds accents and finds a workspace by a name prefix", () => {
    expect(fold("Kesämökki")).toBe("kesamokki");
    const visible = visiblePlaceWorkspaces(workspaces);
    expect(
      matchingWorkspaces(visible, choices(), "kesä").map((w) => w.id),
    ).toEqual(["ws_mokki"]);
  });

  it("ranks name beginnings before middles, then use, without matching opaque IDs", () => {
    const visible = allPlaceWorkspaces([
      { workspace_id: "ws_MO1", name: "Harbor", visibility: "visible" },
      { workspace_id: "ws_a", name: "Summer moor", visibility: "visible" },
      { workspace_id: "ws_b", name: "Moss", visibility: "visible" },
      {
        workspace_id: "ws_c",
        name: "Moon",
        display_name: "Cabin",
        visibility: "visible",
      },
      {
        workspace_id: "ws_d",
        name: "Pond",
        display_name: "Morning",
        visibility: "visible",
      },
    ]);
    const used = choices({
      quick: ["ws_MO1", "ws_a"],
      usage: { ws_a: { days_used: 10 }, ws_c: { days_used: 4 } },
    });
    expect(matchingWorkspaces(visible, used, "mo").map((w) => w.id)).toEqual([
      "ws_c",
      "ws_d",
      "ws_b",
      "ws_a",
    ]);
    expect(
      matchingWorkspaces(visible, used, "")
        .slice(0, 2)
        .map((w) => w.id),
    ).toEqual(used.quick);
  });

  it("reads # only at the very start with the caret right after it", () => {
    expect(workspaceTokenAt("#ta", 3)).toEqual({
      start: 0,
      end: 3,
      term: "ta",
    });
    expect(workspaceTokenAt("  #", 3)).toEqual({ start: 2, end: 3, term: "" });
    expect(workspaceTokenAt("Vaihda #tal", 11)).toBeUndefined();
    expect(workspaceTokenAt("# Otsikko", 9)).toBeUndefined();
    expect(workspaceTokenAt("#12", 3)).toBeUndefined();
    expect(workspaceTokenAt("#tal jotain", 7)).toBeUndefined();
    const token = workspaceTokenAt("#ta paljon", 3);
    expect(token).toBeDefined();
    expect(withoutWorkspaceToken("#ta paljon", token as never)).toEqual({
      text: "paljon",
      caret: 0,
    });
    expect(
      completedWorkspaceToken("#Talous ", 8, [
        { id: "ws_talous", name: "talous" },
      ]),
    ).toEqual({
      token: { start: 0, end: 8, term: "Talous" },
      id: "ws_talous",
    });
  });
});

describe("browser guess and locked order", () => {
  it("guesses visible workspaces from conversations, then by name, at most five", () => {
    const visible = allPlaceWorkspaces([
      ...workspaces,
      { workspace_id: "ws_aave", name: "aave", visibility: "visible" },
      { workspace_id: "ws_koivu", name: "koivu", visibility: "visible" },
      { workspace_id: "ws_lehto", name: "lehto", visibility: "visible" },
    ]);
    const guess = guessQuickChoices(visible, [
      {
        workspace_id: "ws_koti",
        changed_at: "2026-12-20T12:00:00Z",
      },
      {
        workspace_id: "ws_talous",
        changed_at: "2026-12-21T12:00:00Z",
      },
      {
        workspace_id: "ws_mokki",
        worktree_id: "wt_nested",
        started_at: "2026-12-22T12:00:00Z",
      },
    ]);
    expect(guess?.list).toBeNull();
    expect(guess?.offer).toBeNull();
    expect(guess?.usage).toEqual({});
    expect(guess?.quick).toEqual([
      "ws_mokki",
      "ws_talous",
      "ws_koti",
      "ws_aave",
      "ws_koivu",
    ]);
    expect(guess?.default).toBe("ws_mokki");
    expect(guessQuickChoices([], [])).toBeUndefined();
  });

  it("keeps an opening order until a saved list or a new conversation replaces it", () => {
    const locked = withLockedOrder(
      choices({ quick: ["ws_koti", "ws_mokki"] }),
      ["ws_talous", "ws_koti"],
    );
    expect(locked?.quick).toEqual(["ws_talous", "ws_koti"]);
    expect(locked?.default).toBe("ws_talous");
    const saved = choices({
      list: ["ws_mokki", "ws_talous"],
      quick: ["ws_mokki", "ws_talous"],
      default: "ws_mokki",
    });
    expect(withLockedOrder(saved, ["ws_talous"])).toEqual(saved);
  });
});

describe("quick choice read deadline", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("settles when the request hangs", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise(() => {})),
    );
    const read = loadWorkspaceQuickChoices().then(
      () => "resolved",
      () => "failed",
    );
    await vi.advanceTimersByTimeAsync(6000);
    expect(await read).toBe("failed");
  });

  it("settles when reading the reply body hangs", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        headers: { get: () => "application/json" },
        text: () => new Promise(() => {}),
      })),
    );
    const read = loadWorkspaceQuickChoices().then(
      () => "resolved",
      () => "failed",
    );
    await vi.advanceTimersByTimeAsync(6000);
    expect(await read).toBe("failed");
  });
});
