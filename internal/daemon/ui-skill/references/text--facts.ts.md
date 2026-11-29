# text/facts.ts

Generated from web/src/text/facts.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// The separator between short facts joined into one line ("2 tools ·
// 4 min"), read through i18n/facts.ts. It is language: the middle dot is
// East Asian ambiguous width and a break opportunity under lang="zh", so a
// language may choose another.
const fi = {
  separator: " · ",
};

export const factsText = catalog(fi, {
  separator: " · ",
});

```
