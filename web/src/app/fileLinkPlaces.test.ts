import { describe, expect, it } from "vitest";
import { homeOf, placeFileRef } from "./fileLinkPlaces";

// Synthetic workspaces of one person.
const workspaces = [
  {
    workspace_id: "ws_api00000001",
    name: "api",
    path: "/home/alice/src/api",
    presence: "present",
    worktrees: [
      { worktree_id: "ws_apifix00001", path: "/home/alice/src/api/.trees/fix" },
      { worktree_id: "ws_apiwide0001", path: "/home/alice/work/api-wide" },
    ],
  },
  {
    workspace_id: "ws_web00000001",
    name: "web",
    path: "/home/alice/src/web",
    presence: "present",
  },
  {
    workspace_id: "ws_gone0000001",
    name: "gone",
    path: "/home/alice/src/gone",
    presence: "missing",
  },
];
const home = homeOf(workspaces);

describe("placing a home-path link in a workspace", () => {
  it("reads the home from a checkout under src", () => {
    expect(home).toBe("/home/alice");
    expect(homeOf([])).toBeUndefined();
  });

  it("opens a file of another workspace relative to it, keeping its lines", () => {
    expect(
      placeFileRef(
        { path: "~/src/web/app/main.ts", line: 12, end: 14, home: true },
        workspaces,
        home,
      ),
    ).toEqual({
      workspace: "ws_web00000001",
      ref: { path: "app/main.ts", line: 12, end: 14 },
    });
  });

  it("keeps spaces and non-ASCII letters of the name inside the workspace", () => {
    expect(
      placeFileRef(
        { path: "~/src/web/Kevät 2026/Pöytäkirja.md", line: 3, home: true },
        workspaces,
        home,
      ),
    ).toEqual({
      workspace: "ws_web00000001",
      ref: { path: "Kevät 2026/Pöytäkirja.md", line: 3 },
    });
  });

  it("prefers the innermost place, also a worktree outside src", () => {
    expect(
      placeFileRef(
        { path: "~/src/api/.trees/fix/go.mod", home: true },
        workspaces,
        home,
      )?.workspace,
    ).toBe("ws_apifix00001");
    expect(
      placeFileRef(
        { path: "~/work/api-wide/README.md", home: true },
        workspaces,
        home,
      ),
    ).toEqual({ workspace: "ws_apiwide0001", ref: { path: "README.md" } });
  });

  it("places an absolute path in a workspace by its checkout path", () => {
    expect(
      placeFileRef(
        { path: "/home/alice/src/web/a.ts", line: 2, home: true },
        workspaces,
        home,
      ),
    ).toEqual({ workspace: "ws_web00000001", ref: { path: "a.ts", line: 2 } });
    // Without a known home there is no checkout path to compare with.
    expect(
      placeFileRef(
        { path: "/home/alice/src/web/a.ts", home: true },
        [],
        undefined,
      ),
    ).toBeNull();
  });

  it("leaves paths in no present workspace to the read-only viewer", () => {
    for (const path of [
      "~/attachments/report.pdf",
      "~/src/gone/a.ts",
      "~/src/apiextra/a.ts",
      "~/src/unknown/a.ts",
      "/etc/app.conf",
      "/home/bob/src/web/a.ts",
    ])
      expect(placeFileRef({ path, home: true }, workspaces, home)).toBeNull();
    // A workspace-relative reference is not placed by home path.
    expect(placeFileRef({ path: "src/web/a.ts" }, workspaces, home)).toBeNull();
  });

  it("keeps a workspace root folder link in the workspace", () => {
    expect(
      placeFileRef({ path: "~/src/web/", home: true }, workspaces, home),
    ).toEqual({ workspace: "ws_web00000001", ref: { path: "/" } });
  });

  it("still finds ~/src/<name> when no checkout path is known", () => {
    const bare = [
      { workspace_id: "ws_web00000001", name: "web", presence: "present" },
    ];
    expect(
      placeFileRef(
        { path: "~/src/web/a.ts", line: 3, home: true },
        bare,
        homeOf(bare),
      ),
    ).toEqual({ workspace: "ws_web00000001", ref: { path: "a.ts", line: 3 } });
  });
});
