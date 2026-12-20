# text/workerRequests.ts

Generated from web/src/text/workerRequests.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// The request an ended worker's row sends its conversation in the person's
// name (app/workerRequests.ts). The agent reads it, so it is plain prose; the
// run marker names the Taskfleet run so the row can follow the request
// even if the interface language changes.
const fiActions =
  "Tarkista työn tila. Ota talteen työ, joka kuuluu mukaan, ja poista kopiot, joiden sisältö on jo yhdistetty tai julkaistu. Yhdistä valmis ja siisti haara lähtöhaaraansa, jos työ kuuluu sinne. Jatka keskeneräistä työtä. Kysy minulta vain, jos vielä yhdistämätöntä työtä ei ole tallessa muualla ja tarvitset päätöksen, jolla on minulle väliä.";
// The two English variants use the same wording.
const enActions =
  "Check the state of the work. Salvage work that belongs and discard copies whose work has already landed or been published. Merge a clean, finished branch into its source branch if the work belongs there. Continue work that is unfinished. Ask me only if there is unique, unlanded work and what to do with it requires a decision I would care about.";

const fi = {
  marker: (runId: string) => `Taskfleet-ajo ${runId}`,
  at: (time: string) => ` klo ${time}`,
  merged: "mergetty, worktree jäljellä",
  failed: (when: string) => `epäonnistui${when}, työ tallessa`,
  ended: (when: string) => `päättyi${when}, ei mergetty, työ tallessa`,
  branch: (branch: string) => `haara ${branch}`,
  worktree: (path: string) => `worktree ${path}`,
  line: (title: string, facts: string, what: string) =>
    `”${title}” (${facts}): ${what}`,
  startedBy: (parent: string) => ` Sen käynnisti keskustelu ”${parent}”.`,
  one: (line: string, from: string) =>
    `Käsittele worker ${line}.${from}\n\n${fiActions}`,
  manyStartedBy: (parent: string) =>
    `Workerit käynnisti keskustelu ”${parent}”.\n`,
  many: (n: number, list: string, from: string) =>
    `Käsittele nämä ${n} päättynyttä workeria:\n${list}\n${from}\nKäsittele jokainen erikseen. ${fiActions}`,
};

export const workerRequestsText = catalog(fi, {
  marker: (runId) => `Taskfleet run ${runId}`,
  at: (time) => ` at ${time}`,
  merged: "merged, worktree still there",
  failed: (when) => `failed${when}, work kept`,
  ended: (when) => `ended${when}, not merged, work kept`,
  branch: (branch) => `branch ${branch}`,
  worktree: (path) => `worktree ${path}`,
  line: (title, facts, what) => `"${title}" (${facts}): ${what}`,
  startedBy: (parent) => ` It was started by the conversation "${parent}".`,
  one: (line, from) => `Handle the worker ${line}.${from}\n\n${enActions}`,
  manyStartedBy: (parent) =>
    `The workers were started by the conversation "${parent}".\n`,
  many: (n, list, from) =>
    `Handle these ${n} workers that have ended:\n${list}\n${from}\nHandle each worker separately. ${enActions}`,
});

```
