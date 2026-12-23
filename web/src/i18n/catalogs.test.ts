import { resolve } from "node:path";
import { expect, it } from "vitest";
import { localeTexts } from "../../scripts/catalog-locales.mjs";
import { type Catalog, type LoadedLanguage, loadLanguage } from ".";
import { languages } from "./languages";

// Every catalog under src/text: English has every message Finnish has (the
// compiler checks the shape; this checks nothing was left in Finnish by
// copying), and no English text carries Finnish letters.
const modules = import.meta.glob<Record<string, unknown>>(
  "../text/*.{ts,tsx}",
  {
    eager: true,
  },
);

function strings(value: unknown, path: string, out: [string, string][]) {
  if (typeof value === "string") out.push([path, value]);
  else if (value && typeof value === "object")
    for (const [k, v] of Object.entries(value)) strings(v, `${path}.${k}`, out);
  return out;
}

const catalogs = Object.entries(modules).flatMap(([file, exports]) =>
  Object.entries(exports)
    .filter(([, v]) => !!v && typeof v === "object" && "fi" in v && "en" in v)
    .map(([name, v]) => [`${file}#${name}`, v as Catalog<object>] as const),
);

it("finds the catalogs", () => {
  expect(catalogs.length).toBeGreaterThan(20);
});

const keys = (v: unknown, path = ""): string[] =>
  v && typeof v === "object"
    ? Object.entries(v).flatMap(([k, x]) =>
        typeof x === "function" ? [`${path}.${k}`] : keys(x, `${path}.${k}`),
      )
    : [path];

it.each(catalogs)("%s has an English message for every Finnish one", (_, c) => {
  for (const language of ["en-US", "en-GB"] as const) {
    expect(keys(c[language]).sort()).toEqual(keys(c.fi).sort());
    const finnish = strings(c[language], language, []).filter(([, s]) =>
      /[äöÄÖ]/.test(s),
    );
    expect(finnish).toEqual([]);
    // Regional spelling is the language-choice contract, not fixed UI copy.
    const otherRegion =
      language === "en-US"
        ? /\b(organisations?|organis(?:e|es|ed|ing)|cancelled|cancelling|authorisations?)\b/i
        : /\b(organizations?|canceled|canceling|authorizations?)\b/i;
    expect(
      strings(c[language], language, []).filter(([, s]) => otherRegion.test(s)),
    ).toEqual([]);
  }
});

// Every further language (text/locales/<tag>/): the same messages as
// Finnish once its chunk has loaded, and none left in English by copying.
// A message that is the same in every language (a product or key name)
// is listed here by catalog and key with its reason.
const sameAsEnglish: Record<string, string> = {
  "slack.tsx#slackText.apps": "Exact Slack console label",
  "microsoftLevels.tsx#microsoftLevelsText.alt.register":
    "Exact Microsoft Entra console label",
  "microsoftLevels.tsx#microsoftLevelsText.alt.list":
    "Exact Microsoft Entra console labels",
  "microsoftLevels.tsx#microsoftLevelsText.multiTenant":
    "Exact Microsoft Entra supported account type in the walkthrough",
  "spinoffs.tsx#spinoffsText.header.pr": "GitHub pull request reference prefix",
  "composer.tsx#composerText.workingTip":
    "Only interpolated messages, the Enter key and punctuation",
  "composer.tsx#composerText.workingPlaceholder":
    "Only interpolated messages, the Enter key and punctuation",
};
// Exact external names, key legends and standard units, not an exemption
// for prose merely containing one. Key-specific exceptions are above.
const names = new Set([
  "AI",
  "API",
  "Antigravity",
  "Anthropic",
  "Anthropic API",
  "Apple",
  "Apple（iCloud）",
  "Atlassian",
  "B",
  "ChatGPT",
  "Claude",
  "DeepSeek",
  "DeepSeek API",
  "Dropbox",
  "GB",
  "GiB",
  "Git",
  "GitHub",
  "GitHub ID",
  "GitLab",
  "Gitea",
  "Gmail",
  "Google",
  "Google AI Ultra",
  "Google Drive",
  "Google Gemini",
  "Google Gemini API",
  "Habitat",
  "IPRally",
  "KB",
  "MB",
  "MiB",
  "Markdown",
  "Microsoft",
  "Microsoft 365",
  "OneDrive",
  "Open Habitat",
  "OpenAI",
  "OpenAI API",
  "Outlook",
  "Qwen Token Plan",
  "SharePoint",
  "Slack",
  "SuperGrok",
  "Tailscale",
  "Trello",
  "iCloud",
  "my-project",
  "node_modules",
  "/compact",
  "/new",
  "/reload",
]);
const hasHan = /\p{Script=Han}/u;
// Deliberately conservative: homographs like 著 and 乾 can be valid in
// Simplified Chinese. This is a leftover detector, not a script converter.
const traditionalOnly =
  /[體國語簡對話設網關閉選擇檔權訊錄複刪啟線顯隱開無帳認連結載傳雲應試敗運續將進務請現並檢說覽碼錯處點數頁區個與發這為還聽讓變後轉導報曆標號雜庫組態龍僅證預時長東門]/u;
const identifier = (parts: string[]) =>
  parts
    .filter((part) => /\p{L}/u.test(part))
    .every((part) => names.has(part.trim()));
const excepted = (key: string) => Object.hasOwn(sameAsEnglish, key);

it("uses Simplified Chinese in text, including function and settings-index messages", {
  timeout: 30_000,
}, () => {
  const messages = localeTexts(resolve("src/text"), "zh-CN");
  expect(messages.size).toBeGreaterThan(8000);
  expect(
    [...messages].flatMap(([key, parts]) => {
      const text = parts.join(" ");
      if (traditionalOnly.test(text))
        return [`${key}: Traditional Chinese: ${text}`];
      if (!hasHan.test(text) && !identifier(parts) && !excepted(key))
        return [`${key}: no Han text: ${text}`];
      return [];
    }),
  ).toEqual([]);
});
const further = languages.filter(
  (l) => (l.source as string) === "catalogs",
) as readonly { tag: LoadedLanguage }[];

it.each(further.map((l) => [l.tag] as const))(
  "%s translates every catalog and every message",
  { timeout: 30_000 },
  async (tag) => {
    await loadLanguage(tag);
    for (const [name, c] of catalogs) {
      expect(keys(c[tag]).sort(), name).toEqual(keys(c.fi).sort());
      const english = new Map(strings(c["en-US"], "", []));
      const copied = strings(c[tag], "", []).filter(
        ([path, s]) =>
          /\p{L}{3}/u.test(s) &&
          english.get(path) === s &&
          !excepted(`${name.replace("../text/", "")}${path}`) &&
          !(tag === "zh-CN" && identifier([s])),
      );
      expect(copied, name).toEqual([]);
    }
  },
);
