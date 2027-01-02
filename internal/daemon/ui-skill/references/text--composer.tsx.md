# text/composer.tsx

Generated from web/src/text/composer.tsx; do not edit.

```tsx
import type { ReactNode } from "react";
import { catalog } from "../i18n";

// The conversation's composer (components/composer/Composer.tsx): the
// field, its row of controls, the caret and button lists, Pi's queue and
// the notices under the field.
const fi = {
  modes: {
    steer: {
      label: "Ohjaa",
      shortcutLabel: "ohjaa",
      queued: "Ohjaus",
      long: "Agentti saa viestin työn välivaiheessa",
    },
    follow_up: {
      label: "Työn jälkeen",
      shortcutLabel: "työn jälkeen",
      queued: "Työn jälkeen",
      long: "viesti lähtee, kun agentin vuoro päättyy",
    },
  },
  followUpShort: "Jälkeen",
  sources: {
    skill: "Taito",
    prompt: "Pohja",
    extension: "Laajennus",
  } as Record<string, string>,
  scopes: {
    user: "oma",
    project: "projekti",
    builtin: "Agentti",
    temporary: "istunto",
  } as Record<string, string>,
  browserGroup: "Selain · ajetaan heti",
  commandAlone: (name: string) =>
    name === "compact"
      ? "Suorita /compact ilman liitteitä."
      : `Suorita /${name} ilman liitteitä tai muuta tekstiä.`,
  browserTag: "Selain",
  agentAtStart: "Agentti · lisätään viestin alkuun, ajetaan lähetettäessä",
  agentMention: "Agentti · mainitaan tekstinä",
  agent: "Agentti",
  commandsFailed: "Agentin komentoja ei saatu. Kirjoita komento itse.",
  commandsLoading: "Haetaan agentin komennot ja taidot työtilasta…",
  files: "Tiedostot",
  filesFailed: "Tiedostolistaa ei saatu juuri nyt.",
  filesLoading: "Haetaan tiedostoja…",
  matches: "Osumat",
  changed: "Muutetut",
  idlePlaceholder: "Kirjoita agentille…",
  tooManyFiles: (count: number) =>
    `Liitteitä olisi ${count}, ja yhteen viestiin mahtuu 30 tiedostoa. Valittuja ei liitetty: valitse vähemmän tai lähetä osa toisessa viestissä.`,
  uploadFailed: "Liitteen tallennus epäonnistui.",
  dismissNotice: "Sulje ilmoitus",
  dismissAttachmentRefusal: "Piilota liiteilmoitus",
  previousRunning: "Edellinen komento on vielä käynnissä. Pysäytä se ensin.",
  terminalOnly: (name: string) =>
    `/${name} käyttää agentin päätteen valikkoja, joten sitä ei voi ajaa selaimesta.`,
  stopAgent: "Pysäytä agentti",
  stopAgentTip: "Pysäytä agentin työ heti (Esc kentässä)",
  stopCommand: (command: string) => `Pysäytä komento ${command}`,
  stopCommandTip: (command: string) =>
    `Pysäytä komento ${command} (Esc kentässä)`,
  stopUnsent: "Pysäytä: viesti ei lähde",
  skillsUnchecked:
    "Taitoja ei saatu tarkistettua. Viestiä ei lähetetty; yritä uudelleen.",
  notSent: (reason: string) => `Viestiä ei lähetetty: ${reason}`,
  run: "Aja",
  send: "Lähetä",
  stillRunning: "Edellinen komento on vielä käynnissä",
  runIn: (workspace: string) => `Aja komento työtilassa ${workspace} (Enter)`,
  workingTip: (mode: string, long: string, alt: string, other: string) =>
    `${mode}: ${long} (Enter). ${alt}+Enter: ${other}.`,
  dictateAndSend: "Lopeta sanelu ja lähetä",
  sendTip: "Lähetä (Enter)",
  commandsAndSkills: "Komennot ja taidot",
  mentionCommand: "Mainitse komento: agentti ajaa komennon vain viestin alussa",
  filesToCommand: "Tiedostot · lisätään komentoon polkuna",
  filesIn: (workspace: string) => `Tiedostot · ${workspace}`,
  noMatches: (query: string) =>
    query ? `Ei osumia haulle “${query}”.` : "Ei osumia.",
  waitingForAgent: "Odottaa agenttia",
  restoreTip:
    "Ottaa viestit pois agentin jonosta ja palauttaa ne kenttään muokattavaksi (↑ tyhjässä kentässä). Jo toimitettua ohjausta ei voi ottaa takaisin.",
  restore: "Palauta kenttään",
  atNextStep: "seuraavassa välivaiheessa",
  messageQueue: "Viestijono",
  steeringUndelivered:
    "Ei vielä agentilla. Palauta viesti kenttään ennen kuin lähetät sen uudelleen.",
  whenTurnEnds: "kun vuoro päättyy",
  queueUnknown: "Jonon tila ei tiedossa",
  commandIn: (workspace: ReactNode) => <>Komento työtilassa {workspace}</>,
  onlyForYou: "vain sinulle, ei agentille",
  agentSeesOutput: "Agentti näkee tulosteen",
  commands: "Komennot",
  file: "Tiedosto",
  steerPlaceholder: "Ohjaa agenttia",
  followUpPlaceholder: "Kirjoita, mitä agentti tekee työn jälkeen",
  workingPlaceholder: (instruction: string, alt: string, mode: string) =>
    `${instruction}… · ${alt}+Enter: ${mode}`,
  modeLabel: (mode: string, other: string) =>
    `Viestin tapa: ${mode}. Vaihda: ${other}`,
  modeTip: (mode: string, long: string, alt: string) =>
    `${mode}: ${long}. Vaihda: ${alt}+Enter lähettää kerran toisella tavalla.`,
  waitingForStart: "Odottaa agentin käynnistymistä",
  commandRunning: "Komento ajossa",
  waiting: "odottaa",
  writeMessage: "Kirjoita viesti",
  savingAttachment: "Tallennetaan liitettä…",
  messageToAgent: "Viesti agentille",
  stopping: "Keskeytetään…",
  stopUncertain: "Työn päättymistä ei tiedetä. Tarkista tila.",
  stopRejected: "Pysäytystä ei hyväksytty. Agentti jatkaa työtä.",
  rejectedTitle: "Viesti hylättiin",
  rejectedDetail:
    "Teksti säilytettiin. Korjaa syy ja lähetä tarkoituksella uudelleen.",
};

export const composerText = catalog(fi, {
  modes: {
    steer: {
      label: "Steer",
      shortcutLabel: "steer",
      queued: "Steer",
      long: "the agent gets the message between steps of its work",
    },
    follow_up: {
      label: "Follow-up",
      shortcutLabel: "follow-up",
      queued: "Follow-up",
      long: "the message goes when the agent's turn ends",
    },
  },
  followUpShort: "Later",
  sources: {
    skill: "Skill",
    prompt: "Template",
    extension: "Extension",
  },
  scopes: {
    user: "personal",
    project: "project",
    builtin: "Agent",
    temporary: "session",
  },
  browserGroup: "Browser · runs at once",
  commandAlone: (name: string) =>
    name === "compact"
      ? "Run /compact without attachments."
      : `Run /${name} without attachments or other text.`,
  browserTag: "Browser",
  agentAtStart:
    "Agent · added at the start of the message, runs when it is sent",
  agentMention: "Agent · mentioned as text",
  agent: "Agent",
  commandsFailed:
    "The agent's commands could not be loaded. Type the command yourself.",
  commandsLoading:
    "Loading the agent's commands and skills from the workspace…",
  files: "Files",
  filesFailed: "The file list could not be loaded just now.",
  filesLoading: "Loading files…",
  matches: "Matches",
  changed: "Changed",
  idlePlaceholder: "Write to the agent…",
  tooManyFiles: (count) =>
    `That would make ${count} attachments, and one message holds 30 files. The chosen files were not attached: choose fewer or send some in another message.`,
  uploadFailed: "The attachment could not be saved.",
  dismissNotice: "Dismiss notice",
  dismissAttachmentRefusal: "Dismiss attachment notice",
  previousRunning: "The previous command is still running. Stop it first.",
  terminalOnly: (name) =>
    `/${name} uses the agent's terminal menus, so it cannot run from the browser.`,
  stopAgent: "Stop the agent",
  stopAgentTip: "Stop the agent's work now (Esc in the field)",
  stopCommand: (command) => `Stop the command ${command}`,
  stopCommandTip: (command) => `Stop the command ${command} (Esc in the field)`,
  stopUnsent: "Stop: the message is not sent",
  skillsUnchecked:
    "The skills could not be checked. The message was not sent; try again.",
  notSent: (reason) => `The message was not sent: ${reason}`,
  run: "Run",
  send: "Send",
  stillRunning: "The previous command is still running",
  runIn: (workspace) => `Run the command in ${workspace} (Enter)`,
  workingTip: (mode, long, alt, other) =>
    `${mode}: ${long} (Enter). ${alt}+Enter: ${other}.`,
  dictateAndSend: "Finish dictating and send",
  sendTip: "Send (Enter)",
  commandsAndSkills: "Commands and skills",
  mentionCommand:
    "Mention a command: the agent runs a command only at the start of a message",
  filesToCommand: "Files · added to the command as a path",
  filesIn: (workspace) => `Files · ${workspace}`,
  noMatches: (query) => (query ? `No matches for “${query}”.` : "No matches."),
  waitingForAgent: "Waiting for the agent",
  restoreTip:
    "Takes the messages out of the agent's queue and puts them back in the field to edit (↑ in an empty field). A steer already delivered cannot be taken back.",
  restore: "Back to the field",
  atNextStep: "at the next step",
  messageQueue: "Message queue",
  steeringUndelivered:
    "Not yet delivered. Restore the queued message to the field before resending.",
  whenTurnEnds: "when the turn ends",
  queueUnknown: "Queue state unknown",
  commandIn: (workspace) => <>Command in {workspace}</>,
  onlyForYou: "only for you, not the agent",
  agentSeesOutput: "The agent sees the output",
  commands: "Commands",
  file: "File",
  steerPlaceholder: "Steer the agent",
  followUpPlaceholder: "Write what the agent does once its work is done",
  workingPlaceholder: (instruction, alt, mode) =>
    `${instruction}… · ${alt}+Enter: ${mode}`,
  modeLabel: (mode, other) => `Message mode: ${mode}. Switch to: ${other}`,
  modeTip: (mode, long, alt) =>
    `${mode}: ${long}. Click to switch; ${alt}+Enter sends once the other way.`,
  waitingForStart: "Waiting for the agent to start",
  commandRunning: "Command running",
  waiting: "waiting",
  writeMessage: "Write a message",
  savingAttachment: "Saving the attachment…",
  messageToAgent: "Message to the agent",
  stopping: "Stopping…",
  stopUncertain: "It is not known whether the work ended. Check its state.",
  stopRejected: "The stop was refused. The agent keeps working.",
  rejectedTitle: "Message refused",
  rejectedDetail:
    "Your text was kept. Fix the cause and send it again when you mean to.",
});

```
