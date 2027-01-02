import { resolve } from "node:path";
import { expect, it } from "vitest";
import { localeTexts } from "../../scripts/catalog-locales.mjs";
import { newShellText } from "../text/newShell";
import { serverBrowserText } from "../text/serverBrowser";
import { type Catalog, type LoadedLanguage, loadLanguage } from ".";
import { languages, selectableLanguages } from "./languages";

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
  "devices.ts#devicesText.qr": "Taiwanese usage keeps QR Code in Latin",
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
  "Gist",
  "GitLab",
  "Gitea",
  "Gmail",
  "Google",
  "Google AI Ultra",
  "Google Drive",
  "Google Gemini",
  "Google Gemini API",
  "Habitat",
  "ID",
  "IPRally",
  "Zoom",
  "KB",
  "MB",
  "MiB",
  "Markdown",
  "Microsoft",
  "Microsoft 365",
  "OK",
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
  "/aside",
  "aside",
  "sivu",
]);
const hasHan = /\p{Script=Han}/u;
// Deliberately conservative: homographs like 著 and 乾 can be valid in
// Simplified Chinese. This is a leftover detector, not a script converter.
const traditionalOnly =
  /[體國語簡對話設網關閉選擇檔權訊錄複刪啟線顯隱開無帳認連結載傳雲應試敗運續將進務請現並檢說覽碼錯處點數頁區個與發這為還聽讓變後轉導報曆標號雜庫組態龍僅證預時長東門]/u;
// The other direction, equally conservative: 后, 里, 云, 台, 准, 只 and the
// like are also Traditional characters and are left out.
const simplifiedOnly =
  /[体国语简对话设网关闭选择权讯录删启线显隐开无帐账认连结载传应试败运续将进务请现并检说览码错处点数页区个与发这为还听让变转导报历标号杂库组态龙仅证预时长东门档储规则务贴图钥栏终执间题团队际类样费额读写过边临级统维护异测评]/u;
// Mainland product vocabulary that a character conversion leaves behind, with
// the Taiwanese word in locales/zh-TW/GLOSSARY.md. A short list of words with
// no ordinary Taiwanese use in this interface, not a judgment of the prose.
const mainlandTerms =
  /智能|智慧體|默認|服務器|軟件|硬件|文件夾|信息|賬號|賬戶|登錄|退出登|屏幕|鼠標|網絡|數據(?!機)|源代碼|代碼庫|鏈接|支持|質量|視頻|設置|保存|刷新|加載|歸檔|菜單|標籤頁|側欄|(?<!租)用戶(?!端)|創建|新建|緩存|進程|線程|插件|配置|倉庫|克隆|拉取請求|優化|硬盤|內存|剪貼板|搜索|回收站|令牌|提供商|界面|當前|隊列|發件箱|郵箱|調用|日誌|端口|域名|粘貼|激活|實時|兼容|窗口|響應|運行|會話|訪問|發送|身份|套餐|滾動|站點|導航|主目錄|通訊錄|(?<!一般 › )共享|後台|臺|[“”‘’]/u;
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

it("uses Traditional Chinese and Taiwanese vocabulary in every zh-TW message", {
  timeout: 30_000,
}, () => {
  const messages = localeTexts(resolve("src/text"), "zh-TW");
  expect(messages.size).toBeGreaterThan(8000);
  expect(
    [...messages].flatMap(([key, parts]) => {
      const text = parts.join(" ");
      if (simplifiedOnly.test(text))
        return [`${key}: Simplified Chinese: ${text}`];
      const term = mainlandTerms.exec(text)?.[0];
      if (term) return [`${key}: mainland term ${term}: ${text}`];
      if (!hasHan.test(text) && !identifier(parts) && !excepted(key))
        return [`${key}: no Han text: ${text}`];
      return [];
    }),
  ).toEqual([]);
});

const japanese =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー、。「」（）：？]/u;
// What a Japanese text never holds here (locales/ja/GLOSSARY.md), each a
// mechanical slip rather than a judgment of the prose: another character
// width, Chinese quotation marks, a typed space beside a Latin word, and the
// other spelling of a word the glossary settles.
const japaneseSlips: Record<string, RegExp> = {
  "full-width Latin or digits": /[Ａ-Ｚａ-ｚ０-９]/u,
  "half-width kana": /[ｦ-ﾟ]/u,
  punctuation: /[！，．；“”‘’]/u,
  "space after full-width punctuation": /[、。「」（）：？] (?!·)/u,
  "typed space beside Latin":
    /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー] [A-Za-z]|[A-Za-z] [\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u,
  "a word the glossary writes otherwise":
    /ログアウト|ログオン|サーバ(?!ー)|(?<!次の|リモート)ユーザ(?!ー)|エディタ(?!ー)|プロバイダ(?!ー)|ブラウザー|フォルダー|レポジトリ|ごみ箱|下さい|出来る|出来ません|全て|既に|致します|ございます/u,
};
// Every Han character of JIS X 0208, which holds the ordinary Japanese ones
// and none of the simplified Chinese forms.
const jisHan = new Set<string>();
{
  const decode = new TextDecoder("shift_jis");
  for (let lead = 0x88; lead <= 0xfc; lead++)
    for (let trail = 0x40; trail <= 0xfc; trail++)
      for (const c of decode.decode(new Uint8Array([lead, trail])))
        if (hasHan.test(c)) jisHan.add(c);
}
// ログイン is the word of the tools and systems that say so themselves: tea and
// glab logins, SSH, macOS Remote Login. Signing in here is サインイン.
const ownLogin =
  /^(gitea|gitlab|integrationsSettings|ownMachines|sshConfigMachines)\.tsx?#/;
// A bare address and a row of key legends keep the space around them.
const spaced = new Set([
  "atlassian.ts#atlassianText.request",
  "switcher.ts#switcherText.foot",
]);
const notJapanese = (text: string) =>
  [...text].filter((c) => hasHan.test(c) && !jisHan.has(c) && c !== "々");
it("writes Japanese by the glossary's characters and settled words", {
  timeout: 30_000,
}, () => {
  const messages = localeTexts(resolve("src/text"), "ja");
  expect(messages.size).toBeGreaterThan(8000);
  expect(
    [...messages].flatMap(([key, parts]) => {
      const text = parts.join("\n");
      const found = Object.entries(japaneseSlips)
        .filter(
          ([name, slip]) =>
            slip.test(text) && !(spaced.has(key) && /Latin$/.test(name)),
        )
        .map(([name]) => `${key}: ${name}: ${text}`);
      if (/ログイン/.test(text) && !ownLogin.test(key))
        found.push(`${key}: ログイン for サインイン: ${text}`);
      if (notJapanese(text).length)
        found.push(`${key}: not Japanese characters: ${text}`);
      if (!japanese.test(text) && !identifier(parts) && !excepted(key))
        found.push(`${key}: no Japanese text: ${text}`);
      return found;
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
          !identifier([s]),
      );
      expect(copied, name).toEqual([]);
    }
  },
);

it("puts the place's own name first in every language's browser waiting text", async () => {
  for (const language of selectableLanguages) {
    await loadLanguage(language.tag);
    const name = newShellText[language.tag].places.browser.trim();
    const wait = serverBrowserText[language.tag].waitFlag;
    expect(wait.startsWith(name), `${language.tag}: ${wait} / ${name}`).toBe(
      true,
    );
  }
});
