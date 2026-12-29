# text/siteRules.ts

Generated from web/src/text/siteRules.ts; do not edit.

```tsx
import { catalog } from "../i18n";

const fi = {
  intro:
    "Säännöt rajaavat sitä, mitä Habitat tarjoaa kaikille tällä palvelimella.",
  groups: {
    people: "Mitä ihmiset voivat liittää",
    agents: "Mitä agentit voivat tehdä",
    sharing: "Mitä voi jakaa",
    server: "Mitä palvelin antaa",
  },
  everyone: "Kaikilla",
  source: {
    declared: "Asetustiedosto (site.json)",
    browser: "Ylläpitäjän valinta",
    default: "Oletus",
  },
  locked: "Lukittu asetustiedostossa",
  unavailable: "Ei käytettävissä tällä palvelimella",
  native: "Habitatin sääntö ei rajoita komentoriviä.",
  limit: "Enimmäismäärä",
  days: "pv",
  off: "Ei käytössä",
  all: "Kaikki",
  onlyChosen: "Vain valitut",
  chosenRoutes: (n: string) => `Valittuja palveluja: ${n}`,
  noRoutes: "Ei yhtään palvelua",
  routeGroups: {
    subscription: "Tilaukset",
    key: "API-avaimet",
    experiments: "Kokeilut",
  },
  chosenExperiments: (n: string) => `Valittuja kokeiluja: ${n}`,
  noExperiments: "Ei yhtään kokeilua",
  ownKeysOn: "Sallittu",
  strandsKey:
    "Muutosta ei tehty: se sulkisi pois palvelun, jonka AI-avain on tallennettu tälle sivustolle. Poista tai vaihda avain ensin.",
  strandsOffer:
    "Muutosta ei tehty: se sulkisi pois palvelun, jota käyttöönotto ehdottaa. Vaihda ehdotus ensin.",
  microsoft: {
    full: "Täysi",
    nosend: "Ei viestien lähetystä",
    drafts: "Luonnokset",
    read: "Luku",
    off: "Ei käytössä",
    paused: (level: string) =>
      `Tämän sivuston Microsoft 365 -raja on ${level}. Yhteys ja sen kansioiden synkronointi ovat tauolla. Kirjautuminen ja tiedostot säilyvät.`,
    protected: (level: string) =>
      `Tämän sivuston Microsoft 365 -raja on ${level}. Raja koskee myös suojatun yhteyden toimintoja. Omat valintasi säilyvät.`,
    consequences:
      "Rajan ylittävät yhteydet menevät tauolle ilman viimeistä lähetystä. Suojatussa yhteydessä raja estää sen ylittävät toiminnot. Kirjautumiset, valinnat ja tiedostot säilyvät.",
    boundary:
      "Raja koskee Habitatia. Jos haluat rajata myös Microsoftin myöntämiä oikeuksia, rekisteröi vain sallitut tasot ja poista käytöstä aiemmat laajemmat sovellukset.",
    above: "Sivuston Microsoft 365 -raja ei salli tätä tasoa.",
    mirror:
      "Viimeistä lähetystä ei tehdä. Kun vain luku -synkronointi alkaa, paikalliset erot varmuuskopioidaan kansioon ~/.local/share/rclone/first-sync-backups/.",
  },
  cloud: {
    full: "Täysi",
    read: "Vain luku",
    app_folder: "Vain sovelluskansio",
    off: "Ei käytössä",
    above: "Sivuston käyttöraja ei salli tätä tasoa.",
    denied:
      "Tätä kirjautumista tai synkronointia ei voitu jatkaa sivuston käyttörajan ja nykyisten sovellusasetusten perusteella.",
    paused: (level: string) =>
      `Sivuston käyttöraja on ${level}. Yhteys ja sen synkronointi ovat tauolla. Kirjautuminen ja paikalliset tiedostot säilyvät.`,
    consequences:
      "Tähän rajaan sopimattomat yhteydet menevät tauolle ilman viimeistä lähetystä. Kirjautumiset ja paikalliset tiedostot säilyvät. Käyttötaso vaihtuu vain kirjautumalla uudelleen.",
    boundary:
      "Raja koskee Habitatia, ei muualla toimivia sovelluksia eikä palvelun jo myöntämiä oikeuksia.",
    noFinal:
      "Tauolla olevasta yhteydestä ei lähetetä paikallisia muutoksia ennen vaihtoa.",
    mirrorBackup:
      "Kun peilaus alkaa, korvattavat paikalliset tiedostot varmuuskopioidaan.",
    replacementFolder:
      "Jos sovellus on vaihtunut, se synkronoituu eri kansioon. Vanha kansio säilyy.",
    alreadyConnected:
      "Tili on jo yhdistetty. Valitse uusi kirjautumistaso tilin kortista kohdasta Vaihda taso….",
  },
  full: "Täydet oikeudet sallittu",
  talk: "Vain keskustelu",
  gallery: "Laajennusvalikoima",
  builtin: "Vain sisäänrakennetut",
  browserFull: "Tavallinen käyttö",
  nosave: "Ei tallennusta",
  mib: (n: string) => `${n} MiB`,
  gib: (n: string) => `${n} GiB`,
  maxDays: (n: string) => `Enintään ${n} pv`,
  maxSchedules: (n: string) => `Enintään ${n} aktiivista ajastusta`,
  attribution: (who: string, date: string) => `Tallentaja: ${who} · ${date}`,
  reset: "Palauta oletus",
  cancel: "Peruuta",
  save: "Tallenna sääntö",
  saved: "Sääntö tallennettu.",
  saving: "Tallennetaan sääntöä…",
  loading: "Ladataan sääntöjä…",
  previewing: "Tarkistetaan muutosta…",
  retry: "Lataa uudelleen",
  readError:
    "Sääntöjä ei saatu luettua. Kokeile ladata sivun tiedot uudelleen.",
  applyRequired:
    "Tämän version sääntöjä ei ole vielä julkaistu, eikä sivun lataaminen uudelleen auta. Aja palvelimella tämä komento ja hyväksy sen näyttämä suunnitelma. Voimassa olevat säännöt pysyvät voimassa.",
  conflict:
    "Sääntöjen tila muuttui. Tarkista nykyinen arvo ennen uutta muutosta.",
  previewError: "Muutosta ei saatu tarkistettua. Mitään ei tallennettu.",
  saveError:
    "Tallennusta ei voitu vahvistaa. Tarkista sivulta, mikä arvo on voimassa.",
  compare: (before: string, after: string) => `${before} → ${after}`,
  consequences: {
    schedulesOff:
      "Ajastukset jäävät listaan, mutta uusia ajoja ei aloiteta. Käynnissä olevat ajot saavat valmistua.",
    schedules:
      "Vain uusien ajastusten käyttöönotto rajoittuu. Rajoitus ei poista tai keskeytä nykyisiä ajastuksia.",
    routes:
      "Pois jätetyt palvelut menevät tauolle kaikilta. Käynnissä oleva vuoro saa valmistua, mutta seuraava ei ala. Kirjautumiset ja avaimet säilyvät ja toimivat taas, kun palvelu sallitaan.",
    noRoutes:
      "Kaikki tekoälypalvelut menevät tauolle. Käynnissä olevat vuorot saavat valmistua, mutta uusia ei ala kenelläkään. Kirjautumiset ja avaimet säilyvät.",
    ownKeys:
      "Ihmisten omat API-avaimet menevät tauolle, eikä uusia voi lisätä. Tilaukset ja sivuston antama avain toimivat edelleen. Avaimia ei poisteta.",
    mail: "IMAP-, CalDAV- ja CardDAV-tilit, myös iCloud, menevät tauolle, eikä uusia voi yhdistää. Habitat ei enää kerro niistä agenteille. Tilit ja salasanat säilyvät, ja jokainen voi poistaa omansa. Agentti, joka jo tuntee komennon, voi silti ajaa sen komentorivillä.",
    editor:
      "Muutos tulee voimaan, kun VS Code käynnistetään seuraavan kerran. Asennettuja laajennuksia ei poisteta.",
    ownMachines:
      "Habitatin Tailscale-yhteydet katkeavat. Koneet ja avaimet säilyvät. Etäkoneen SSH-avainrivi ei poistu: jokainen näkee poistokomennon Omat koneet -asetuksissaan.",
    stopEditor:
      "Avoimet VS Code -ikkunat sulkeutuvat. Tallenna keskeneräiset muutokset ensin. Tiedostot ja laajennukset säilyvät.",
    pageReader:
      "Agentin seuraava sivunlukupyyntö estetään ennen sivun hakemista. Tämä ei vaikuta selaimeen eikä verkkohakuun.",
    browserRestart:
      "Avoin selain sulkeutuu. Tavallisen selainistunnon kirjautumiset säilyvät.",
    browserNoSave:
      "Avoin selain sulkeutuu. Uusi istunto alkaa tyhjänä. Vain sen omat selaustiedot ja oletuskansion lataukset poistuvat istunnon päättyessä. Tavallisen istunnon kirjautumiset ja muualle itse tallennetut tiedostot säilyvät.",
    serverHistory:
      "Uusi mittaushistoria lakkaa. Tallennettu historia säilyy ja vanhenee vuorokaudessa.",
    experiments:
      "Pois jätetyt kokeilut menevät tauolle kaikilta seuraavassa turvallisessa kohdassa: käynnissä oleva vuoro saa valmistua ja kansion synkronointi ei aloita uutta kierrosta. Mitään ei poisteta. Jokaisen oma valinta säilyy ja tulee taas voimaan, kun kokeilu sallitaan, eikä kokeilu kytkeydy päälle kenellekään, joka ei ole sitä valinnut. Myöhemmin tulevat kokeilut pysyvät pois, kunnes valitset ne.",
    linksOff:
      "Kaikki julkiset linkit menevät tauolle heti, myös jo lähetetyt. Linkin avaaja näkee, että linkit ovat tauolla. Omistaja voi perua linkin, ja muut toimivat taas, kun sääntö sallii, alkuperäiseen päivään asti. Palvelimen sisällä nimetyille jaettuihin tämä ei vaikuta.",
    sharedOff:
      "Muut kuin omistaja poistuvat yhteisistä keskusteluista muutamassa sekunnissa, eikä uusia voi kutsua. Omistaja voi jatkaa omaa keskusteluaan. Osallistujat, kutsut ja historia säilyvät.",
    sharedTalk:
      "Osallistujat voivat lukea ja kirjoittaa, mutta täydet oikeudet menevät tauolle, eikä niitä voi antaa. Osallistujan pyytämä ajo menettää työkalut seuraavasta kutsusta alkaen.",
    links:
      "Raja lasketaan julkaisun alusta. Jo jaettu linkki vanhenee heti, jos enimmäisaika on kulunut. Raja ei pidennä alkuperäistä voimassaoloaikaa.",
    files:
      "Raja koskee uusia tiedostotarjouksia. Jo tarjotut tiedostot pysyvät saatavilla.",
  },
  unknown: "Ei tiedetä, kuinka moneen muutos vaikuttaa.",
  affected: (n: string) => `Muutoksen kohteita: ${n}.`,
  summaries: {
    aiavain: "AI-avain",
    saneluavain: "Saneluavain",
    keskustelut: "Samanaikaiset keskustelut",
    levy: "Levytila",
  },
  elsewhere: "Muissa asetuksissa",
};

export const siteRulesText = catalog(
  fi,
  {
    intro: "Rules limit what Habitat offers everyone on this server.",
    groups: {
      people: "What people can connect",
      agents: "What agents can do",
      sharing: "What can be shared",
      server: "What the server provides",
    },
    everyone: "Everyone",
    source: {
      declared: "Configuration file (site.json)",
      browser: "Administrator choice",
      default: "Default",
    },
    locked: "Locked by the configuration file",
    unavailable: "Not available on this server",
    native: "Habitat rules don't restrict what people do from a shell.",
    limit: "Maximum",
    days: "days",
    off: "Off",
    all: "All",
    onlyChosen: "Only chosen",
    chosenRoutes: (n) => `Chosen services: ${n}`,
    noRoutes: "No services",
    routeGroups: {
      subscription: "Subscriptions",
      key: "API keys",
      experiments: "Experiments",
    },
    chosenExperiments: (n) => `Chosen experiments: ${n}`,
    noExperiments: "No experiments",
    ownKeysOn: "Allowed",
    strandsKey:
      "Nothing changed: this would exclude the service of the AI key stored for this site. Remove or replace the key first.",
    strandsOffer:
      "Nothing changed: this would exclude the service that onboarding suggests. Change the suggestion first.",
    microsoft: {
      full: "Full",
      nosend: "No message sending",
      drafts: "Drafts",
      read: "Read",
      off: "Off",
      paused: (level) =>
        `This site's Microsoft 365 limit is ${level}. This connection and its folder sync are paused. Your sign-in and files are kept.`,
      protected: (level) =>
        `This site's Microsoft 365 limit is ${level}. It also limits what agents can do through protected connections. Your choices are kept.`,
      consequences:
        "Connections above the limit pause without a final upload. Protected connections stop offering actions above the limit. Sign-ins, choices and local files are kept.",
      boundary:
        "This limits Habitat. To limit what Microsoft grants, register only the levels you intend to allow and retire any broader apps already in use.",
      above: "This level is above the site's Microsoft 365 limit.",
      mirror:
        "There is no final upload. When read-only sync starts, local differences are backed up in ~/.local/share/rclone/first-sync-backups/.",
    },
    cloud: {
      full: "Full",
      read: "Read only",
      app_folder: "App folder only",
      off: "Off",
      above: "This level is not allowed by the site's access limit.",
      denied:
        "The site's access limit and current app settings did not allow this sign-in or sync to continue.",
      paused: (level) =>
        `The site's access limit is ${level}. This connection and its sync are paused. Your sign-in and local files are kept.`,
      consequences:
        "Connections that don't fit this limit pause without a final upload. Sign-ins and local files are kept. Changing an account's level requires signing in again.",
      boundary:
        "This limits Habitat, not other apps or permissions the provider has already granted.",
      noFinal:
        "The paused connection will not upload local changes before switching.",
      mirrorBackup:
        "When the mirror starts, it backs up local files it replaces.",
      replacementFolder:
        "If the app has changed, it syncs to a separate folder. The old folder is kept.",
      alreadyConnected:
        "This account is already connected. Choose a level through Change level on the account's card.",
    },
    full: "Full rights allowed",
    talk: "Talking only",
    gallery: "Extension gallery",
    builtin: "Built-in only",
    browserFull: "Standard use",
    nosave: "Don't save",
    mib: (n) => `${n} MiB`,
    gib: (n) => `${n} GiB`,
    maxDays: (n) => `Up to ${n} days`,
    maxSchedules: (n) => `Up to ${n} active schedules`,
    attribution: (who, date) => `Saved by ${who} · ${date}`,
    reset: "Restore default",
    cancel: "Cancel",
    save: "Save rule",
    saved: "Rule saved.",
    saving: "Saving rule…",
    loading: "Loading rules…",
    previewing: "Checking the change…",
    retry: "Reload",
    readError: "Couldn't read the rules. Try reloading them.",
    applyRequired:
      "This release's rules haven't been published yet, and reloading won't help. Run this command on the server and approve the plan it shows. The rules already in force stay in force.",
    conflict:
      "The rules changed. Check the current value before making another change.",
    previewError: "Couldn't check the change. Nothing was saved.",
    saveError:
      "Couldn't confirm the save. Check the page for the effective value.",
    compare: (before, after) => `${before} → ${after}`,
    consequences: {
      schedulesOff:
        "Schedules stay listed, but no new runs will start. Runs already in progress can finish.",
      schedules:
        "The limit applies to new activations. It does not remove or pause existing schedules.",
      routes:
        "Services you leave out are paused for everyone. A turn in progress can finish, but the next one won't start. Sign-ins and keys are kept and work again once the service is allowed.",
      noRoutes:
        "Every AI service is paused. Turns in progress can finish, but nobody can start new ones. Sign-ins and keys are kept.",
      ownKeys:
        "People's own API keys are paused and new ones can't be added. Subscriptions and the key this site provides keep working. No keys are removed.",
      mail: "IMAP, CalDAV and CardDAV accounts, including iCloud, are paused and new ones can't be connected. Habitat stops telling agents about them. Accounts and passwords are kept, and people can remove their own. An agent that already knows a command can still run it from a shell.",
      ownMachines:
        "Habitat’s Tailscale connections close. Saved machines and keys are kept. The SSH key entry on each remote machine is not removed. People can find the removal command in their own machine settings.",
      stopEditor:
        "Open VS Code windows will close. Save any unsaved changes first. Files and installed extensions stay in place.",
      pageReader:
        "The agent’s next page-reader call will be refused before it fetches the page. This does not affect the browser or web search.",
      browserRestart:
        "The open browser will close. Sign-ins from ordinary browser sessions stay in place.",
      browserNoSave:
        "The open browser will close. Each new session starts clean. Only its browsing data and default downloads are discarded at the end. Ordinary sign-ins and files explicitly saved elsewhere are kept.",
      editor:
        "The change applies the next time VS Code starts. Installed extensions are not removed.",
      serverHistory:
        "New measurement history stops. Recorded history is kept and expires after a day.",
      experiments:
        "Experiments you leave out are paused for everyone at the next safe point: a turn in progress can finish and folder sync starts no new pass. Nothing is deleted. People's own choices are kept and apply again once the experiment is allowed, and nobody who hadn't chosen it is opted in. Experiments added later stay off until you choose them.",
      linksOff:
        "Every public link is paused at once, including links already sent. Anyone who opens one sees that links are paused. The owner can withdraw a link, and the others work again when the rule allows, until their original end date. Sharing with named people on the server is not affected.",
      sharedOff:
        "Everyone but the owner leaves shared conversations within seconds, and nobody new can be invited. Owners can keep working in their own conversations. Participants, invitations and history are kept.",
      sharedTalk:
        "Participants can read and write, but full rights are paused and can't be given. A run that a participant started loses its tools from the next call on.",
      links:
        "The limit counts from the start of publication. A link already shared expires immediately if it is past the limit. The limit never extends its original expiration date.",
      files:
        "The limit applies to new file offers. Files already offered remain available.",
    },
    unknown: "We don't know how many will be affected.",
    affected: (n) => `Affected: ${n}.`,
    summaries: {
      aiavain: "AI key",
      saneluavain: "Dictation key",
      keskustelut: "Concurrent conversations",
      levy: "Disk space",
    },
    elsewhere: "In other settings",
  },
  {
    consequences: {
      links:
        "The limit counts from the start of publication. A link already shared expires immediately if it is past the limit. The limit never extends its original expiry date.",
    },
  },
);

```
