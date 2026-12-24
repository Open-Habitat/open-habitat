import { catalog } from "../i18n";

// Archiving a conversation with running background processes: the
// confirmation that names them and the notice that says what stopped.
const fi = {
  dialogTitle: "Arkistoidaanko keskustelu?",
  handoffTitle: "Jatketaanko uudessa keskustelussa?",
  handoffLead:
    "Nämä taustaprosessit pysäytetään ennen kuin uusi keskustelu alkaa. Uusi keskustelu saa tiedon pysäytetyistä prosesseista ja voi käynnistää ne tarvittaessa uudelleen:",
  handoffConfirm: "Jatka ja pysäytä",
  dialogLead:
    "Keskustelulla on käynnissä olevia taustaprosesseja. Ne pysäytetään ennen arkistointia:",
  commandNote: "Prosessien keskeneräinen työ ja lokit voivat kadota.",
  cancel: "Peruuta",
  confirm: "Arkistoi ja pysäytä",
  stopped: (names: string) =>
    `Pysäytettiin: ${names}. Palautus ei käynnistä pysäytettyjä prosesseja uudelleen.`,
  stopFailedBoth: (stopped: string, remaining: string) =>
    `Pysäytettiin: ${stopped}. Ei pysäytetty: ${remaining}. Keskustelua ei arkistoitu.`,
  stopFailedRemaining: (remaining: string) =>
    `Ei pysäytetty: ${remaining}. Keskustelua ei arkistoitu.`,
  stopFailedStopped: (stopped: string) =>
    `Pysäytettiin: ${stopped}. Keskustelua ei arkistoitu.`,
  piStopFailed: (stopped: string) =>
    stopped
      ? `Pysäytettiin: ${stopped}. Agentin pysähtymistä ei voitu varmistaa. Keskustelua ei arkistoitu.`
      : "Agentin pysähtymistä ei voitu varmistaa. Keskustelua ei arkistoitu.",
  commitFailed: (stopped: string) =>
    stopped
      ? `Arkistointia ei voitu tallentaa. Pysäytettiin: ${stopped}. Keskustelua ei arkistoitu.`
      : "Arkistointia ei voitu tallentaa. Keskustelua ei arkistoitu.",
  stateUnknown:
    "Taustaprosessien tilaa ei saatu luettua. Keskustelua ei arkistoitu.",
  inProgress: "Keskustelun arkistointi on jo käynnissä.",
};

export const processArchiveText = catalog(fi, {
  dialogTitle: "Archive this conversation?",
  handoffTitle: "Continue in a new conversation?",
  handoffLead:
    "These background processes will stop before the new conversation begins. The new conversation is told which processes were stopped and can start them again if needed:",
  handoffConfirm: "Continue and stop",
  dialogLead:
    "This conversation has background processes running. They will stop before it is archived:",
  commandNote: "Unfinished work and logs from these processes can be lost.",
  cancel: "Cancel",
  confirm: "Archive and stop",
  stopped: (names) =>
    `Stopped: ${names}. Restore does not start stopped processes again.`,
  stopFailedBoth: (stopped, remaining) =>
    `Stopped: ${stopped}. Could not stop: ${remaining}. The conversation was not archived.`,
  stopFailedRemaining: (remaining) =>
    `Could not stop: ${remaining}. The conversation was not archived.`,
  stopFailedStopped: (stopped) =>
    `Stopped: ${stopped}. The conversation was not archived.`,
  piStopFailed: (stopped) =>
    stopped
      ? `Stopped: ${stopped}. The agent's stop could not be confirmed. The conversation was not archived.`
      : "The agent's stop could not be confirmed. The conversation was not archived.",
  commitFailed: (stopped) =>
    stopped
      ? `The archive could not be saved. Stopped: ${stopped}. The conversation was not archived.`
      : "The archive could not be saved. The conversation was not archived.",
  stateUnknown:
    "The background processes' state could not be read. The conversation was not archived.",
  inProgress: "The conversation is already being archived.",
});
