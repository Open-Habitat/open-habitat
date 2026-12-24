import { expect, it } from "vitest";
import { openQuestionsText } from "../text/openQuestions";
import "../text/locales/ja/openQuestions";
import "../text/locales/zh-CN/openQuestions";
import "../text/locales/zh-TW/openQuestions";

it.each(["fi", "en-US", "en-GB", "zh-CN", "zh-TW", "ja"] as const)(
  "keeps the previous recommendation label intact in %s",
  (language) => {
    for (const prior of ["Saturday 9 Jan.", "Version 2", "候補。", "Wait!"]) {
      expect(
        openQuestionsText[language].recommendationWas(prior).endsWith(prior),
      ).toBe(true);
    }
  },
);
