# text/facts.ts

Generated from web/src/text/facts.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// The separator between short facts joined into one line ("2 tools ·
// 4 min"), read through i18n/facts.ts. It is language: the middle dot is
// East Asian ambiguous width and a break opportunity under lang="zh", so a
// language may choose another. The comma, stop and colon are for a line whose
// parts are elements (names, commands) and which no single message can hold.
const fi = {
  separator: " · ",
  listComma: ", ",
  clauseComma: ", ",
  quoted: (text: string) => `”${text}”`,
  fullStop: ".",
  colon: ": ",
  seconds: (seconds: number) => `${seconds} s`,
  minutes: (minutes: number) => `${minutes} min`,
  minutesSeconds: (minutes: number, seconds: number) =>
    `${minutes} min ${seconds} s`,
  hoursMinutes: (hours: number, minutes: number) => `${hours} h ${minutes} min`,
};

export const factsText = catalog(fi, {
  separator: " · ",
  listComma: ", ",
  clauseComma: ", ",
  quoted: (text) => `”${text}”`,
  fullStop: ".",
  colon: ": ",
  seconds: (seconds) => `${seconds} s`,
  minutes: (minutes) => `${minutes} min`,
  minutesSeconds: (minutes, seconds) => `${minutes} min ${seconds} s`,
  hoursMinutes: (hours, minutes) => `${hours} h ${minutes} min`,
});

```
