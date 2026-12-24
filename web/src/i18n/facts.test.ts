import { beforeAll, expect, it } from "vitest";
import {
  clauseComma,
  colon,
  fullStop,
  gapAfter,
  listComma,
  quoted,
  sentences,
} from "./facts";
import { loadLanguage, resetLanguageForTests } from "./index";

beforeAll(async () => {
  await loadLanguage("zh-CN");
  await loadLanguage("zh-TW");
  await loadLanguage("ja");
});

// Chinese full-width punctuation carries its own space: a typed one after it
// shows as a hole in the line. After a word or Latin punctuation it stays.
it("puts a space between sentences only where the language writes one", () => {
  expect(sentences("Saved.", "Nothing was sent.")).toBe(
    "Saved. Nothing was sent.",
  );
  expect(sentences("已保存。", "没有发送任何内容。")).toBe(
    "已保存。没有发送任何内容。",
  );
  expect(sentences("使用Pi", "Claude")).toBe("使用Pi Claude");
  for (const end of "。！？：；，、）」』")
    expect(gapAfter(`好${end}`)).toBe("");
  expect(gapAfter("v1.2 (abc)")).toBe(" ");
});

it("leaves out the sentences that do not apply, without their space", () => {
  expect(sentences(undefined, "One.", false, "", 0, null, "Two.")).toBe(
    "One. Two.",
  );
  expect(sentences(false, undefined)).toBe("");
  expect(gapAfter("")).toBe("");
});

it("reads the marks around elements in the current language", () => {
  const marks = () =>
    ["a", listComma(), "b", clauseComma(), quoted("c"), colon(), "d"].join("") +
    fullStop();
  resetLanguageForTests("en-US");
  expect(marks()).toBe("a, b, ”c”: d.");
  resetLanguageForTests("zh-CN");
  expect(marks()).toBe("a、b，“c”：d。");
  resetLanguageForTests("zh-TW");
  expect(marks()).toBe("a、b，「c」：d。");
  resetLanguageForTests("ja");
  expect(marks()).toBe("a、b、「c」：d。");
  resetLanguageForTests();
});
