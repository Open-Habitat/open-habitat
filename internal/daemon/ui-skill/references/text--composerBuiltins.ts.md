# text/composerBuiltins.ts

Generated from web/src/text/composerBuiltins.ts; do not edit.

```tsx
import { catalog, formatNumber } from "../i18n";

const fi = {
  compact: "Tiivistä keskustelun aiemmat viestit yhteenvedoksi.",
  new: "Avaa uusi keskustelu tässä työtilassa.",
  reload: "Lue Pi:n taidot, laajennukset ja ohjeet uudelleen.",
  reloadBusy: "Voit ladata uudelleen, kun agentti odottaa viestiäsi.",
  reloadPending: "Pi lataa uudelleen…",
  reloadStopped: "Pi ei ole käynnissä tässä keskustelussa.",
  reloadTrust:
    "Tämän työtilan käyttöoikeutta ei voitu varmistaa. Avaa uusi keskustelu.",
  reloadUnavailable: "Pi ei ladannut uudelleen. Voit yrittää uudestaan.",
  reloadUnknown: "Ei saatu varmuutta siitä, latasiko Pi uudelleen.",
  reloadJobs: "Lataa Pi uudelleen?",
  reloadJobsDetail:
    "Käynnissä olevat taustatyöt pysähtyvät. Keskustelu säilyy.",
  reloadConfirm: "Pysäytä työt ja lataa uudelleen",
  reloadCancel: "Peruuta",
  busy: "Voit tiivistää, kun agentti odottaa viestiäsi.",
  compacting: "Agentti tiivistää jo keskustelua.",
  unavailable: "Tiivistäminen ei ole nyt käytettävissä.",
  instructionsLong: (limit: number) =>
    `Lyhennä tiivistysohje enintään ${formatNumber(limit)} merkkiin.`,
  instructionsInvalid: "Poista tiivistysohjeesta näkymättömät ohjausmerkit.",
};

export const composerBuiltinsText = catalog(
  fi,
  {
    compact: "Summarize earlier messages to free conversation context.",
    new: "Open a new conversation in this workspace.",
    reload: "Read Pi’s skills, extensions and instructions again.",
    reloadBusy: "You can reload while the agent waits for your message.",
    reloadPending: "Pi is reloading…",
    reloadStopped: "Pi is not running in this conversation.",
    reloadTrust:
      "Habitat could not verify trust for this workspace. Start a new conversation.",
    reloadUnavailable: "Pi did not reload. You can try again.",
    reloadUnknown: "Habitat could not confirm whether Pi reloaded.",
    reloadJobs: "Reload Pi?",
    reloadJobsDetail:
      "Running background jobs will stop. This conversation will stay open.",
    reloadConfirm: "Stop jobs and reload",
    reloadCancel: "Cancel",
    busy: "You can compact while the agent waits for your message.",
    compacting: "The agent is already compacting the conversation.",
    unavailable: "Compaction is not available right now.",
    instructionsLong: (limit: number) =>
      `Shorten the summary instructions to at most ${formatNumber(limit)} characters.`,
    instructionsInvalid:
      "Remove invisible control characters from the summary instructions.",
  },
  {
    compact: "Summarise earlier messages to free conversation context.",
  },
);

```
