# text/microsoftPin.ts

Generated from web/src/text/microsoftPin.ts; do not edit.

```tsx
import { catalog, formatNumber, plural } from "../i18n";

export const microsoftPinText = catalog(
  {
    row: "Kansio palvelimella",
    pausedByRule:
      "Sivuston sääntö on asettanut kansion synkronoinnin tauolle. Palvelimella oleva kopio säilyy, eikä muutoksia siirretä kumpaankaan suuntaan. Jos poistat Microsoft-tilin, synkronointi loppuu ja kopio jää.",
    none: "Ei kiinnitettyä kansiota",
    add: "Lisää kansio…",
    stop: "Lopeta…",
    retryStop: "Yritä lopettaa uudelleen…",
    archive: "Arkistoi…",
    close: "Sulje",
    cancel: "Peruuta",
    folder: "Kansio",
    libraries: "Takaisin kirjastoihin",
    change: "Valitse toinen kansio",
    empty: "Ei alikansioita.",
    noLibraries: "Kiinnitettäviä kirjastoja ei löytynyt.",
    limited: "Kaikkia SharePoint-kirjastoja ei voitu näyttää.",
    counting: "Lasketaan tilantarvetta…",
    estimate: "Tarkista tilantarve",
    files: (n: number) =>
      `${formatNumber(n)} ${plural("fi", n, { one: "tiedosto", other: "tiedostoa" })}`,
    size: (size: string) => `Tiedostojen koko: ${size}`,
    space: (room: string, need: string) =>
      `Vapaana ${room}, tarvitaan ${need}.`,
    after: (room: string) => `Kopioinnin jälkeen vapaana noin ${room}.`,
    reusable: (size: string) =>
      `Siirretään ${size} aiemmin ladatuista tiedostoista, jos ne eivät ole muuttuneet.`,
    noFit: "Koko kansio ei mahdu. Mitään ei kopioida.",
    fitting: "Nämä alikansiot mahtuvat erikseen:",
    pin: "Pidä kansio palvelimella",
    runs: "Kansio päivittyy myös selaimen ollessa kiinni. Suoraan tähän kansioon palvelimella luodut uudet tiedostot viedään automaattisesti Microsoftiin. Paikallinen poisto ei poista pilven tiedostoa.",
    noReplace:
      "Muokattu kopio pidetään erillään. Pilvessä olevaa tiedostoa ei korvata tässä kokeilussa.",
    keep: "Jätä tiedostot palvelimelle",
    keepHint: "Kopio jää nykyiseen paikkaansa eikä enää päivity.",
    remove: "Siirrä paikallinen kopio sivuun",
    removeHint:
      "Kopio poistuu käytöstä, mutta säilyy palautusta varten ja vie edelleen tilaa.",
    stopConfirm: "Lopeta synkronointi",
    stopHelp:
      "Uudet tiedostot yritetään viedä ensin. Pilvestä ei poisteta eikä korvata mitään.",
    archiveHelp:
      "Arkistoi synkronoinnin tiedot ja palautettavat kopiot. Voit sen jälkeen valita uuden kansion.",
    archiveConfirm: "Arkistoi synkronoinnin tiedot",
    archived: "Arkisto palvelimella",
    archives: "Arkistot…",
    archivesTitle: "Arkistoidut kansiot",
    archivesEmpty: "Tälle yhteydelle ei löytynyt arkistoituja kansioita.",
    archivesMore: "Kaikkia arkistoja ei näytetä tässä.",
    stoppedCopy: "Sivuun siirretty kansio",
    checkWrite: "Tarkista pilvestä…",
    checkWriteConfirm: "Tarkista pilvestä",
    checkWriteHelp:
      "Habitat lukee pilvessä olevan tiedoston ja vertaa sisältöä lähetettyyn versioon. Tarkistus ei lähetä tiedostoa uudelleen eikä jatka keskeytynyttä lopetusta.",
    checkingWrite: "Tarkistetaan, tallentuiko tiedosto pilveen…",
    recover: "Ota muokkaukset talteen…",
    recoverSteps:
      "Sulje tiedostoa muokkaavat ohjelmat. Siirrä alla oleva erillinen tiedosto palvelimella kansioon, jota ei synkronoida. Nimeä se siellä niin, että tunnistat sen. Älä siirrä sitä takaisin synkronoitavaan kansioon.",
    recoverStop:
      "Jos lopetus jäi kesken, yritä sitä uudelleen siirtämisen jälkeen.",
    recoverLocal:
      "Ota muokkauksesi talteen siirtämällä tiedosto kansioon, jota ei synkronoida. Yritä sitten lopetusta uudelleen.",
    loading: "Tarkistetaan…",
    copying: "Kopioidaan…",
    waiting: "Kopiointi odottaa",
    copyCount: (staged: string, total: string) =>
      `Valmiina ${staged} / ${total} tiedostoa`,
    resumeOpen: "Jatka kopiointia…",
    resume: "Jatka kopiointia",
    resumeHelp:
      "Jo kopioidut tiedostot tarkistetaan ja käytetään uudelleen. Jos kansio on muuttunut Microsoftissa, valitse se uudelleen.",
    fileDetails: "Tiedostot viime tarkistuksessa",
    moreFiles: (n: string) => `Muita tiedostoja, joita ei näytetä tässä: ${n}`,
    reasons: {
      blocked: "Nimi tai tiedostotyyppi estää käsittelyn.",
      missing_local: "Puuttui palvelimelta.",
      unverified_upload:
        "Uutta pilvitiedostoa ei ollut vielä havaittu synkronoinnissa.",
      cloud_changed:
        "Pilvessä on versio, jota ei vielä ole sovitettu palvelimen kopioon.",
      local_edit:
        "Palvelimen tiedostoa on muokattu. Pilvitiedostoa ei korvata.",
      local_only_tree:
        "Vain palvelimella. Alikansioita ja niiden uusia tiedostoja ei viedä pilveen.",
      local_only:
        "Vain palvelimella. Pilvessä ei vielä havaittu vastaavaa tiedostoa.",
    },
    retry: "Tarkista uudelleen",
    retrying: "Tarkistus ei valmistunut. Habitat yrittää uudelleen taustalla.",
    signInAgain: "Kirjaudu uudelleen",
    openStorage: "Avaa Tallennustila",
    published: "Kopio palvelimella",
    current: "Ajan tasalla",
    stopping: "Lopetetaan…",
    stopPaused: "Lopetus kesken",
    stopped: "Synkronointi lopetettu",
    retired: "Synkronointi ei ole enää käytössä",
    invalidated: "Kansio muuttui ennen kopiointia",
    pending: (n: string) => `Viime tarkistuksessa kesken: ${n}`,
    separate: (n: string) => `Havaitut erilleen tallennetut muokkaukset: ${n}`,
    countsUnknown:
      "Keskeneräisten ja erillisten tiedostojen määrää ei vielä tiedetä.",
    lastPass: (at: string) => `Viimeisin onnistunut tarkistus: ${at}`,
    observed: (at: string) =>
      `Tiedostot tarkistettu ${at}, synkronointi jäi kesken.`,
    faults: {
      uncertain: "Ei vielä tiedetä, tallentuiko uusi tiedosto pilveen.",
      changed: "Kansio tai valinta muuttui. Aloita valinta uudelleen.",
      connection:
        "Microsoft-yhteys tai tiedostojen käyttöoikeus ei ole käytettävissä.",
      space: "Tilaa ei ole riittävästi tai vapaata tilaa ei voitu tarkistaa.",
      pending: "Muutoksia jäi odottamaan.",
      retry: "Tarkistus ei valmistunut. Yritä uudelleen myöhemmin.",
      attention:
        "Toiminto ei valmistunut. Tarkista kansion tila ennen uutta yritystä.",
    },
  },
  {
    row: "Folder on the server",
    pausedByRule:
      "A site rule has paused folder sync. The copy on the server stays, and changes aren't transferred in either direction. Removing the Microsoft account ends syncing and keeps the copy.",
    none: "No pinned folder",
    add: "Add folder…",
    stop: "Stop…",
    retryStop: "Try stopping again…",
    archive: "Archive…",
    close: "Close",
    cancel: "Cancel",
    folder: "Folder",
    libraries: "Back to libraries",
    change: "Choose another folder",
    empty: "No subfolders.",
    noLibraries: "No libraries available to pin.",
    limited: "Some SharePoint libraries could not be shown.",
    counting: "Calculating space needed…",
    estimate: "Check space needed",
    files: (n: number) =>
      `${formatNumber(n)} ${plural("en", n, { one: "file", other: "files" })}`,
    size: (size: string) => `File size: ${size}`,
    space: (room: string, need: string) => `${room} free, ${need} needed.`,
    after: (room: string) => `About ${room} free after copying.`,
    reusable: (size: string) =>
      `Move ${size} of unchanged downloads instead of downloading them again.`,
    noFit: "The whole folder won’t fit. Nothing will be copied.",
    fitting: "These subfolders fit on their own:",
    pin: "Keep folder on the server",
    runs: "The folder stays in sync even when the browser is closed. New files created directly in this server folder are uploaded to Microsoft automatically. Deleting a local file does not delete the cloud copy.",
    noReplace:
      "The edited copy is kept separate. This experiment does not replace existing cloud files.",
    keep: "Keep the files on the server",
    keepHint: "The copy stays where it is and stops syncing.",
    remove: "Move the local copy out of use",
    removeHint: "The copy is set aside for recovery and still takes up space.",
    stopConfirm: "Stop syncing",
    stopHelp:
      "Sync tries to upload new files first. It won’t delete or replace anything in the cloud.",
    archiveHelp:
      "Archive the sync records and recoverable copies. You can then choose a new folder.",
    archiveConfirm: "Archive sync records",
    archived: "Archive on the server",
    archives: "Archives…",
    archivesTitle: "Archived folders",
    archivesEmpty: "No archived folders were found for this connection.",
    archivesMore: "Not all archives are shown here.",
    stoppedCopy: "Folder moved out of use",
    checkWrite: "Check the cloud…",
    checkWriteConfirm: "Check the cloud",
    checkWriteHelp:
      "Habitat reads the cloud file and compares its contents with the version it sent. This check won’t resend the file or resume a paused stop.",
    checkingWrite: "Checking whether the file was saved to the cloud…",
    recover: "Recover edits…",
    recoverSteps:
      "Close any apps editing the file. Move the separate file below to a folder on the server that isn’t synced. Give it a name you’ll recognize. Don’t move it back into the synced folder.",
    recoverStop: "If stopping was paused, try stopping again after the move.",
    recoverLocal:
      "Keep your edits by moving the file to a folder that isn’t synced. Then try stopping again.",
    loading: "Checking…",
    copying: "Copying…",
    waiting: "Copy waiting",
    copyCount: (staged: string, total: string) =>
      `${staged} of ${total} files ready`,
    resumeOpen: "Resume copy…",
    resume: "Resume copy",
    resumeHelp:
      "Files already copied are checked and reused. If the folder has changed in Microsoft, you’ll need to select it again.",
    fileDetails: "Files at the last check",
    moreFiles: (n: string) => `Other files not shown here: ${n}`,
    reasons: {
      blocked: "The name or file type prevents syncing.",
      missing_local: "Was missing from the server.",
      unverified_upload: "The new cloud file had not yet been seen by sync.",
      cloud_changed:
        "The cloud version had not yet been reconciled with the server copy.",
      local_edit: "Edited on the server. The cloud file won’t be replaced.",
      local_only_tree:
        "Only on the server. Subfolders and new files in them aren’t uploaded.",
      local_only: "Only on the server. No matching cloud file was seen yet.",
    },
    retry: "Check again",
    retrying:
      "The check didn’t finish. Habitat will try again in the background.",
    signInAgain: "Sign in again",
    openStorage: "Open Storage",
    published: "Copy on the server",
    current: "Up to date",
    stopping: "Stopping…",
    stopPaused: "Stop paused",
    stopped: "Sync stopped",
    retired: "No longer syncing",
    invalidated: "Folder changed before copying",
    pending: (n: string) => `Pending at last check: ${n}`,
    separate: (n: string) => `Known edits saved separately: ${n}`,
    countsUnknown: "Pending and separate file counts are not available yet.",
    lastPass: (at: string) => `Last successful check: ${at}`,
    observed: (at: string) => `Files checked ${at}, but sync did not finish.`,
    faults: {
      uncertain:
        "It’s not yet clear whether the new file was saved to the cloud.",
      changed: "The folder or selection changed. Start the selection again.",
      connection: "The Microsoft connection or file access is unavailable.",
      space:
        "There isn’t enough room or the available space couldn’t be checked.",
      pending: "Some changes are still pending.",
      retry: "The check didn’t finish. Try again later.",
      attention:
        "The action didn’t finish. Check the folder status before trying again.",
    },
  },
);

```
