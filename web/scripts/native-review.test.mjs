import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";
import { localeMessages } from "./catalog-locales.mjs";
import { glossaryRows, messageCases, readReview } from "./native-review.mjs";
import { reviewPage } from "./native-review-page.mjs";

const cases = (source, en, own) =>
  messageCases({
    source,
    en,
    own,
    intl: "zh-CN",
    inLanguage: (_, run) => run(),
  });

it("shows each wording of a message once, with the English for the same values", () => {
  expect(
    cases(
      "(n: number, name?: string) => ''",
      (n, name) =>
        `${n === 1 ? "1 file" : `${n} files`}${name ? ` in ${name}` : ""}`,
      (n, name) => (n ? `${name ? `${name}中的` : ""}${n}个文件` : "没有文件"),
    ),
  ).toEqual([
    { en: "3 files in garden-diary", own: "garden-diary中的3个文件" },
    { en: "3 files", own: "3个文件" },
    { en: "0 files in garden-diary", own: "没有文件" },
  ]);
});

it("leaves out a missing value no caller sends and a choice that is not text", () => {
  expect(
    cases(
      "(code: number | undefined) => ''",
      (code) => `Exit code ${code}`,
      (code) => `退出代码${code}`,
    ),
  ).toEqual([{ en: "Exit code 3", own: "退出代码3" }]);
  expect(
    cases(
      "(): boolean => true",
      () => true,
      () => false,
    ),
  ).toBeUndefined();
});

// The website builds the released pages, too late to stop a release that
// cannot make them.
it("brings every message of every language to its page, readable", {
  timeout: 60_000,
}, async () => {
  const tags = readdirSync(resolve("src/text/locales"));
  const { groups } = await readReview(tags);
  for (const tag of tags) {
    const rows = groups[tag].flatMap((g) => g.parts).flatMap((p) => p.rows);
    const expected = localeMessages(resolve("src/text"), tag);
    for (const [key, source] of expected) if (!source) expected.delete(key);
    // Not text: whether an earlier day writes its month as a number.
    expected.delete("conversationTimes.ts#conversationTimesText.numericMonth");
    expect(rows.map((r) => r.key).sort()).toEqual([...expected.keys()].sort());
    expect(rows.filter((r) => !r.cases.some((c) => c.en && c.own))).toEqual([]);
  }
});

it("reads the glossary's words and not its other tables", () => {
  expect(
    glossaryRows(
      "| Concept | Preferred wording | Distinction |\n|---|---|---|\n| Agent / assistant | 智能体 / 助手 | Not 代理. |\n\n| 智能體, 會話 | 代理 |\n",
    ),
  ).toEqual([
    {
      key: "GLOSSARY.md: Agent / assistant",
      spot: "",
      cases: [{ en: "Agent / assistant", own: "智能体 / 助手" }],
    },
  ]);
});

it("keeps message text from becoming markup or script", () => {
  const hostile = '</script><img src=x onerror="1">';
  const html = reviewPage({
    tag: "zh-CN",
    autonym: "简体中文",
    version: "",
    groups: [
      {
        id: "x",
        title: "X",
        parts: [
          {
            place: hostile,
            rows: [
              {
                key: hostile,
                spot: "",
                cases: [{ en: hostile, own: hostile }],
              },
            ],
          },
        ],
      },
    ],
  });
  expect(html).not.toContain("<img");
  expect(html.match(/<\/script>/g)).toHaveLength(1);
  const script = html.slice(
    html.indexOf("<script>") + 8,
    html.indexOf("</script>"),
  );
  expect(() => runInNewContext(`() => {${script}}`)).not.toThrow();
});
