# text/runsMoved.ts

Generated from web/src/text/runsMoved.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// Habitat's line in an old conversation after another conversation took its
// Taskfleet runs over (components/RunsMoved.tsx).
const fi = {
  habitat: "Open Habitat",
  moved: (names: string, count: number) =>
    `siirsi ${count === 1 ? "workerin" : "workerit"} ${names}`,
  destination: (title?: string) =>
    title ? `keskusteluun ${title}` : "toiseen keskusteluun",
};

export const runsMovedText = catalog(
  fi,
  {
    habitat: "Open Habitat",
    moved: (names, count) =>
      `moved the ${count === 1 ? "worker" : "workers"} ${names}`,
    destination: (title) =>
      title ? `to the conversation ${title}` : "to another conversation",
  },
  {
    moved: (names, count) =>
      `moved the ${count === 1 ? "worker" : "workers"} ${names}`,
    destination: (title) =>
      title ? `to the conversation ${title}` : "to another conversation",
  },
);

```
