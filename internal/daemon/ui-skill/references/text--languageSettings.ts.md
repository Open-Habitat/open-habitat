# text/languageSettings.ts

Generated from web/src/text/languageSettings.ts; do not edit.

```tsx
import { catalog, type SelectableLanguage } from "../i18n";

// The language rows of Settings: the person's own choice and the server's
// default. A language's own name is always written in that language
// (i18n/languages.ts); its note here is in the interface's language, and a
// language added there is a compile error here until it has a note.
const fi = {
  label: "Kieli",
  desc: "Käyttöliittymän kieli. Koskee kaikkia laitteitasi. Järjestelmä seuraa palvelimen oletusta ja sen jälkeen selaimen kieltä.",
  system: "Järjestelmä",
  systemNote: "Palvelimen oletus, sitten selaimen kieli.",
  serverSystemNote: "Seuraa kunkin selaimen kieltä.",
  notes: {
    fi: "Suomenkielinen käyttöliittymä.",
    "en-US": "Amerikanenglannin kirjoitusasu ja lukumuodot.",
    "en-GB": "Brittienglannin kirjoitusasu ja lukumuodot.",
    "zh-CN": "Yksinkertaistettu kiina.",
    "zh-TW": "Perinteinen kiina, Taiwanin sanasto.",
    ja: "Japaninkielinen käyttöliittymä.",
  } satisfies Record<SelectableLanguage, string>,
  /** A language whose messages native speakers have not yet reviewed. */
  beta: (note: string) =>
    `${note} Beta: tekoälyn luonnos, natiivitarkastus kesken.`,
  error:
    "Kielivalintaa ei voitu vahvistaa. Lue tallennettu valinta uudelleen ennen uutta yritystä.",
  reload: "Lue tallennettu valinta",
  serverLabel: "Oletuskieli",
  serverDesc:
    "Kieli niille, jotka eivät ole valinneet omaansa, ja kirjautumissivu. Järjestelmä seuraa kunkin selaimen kieltä.",
  serverError: "Oletuskieltä ei voitu tallentaa. Yritä uudelleen.",
};

export const languageSettingsText = catalog(fi, {
  label: "Language",
  desc: "The interface language. Applies to all your devices. System follows the server's default and then the browser's language.",
  system: "System",
  systemNote: "Server default, then browser language.",
  serverSystemNote: "Follow each browser's language.",
  notes: {
    fi: "Finnish interface.",
    "en-US": "US English spelling and number formats.",
    "en-GB": "UK English spelling and number formats.",
    "zh-CN": "Simplified Chinese.",
    "zh-TW": "Traditional Chinese, Taiwanese vocabulary.",
    ja: "Japanese interface.",
  },
  beta: (note) => `${note} Beta: an AI draft, native review in progress.`,
  error:
    "The language choice could not be confirmed. Read the saved choice again before trying again.",
  reload: "Read the saved choice",
  serverLabel: "Default language",
  serverDesc:
    "The language for people who have not chosen their own, and for the sign-in page. System follows each browser's language.",
  serverError: "The default language could not be saved. Try again.",
});

```
