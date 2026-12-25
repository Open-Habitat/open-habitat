# text/runsMoved.ts

Generated from web/src/text/runsMoved.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// Habitat's line in an old conversation after another conversation took its
// Taskfleet runs over (components/RunsMoved.tsx).
const fi = {
  habitat: "Open Habitat",
  moved: (names: string) => `siirsi työntekijät ${names}`,
  destination: (title?: string) =>
    title ? `keskusteluun ${title}` : "toiseen keskusteluun",
};

export const runsMovedText = catalog(
  fi,
  {
    habitat: "Open Habitat",
    moved: (names) => `moved the workers ${names}`,
    destination: (title) =>
      title ? `to the conversation ${title}` : "to another conversation",
  },
  {
    moved: (names) => `moved the workers ${names}`,
    destination: (title) =>
      title ? `to the conversation ${title}` : "to another conversation",
  },
);

```
