// The one place in the browser that names an interface language. The
// contract carries the selectable ones as common.schema.json's
// languageChoice enum, which the daemon, the gateway and the site file
// validate against; language.test.ts keeps this list and the enum equal.
//
// A language's messages come from one of three sources:
// - "bundled": Finnish and English, written in every catalog(fi, en, gb)
//   call and shipped in the main bundle;
// - "catalogs": one file per catalog module under
//   text/locales/<tag>/, loaded as one chunk when the language is chosen.
//   The type check and the build (scripts/catalog-locales.mjs) refuse a
//   language that lacks a catalog or a message: there is no fallback;
// - "pseudo": generated from US English (i18n/pseudo.ts), for development
//   and tests only, never offered to a person or sent to the server.

/** Whether native speakers of the variant have reviewed the messages. A
 * beta language is marked so in the language row, and no announcement
 * names it until it is reviewed. */
export type LanguageStatus = "reviewed" | "beta" | "pseudo";

export type LanguageInfo = {
  /** BCP 47 tag, as the contract and `<html lang>` carry it. */
  readonly tag: string;
  /** The language's name in itself, shown the same in every interface
   * language so a person can find their own. */
  readonly autonym: string;
  /** The locale for Intl dates, numbers and plural rules. */
  readonly intl: string;
  readonly source: "bundled" | "catalogs" | "pseudo";
  readonly status: LanguageStatus;
  /** A first browser preference that selects it; the first match in list
   * order wins, and nothing matching means US English. */
  readonly browser?: RegExp;
};

export const languages = [
  {
    tag: "fi",
    autonym: "Suomi",
    intl: "fi-FI",
    source: "bundled",
    status: "reviewed",
    browser: /^fi(-|$)/i,
  },
  {
    tag: "en-US",
    autonym: "English (US)",
    intl: "en-US",
    source: "bundled",
    status: "reviewed",
  },
  {
    tag: "en-GB",
    autonym: "English (UK)",
    intl: "en-GB",
    source: "bundled",
    status: "reviewed",
    browser: /^en-GB(-|$)/i,
  },
  {
    tag: "zh-CN",
    autonym: "简体中文",
    intl: "zh-CN",
    source: "catalogs",
    status: "beta",
    // Do not infer Simplified Chinese from a Traditional Chinese preference.
    browser: /^zh(?:$|-(?!(?:Hant|TW|HK|MO)(?:-|$)))/i,
  },
  {
    tag: "zh-TW",
    autonym: "繁體中文",
    intl: "zh-TW",
    source: "catalogs",
    status: "beta",
    // Hong Kong and Macao read the same script; there is no catalog of
    // their own vocabulary.
    browser: /^zh-(?:Hant|TW|HK|MO)(?:-|$)/i,
  },
  {
    tag: "ja",
    autonym: "日本語",
    intl: "ja-JP",
    source: "catalogs",
    status: "beta",
    browser: /^ja(-|$)/i,
  },
  {
    // Accented, longer and bracketed US English: shows text that bypasses
    // the catalogs and layouts that cannot take a longer language.
    tag: "en-XA",
    autonym: "[Ëñğļîšĥ (XA)]",
    intl: "en-US",
    source: "pseudo",
    status: "pseudo",
  },
] as const satisfies readonly LanguageInfo[];

type Listed = (typeof languages)[number];

/** A language a person or the server may choose. */
export type SelectableLanguage = Exclude<Listed, { source: "pseudo" }>["tag"];
/** A language whose messages live outside the catalog(fi, en, gb) calls. */
export type LoadedLanguage = Exclude<Listed, { source: "bundled" }>["tag"];

/** The interface languages, in the language row's order. */
export const selectableLanguages = languages.filter(
  (l): l is Extract<Listed, { tag: SelectableLanguage }> =>
    l.source !== "pseudo",
);

/** The language a first browser preference that nothing matches gets. */
export const browserDefault = "en-US" satisfies SelectableLanguage;

export function languageInfo(tag: string): LanguageInfo | undefined {
  return (languages as readonly LanguageInfo[]).find((l) => l.tag === tag);
}
