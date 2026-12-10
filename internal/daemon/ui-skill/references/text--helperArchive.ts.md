# text/helperArchive.ts

Generated from web/src/text/helperArchive.ts; do not edit.

```tsx
import { catalog } from "../i18n";

const fi = {
  incomplete:
    "Kaikkien avustajien tilaa ei saatu luettua, joten listasta voi puuttua joku.",
  loading: "Luetaan avustajien tilaa…",
  close: "Sulje",
  branch: "Avaa haara",
  branchTitle: "Avustajan haara",
  branchUnavailable: "Haaran tietoja ei ole saatavilla.",
  restored: "Palautettu arkistosta · avustajat palasivat käynnistämättä",
  working: (n: number) => `Kierros ${n} kesken · jää haaraan`,
  unlanded: (n: number) =>
    `Kierros ${n} raportoitu · työ haarassa, ei yhdistetty`,
  unconfirmed: "Yhdistämistä ei ole vahvistettu",
  landed: "Raportoidut kierrokset yhdistetty",
  source: "Lähdehaara",
  worktree: "Työpuu",
};
export const helperArchiveText = catalog(fi, {
  incomplete:
    "Not every helper's status could be read, so some may be missing from this list.",
  loading: "Reading helper status…",
  close: "Close",
  branch: "Open branch",
  branchTitle: "Helper branch",
  branchUnavailable: "Branch details are unavailable.",
  restored: "Restored from archive · helpers returned without starting",
  working: (n) => `Round ${n} unfinished · stays on the branch`,
  unlanded: (n) => `Round ${n} reported · work on the branch, not merged`,
  unconfirmed: "Merge not confirmed",
  landed: "Reported rounds merged",
  source: "Source branch",
  worktree: "Worktree",
});

```
