import { beforeEach, describe, expect, it } from "vitest";
import { migrateWorkspaceFolds, pruneWorkspaceFolds } from "./workspaceFolds";

// The module's public hook reads and writes the same local storage key the
// page uses; these cases exercise that storage directly through the two
// maintenance helpers and the shape the hook persists.
const key = (binding: string) => `nah:workspaces-parts:${binding}`;
const read = (binding: string) =>
  JSON.parse(localStorage.getItem(key(binding)) ?? "[]") as string[];

describe("workspace part memory", () => {
  beforeEach(() => localStorage.clear());

  it("keeps a deleted workspace's parts out but leaves other pages alone", () => {
    localStorage.setItem(
      key("alice"),
      JSON.stringify([
        "waits",
        "own:ws_gone:settings",
        "own:ws_gone:archive",
        "own:ws_kept:settings",
      ]),
    );
    pruneWorkspaceFolds("alice", new Set(["ws_kept"]));
    expect(read("alice")).toEqual(["waits", "own:ws_kept:settings"]);
  });

  it("carries the opened parts to the durable ID after the first rename", () => {
    localStorage.setItem(
      key("alice"),
      JSON.stringify(["own:ws_new:settings", "own:ws_new:git", "spaces"]),
    );
    migrateWorkspaceFolds("alice", "ws_new", "ws_durable");
    expect(read("alice").sort()).toEqual(
      ["own:ws_durable:git", "own:ws_durable:settings", "spaces"].sort(),
    );
  });

  it("reads nothing as open before the person opens a part", () => {
    expect(read("alice")).toEqual([]);
  });
});
