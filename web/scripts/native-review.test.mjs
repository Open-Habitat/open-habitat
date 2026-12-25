import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";
import { localeMessages } from "./catalog-locales.mjs";
import { glossaryRows, messageCases, readReview } from "./native-review.mjs";
import { mailtoLink, reviewPage } from "./native-review-page.mjs";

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

const mail = (entries, limit) =>
  mailtoLink({
    tag: "zh-CN",
    autonym: "简体中文",
    version: "v0.1.26",
    subject: "Open Habitat 翻译修改：{language}（{version}）",
    paste: "修改内容太长，无法放进邮件链接。修改已复制到剪贴板，请粘贴在这里。",
    entries,
    limit,
  });
const entry = (correction) => ({
  key: "m.ts#catalog.hello",
  en: ["Hello"],
  own: ["你好"],
  correction,
});

it("opens an email with the language, release and corrections that fit", () => {
  const result = mail([entry("你好"), entry("世界")]);
  expect(result.truncated).toBe(false);
  expect(result.href.length).toBeLessThan(1900);
  const [subject, body] = result.href
    .slice(result.href.indexOf("?") + 1)
    .split("&")
    .map((part) => decodeURIComponent(part.split("=")[1]));
  expect(subject).toBe("Open Habitat 翻译修改：简体中文（v0.1.26）");
  expect(body).toContain("Open Habitat zh-CN (v0.1.26)");
  expect(body).toContain("m.ts#catalog.hello");
  expect(body).toContain("Correction: 你好");
  expect(body).toContain("Correction: 世界");
  expect(result.full).toBe(body);
});

it("asks for a paste when the encoded link would reach 1,900 characters", () => {
  const empty = mail([entry("")]);
  const fit = 1900 - empty.href.length;
  const short = mail([entry("a".repeat(fit - 1))]);
  const long = mail([entry("a".repeat(fit))]);
  expect(short.href.length).toBe(1899);
  expect(short.truncated).toBe(false);
  expect(long.href.length).toBeLessThan(1900);
  expect(long.truncated).toBe(true);
  const body = decodeURIComponent(long.href.split("&body=")[1]);
  expect(body).not.toContain("Correction:");
  expect(body).not.toContain("a".repeat(fit));
  expect(long.full).toContain(`Correction: ${"a".repeat(fit)}`);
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
