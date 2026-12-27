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
    restore: "Palauta",
  },
};

export const conversationArchiveText = catalog(fi, {
  foot: {
    archived: (at) =>
      `Archived ${at}. You can read it; restore it to continue.`,
    archivedUndated: "Archived. You can read it; restore it to continue.",
    restore: "Restore",
  },
});

```
