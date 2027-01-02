# text/conversationArchive.ts

Generated from web/src/text/conversationArchive.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// The foot an archived conversation shows in its composer's place.
const fi = {
  foot: {
    archived: (at: string) =>
      `Arkistoitu ${at}. Luettavissa; palauta jatkaaksesi.`,
    archivedUndated: "Arkistoitu. Luettavissa; palauta jatkaaksesi.",
    continued: (at: string, title: string) =>
      `Arkistoitu ${at}. Työ jatkui keskustelussa ${title}.`,
    continuedUndated: (title: string) =>
      `Arkistoitu. Työ jatkui keskustelussa ${title}.`,
    restore: "Palauta",
    open: "Avaa jatkokeskustelu",
  },
};

export const conversationArchiveText = catalog(fi, {
  foot: {
    archived: (at) =>
      `Archived ${at}. You can read it; restore it to continue.`,
    archivedUndated: "Archived. You can read it; restore it to continue.",
    continued: (at, title) => `Archived ${at}. Work continued in ${title}.`,
    continuedUndated: (title) => `Archived. Work continued in ${title}.`,
    restore: "Restore",
    open: "Open continuation",
  },
});

```
