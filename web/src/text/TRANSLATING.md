# Translating the interface

The interface is written in Finnish and US English, with British English as
an overlay, in the `catalog(fi, en, gb)` call of each module here. Every
further language is a directory `locales/<tag>/` with one file per catalog
module. This file says how such a language is made and kept.

## A language is complete, or the build fails

There is no fallback to English and no half-translated interface. A language
arrives whole and every later change writes its new messages in every
language in the same change. Three things enforce it:

- `locale(tag, someText, {...})` is typed by the catalog it imports, so a
  missing, extra or differently typed message is a compile error, as it is
  for English;
- `vite build` runs `scripts/catalog-locales.mjs`, which also refuses a
  catalog that has no `locale()` call at all, and a settings index without
  `settingsIndexLocale()`;
- `src/i18n/catalogs.test.ts` loads each language and compares it with
  Finnish, and refuses a message left in English by copying.

## Adding a language

1. Add it to `src/i18n/languages.ts` with `source: "catalogs"`,
   `status: "beta"`, its autonym, Intl locale and the browser preferences
   that select it, and add its tag to the `languageChoice` enum in
   `contracts/v1/common.schema.json` (then `go generate ./internal/contracts`)
   and to `site/schema.json`. A test keeps these lists equal.
2. Give it a note in `languageSettings.ts`, which the type check asks for.
3. Create `locales/<tag>/index.ts` exactly as `localeIndex` in
   `scripts/catalog-locales.mjs`, and one file per module:

   ```ts
   // locales/<tag>/composer.ts
   import { locale } from "../../../i18n";
   import { composerText } from "../../composer";

   export default locale("<tag>", composerText, {
     send: "…",
     tooManyFiles: (count: number) => `…${count}…`,
   });
   ```

   A module with several catalogs calls `locale()` once for each; the
   settings index is `settingsIndexLocale("<tag>", {...})` with the shape of
   `settingsIndexEnglish`.
4. Write `locales/<tag>/GLOSSARY.md`: the established words for the
   product's terms (workspace, conversation, agent, your turn, running,
   settings, sign out, repository). Use the terms people of that language
   already use for AI tools, not literal translations.
5. Typography that the language needs goes under `:lang(<tag>)` in
   `design-system/tokens/typography.css`: a named system font stack after
   Instrument Sans, line heights, and `--ah-tracking-caps: 0` with
   `--ah-caps: none` for a script without letter case.

`node web/scripts/catalog-translate.mjs --extract <tag>` lists every message
in Finnish, US and UK English beside the language's own, as the source of a
translation pass; translate from US English with Finnish beside it for
meaning. Before the new language is registered, `node web/scripts/catalog-translate.mjs --check <tag> <module.ts>...` checks that the named modules provide all their messages. The complete build and type check still run once every module is present.

## Writing messages

- A catalog holds whole sentences. A value, a link or a code element enters
  as an argument (`(date: string) =>`, `(file: ReactNode) =>`), and the
  component adds no words, spaces or punctuation around it, because word
  order and punctuation differ between languages (a full-width colon carries
  its own space).
- Where a component does set two whole sentences, or a label and an element,
  one after another, `sentences()` and `gapAfter()` in `i18n/facts.ts` put the
  space between them, because full-width punctuation carries its own;
  `listComma()`, `clauseComma()`, `quoted()`, `fullStop()` and `colon()` are
  the marks around elements.
- Units, clock words, separators and date styles are messages too: a stage
  takes `seconds(14)`, not `` `${s} s` `` in a component; facts on one line
  are joined with `factSeparator()`.
- Plurals use `plural(language, n, forms)` with the forms the language's
  `Intl.PluralRules` uses; `other` is always given. A language without
  plurals writes only `other`.
- Identifiers stay as they are and in monospace: paths, commands, key
  names, route slugs, workspace and agent names, product names.
- A language's own name is its autonym in `languages.ts`, the same in every
  interface language.

## Beta, review and staleness

A drafted language is `status: "beta"`, marked so in the language row, until
a native speaker of that variant has reviewed it; then the status becomes
`reviewed`, and only then may an announcement name the language. A request for native
readers names it earlier, because it says what is missing.

The reviewer need not program or read this repository. Native readers are
wanted for every Beta language, and the request to them is public: the
website's pages <https://open-habitat.ai/translate/zh-CN.html>,
<https://open-habitat.ai/translate/zh-TW.html> and
<https://open-habitat.ai/translate/ja.html>. The README and `CONTRIBUTING.md`
ask for readers of each Beta language. Wherever we ask, we say that
AI drafted the translation and that it is marked Beta, that the first parts
matter most and that ten minutes help. Corrections come back by email to
<jari.mustonen@iki.fi>, with the reader's language and region, because a word
that is right in Taiwan may be wrong in Hong Kong. A reader needs no account,
and the corrections do not become public.

**简体中文：** 这份译文由AI起草，目前标为Beta，欢迎母语读者帮忙检查。前面的部分最重要，花十分钟就很有帮助。

**繁體中文：** 這份譯文由AI起草，目前標示為Beta，歡迎母語讀者幫忙檢查。前面的部分最重要，花十分鐘就很有幫助。

**日本語：** この翻訳はAIが下書きしたもので、現在はBetaと表示しています。日本語を母語とする方の確認を歓迎します。最初のほうが最も重要で、10分だけでも助かります。

The website's pages show the newest release (`website/AGENTS.md`). For the
words of your own checkout, make the pages yourself:

```
node web/scripts/native-review.mjs --out DIR <tag> [<tag> ...]
```

It writes `DIR/<tag>.html`, one self-contained file that needs no network and
reads on a phone. It starts from the glossary's words and goes on in reading
order: sign-in and getting started, the sidebar and conversation, permissions
and deletions, then the rest. Each row has the place in the interface, the
English, the translation and an empty field. A message that takes values is
shown with made-up ones, once for each wording it can produce. Corrections
stay in the reviewer's browser until **Copy corrections** puts them on the
clipboard with their message keys. **Send by email** copies the same text and
opens a message to the address shown on the page, with a subject naming the
language and release. A mail link carries the corrections only while the
whole link stays under 1,900 characters, because mail programs cut longer
ones; otherwise its body has the release line and asks the reader to paste
the text that is already on the clipboard. Apply each of your corrections
under its key, look for the same mistake elsewhere, and write the rule in
`GLOSSARY.md` if there is one. The page is output, so it is not committed.

`scripts/native-review-places.mjs` holds the reading order and the name of
each module's place. A new module works without an entry but lands last under
its file name, and the script says so. It also names a message that it could
not call with made-up values and shows only that message's words; a
parameter's sample value goes in `native-review.mjs`.

When an English message changes, a translation may no longer say the same.
`node web/scripts/catalog-translate.mjs --stale <tag>` lists messages that are
untranslated and those translated from English that has changed since the
last `--record <tag>`, which writes `locales/<tag>/.source.json` after a
translation or review pass. `scripts/check-generated.sh` prints the counts
and never fails on them, so an English copy edit is never blocked by a
language its author cannot read.

## The pseudo-locale

`en-XA` is US English accented, 40 % longer and bracketed, generated in the
browser (`src/i18n/pseudo.ts`). It is not offered to people and never sent to
the server; a developer or a test turns it on with
`localStorage.setItem("nah:language-override", "en-XA")` and reloads. Text
that stays plain beside it bypasses the catalogs, and a layout that breaks
cannot take a longer language.
