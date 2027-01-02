# text/copyMessage.ts

Generated from web/src/text/copyMessage.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// A message the agent wrote for the person to send elsewhere, shown in a
// conversation as a `message` Markdown fence (components/CopyMessageBox.tsx).
const fi = {
  copyMessage: "Kopioi viesti",
  messageCopied: "Viesti kopioitu",
  copyLink: "Kopioi vain linkki",
  linkCopied: "Linkki kopioitu",
};

export const copyMessageText = catalog(fi, {
  copyMessage: "Copy message",
  messageCopied: "Message copied",
  copyLink: "Copy only the link",
  linkCopied: "Link copied",
});

```
