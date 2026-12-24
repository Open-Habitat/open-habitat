import { afterEach, expect, it, vi } from "vitest";
import { shownSettingsSections } from "../app/settingsIndex";
import { v1LanguageChoices } from "../contracts/v1.generated";
import { factsText } from "../text/facts";
import { landingText } from "../text/landing";
import { languageSettingsText } from "../text/languageSettings";
import {
  browserLanguage,
  type Catalog,
  catalog,
  currentLanguage,
  isLanguageChoice,
  type Language,
  languageChoices,
  loadLanguage,
  locale,
  plural,
  resetLanguageForTests,
  textNow,
} from ".";
import { languages, selectableLanguages } from "./languages";

afterEach(() => {
  resetLanguageForTests("fi");
  localStorage.clear();
});

it("offers exactly the languages the contract accepts, and never the pseudo-locale", () => {
  // The contract also accepts the legacy alias en, which is not offered.
  expect([...languageChoices, "en"].sort()).toEqual(
    [...v1LanguageChoices].sort(),
  );
  expect(isLanguageChoice("en-XA")).toBe(false);
  for (const l of languages)
    expect(isLanguageChoice(l.tag)).toBe(l.source !== "pseudo");
});

/** Runs the static landing's script against the built page's markup. */
async function paintLanding(remembered: string | null, browser: string) {
  const { readFileSync } = await import("node:fs");
  document.body.innerHTML =
    readFileSync("index.html", "utf8").match(
      /<div id="root">.*<\/div>(?=<script)/s,
    )?.[0] ?? "";
  const say = document.querySelector(".ah-landing-say");
  const before = say?.textContent?.trim();
  if (remembered) localStorage.setItem("nah:language", remembered);
  vi.spyOn(navigator, "languages", "get").mockReturnValue([browser]);
  vi.useFakeTimers();
  try {
    new Function(readFileSync("public/landing-bootstrap.js", "utf8"))();
    vi.advanceTimersByTime(8000);
  } finally {
    vi.useRealTimers();
    vi.restoreAllMocks();
  }
  return {
    before,
    lang: document.documentElement.lang,
    connecting: say?.textContent,
    slow: document.querySelector(".ah-landing-more")?.textContent,
  };
}

it("paints the static landing in the remembered language, or the browser's", {
  timeout: 30_000,
}, async () => {
  for (const { tag } of selectableLanguages) await loadLanguage(tag);
  const painted = (tag: Language) => ({
    // Nothing is said in a language before the script has chosen it.
    before: "",
    lang: tag,
    connecting: landingText[tag].connecting,
    slow: landingText[tag].slow,
  });
  for (const { tag } of selectableLanguages)
    expect(await paintLanding(tag, "sv-SE")).toEqual(painted(tag));
  for (const browser of [
    "fi-FI",
    "en-GB",
    "en-AU",
    "sv-SE",
    "zh",
    "zh-CN",
    "zh-Hans-HK",
    "zh-Hant",
    "zh-HK",
    "zh-TW",
    "ja",
    "ja-JP",
  ]) {
    localStorage.clear();
    expect(await paintLanding(null, browser), browser).toEqual(
      painted(browserLanguage([browser])),
    );
  }
});

it("falls back to other when a language's rule picks a form it does not need", () => {
  // Chinese writes only other; Finnish here gives only other as well.
  expect(plural("fi", 1, { other: "tiedostoa" })).toBe("tiedostoa");
  expect(plural("en-US", 1, { one: "file", other: "files" })).toBe("file");
  expect(plural("en-US", 0, { one: "file", other: "files" })).toBe("files");
});

const catalogs = Object.values(
  import.meta.glob<Record<string, unknown>>("../text/*.{ts,tsx}", {
    eager: true,
  }),
).flatMap((exports) =>
  Object.values(exports).filter(
    (v): v is Catalog<object> =>
      !!v && typeof v === "object" && "fi" in v && "en-US" in v,
  ),
);

function shape(value: unknown): unknown {
  if (typeof value === "function") return "function";
  if (Array.isArray(value)) return value.map(shape);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, shape(v)]),
    );
  return typeof value;
}

it("generates the pseudo-locale for every catalog, with US English's shape", async () => {
  await loadLanguage("en-XA");
  expect(catalogs.length).toBeGreaterThan(100);
  for (const c of catalogs)
    expect(shape(c["en-XA"])).toEqual(shape(c["en-US"]));
  resetLanguageForTests("en-XA");
  const t = textNow(languageSettingsText);
  expect(t.label).toMatch(/^\[Ļáñĝûáĝé ~+\]$/);
  expect(t.beta("x")).toMatch(/^\[.*~+\]$/);
  // The separator is a catalog message too, so it is generated.
  expect(textNow(factsText).separator).not.toBe(" · ");
  // The settings index names its sections in the loaded language.
  expect(shownSettingsSections("en-XA")[0].label).toMatch(/^\[/);
  // Text inside a JSX message is generated too; code stays an identifier.
  const { gitIdentityText } = await import("../text/gitIdentity");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const desc = renderToStaticMarkup(
    gitIdentityText["en-XA"].desc(<code>~/.gitconfig</code>) as never,
  );
  expect(desc).toMatch(/^\[.*Ţĥé.*<code>~\/\.gitconfig<\/code>.*\]$/);
  // A catalog whose module loads after the language still gets it.
  const late = catalog({ word: "sana" }, { word: "word" });
  expect(late["en-XA"].word).toMatch(/^\[ŵöŕð ~+\]$/);
});

it("refuses to load a language without messages", async () => {
  await expect(loadLanguage("zz" as never)).rejects.toThrow();
});

it("switches to a language only after its messages have loaded", async () => {
  vi.resetModules();
  localStorage.setItem("nah:language-override", "en-XA");
  const fresh = await import(".");
  // Until the chunk answers the page stays in a bundled language.
  expect(fresh.currentLanguage()).toBe("en-US");
  await fresh.loadLanguage("en-XA");
  await vi.waitFor(() => expect(fresh.currentLanguage()).toBe("en-XA"));
  expect(document.documentElement.lang).toBe("en-XA");
  // The override wins over a person's choice and is never theirs.
  fresh.setPersonalLanguage("fi");
  expect(fresh.currentLanguage()).toBe("en-XA");
  expect(currentLanguage()).toBe("fi");
});

it("types a further language's messages by the catalog it translates", () => {
  const text = catalog(
    { files: (n: number) => `${n} tiedostoa`, title: "Otsikko" },
    { files: (n) => `${n} files`, title: "Title" },
  );
  // A missing message is a compile error, as it is for English.
  // @ts-expect-error title is missing
  locale("en-XA", text, { files: (n: number) => `${n}` });
  // So is a message with another signature.
  // @ts-expect-error files takes a number
  locale("en-XA", text, { files: (n: string) => n, title: "x" });
  const translated = locale("en-XA", text, {
    files: (n) => `${n} ƒîļéš`,
    title: "Ţîţļé",
  });
  expect(translated).toBe(text);
  expect(text["en-XA"].files(2)).toBe("2 ƒîļéš");
});

it("never remembers the pseudo-locale as the language of the next load", async () => {
  vi.resetModules();
  localStorage.setItem("nah:language", "en-GB");
  localStorage.setItem("nah:language-override", "en-XA");
  const fresh = await import(".");
  await fresh.loadLanguage("en-XA");
  await vi.waitFor(() => expect(fresh.currentLanguage()).toBe("en-XA"));
  expect(localStorage.getItem("nah:language")).toBe("en-GB");
});

it("is ready once a remembered language that is not bundled can be shown", async () => {
  vi.resetModules();
  localStorage.setItem("nah:language", "zh-TW");
  const fresh = await import(".");
  expect(fresh.currentLanguage()).toBe("en-US");
  await fresh.languageReady();
  expect(fresh.currentLanguage()).toBe("zh-TW");
});
