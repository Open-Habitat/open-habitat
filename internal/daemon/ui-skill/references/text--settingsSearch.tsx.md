# text/settingsSearch.tsx

Generated from web/src/text/settingsSearch.tsx; do not edit.

```tsx
import type { ReactNode } from "react";
import { catalog, plural } from "../i18n";

// The settings search (components/SettingsSearch.tsx).
const fi = {
  summary: (n: number) =>
    n === 0 ? "Ei osumia" : n === 1 ? "1 osuma" : `${n} osumaa`,
  search: "Hae asetuksista",
  clear: "Tyhjennä haku",
  none: (query: string) => (
    <>
      Ei osumia haulle <b>”{query}”</b>. Kokeile toista sanaa.
    </>
  ),
  results: "Hakutulokset",
  matched: (synonym: ReactNode) => <>osui: {synonym}</>,
  /** Where a hit is, before the section's name. */
  settings: "Asetukset",
  administration: "Palvelimen ylläpito",
  administrationShort: "Ylläpito",
};

export const settingsSearchText = catalog(fi, {
  summary: (n) =>
    n === 0
      ? "No matches"
      : `${n} ${plural("en", n, { one: "match", other: "matches" })}`,
  search: "Search settings",
  clear: "Clear search",
  none: (query) => (
    <>
      No matches for <b>”{query}”</b>. Try another word.
    </>
  ),
  results: "Search results",
  matched: (synonym) => <>matched: {synonym}</>,
  settings: "Settings",
  administration: "Server administration",
  administrationShort: "Administration",
});

```
