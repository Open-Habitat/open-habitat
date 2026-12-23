import { describe, expect, it } from "vitest";
import { lineReviewText } from "../text/lineReview";
import {
  checkPlace,
  formatReviewMessage,
  numberedPatch,
  type ReviewCheck,
  type ReviewEdit,
  selectRange,
} from "./lineReview";

const labels = lineReviewText["en-US"].message;
const comment = (
  id: string,
  path: string,
  line: number,
  lines: string[],
  side: "before" | "after" = "after",
): ReviewEdit => ({
  id,
  place: { path, line, lines, side, turn: "turn", row: `1:${side}:${line}` },
  text: `Comment ${id}.`,
});

describe("numbered review places", () => {
  it("keeps hunk offsets, old/new coordinates and blank lines", () => {
    const rows = numberedPatch(`diff --git a/file b/file
--- a/file
+++ b/file
@@ -5,3 +6,4 @@ heading
 a
-old
+new
+
 b
@@ -82,0 +85,1 @@
+later
\\ No newline at end of file
`);
    expect(
      rows.map(({ hunk, kind, line, text }) => [hunk, kind, line, text]),
    ).toEqual([
      [1, " ", 6, "a"],
      [1, "-", 6, "old"],
      [1, "+", 7, "new"],
      [1, "+", 8, ""],
      [1, " ", 9, "b"],
      [2, "+", 85, "later"],
    ]);
    expect(selectRange(rows, rows[4], rows[0])?.map((row) => row.text)).toEqual(
      ["a", "new", "", "b"],
    );
    expect(selectRange(rows, rows[1], rows[2])).toBeUndefined();
    expect(selectRange(rows, rows[4], rows[5])).toBeUndefined();
  });

  it("distinguishes unchanged, moved, changed, missing, and unverified places", () => {
    const { place } = comment("a", "example.ts", 2, ["old", "same"]);
    expect(checkPlace(place, ["header", "old", "same"])).toEqual({
      kind: "same",
    });
    expect(checkPlace(place, ["one", "two", "old", "same"])).toMatchObject({
      kind: "moved",
      line: 3,
    });
    expect(
      checkPlace(place, [
        "header",
        "new",
        "same",
        "old",
        "same",
        "old",
        "same",
      ]),
    ).toEqual({ kind: "changed", line: 2, lines: ["new", "same"] });
    expect(checkPlace(place, ["header"])).toEqual({ kind: "missing" });
    expect(checkPlace(place)).toEqual({ kind: "unavailable" });
    expect(checkPlace({ ...place, side: "before" }, [])).toEqual({
      kind: "historical",
    });
  });
});

describe("formatReviewMessage", () => {
  it("groups by file and preserves place order, quotes, and the optional message", () => {
    const result = formatReviewMessage(
      {
        comments: [
          comment("a", "src/file.ts", 10, ["first", "  ```"]),
          comment("b", "gone.md", 3, ["removed"], "before"),
          comment("c", "src/file.ts", 5, ["one"]),
        ],
        note: "  Check them together.  ",
      },
      new Map<string, ReviewCheck>([
        ["a", { kind: "changed", line: 10, lines: ["first", "replacement"] }],
      ]),
      labels,
    );
    expect(result).toBe(
      [
        "## Review comments",
        '### "src/file.ts"',
        "Lines 10–11 in the reviewed version\n\n````\nfirst\n  ```\n````",
        "Location changed: current lines 10–11\n\n```\nfirst\nreplacement\n```",
        "Comment a.",
        "Line 5 in the reviewed version\n\n```\none\n```",
        "Comment c.",
        '### "gone.md"',
        "Deleted line 3 in the version before the change\n\n```\nremoved\n```",
        "Comment b.",
        "Check them together.",
      ].join("\n\n"),
    );
  });

  it("names one line as one line in every language and place", () => {
    const draft = {
      comments: [
        comment("a", "f", 2, ["x"]),
        comment("b", "f", 3, ["x"], "before"),
        comment("c", "f", 4, ["x"]),
      ],
      note: "",
    };
    draft.comments[2].place.updated = true;
    const checks = new Map<string, ReviewCheck>([
      ["a", { kind: "changed", line: 5, lines: ["y"] }],
      ["c", { kind: "moved", line: 6, lines: ["x"] }],
    ]);
    for (const [language, plural] of [
      ["fi", /rivit|riveillä/i],
      ["en-US", /lines/i],
    ] as const)
      expect(
        formatReviewMessage(draft, checks, lineReviewText[language].message),
      ).not.toMatch(plural);
  });

  it("keeps attachment addresses from quoted file content literal", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    const address = `/api/v1/attachments/${id}`;
    const draft = {
      comments: [comment("a", "example.md", 3, [address])],
      note: "",
    };
    const result = formatReviewMessage(draft, new Map(), labels);
    expect(result).not.toContain(address);
    expect(result).toContain(`/api/v1/attachments\\u002f${id}`);
    expect(result).toContain(labels.literalAttachment);
  });

  it("sends places alone and does not invent an updated quote", () => {
    const result = formatReviewMessage(
      {
        comments: [comment("a", "f", 3, ["x"]), comment("b", "f", 9, ["y"])],
        note: " ",
      },
      new Map<string, ReviewCheck>([
        ["a", { kind: "moved", line: 5, lines: ["x"] }],
        ["b", { kind: "missing" }],
      ]),
      labels,
    );
    expect(result).toContain("The same text is now at line 5.");
    expect(result).toContain(
      "The original location no longer exists in the current file.",
    );
    expect(result).not.toContain("Location changed: current lines");
    expect(result.endsWith("Comment b.")).toBe(true);
    expect(
      formatReviewMessage(
        { comments: [], note: "A note by itself" },
        new Map(),
        labels,
      ),
    ).toBe("");
  });
});
