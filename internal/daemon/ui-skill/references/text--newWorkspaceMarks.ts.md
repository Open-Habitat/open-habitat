# text/newWorkspaceMarks.ts

Generated from web/src/text/newWorkspaceMarks.ts; do not edit.

```tsx
import { catalog, formatNumber } from "../i18n";

const fi = {
  section: "Uudet työtilat",
  start: "Aloita",
  startIn: (name: string) => `Aloita keskustelu, ${name}`,
  more: (n: number) => `${formatNumber(n)} muuta`,
  fewer: "Näytä vain yksi",
  badge: "uusi",
  newPlace: (name: string) => `${name}, uusi työtila`,
  moreNew: (n: number) => `${formatNumber(n)} muuta uutta…`,
  noConversations: "Ei vielä keskusteluja",
};

export const newWorkspaceMarksText = catalog(fi, {
  section: "New workspaces",
  start: "Start",
  startIn: (name: string) => `Start a conversation in ${name}`,
  more: (n: number) => `${formatNumber(n)} more`,
  fewer: "Show just one",
  badge: "new",
  newPlace: (name: string) => `${name}, new workspace`,
  moreNew: (n: number) => `${formatNumber(n)} more new…`,
  noConversations: "No conversations yet",
});

```
