# text/claudeEnd.ts

Generated from web/src/text/claudeEnd.ts; do not edit.

```tsx
import { catalog } from "../i18n";

const fi = {
  bell: "Kirjaudu Claudeen",
  phone: "Kirjaudu",
  byDay: (day: string) => `Kirjaudu Claudeen uudelleen viimeistään ${day}`,
  byToday: "Kirjaudu Claudeen uudelleen viimeistään tänään",
  anyDay: "Claude-kirjautuminen voi päättyä milloin tahansa",
  mayHaveEnded: "Claude-kirjautuminen on saattanut päättyä",
  afterDay: "Sen jälkeen Claude ei välttämättä vastaa.",
  afterEnd: "Kun kirjautuminen päättyy, Claude ei enää vastaa.",
  renew: "Kirjaudu uudelleen",
  renewed: (day: string) =>
    `Claudeen on kirjauduttu. Kirjaudu seuraavan kerran viimeistään ${day}.`,
  scheduleTitle: "Claude-kirjautuminen voi vaikuttaa ajastuksiin",
  scheduleEnded: "Claude-kirjautuminen on päättynyt",
  scheduleWhen: (name: string, day: string) => `${name} (${day})`,
  scheduleRisk: "Claude-kirjautuminen voi päättyä ennen ajoa",
  scheduleStopped: "Ei käynnisty: Claude-kirjautuminen on päättynyt",
  scheduleFallback:
    "Kokeilee varamallia, jos Claude-kirjautuminen on päättynyt",
};

export const claudeEndText = catalog(fi, {
  bell: "Sign in to Claude",
  phone: "Sign in",
  byDay: (day) => `Sign in to Claude again by ${day}`,
  byToday: "Sign in to Claude again today",
  anyDay: "Your Claude sign-in could end at any time",
  mayHaveEnded: "Your Claude sign-in may have ended",
  afterDay: "Claude may not respond after that day.",
  afterEnd: "Claude won't respond once the sign-in ends.",
  renew: "Sign in again",
  renewed: (day) => `You're signed in to Claude. Sign in again by ${day}.`,
  scheduleTitle: "Your Claude sign-in could affect scheduled runs",
  scheduleEnded: "Your Claude sign-in has ended",
  scheduleWhen: (name, day) => `${name} (${day})`,
  scheduleRisk: "The Claude sign-in may end before this run",
  scheduleStopped: "Won't start: the Claude sign-in has ended",
  scheduleFallback: "Tries the fallback model if the Claude sign-in has ended",
});

```
