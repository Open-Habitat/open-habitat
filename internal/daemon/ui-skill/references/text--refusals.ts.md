# text/refusals.ts

Generated from web/src/text/refusals.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// Why a write was refused or a conversation did not start, by the host's
// code (app/mutations.ts). The host sends codes; the words are the browser's.
const fi = {
  capacity:
    "Liian monta keskustelua työskentelee jo yhtä aikaa — odota, että jokin vuoro päättyy, tai pysäytä jokin.",
  historyDamaged:
    "Keskustelun historiatiedostossa on vioittunut rivi, joten Habitat ei näytä historiaa eikä käynnistä agenttia sen päälle. Tiedosto on tallella muuttamattomana kotihakemistosi .pi/agent/sessions-kansiossa; jatka uudessa keskustelussa tai pyydä agenttia tarkistamaan tiedosto toisessa keskustelussa.",
  quotaFull:
    "Tallennustilasi on täynnä, eikä keskeneräistä historiariviä voitu siirtää talteen. Vapauta tilaa itse kohdassa Asetukset › Tallennustila (tyhjennä roskakori tai poista työtila ja sitten roskakorista) ja yritä uudelleen.",
  storageFull:
    "Palvelimen levy on täynnä, eikä keskeneräistä historiariviä voitu siirtää talteen. Vapauta tilaa itse kohdassa Asetukset › Tallennustila (tyhjennä roskakori tai poista työtila ja sitten roskakorista) ja yritä uudelleen.",
  writerPresent: "Keskustelua kirjoittaa toinen Pi, esimerkiksi päätteessä.",
  readOnlyStart:
    "Keskustelua ei aloitettu selaimesta, joten se on vain luettavissa.",
  sourceUnavailable: "Pi:n asennusta tai historiaa ei voitu lukea juuri nyt.",
  startFailed: "Pi pysähtyi käynnistyessään.",
  startUnknown:
    "Habitat ei voinut varmistaa, ettei keskustelua kirjoiteta muualla.",
  startWorkspaceGone:
    "Keskustelun työtilaa ei enää löytynyt, tai se on poistumassa. Agenttia ei käynnistetty muualle.",
  startWorkspaceChanged:
    "Keskustelun työtila on nyt eri kansio kuin keskustelun alkaessa. Agenttia ei käynnistetty.",
  startNoHistory:
    "Keskustelulla ei ole historiaa, josta agentin voisi käynnistää uudelleen.",
  undeliveredMessages:
    "Keskustelussa on viesti, joka odottaa agentin käynnistymistä ja katoaisi. Yritä käynnistystä uudelleen tai ota viesti takaisin, ja sulje sitten.",
  notEmpty: "Keskustelussa on jo vuoroja, joten se arkistoidaan eikä poisteta.",
  conversationBusy:
    "Agentti käynnistyy tai työskentelee. Odota, että se on vapaa tai pysähtynyt.",
  noNativeHistory:
    "Keskustelulla ei ole historiaa arkistoitavaksi. Sulje se sen sijaan.",
  cloneRunning:
    "GitHub-repositorion tuonti tai sen valmistelu on kesken. Odota sen valmistumista ja yritä uudelleen.",
  checkoutCheck:
    "GitHub-työkopion tarkistus on kesken. Odota hetki ja yritä uudelleen.",
  worktreeCreate:
    "Toisen worktree-agentin luonti on kesken. Odota sen valmistumista ja yritä uudelleen.",
  worktreeCleanup:
    "Worktree-siivous on kesken. Odota sen valmistumista ja yritä uudelleen.",
  deletionRunning:
    "Työtilan poisto tai palautus on kesken. Odota sen valmistumista ja yritä uudelleen.",
  archiveRunning:
    "Keskustelun arkistointi tai palautus on kesken. Odota hetki ja yritä uudelleen.",
  settingsRunning:
    "Työtilan luonti tai asetusten muutos on kesken. Odota hetki ja yritä uudelleen.",
  identityRunning:
    "Git-tekijätietojen tallennus on kesken. Odota hetki ja yritä uudelleen.",
  publishRunning:
    "Työtilan julkaisu GitHubiin on kesken. Odota sen valmistumista ja yritä uudelleen.",
  disconnectRunning:
    "GitHub-yhteyden katkaisun käsittely on kesken. Odota hetki ja yritä uudelleen.",
  busy: "Toinen muutos oli juuri kesken. Yritä uudelleen.",
  writerConflict:
    "Agentti kirjoittaa keskustelua toisaalla, esimerkiksi päätteessä.",
  changed: "Tila muuttui toisaalla. Päivitä tiedot ennen uutta yritystä.",
  workspaceMissing: "Työtilaa ei enää löytynyt.",
  workspaceModelUnavailable:
    "Työtilan oletusmalli ei ole käytettävissä. Vaihda tai poista valinta työtilan Malli-ruudussa.",
  rule: {
    off: "Ylläpitäjä on asettanut tämän toiminnon tauolle.",
    unread:
      "Sivuston sääntöjä ei voi lukea, joten tekoälymallit ovat tauolla. Pyydä apua ylläpitäjältä.",
    model: (name?: string) =>
      name
        ? `Ylläpitäjä on asettanut mallin ${name} tauolle.`
        : "Ylläpitäjä on asettanut tämän mallin tauolle.",
    ownKey: "Ylläpitäjä on asettanut omat API-avaimet tauolle.",
    use: (name: string) => `Voit aloittaa uuden keskustelun mallilla ${name}.`,
    shared:
      "Ylläpitäjä on asettanut yhteisten keskustelujen mallin tauolle. Jatka tavallisessa keskustelussa tai kysy ylläpitäjältä.",
    none: "Muuta mallia ei ole käytettävissä. Kytke sallittu palvelu kohdassa Asetukset › Tekoäly tai kysy ylläpitäjältä.",
  },
  workspaceExists: "Samanniminen työtila on jo olemassa.",
  workspaceUncertain: "Työtilojen tilaa ei voitu lukea varmasti.",
  readOnly: "Historia on vain luettavissa.",
  replyTargetGone:
    "Viesti, johon vastasit, ei ole enää tässä keskustelussa. Lähetä ilman lainausta tai valitse toinen viesti.",
  worktreeBase:
    "Työtilassa ei ole haaraa, josta worktree tehtäisiin (irrotettu HEAD tai ei vielä committeja).",
  worktreeUnavailable:
    "Worktreetä ja haaraa ei voitu luoda. Tarkista työtilan Git-tila.",
  session: "Istunto ei sallinut muutosta. Päivitä sivu tai kirjaudu uudelleen.",
  wait: "Palvelin pyysi odottamaan hetken.",
  refused: "Palvelin ei hyväksynyt muutosta.",
  reverted: "Muutos ei tallentunut. Aiempi tila palautettiin.",
};

export const refusalsText = catalog(fi, {
  capacity:
    "Too many conversations are already working at once — wait until a turn ends, or stop one.",
  historyDamaged:
    "The conversation's history file has a damaged line, so Habitat does not show the history or start an agent on top of it. The file is kept unchanged in the .pi/agent/sessions folder of your home directory; continue in a new conversation or ask an agent to check the file in another conversation.",
  quotaFull:
    "Your storage is full, and the unfinished history line could not be set aside. Free space yourself under Settings › Storage (empty the Trash, or delete a workspace and then delete it from the Trash) and try again.",
  storageFull:
    "The server's disk is full, and the unfinished history line could not be set aside. Free space yourself under Settings › Storage (empty the Trash, or delete a workspace and then delete it from the Trash) and try again.",
  writerPresent:
    "Another Pi is writing the conversation, for example in a terminal.",
  readOnlyStart:
    "The conversation was not started from the browser, so it is read only.",
  sourceUnavailable: "Pi's installation or history could not be read just now.",
  startFailed: "Pi stopped while starting.",
  startUnknown:
    "Habitat could not make sure the conversation is not being written elsewhere.",
  startWorkspaceGone:
    "The conversation's workspace was no longer found, or it is being deleted. The agent was not started elsewhere.",
  startWorkspaceChanged:
    "The conversation's workspace is now a different folder than when the conversation began. The agent was not started.",
  startNoHistory:
    "The conversation has no history to start the agent again from.",
  undeliveredMessages:
    "The conversation holds a message that waits for the agent to start and would be lost. Retry the start or take the message back, then close it.",
  notEmpty:
    "The conversation already has turns, so it is archived rather than deleted.",
  conversationBusy:
    "The agent is starting or working. Wait until it is free or stopped.",
  noNativeHistory:
    "The conversation has no history to archive. Close it instead.",
  cloneRunning:
    "Importing a GitHub repository, or preparing it, is under way. Wait for it to finish and try again.",
  checkoutCheck:
    "Checking the GitHub working copy is under way. Wait a moment and try again.",
  worktreeCreate:
    "Creating another worktree agent is under way. Wait for it to finish and try again.",
  worktreeCleanup:
    "A worktree cleanup is under way. Wait for it to finish and try again.",
  deletionRunning:
    "Deleting or restoring a workspace is under way. Wait for it to finish and try again.",
  archiveRunning:
    "Archiving or restoring a conversation is under way. Wait a moment and try again.",
  settingsRunning:
    "Creating a workspace or changing its settings is under way. Wait a moment and try again.",
  identityRunning:
    "Saving the Git author details is under way. Wait a moment and try again.",
  publishRunning:
    "Publishing the workspace to GitHub is under way. Wait for it to finish and try again.",
  disconnectRunning:
    "Disconnecting GitHub is under way. Wait a moment and try again.",
  busy: "Another change was just under way. Try again.",
  writerConflict:
    "An agent is writing the conversation elsewhere, for example in a terminal.",
  changed: "The state changed elsewhere. Refresh before trying again.",
  workspaceMissing: "The workspace was no longer found.",
  workspaceModelUnavailable:
    "The workspace default model is unavailable. Change or clear it in the workspace Model tile.",
  rule: {
    off: "The administrator has paused this feature.",
    unread:
      "The site rules can't be read, so AI models are paused. Ask your administrator for help.",
    model: (name) =>
      name
        ? `The administrator has paused ${name}.`
        : "The administrator has paused this model.",
    ownKey: "The administrator has paused personal API keys.",
    use: (name) => `You can start a new conversation with ${name}.`,
    shared:
      "The administrator has paused the model for shared conversations. Continue in an ordinary conversation or ask your administrator.",
    none: "No other model is available. Connect an allowed service in Settings › AI or ask your administrator.",
  },
  workspaceExists: "A workspace with the same name already exists.",
  workspaceUncertain: "The workspaces' state could not be read reliably.",
  readOnly: "The history is read only.",
  replyTargetGone:
    "The message you replied to is no longer in this conversation. Send without the quote or choose another message.",
  worktreeBase:
    "The workspace has no branch to make a worktree from (a detached HEAD or no commits yet).",
  worktreeUnavailable:
    "The worktree and branch could not be created. Check the workspace's Git state.",
  session:
    "The session did not allow the change. Reload the page or sign in again.",
  wait: "The server asked to wait a moment.",
  refused: "The server did not accept the change.",
  reverted: "The change was not saved. The previous state was restored.",
});

```
