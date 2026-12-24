---
created: 2026-11-24
updated: 2026-12-24
type: feature
reporter: Jari
status: testing
priority: normal
provenance: chat
source_ref: chat:2026-11-24/chinese-interface
lane: i18n
lane_seq: 1
preparation: ready
---

# Chinese interface (zh-CN, zh-TW), after opening the text catalogs to more languages

## Description

## What Jari asked (24.11.2026)

A Chinese-language interface, as part of preparing Open Habitat for Chinese
users.

## Two steps

**1. Open the catalogs to more languages.** Today strings live in 197
TypeScript catalogs under `web/src/text/`, Finnish defines the keys,
`web/src/i18n/index.ts` fixes `Language` to Finnish and English variants, and
`catalog(fi, en, gb)` takes exactly those. Adding any language means changing
all 197 call sites, and there is no fallback for a partial language. The
smallest change (private launch-readiness review, 24.11.2026, section 5):

- additional languages as one directory per language and one file per module
  (`web/src/text/locales/<lang>/<module>.ts`), **complete or the build fails**,
  exactly as Finnish and English are today (Jari 24.11.: no fallback to
  English, no half-translated interface). A new language arrives whole, as an
  agent-drafted catalog that native speakers then review; a new string in a
  feature change is written in every language in the same change, and the
  type check refuses it otherwise;
- an English-side extract for translators (`web/scripts/catalog-review.mjs`
  already extracts Finnish, US and UK side by side) and a "what is
  untranslated in <lang>" report;
- `plural()` widened to the `Intl.PluralRules` categories (Chinese needs only
  `other`, but the change is needed for most other languages);
- a language choice in Settings and in `browserLanguage()`, and `localeOf()`
  for dates and numbers;
- a `TRANSLATING.md`.

**2. zh-CN and zh-TW.** Simplified Chinese for the mainland and Traditional
Chinese for Taiwan (Taiwan can use the product as it is today; only the
language is missing). Complete agent-drafted catalogs, marked beta until native
speakers of each variant have reviewed them, before any Chinese-language announcement names them.
Chinese IME input in the composer and dictation checked. Server-side texts
(Go, Pi extensions) that the catalogs do not cover are listed, as the
`translation-coverage-check` item already noted.

## Why

Chinese forums forbid AI-written posts and readers expect a product they can
use in their own language; the agent already answers in Chinese, the
interface around it does not. The same catalog opening makes Japanese and
Korean possible and lets an English announcement invite translators honestly.

### 2026-11-28 · @jari (via conductor)

Prototype it, then plan a good code-level implementation (catalogs open to more languages).

### 2026-11-29 · @jari (via conductor)

Jari 29.11.2026: the system font (B). Use established terms (智能体 in zh-CN). Pseudo-locale in stage 1: yes. Next: stages 0-1 of design.md.

## Comments

### 2026-11-29T06:45:11Z · @conductor

29.11.2026: stages 0–1 landed (catalogs open to more languages, en-XA pseudo-locale, build refuses an incomplete language); stage 2 (zh-CN) waits for Jari's go. See result.md.

## Decisions

### 2026-12-23T19:29:26Z · @jari

(via conductor) Jari 23.12.2026: go for the Chinese translation as unattended night work. Stage 2 (zh-CN) first, complete and marked Beta; stage 3 (zh-TW) follows once stage 2 has landed. Stage 4, native review, stays external.

### 2026-12-24T02:59:40Z · @jari

(via conductor) Jari 24.12.2026: have the screens of both variants gone through one at a time for how they look, and ask for native readers publicly as part of the release work.
