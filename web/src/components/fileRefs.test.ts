import { describe, expect, it } from "vitest";
import { parseFileRef, parseLinkRef, resolveDocumentRef } from "./fileRefs";

describe("file names with spaces and letters of any script", () => {
  it.each([
    ["docs/Kokous muistio.md:12", { path: "docs/Kokous muistio.md", line: 12 }],
    ["Pöytäkirja.md", { path: "Pöytäkirja.md" }],
    ["./Kokous muistio.md", { path: "Kokous muistio.md" }],
    [
      "muistiot/Kevät 2026/Hallitus - pöytäkirja.md#L3-L5",
      { path: "muistiot/Kevät 2026/Hallitus - pöytäkirja.md", line: 3, end: 5 },
    ],
    ["docs/Omat muistiot/", { path: "docs/Omat muistiot/" }],
    [
      ".agents/skills/Oma taito/SKILL.md",
      { path: ".agents/skills/Oma taito/SKILL.md" },
    ],
    ["文档/说明.md:7-9", { path: "文档/说明.md", line: 7, end: 9 }],
  ])("reads %s as one path", (text, ref) => {
    expect(parseFileRef(text)).toEqual(ref);
  });

  // Code spans that hold a command, several names or a phrase stay code.
  it.each([
    "git add src/main.ts",
    "cat notes.md",
    "Kokous muistio.md",
    "see the notes",
    "src/a.ts and src/b.ts",
    "src/main.ts:12 in web/x.ts",
    "scripts/build.sh --out a.txt",
    "bin/tool -o out.txt",
    "./scripts/test.sh --area web",
    "docs/a.md -> docs/b.md",
    "docs/a.md docs/b.md",
    "docs/Kokous  muistio.md",
    "docs/ muistio.md",
    "example.com/My file.md",
    "docs/Kokous muistio.md:12 ja 14",
    "docs/../Kokous muistio.md",
    "docs/a\tb.md",
    "docs/a;b.md",
  ])("leaves %s alone", (text) => {
    expect(parseFileRef(text)).toBeNull();
  });

  it("takes a destination known to be one name with a space anywhere", () => {
    expect(parseFileRef("Kokous muistio.md", true)).toEqual({
      path: "Kokous muistio.md",
    });
    expect(parseFileRef("report.final draft.md:4", true)).toEqual({
      path: "report.final draft.md",
      line: 4,
    });
    // Being one name does not let it climb or name an address.
    expect(parseFileRef("../Kokous muistio.md", true)).toBeNull();
    expect(parseFileRef("example.com/My file.md", true)).toBeNull();
  });

  it("reads home paths the same way, the home itself rooting the name", () => {
    expect(parseLinkRef("~/src/web/Pöytäkirja 2026.md:3")).toEqual({
      path: "~/src/web/Pöytäkirja 2026.md",
      line: 3,
      home: true,
    });
    expect(parseLinkRef("~/Oma muistio.md")).toEqual({
      path: "~/Oma muistio.md",
      home: true,
    });
    expect(
      parseLinkRef("/home/alice/src/web/Kokous muistio.md", "/home/alice"),
    ).toEqual({ path: "~/src/web/Kokous muistio.md", home: true });
    expect(
      parseLinkRef("/home/bob/src/web/Kokous muistio.md", "/home/alice"),
    ).toEqual({ path: "/home/bob/src/web/Kokous muistio.md", home: true });
    expect(parseLinkRef("/srv/data/report.csv:4")).toEqual({
      path: "/srv/data/report.csv",
      line: 4,
      home: true,
    });
    expect(parseLinkRef("/srv/../etc/a.conf")).toBeNull();
    expect(parseLinkRef("//srv/a.conf")).toBeNull();
    // Without an extension only a Markdown destination below the home is a
    // file; an absolute one may be the app's own address.
    expect(parseLinkRef("~/.config/app/config:3", undefined, true)).toEqual({
      path: "~/.config/app/config",
      line: 3,
      home: true,
    });
    expect(parseLinkRef("~/.config/app/config")).toBeNull();
    expect(parseLinkRef("/help", undefined, true)).toBeNull();
    expect(parseLinkRef("src/Makefile", undefined, true)).toBeNull();
    expect(parseLinkRef("~/src/web/a.ts and ~/src/web/b.ts")).toBeNull();
  });
});

describe("relative links in a document outside a workspace", () => {
  it.each([
    [
      "./sibling.md:3",
      "~/notes/readme.md",
      { path: "~/notes/sibling.md", line: 3, home: true },
    ],
    ["../top.md", "~/notes/readme.md", { path: "~/top.md", home: true }],
    [
      "./Makefile",
      "/srv/notes/readme.md",
      { path: "/srv/notes/Makefile", home: true },
    ],
    [
      "../other/report.pdf#L4-L5",
      "/srv/notes/readme.md",
      { path: "/srv/other/report.pdf", line: 4, end: 5, home: true },
    ],
    ["./sub/", "/srv/notes/readme.md", { path: "/srv/notes/sub/", home: true }],
    [
      "/etc/app.conf",
      "~/notes/readme.md",
      { path: "/etc/app.conf", home: true },
    ],
    ["~/a.md", "/srv/notes/readme.md", { path: "~/a.md", home: true }],
    [
      "../../media/chart.png",
      "docs/guide/readme.md",
      { path: "media/chart.png" },
    ],
    ["./sibling.md:3", "docs/readme.md", { path: "docs/sibling.md", line: 3 }],
    ["../top.md", "docs/readme.md", { path: "top.md" }],
    ["a/../b.md", "docs/readme.md", { path: "docs/b.md" }],
  ])("resolves %s against %s", (text, documentPath, expected) => {
    expect(resolveDocumentRef(text, documentPath)).toEqual(expected);
  });

  it.each([
    ["../outside.md", "~/notes.md"],
    ["../../outside.md", "/etc/app.conf"],
    ["../../outside.md", "docs/readme.md"],
    ["../../../outside.md", "docs/notes/readme.md"],
    ["https://example.test/a.png", "/srv/notes/readme.md"],
    ["//host/share/a.md", "/srv/notes/readme.md"],
    ["#section", "/srv/notes/readme.md"],
    ["docs/a.md#section", "/srv/notes/readme.md"],
  ])("leaves %s alone in %s", (text, documentPath) => {
    expect(resolveDocumentRef(text, documentPath)).toBeNull();
  });
});
