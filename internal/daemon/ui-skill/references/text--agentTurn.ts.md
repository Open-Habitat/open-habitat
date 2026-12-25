# text/agentTurn.ts

Generated from web/src/text/agentTurn.ts; do not edit.

```tsx
import { catalog, plural } from "../i18n";

// One agent turn in stages (components/AgentTurn.tsx): reasoning rows, a
// stage's summary and time, the working strip and the stopped end.
const fi = {
  thinkingHidden: "Ajattelu · piilotettu",
  thinkingNow: "Ajattelee",
  thinking: "Ajattelu",
  thinkingTitled: (title: string) => `Ajattelu · ${title}`,
  thoughts: (n: number) => `${n} ${n === 1 ? "ajatus" : "ajatusta"}`,
  tools: (n: number) => `${n} ${n === 1 ? "työkalu" : "työkalua"}`,
  work: "Työ",
  failures: (n: number) => `${n} epäonnistui`,
  hideWork: "Piilota työ",
  showWork: "Näytä työ",
  agentWorking: "Agentti työskentelee",
  workerWorking: "Worker työskentelee",
  stopped: "Keskeytit",
  stoppedNeutral: "Vuoro pysäytettiin",
  stoppedRestart: "Katkesi palvelimen uudelleenkäynnistyksessä",
  /** How long a closed stage took; minutes and seconds arrive padded. */
  seconds: (s: number) => `${s} s`,
  minutesSeconds: (m: number, s: string) => `${m} min ${s} s`,
  hoursMinutes: (h: number, m: string) => `${h} h ${m} min`,
};

export const agentTurnText = catalog(fi, {
  thinkingHidden: "Thinking · hidden",
  thinkingNow: "Thinking",
  thinking: "Thinking",
  thinkingTitled: (title) => `Thinking · ${title}`,
  thoughts: (n) =>
    `${n} ${plural("en", n, { one: "thought", other: "thoughts" })}`,
  tools: (n) => `${n} ${plural("en", n, { one: "tool", other: "tools" })}`,
  work: "Work",
  failures: (n) => `${n} failed`,
  hideWork: "Hide work",
  showWork: "Show work",
  agentWorking: "Agent working",
  workerWorking: "Worker working",
  stopped: "You stopped it",
  stoppedNeutral: "The turn was stopped",
  stoppedRestart: "Cut off when the server restarted",
  seconds: (s) => `${s} s`,
  minutesSeconds: (m, s) => `${m} min ${s} s`,
  hoursMinutes: (h, m) => `${h} h ${m} min`,
});

```
