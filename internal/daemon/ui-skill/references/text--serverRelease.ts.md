# text/serverRelease.ts

Generated from web/src/text/serverRelease.ts; do not edit.

```tsx
import { catalog } from "../i18n";

const fi = {
  title: "Palvelimen uusi julkaisu",
  update: "Palvelinpäivitykset",
  release: "Julkaisu",
  prerelease: "Esijulkaisu",
  details: "Katso julkaisutiedot",
  newer: (tag: string) => `Open Habitat ${tag} on julkaistu.`,
  bellBody:
    "Katso, mitä versiossa muuttui, ja mitä ylläpitäjän pitää tarkistaa ennen päivitystä.",
  checked: (date: string) => `Tarkistettu ${date}`,
  loading: "Tarkistetaan julkaisuja…",
  current: "Tarkistuksessa ei löytynyt palvelimen versiota uudempaa julkaisua.",
  unknown: "Palvelimen versiota ei voitu verrata julkaisuihin.",
  unavailable: "Julkaisuja ei voitu tarkistaa. Kokeile myöhemmin uudelleen.",
  expired: "Julkaisutieto on vanhentunut. Tarkista uudelleen.",
  retry: "Tarkista uudelleen",
  later: "Muistuta huomenna",
  dismiss: "Piilota tämä julkaisu",
  restore: "Palauta ilmoitus",
  hidden: "Tämän julkaisun ilmoitus on piilotettu tässä selaimessa.",
  snoozed: (date: string) => `Muistutus tässä selaimessa ${date}.`,
  saveError: "Ilmoituksen valintaa ei voitu tallentaa tähän selaimeen.",
  running: "Palvelimella käytössä",
  runningVersion: (version: string) => `Käytössä ${version}`,
  predecessor: "Päivitysreitti: lähtöversiota ei ole varmistettu.",
  preflight: "Ilmoitus ei tarkista konetta eikä hyväksy huoltoa.",
  prepare: "Valmistele päivitys",
  adviceTitle: "Päivityksen valmistelu",
  advice:
    "Tarkista julkaisun ohjeesta tuettu lähtöversio. Pyydä koneen ylläpitäjää tarkistamaan suunnitelma erillisellä ylläpitoyhteydellä ennen kuin sovitte huoltokatkosta. Saatat tarvita väliversion.",
  advisoryOnly:
    "Tästä näkymästä ei käynnistetä tarkistusta koneella tai asenneta päivitystä.",
  askNotice: "Mitä kerron muille?",
  answerNotice:
    "Viestipohja: ”Suunnittelemme huoltoa ja ilmoitamme ajankohdan erikseen. Tallenna työsi ennen huoltokatkoa, sillä käynnissä oleva työ voi keskeytyä.”",
  askUnreachable: "Jos Habitat ei aukea?",
  answerUnreachable:
    "Pyydä koneen ylläpitäjää tarkistamaan jo aloitetun päivityksen tila erillisellä ylläpitoyhteydellä. Älä aloita toista päivitystä vain siksi, ettei selain vastaa.",
  releaseNotes: "Mitä julkaisussa muuttui (GitHub)",
  instructions: "Julkaisun päivitysohje (GitHub)",
  back: "Takaisin julkaisutietoihin",
  close: "Sulje",
};

export const serverReleaseText = catalog(fi, {
  title: "New server release",
  update: "Server updates",
  release: "Release",
  prerelease: "Prerelease",
  details: "See release details",
  newer: (tag: string) => `Open Habitat ${tag} has been published.`,
  bellBody:
    "See what changed and what the operator needs to check before upgrading.",
  checked: (date: string) => `Checked ${date}`,
  loading: "Checking releases…",
  current: "The check found no release newer than the running server version.",
  unknown:
    "The running server version could not be compared with published releases.",
  unavailable: "Could not check releases. Try again later.",
  expired: "The release information is out of date. Check again.",
  retry: "Check again",
  later: "Remind me tomorrow",
  dismiss: "Dismiss this release",
  restore: "Restore notice",
  hidden: "The notice for this release is hidden in this browser.",
  snoozed: (date: string) => `Reminder in this browser on ${date}.`,
  saveError: "Could not save your notice preference in this browser.",
  running: "Running on the server",
  runningVersion: (version: string) => `Running ${version}`,
  predecessor:
    "Upgrade path: the supported starting version has not been verified.",
  preflight:
    "This notice does not run a host preflight or approve maintenance.",
  prepare: "Prepare update",
  adviceTitle: "Preparing an update",
  advice:
    "Check the release instructions for the supported starting version. Ask the machine operator to check the plan from a separate maintenance session before agreeing to any downtime. You may need an intermediate release.",
  advisoryOnly: "This view does not run a host check or install an update.",
  askNotice: "What should I tell others?",
  answerNotice:
    "Example message: “We’re planning maintenance and will announce the time separately. Save your work before the outage, as work in progress may be interrupted.”",
  askUnreachable: "What if Habitat doesn’t open?",
  answerUnreachable:
    "Ask the machine operator to check the status of the upgrade already in progress from a separate maintenance session. Don’t start a second upgrade just because the browser isn’t responding.",
  releaseNotes: "What changed in this release (GitHub)",
  instructions: "Upgrade instructions for this release (GitHub)",
  back: "Back to release details",
  close: "Close",
});

```
