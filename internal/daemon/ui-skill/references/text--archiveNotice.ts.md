# text/archiveNotice.ts

Generated from web/src/text/archiveNotice.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// The quiet notice row with an undo (components/ArchiveNotice.tsx).
const fi = {
  archived: "Arkistoitu",
  restore: "Palauta",
  hideOthers: "Piilota muut ilmoitukset",
  showOthers: (n: number) => `Näytä muut ilmoitukset (${n})`,
  hide: "Piilota",
  close: "Sulje ilmoitus",
  helpersWorking: (names: string) =>
    `Kierros on vielä kesken (${names}); sen raportti ei herätä arkistoitua keskustelua.`,
  helpersWent: (names: string) => `mukana avustajat ${names}`,
  readingHelpers: "luetaan avustajia…",
  helpersUnread: "avustajien tilaa ei saatu luettua",
  helpersPartial: "kaikkien avustajien tilaa ei saatu luettua",
  checking: "yhteys katkesi ennen vastausta, tarkistetaan…",
  restoredElsewhere: "palautettiin toisessa välilehdessä",
};

export const archiveNoticeText = catalog(fi, {
  archived: "Archived",
  restore: "Restore",
  hideOthers: "Hide the other notices",
  showOthers: (n) => `Show the other notices (${n})`,
  hide: "Hide",
  close: "Dismiss notice",
  helpersWorking: (names) =>
    `A round is still under way (${names}); its report does not wake an archived conversation.`,
  helpersWent: (names) => `helpers ${names} went with it`,
  readingHelpers: "reading helpers…",
  helpersUnread: "helper status could not be read",
  helpersPartial: "not every helper's status could be read",
  checking: "the connection dropped before an answer, checking…",
  restoredElsewhere: "restored in another tab",
});

```
