# text/processArchive.ts

Generated from web/src/text/processArchive.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// Archiving a conversation with running background processes: the
// confirmation that names them and the notice that says what stopped.
const fi = {
  dialogTitle: "Arkistoidaanko keskustelu?",
  handoffTitle: "Jatketaanko uudessa keskustelussa?",
  handoffLead:
    "Nämä taustaprosessit pysäytetään ennen kuin uusi keskustelu alkaa. Taskfleet-ajot siirtyvät uuteen keskusteluun itsestään. Uusi keskustelu saa tiedon pysäytetyistä prosesseista ja voi käynnistää ne tarvittaessa uudelleen:",
  handoffConfirm: "Jatka ja pysäytä",
  dialogLead:
    "Keskustelulla on käynnissä olevia taustaprosesseja. Ne pysäytetään ennen arkistointia:",
  sharingLead:
    "Keskustelun jakaminen päättyy ennen arkistointia. Nämä ihmiset menettävät pääsyn tai kutsun:",
  participantJoined: "Mukana",
  participantInvited: "Kutsuttu, ei vielä liittynyt",
  sharingNote: "Palautus ei tuo osallistujia tai kutsuja takaisin.",
  dialogLeadWorkers:
    "Keskustelulla on keskeneräisiä workereita. Ne pysäytetään ennen arkistointia:",
  dialogLeadBoth:
    "Keskustelulla on käynnissä olevia taustaprosesseja ja keskeneräisiä workereita. Ne pysäytetään ennen arkistointia:",
  dialogLeadHelpers:
    "Keskustelulla on avustaja keskellä kierrosta. Kierros pysäytetään ennen arkistointia:",
  dialogLeadProcessesAndHelpers:
    "Keskustelulla on käynnissä olevia taustaprosesseja ja avustaja keskellä kierrosta. Taustaprosessit pysäytetään ja avustajan kierros keskeytetään ennen arkistointia:",
  dialogLeadWorkersAndHelpers:
    "Keskustelulla on keskeneräisiä workereita ja avustaja keskellä kierrosta. Workerit pysäytetään ja avustajan kierros keskeytetään ennen arkistointia:",
  dialogLeadAll:
    "Keskustelulla on käynnissä olevia taustaprosesseja, keskeneräisiä workereita ja avustaja keskellä kierrosta. Taustaprosessit ja workerit pysäytetään ja avustajan kierros keskeytetään ennen arkistointia:",
  commandNote: "Prosessien keskeneräinen työ ja lokit voivat kadota.",
  processRestoreNote:
    "Palautus ei käynnistä pysäytettyjä prosesseja uudelleen.",
  showCommand: "Näytä komento",
  processLost: "Sen keskeneräinen työ ja lokit katoavat, kun se pysäytetään.",
  processWaitOther:
    "Tämä odottaa vain Taskfleet-ajoa, joka ei kuulu tähän keskusteluun. Pysäyttäminen lopettaa odotuksen; ajo jää toiseen keskusteluun eikä siirry.",
  processWaitUnknown:
    "Ei voida varmistaa, odottaako tämä vain. Jos se tekee muutakin, sen keskeneräinen työ ja lokit katoavat; jos se vain odottaa, mitään ei katoa.",
  workerNote:
    "Workerien työ jää haaraansa ja työpuuhunsa. Palautus ei käynnistä niitä uudelleen.",
  helperNote:
    "Avustaja, sen sessio ja commitoimattomat muutokset jäävät; työ jää haaraansa ja työpuuhunsa. Palautus ei käynnistä uutta kierrosta.",
  workerHelperNote:
    "Workereiden ja avustajan työ jää haaraansa ja työpuuhunsa. Avustaja, sen sessio ja commitoimattomat muutokset jäävät. Palautus ei käynnistä workereita uudelleen eikä aloita uutta avustajan kierrosta.",
  cancel: "Peruuta",
  confirm: "Arkistoi ja pysäytä",
  confirmSharing: "Arkistoi ja lopeta jakaminen",
  stopped: (names: string) =>
    `Pysäytettiin: ${names}. Palautus ei käynnistä pysäytettyjä prosesseja uudelleen.`,
  stoppedWorkers: (names: string) =>
    `Pysäytettiin workerit: ${names}. Niiden työ jää haaraansa ja työpuuhunsa. Palautus ei käynnistä niitä uudelleen.`,
  stoppedHelpers: (names: string) =>
    `Pysäytettiin avustajan kierros: ${names}. Avustaja, sen sessio ja commitoimattomat muutokset jäivät; työ jää haaraansa ja työpuuhunsa. Palautus ei käynnistä uutta kierrosta.`,
  stoppedBoth: (processes: string, workers: string) =>
    `Pysäytettiin prosessit: ${processes}. Pysäytettiin workerit: ${workers}; niiden työ jää haaraansa ja työpuuhunsa. Palautus ei käynnistä pysäytettyjä prosesseja tai workereita uudelleen.`,
  sharingEnded: (names: string) =>
    `Jakaminen päättyi: ${names}. Palautus ei tuo osallistujia tai kutsuja takaisin.`,
  workersSkipped: "Arkistointi ei pysäyttänyt workereita.",
  workersUnknown:
    "Avustajien tilaa ei saatu luettua. Keskustelua ei arkistoitu.",
  workersUnknownLead:
    "Voit arkistoida silti, mutta silloin workereita ei pysäytetä.",
  archiveAnyway: "Arkistoi silti",
  workerStarted: (n: number) =>
    n === 1
      ? "käynnisti 1 muun workerin, joka pysäytetään mukana"
      : `käynnisti ${n} muuta workeria, jotka pysäytetään mukana`,
  workerStopFailed: (stopped: string, remaining: string) =>
    stopped && remaining
      ? `Pysäytettiin: ${stopped}. Ei saatu pysäytettyä: ${remaining}. Keskustelua ei arkistoitu.`
      : remaining
        ? `Ei saatu pysäytettyä: ${remaining}. Keskustelua ei arkistoitu.`
        : `Pysäytettiin: ${stopped}. Keskustelua ei arkistoitu.`,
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
    "These background processes will stop before the new conversation begins. Taskfleet runs move to the new conversation on their own. The new conversation is told which processes were stopped and can start them again if needed:",
  handoffConfirm: "Continue and stop",
  dialogLead:
    "This conversation has background processes running. They will stop before it is archived:",
  sharingLead:
    "Sharing ends before the conversation is archived. These people lose their access or invitation:",
  participantJoined: "In the conversation",
  participantInvited: "Invited, not joined yet",
  sharingNote: "Restore does not bring participants or invitations back.",
  dialogLeadWorkers:
    "This conversation has unfinished workers. They will stop before it is archived:",
  dialogLeadBoth:
    "This conversation has background processes running and unfinished workers. They will all stop before it is archived:",
  dialogLeadHelpers:
    "This conversation has a helper in the middle of a round. The round will stop before it is archived:",
  dialogLeadProcessesAndHelpers:
    "This conversation has background processes running and a helper in the middle of a round. The processes will stop and the helper's round will be interrupted before it is archived:",
  dialogLeadWorkersAndHelpers:
    "This conversation has unfinished workers and a helper in the middle of a round. The workers will stop and the helper's round will be interrupted before it is archived:",
  dialogLeadAll:
    "This conversation has background processes running, unfinished workers and a helper in the middle of a round. The processes and workers will stop and the helper's round will be interrupted before it is archived:",
  commandNote: "Unfinished work and logs from these processes can be lost.",
  processRestoreNote: "Restore does not start stopped processes again.",
  showCommand: "Show command",
  processLost: "Its unfinished work and logs are lost when it stops.",
  processWaitOther:
    "This only waits for a Taskfleet run outside this conversation. Stopping it ends the wait; the run stays in the other conversation and does not move.",
  processWaitUnknown:
    "Habitat cannot tell whether this only waits. If it does more, its unfinished work and logs are lost; if it only waits, nothing is lost.",
  workerNote:
    "Workers' work stays in their branch and worktree. Restore does not start them again.",
  helperNote:
    "The helper, its session and uncommitted changes stay; its work stays in its branch and worktree. Restore does not start a new round.",
  workerHelperNote:
    "Workers' and helper work stays in their branch and worktree. The helper, its session and uncommitted changes stay. Restore does not start workers again or start a new helper round.",
  cancel: "Cancel",
  confirm: "Archive and stop",
  confirmSharing: "Archive and end sharing",
  stopped: (names) =>
    `Stopped: ${names}. Restore does not start stopped processes again.`,
  stoppedWorkers: (names) =>
    `Stopped workers: ${names}. Their work stays in their branch and worktree. Restore does not start them again.`,
  stoppedHelpers: (names) =>
    `Stopped helper round: ${names}. The helper, its session and uncommitted changes stayed; its work stays in its branch and worktree. Restore does not start a new round.`,
  stoppedBoth: (processes, workers) =>
    `Stopped processes: ${processes}. Stopped workers: ${workers}; their work stays in their branch and worktree. Restore does not start stopped processes or workers again.`,
  sharingEnded: (names) =>
    `Sharing ended: ${names}. Restore does not bring participants or invitations back.`,
  workersSkipped: "No workers were stopped.",
  workersUnknown:
    "The workers' state could not be read. The conversation was not archived.",
  workersUnknownLead: "You can archive anyway, but no workers will be stopped.",
  archiveAnyway: "Archive anyway",
  workerStarted: (n) =>
    n === 1
      ? "started 1 other worker, which stops too"
      : `started ${n} other workers, which stop too`,
  workerStopFailed: (stopped, remaining) =>
    stopped && remaining
      ? `Stopped: ${stopped}. Could not stop: ${remaining}. The conversation was not archived.`
      : remaining
        ? `Could not stop: ${remaining}. The conversation was not archived.`
        : `Stopped: ${stopped}. The conversation was not archived.`,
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

```
