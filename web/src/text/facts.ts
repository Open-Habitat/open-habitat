import { catalog } from "../i18n";

// The separator between short facts joined into one line ("2 tools ·
// 4 min"), read through i18n/facts.ts. It is language: the middle dot is
// East Asian ambiguous width and a break opportunity under lang="zh", so a
// language may choose another.
const fi = {
  separator: " · ",
  seconds: (seconds: number) => `${seconds} s`,
  minutes: (minutes: number) => `${minutes} min`,
  minutesSeconds: (minutes: number, seconds: number) =>
    `${minutes} min ${seconds} s`,
  hoursMinutes: (hours: number, minutes: number) => `${hours} h ${minutes} min`,
};

export const factsText = catalog(fi, {
  separator: " · ",
  seconds: (seconds) => `${seconds} s`,
  minutes: (minutes) => `${minutes} min`,
  minutesSeconds: (minutes, seconds) => `${minutes} min ${seconds} s`,
  hoursMinutes: (hours, minutes) => `${hours} h ${minutes} min`,
});
