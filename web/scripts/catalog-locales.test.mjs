import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, expect, it } from "vitest";
import {
  catalogLanguages,
  catalogLocales,
  checkLocales,
  localeIndex,
  recordSources,
  sourceCatalogs,
  staleness,
} from "./catalog-locales.mjs";

// A synthetic web/src/text with one ordinary catalog, the settings index
// and the Go-shared experimental catalog, and one further language "xx".
let root;
afterEach(() => root && rmSync(root, { recursive: true, force: true }));

const complete = {
  "demo.ts": `import { locale } from "../../../i18n";
import { demoText } from "../../demo";
export default locale("xx", demoText, {
  title: "Xx",
  files: (n: number) => \`\${n} xx\`,
  nested: { deep: "xx" },
});
`,
  "settingsIndex.ts": `import { settingsIndexLocale } from "../../settingsIndex";
export default settingsIndexLocale("xx", {
  tili: { label: "Xx", rows: { account: { label: "Xx", desc: "Xx" } } },
});
`,
  "experimentalFeatures.ts": `import { locale } from "../../../i18n";
import { experimentalFeaturesText } from "../../experimentalFeatures";
export default locale("xx", experimentalFeaturesText, { feature: "Xx" });
`,
};

function tree(locales = complete) {
  root = mkdtempSync(join(tmpdir(), "catalog-locales-"));
  const text = join(root, "web/src/text");
  mkdirSync(join(text, "locales/xx"), { recursive: true });
  mkdirSync(join(root, "internal/experimental"), { recursive: true });
  writeFileSync(
    join(root, "internal/experimental/catalog.json"),
    JSON.stringify({
      fi: { feature: "Ominaisuus" },
      en: { feature: "Feature" },
    }),
  );
  writeFileSync(
    join(text, "demo.ts"),
    `import { catalog } from "../i18n";
const fi = {
  title: "Otsikko",
  files: (n: number) => \`\${n} tiedostoa\`,
  nested: { deep: "Syvä" },
};
export const demoText = catalog(fi, {
  title: "Title",
  files: (n) => \`\${n} files\`,
  nested: { deep: "Deep" },
});
`,
  );
  writeFileSync(
    join(text, "settingsIndex.ts"),
    `export const settingsIndexEnglish = {
  tili: { label: "Account", rows: { account: { label: "Profile", desc: "Name" } } },
};
`,
  );
  writeFileSync(
    join(text, "experimentalFeatures.ts"),
    `import copy from "../../../internal/experimental/catalog.json";
import { catalog } from "../i18n";
export const experimentalFeaturesText = catalog(copy.fi, copy.en);
`,
  );
  writeFileSync(join(text, "locales/xx/index.ts"), localeIndex);
  for (const [name, source] of Object.entries(locales))
    writeFileSync(join(text, "locales/xx", name), source);
  return text;
}

it("accepts a further language that translates every catalog and message", () => {
  expect(checkLocales(tree(), ["xx"])).toEqual([]);
});

it("refuses a language with a missing message, catalog or chunk index", () => {
  const text = tree({
    ...complete,
    "demo.ts": complete["demo.ts"].replace('  nested: { deep: "xx" },\n', ""),
  });
  expect(checkLocales(text, ["xx"])).toEqual([
    "xx/demo.ts: demo.ts#demoText.nested.deep is missing",
  ]);
  const { "settingsIndex.ts": _, ...withoutIndex } = complete;
  expect(checkLocales(tree(withoutIndex), ["xx"])).toEqual([
    "xx: settingsIndex.ts#settingsIndexText has no translation",
  ]);
  const typed = tree({
    ...complete,
    "demo.ts": complete["demo.ts"].replace(
      "files: (n: number) => `$" + "{n} xx`",
      'files: "xx"',
    ),
  });
  expect(checkLocales(typed, ["xx"])).toEqual([
    "xx/demo.ts: demo.ts#demoText.files is a string, Finnish has a function",
  ]);
  expect(checkLocales(tree(), ["yy"])).toEqual([
    "yy: no locales/yy/ directory",
  ]);
  // A registration that never runs when the chunk imports the module.
  const deferred = tree({
    ...complete,
    "demo.ts": complete["demo.ts"].replace(
      "export default locale(",
      "export default () => locale(",
    ),
  });
  expect(() => checkLocales(deferred, ["xx"])).toThrow(/must run when/);
});

it("checks assigned modules before the rest of the language is present", () => {
  const text = tree({ "demo.ts": complete["demo.ts"] });
  rmSync(join(text, "locales/xx/index.ts"));
  expect(checkLocales(text, ["xx"], ["demo.ts"])).toEqual([]);
  expect(checkLocales(text, ["xx"], ["settingsIndex.ts"])).toContain(
    "xx/settingsIndex.ts: no translation file",
  );
});

it("fails vite build on an incomplete language", () => {
  const text = tree({
    ...complete,
    "demo.ts": complete["demo.ts"].replace('  title: "Xx",\n', ""),
  });
  const plugin = catalogLocales({ textDir: text, tags: ["xx"] });
  const context = {
    error(message) {
      throw new Error(message);
    },
  };
  expect(() => plugin.buildStart.call(context)).toThrow(
    /demo\.ts#demoText\.title is missing/,
  );
  const ok = catalogLocales({ textDir: tree(), tags: ["xx"] });
  expect(() => ok.buildStart.call(context)).not.toThrow();
});

it("reads every catalog of the real tree", () => {
  const catalogs = sourceCatalogs(resolve("src/text"));
  expect(catalogs.size).toBeGreaterThan(200);
  expect(
    catalogs.get("settingsIndex.ts#settingsIndexText")?.size,
  ).toBeGreaterThan(100);
});

it("reads the languages the build checks from src/i18n/languages.ts", () => {
  // Bundled languages and en-XA are not loaded from text/locales.
  expect(catalogLanguages(resolve("src/i18n/languages.ts"))).toEqual([
    "zh-CN",
    "zh-TW",
    "ja",
  ]);
  const file = join(mkdtempSync(join(tmpdir(), "languages-")), "languages.ts");
  writeFileSync(
    file,
    `export const languages = [
  { tag: "fi", source: "bundled" },
  { tag: "zz-ZZ", source: "catalogs", status: "beta" },
] as const;
`,
  );
  expect(catalogLanguages(file)).toEqual(["zz-ZZ"]);
  rmSync(join(file, ".."), { recursive: true, force: true });
});

it("reports untranslated messages and translations whose English changed", () => {
  const text = tree({
    ...complete,
    "demo.ts": complete["demo.ts"].replace('  title: "Xx",\n', ""),
  });
  const rows = (title) => [
    { key: "demo.ts#demoText.title", "en-US": { source: title } },
    {
      key: "demo.ts#demoText.files",
      "en-US": { source: "(n) => n files" },
    },
    { key: "demo.ts#demoText.nested.deep", "en-US": { source: "Deep" } },
  ];
  // Nothing recorded yet: every translated message is unconfirmed.
  expect(staleness(text, "xx", rows("Title"))).toEqual({
    language: "xx",
    untranslated: ["demo.ts#demoText.title"],
    changed: ["demo.ts#demoText.files", "demo.ts#demoText.nested.deep"],
  });
  expect(recordSources(text, "xx", rows("Title"))).toBe(2);
  expect(staleness(text, "xx", rows("Title")).changed).toEqual([]);
  const edited = rows("Title");
  edited[2]["en-US"].source = "Deeper";
  expect(staleness(text, "xx", edited).changed).toEqual([
    "demo.ts#demoText.nested.deep",
  ]);
  // A helper the English calls is part of it.
  const helped = rows("Title");
  helped[1]["en-US"].helpers = { unit: "(n) => n" };
  expect(staleness(text, "xx", helped).changed).toEqual([
    "demo.ts#demoText.files",
  ]);
});
