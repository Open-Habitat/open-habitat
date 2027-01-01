# text/microsoftLevels.tsx

Generated from web/src/text/microsoftLevels.tsx; do not edit.

```tsx
import type { ReactNode } from "react";
import { catalog, formatNumber, plural } from "../i18n";

const count = (n: number) => formatNumber(n);

// Palvelinintegraatiot: what each account level allows (the comparison
// table) and Microsoft 365's guided setup of its four Entra applications
// (components/MicrosoftLevels.tsx). Entra's own labels stay in English in
// both languages, since the administrator finds them on Entra's pages.
const fi = {
  title: "Microsoft 365: tasojen sovellukset",
  result: {
    own: "oma organisaatio",
    shared: "useita organisaatioita",
    both: "oma organisaatio + useita organisaatioita",
    level: (name: string, kind: string) => `${name} (${kind})`,
    rowSaved: "Tallennettu:",
    listed: (n: number) =>
      `${count(n)} ${plural("fi", n, { one: "organisaatio listalla", other: "organisaatiota listalla" })}`,
    approval: (names: string) =>
      `Pääkäyttäjän hyväksyntä tarvitaan: ${names}. Habitat ei näe, onko se annettu.`,
    approvalMany: (n: number) =>
      `Pääkäyttäjän hyväksyntä tarvitaan ${count(n)} organisaatiossa. Habitat ei näe, onko se annettu.`,
    untested: "Habitat ei ole kokeillut kirjautumista.",
    ownMissing: "Oma organisaatio puuttuu organisaatiolistalta.",
    resume: (level: string, step: string) =>
      `Kesken, ei tallennettu: ${level}, ${step}. Tasot jatkaa samasta kohdasta.`,
    cost: "Pelkkä Vain luku riittää kokeiluun. Jokainen taso on oma sovelluksensa, jonka toisen organisaation pääkäyttäjä hyväksyy erikseen. Tasoja voi lisätä myöhemmin.",
    picked: (n: number, kind: string) =>
      `Valittu, ei tallennettu: ${count(n)} ${plural("fi", n, { one: "taso", other: "tasoa" })}, ${kind}.`,
    costNow: (n: number, a: number) =>
      `Listalla ${count(n)} ${plural("fi", n, { one: "muu organisaatio", other: "muuta organisaatiota" })}: ${count(a)} ${plural("fi", a, { one: "hyväksyntä", other: "hyväksyntää" })}.`,
    heading: (h: ReactNode) => (
      <>Olet oikeassa paikassa, kun Entran otsikko on {h}.</>
    ),
    entraOnly:
      "Tässä kohdassa Habitat ei tallenna mitään. Muutokset tehdään Entrassa.",
    clientLater:
      "Tunnus tallentuu Habitatiin vasta, kun tallennat sovelluksen.",
    nameKnown:
      "Nimi on jo Habitatin organisaatiolistalla. Entran nimeä Habitat ei muuta eikä näe.",
    nameNew:
      "Tallennus lisää nimen Habitatin organisaatiolistalle. Entran nimeä Habitat ei muuta eikä näe.",
    tenantsLead:
      "Habitatin organisaatiolistalla ovat nämä hakemistot. Entra ei saa niitä Habitatista.",
    directoryOf: (name: string) => `Hakemistotunnus: ${name}`,
    whenSaved: "Kun tallennat",
    savedNow: "Tallessa nyt",
    stored: (level: string, kind: string) => `${level}, ${kind}: tallennettu.`,
    willSave: (level: string, kind: string) =>
      `Habitatiin tallentuu ${level}, ${kind}.`,
    willList: (name: string) => `${name} lisätään organisaatiolistalle.`,
    willListUnnamed: "Oman organisaation nimi lisätään organisaatiolistalle.",
    onList: (name: string) => `${name} on jo organisaatiolistalla.`,
    after: "Tallennuksen jälkeen",
  },
  /** A level's short name, where four of them sit in one row. */
  short: {
    full: "Täysi",
    nosend: "Ei lähetystä",
    drafts: "Luonnokset",
    read: "Vain luku",
  } as Record<string, string>,
  /** The name each level's application gets in Entra. */
  app: {
    full: "Open Habitat – täysi",
    nosend: "Open Habitat – ei lähetystä",
    drafts: "Open Habitat – luonnokset",
    read: "Open Habitat – vain luku",
  } as Record<string, string>,

  // The comparison table.
  ability: "Oikeus",
  services: {
    microsoft: {
      mail: "Outlook-posti",
      calendar: "Outlook-kalenteri",
      contacts: "Yhteystiedot",
      files: "OneDrive ja SharePoint",
      teams: "Teams-keskustelut ja -kanavat",
    },
    google: {
      mail: "Gmail",
      calendar: "Google-kalenteri",
      contacts: "Google-yhteystiedot",
      files: "Google Drive",
    },
    dropbox: { mail: "", calendar: "", contacts: "", files: "Dropbox" },
  } as Record<string, Record<string, string>>,
  reads: "Lukee",
  sees: "Näkee",
  organises: "Järjestelee ja luonnostelee",
  sends: "Lähettää",
  changesAndSends: "Muuttaa ja lähettää",
  gmailWarn: "Gmail ei erota muutoksia lähettämisestä",
  editsEvents: "Muokkaa tapahtumia",
  inviteAlways: "Osallistujat saavat aina kutsun",
  inviteMay: "Voi lähettää osallistujille kutsun",
  edits: "Muokkaa",
  editsShares: "Muokkaa ja voi jakaa",
  linkWarn: "Jakolinkki voi avautua kenelle tahansa, jos organisaatio sallii",
  shareWarn: "Jakaminen sisältyy muokkaukseen",
  shares: "Jakaa",
  yes: "Kyllä",
  no: "Ei",
  appFolderOnly: "Vain sovelluskansio",
  whatLevelsAllow: "Mitä tasot sallivat",
  hideLevels: "Piilota tasot",
  offered: "Tarjolla",
  noCredentials: "Ei tunnuksia",

  // The page's Microsoft row.
  levelsSet: (n: number, names: string) => `${n}/4 tasoa asetettu: ${names}`,
  fourLevels: "Neljä tasoa. Jokainen on Entrassa oma sovelluksensa.",
  levelsOf: (names: string) => `Tasot: ${names}`,
  partlyOffered: (n: number) => `${n}/4 tasoa tarjolla`,
  createApps: "Luo sovellukset…",
  setMissing: "Aseta puuttuvat…",
  levels: "Tasot",

  // The start page.
  saved: "Tallennettu:",
  allSet: "Kaikilla neljällä tasolla on tunnukset.",
  tick: "Rastita tasot, jotka asetat nyt. Jokainen rastitettu käydään läpi kokonaan.",
  how: "Jokainen taso on Entrassa oma sovelluksensa. Taso on asetettu, kun sen tunnukset on tallennettu palvelimelle; sitä ei tehdä uudelleen.",
  setMark: "Asetettu",
  setNow: "Aseta nyt",
  begin: (n: number) =>
    `Aloita: ${n} ${plural("fi", n, { one: "taso", other: "tasoa" })}`,
  chooseLevel: "Valitse taso",
  cancel: "Peruuta",
  done: "Valmis",
  close: "Sulje",
  remove: "Poista",
  removeOf: (level: string) => `Poista tason ${level} tunnukset`,
  unusable: "Tunnukset eivät kelpaa:",
  locked: "Selaimesta asettaminen on pois päältä tällä palvelimella.",

  // The walk.
  rail: "Sovellukset tässä asetuksessa",
  railItem: (i: number, app: string, saved: boolean) =>
    `${i}. ${app}${saved ? ", tallennettu" : ""}`,
  items: (n: number) => `${n} kohtaa`,
  skipped: (names: string) => `Ei tässä asetuksessa: ${names}`,
  skippedShort: (n: number) => `+${n} ohitetaan`,
  stepOf: (n: number, of: number) => `Vaihe ${n}/${of}`,
  steps: [
    "Rekisteröi sovellus",
    "Julkinen asiakas",
    "Käyttöoikeudet",
    "Hyväksyntä ja tunnukset",
  ],
  stepperLabel: (title: string) => `${title}: kohdat`,
  back: "Takaisin",
  save: "Tallenna",
  saveNext: "Tallenna ja jatka",
  saveNextTo: (level: string) => `Tallenna ja jatka: ${level}`,
  nextStep: "Seuraava vaihe",
  nextStepTo: (title: string) => `Seuraava vaihe: ${title}`,
  next: "Seuraava",
  nextTo: (name: string) => `Seuraava: ${name}`,
  saving: "Tallennetaan…",
  haveApp: "Minulla on jo sovellus",
  copy: (label: string) => `Kopioi ${label}`,
  openList: (name: string) => `Avaa ${name}`,
  doneWhen: (rest: ReactNode) => (
    <>
      <strong>Valmis, kun</strong> {rest}
    </>
  ),
  alt: {
    register: "Entra: Register an application",
    allowedTenants:
      "Entra: kaikki hakemistot voi sallia tai lisätä halutut hakemistot sallittujen listaan.",
    list: "Entra: App registrations, All applications",
    overview: "Entra: sovelluksen Overview",
    auth: "Entra: sovelluksen Authentication (Preview)",
    perms: "Entra: sovelluksen API permissions",
  } as Record<string, string>,
  doneItem: "Valmis",
  permissionsName: (n: number) => `Oikeudet (${n})`,

  pickFirst: (button: ReactNode) => <>Valitse listan yläpuolelta {button}.</>,
  pickAgain: (list: string, button: ReactNode) => (
    <>
      Palaa listaan {list} ja valitse {button}.
    </>
  ),
  roleDeveloper: "Vaatii vähintään roolin Application Developer.",
  roleAdmin:
    "Vaatii roolin Cloud Application Administrator, Application Administrator tai Privileged Role Administrator.",
  typeName: "Kirjoita nimeksi",
  ownApp:
    "Jokainen taso on oma sovelluksensa, koska Microsoft antaa kirjautumiselle aina kaikki sovellukselle hyväksytyt oikeudet.",
  chooseIfNot: "Valitse, jos ei ole jo valittuna",
  singleTenant: "Single tenant only - <organisaatio>",
  orgMasked: "<organisaatio> on organisaatiosi nimi; kuvissa se on peitetty.",
  leaveEmpty: (field: ReactNode) => (
    <>Jätä {field} tyhjäksi. Osoite lisätään seuraavassa vaiheessa.</>
  ),
  pickBottom: (button: ReactNode) => <>Valitse sivun alareunasta {button}.</>,
  appOpens: (app: ReactNode) => (
    <>
      Entra avaa sovelluksen {app}: otsikkona sen nimi ja vasemmalla sen oma
      valikko.
    </>
  ),
  fromMenu: (item: ReactNode) => (
    <>Valitse sovelluksen vasemmasta valikosta {item}.</>
  ),
  addRedirect: (add: ReactNode, kind: ReactNode, configure: ReactNode) => (
    <>
      Valitse {add} › {kind}, rastita tämä osoite ja valitse {configure}. Jos
      alustaa ei näy esikatselussa, valitse{" "}
      <b>Authentication › Add a platform</b>.
    </>
  ),
  permissionsPage: (item: ReactNode) => (
    <>
      Valitse <b>App registrations</b> › {item}. Jos haluat rajata
      kirjautumisen, aseta saman sovelluksen <b>Assignment required?</b>{" "}
      kohdassa <b>Enterprise applications › Properties</b>.
    </>
  ),
  publicFlows: (
    tab: ReactNode,
    field: ReactNode,
    enabled: ReactNode,
    save: ReactNode,
  ) => (
    <>
      Valitse välilehti {tab}. Kohdassa {field} valitse {enabled} ja {save}.
    </>
  ),
  publicDone: (uris: ReactNode, settings: ReactNode, flows: ReactNode) => (
    <>
      {uris}-välilehdellä näkyy tämä osoite, ja {settings}-välilehdellä {flows}.
    </>
  ),
  addPermission: (add: ReactNode, graph: ReactNode, kind: ReactNode) => (
    <>
      Valitse {add}, sitten {graph} ja {kind}.
    </>
  ),
  oneByOne: (search: ReactNode, add: ReactNode) => (
    <>
      Haku {search} löytää yhden kerrallaan: kopioi, liitä ja rastita. Lopuksi{" "}
      {add}.
    </>
  ),
  permCount: (n: number) => `${n} oikeutta · User.Read on taulukossa valmiina`,
  teamsExisting:
    "Jos sovellus on luotu ennen Teams-viestejä, lisää siihen Chat.Read ja ChannelMessage.Read.All (Täysi-tasolle myös ChatMessage.Send ja ChannelMessage.Send) ja hyväksy oikeudet uudelleen. Teams tulee ihmisten korteille sen jälkeen ilman uutta kirjautumista.",
  teamsSends: "Lähettää viestejä",
  groupRow: (graph: ReactNode) => <>ryhmärivillä lukee {graph}.</>,
  grant: (grant: ReactNode, yes: ReactNode) => (
    <>
      Valitse samalla sivulla {grant}, sitten {yes}.
    </>
  ),
  granted: (granted: ReactNode) => (
    <>Status-sarakkeessa lukee jokaisella rivillä {granted}.</>
  ),
  grantFor: "Grant admin consent for <organisaatio>",
  grantedFor: "Granted for <organisaatio>",
  copyClient: (overview: ReactNode, client: ReactNode) => (
    <>
      Valitse vasemmasta valikosta {overview}, kopioi {client} ja liitä se
      tähän.
    </>
  ),
  copyTenant: (tenant: ReactNode) => (
    <>
      Kopioi {tenant} ja liitä se tähän. Se on kaikille neljälle sama, joten
      sitä ei kysytä uudelleen.
    </>
  ),
  knownTenant: (tenant: ReactNode, level: ReactNode) => (
    <>
      {tenant} on kaikille neljälle sama. Se on jo tallennettu tasolle {level},
      joten sitä ei tarvitse kopioida.
    </>
  ),
  noSecret: "Tähän sovellukseen ei tarvita salaisuutta eikä varmennetta.",
  opening: "Avataan…",
  consentReturn:
    "Jos Microsoft ei ole vahvistanut sovelluksen julkaisijan tietoja, hyväksyntäsivulla voi lukea ”Unverified”. Vertaa ennen hyväksymistä linkin client_id-arvoa Entran sovellustunnukseen (Application (client) ID) tai varmista tunnus ylläpitäjältä toista kautta. Älä hyväksy, jos tunnus tai pyydetyt oikeudet eivät vastaa valittua käyttöoikeustasoa. Hyväksynnän jälkeen Microsoftin nativeclient-sivu voi näyttää tietojenkalasteluvaroituksen ja tekstin ”This is not the right page”. Se kuuluu tähän siirtymään. Sulje sivu jakamatta sen osoitetta.",
  ifNoRole: "Jos rooli puuttuu, lähetä hyväksyntälinkki sille, jolla se on.",
  linkFills: "Linkki täyttyy, kun tunnukset on liitetty.",
  consentLink: "hyväksyntälinkki",
  sameClient: (app: string) =>
    `Sama tunnus kuin sovelluksella ${app}. Jokaisella tasolla on oma sovelluksensa ja oma tunnuksensa.`,

  // Useita organisaatioita: the shared (multi-tenant) applications.
  kindLabel: "Kenen tilit voivat yhdistää",
  kindOwn: "Vain oma organisaatio",
  kindShared: "Useita organisaatioita",
  kindOwnNote: "Sovellukset palvelevat vain oman organisaatiosi tilejä.",
  kindSharedNote:
    "Sovellukset palvelevat myös Organisaatiot-listan organisaatioita, kun niiden pääkäyttäjä on hyväksynyt ne. Ne luodaan omaan Entraasi kuten oman organisaation sovellukset.",
  convertLabel: (names: string) => `Oman organisaation sovellukset (${names})`,
  convertYes: "Muunna usean organisaation sovelluksiksi",
  convertYesNote:
    "Sama sovellus ja sama tunnus, joten nykyiset yhteydet jatkuvat ilman uutta kirjautumista. Laajentaa sitä, kuka voi hyväksyä ja käyttää sovellusta.",
  convertNo: "Luo uudet sovellukset",
  convertNoNote: "Nykyiset jäävät palvelemaan vain omaa organisaatiota.",
  convertSteps: ["Muunna sovellus", "Tallenna"],
  /** A shared application's name in Entra: it says who runs it. */
  sharedApp: (app: string, org: string) => `${app} (${org})`,
  orgUnknown: "<organisaationne nimi>",
  publisherItem: "Nimi ja julkaisija",
  publisherAct:
    "Toisen organisaation pääkäyttäjä näkee hyväksyessään sovelluksen nimen ja julkaisijan. Nimen on hyvä kertoa, kuka palvelua ylläpitää.",
  orgField: "Organisaationne nimi",
  orgHint:
    "Tulee sovellusten nimiin ja organisaatiolistalle oman organisaation nimeksi. Näkyy palvelimen käyttäjille.",
  errOrg: "Anna organisaation nimi (enintään 64 merkkiä).",
  renameAct: (branding: ReactNode, name: ReactNode) => (
    <>
      Nimen voi vaihtaa sovelluksen valikosta {branding}, kohdassa {name}:
    </>
  ),
  unverified:
    "Jos julkaisija on vahvistamaton (unverified), lähetä Organisaatiot-kohdan hyväksyntälinkit jokaisen muun organisaation pääkäyttäjälle. Hänen pitää hyväksyä jokainen sovellus, jota organisaatio käyttää. Oman organisaation hyväksyntä ei päde muualla. Osa oikeuksista vaatii pääkäyttäjän hyväksynnän myös vahvistetulta julkaisijalta.",
  chooseMulti: "Avaa valikko ja valitse",
  multiTenant: "Multiple Entra ID tenants",
  multiNote:
    "Ei vaihtoehtoa, jossa ovat mukana henkilökohtaiset Microsoft-tilit. Vanhemmassa näkymässä sama vaihtoehto on Accounts in any organizational directory.",
  findApp: "Hae listasta sovelluksen tunnuksella ja avaa sovellus.",
  convertAccounts: (auth: ReactNode, tab: ReactNode, multi: ReactNode) => (
    <>
      Valitse sovelluksen vasemmasta valikosta {auth} ja välilehti {tab}.
      Valitse {multi}.
    </>
  ),
  allowedTenantsItem: "Sallitut hakemistot",
  tenantsIllustration: "Havainnekuva, jossa on kuvitteellisia hakemistoja.",
  restrictTenants: (only: ReactNode, manage: ReactNode) => (
    <>
      Jos {only} on valittu tai organisaatiosi käytäntö vaatii rajausta, valitse
      se. Avaa {manage} ja lisää vähintään yksi hakemistotunnus. Lisää niiden
      muiden organisaatioiden hakemistot, joiden on tarkoitus käyttää tätä
      sovellusta. Omaan kokeiluun voit lisätä oman hakemistosi.
    </>
  ),
  allowAllTenants: (all: ReactNode) => (
    <>
      Valitse {all} vain, jos haluat sallia kaikki hakemistot ja organisaatiosi
      käytäntö sallii sen. Älä poista rajausta vain saadaksesi tallennettua.
    </>
  ),
  noTenantChoice:
    "Jos vanhemmassa Entra-näkymässä ei ole tätä valintaa eikä käytäntö vaadi rajausta, jatka. Habitatin Organisaatiot-lista on erillinen: lisää uudet organisaatiot tarvittaessa sekä sinne että jokaisen käyttämänsä sovelluksen sallittuihin hakemistoihin Entrassa.",
  saveAudience: (save: ReactNode) => (
    <>
      Jos käytät rajausta, tyhjä lista estää tallentamisen. Valitse sitten{" "}
      {save}.
    </>
  ),
  cannotSee:
    "Tämä sivu ei näe Entraa eikä tiedä, onko muutos tehty. Sen kertoo ensimmäinen kirjautuminen toisesta organisaatiosta.",
  uriConflict:
    "Jos Entra ei tallenna muutosta, tarkista ensin tilityyppi ja sallitut hakemistot. Jos Entra ilmoittaa, ettei Application ID URI ole yksilöllinen, voit luoda uuden sovelluksen tämän sijaan.",
  confirmAudience: (multi: ReactNode) => (
    <>
      Entra on tallentanut tilityypiksi {multi} ja hakemistorajauksen, jos
      valinta on käytettävissä. Tarkista, että rajaus vastaa tarkoitustasi.
    </>
  ),
  idsItem: "Tunnukset",
  sameIds:
    "Usean organisaation sovellus tallennetaan samoilla tunnuksilla. Oman organisaation yhteydet jatkuvat ilman uutta kirjautumista.",
  widens:
    "Entran hakemistorajaus määrää, mitkä muut organisaatiot voivat hyväksyä sovelluksen ja käyttää sitä. Jos sallit kaikki hakemistot, Entra ei rajaa niitä. Habitat palvelee vain Organisaatiot-listan organisaatioita, mutta lista ei korvaa Entran rajausta.",
  notListed: (reason: string) =>
    `Sovellus on tallennettu, mutta omaa organisaatiota ei lisätty organisaatiolistalle. ${reason} Tallenna yrittää uudelleen.`,
  listUncertain:
    "Vastaus katosi matkalla, joten ei tiedetä, lisättiinkö oma organisaatio listalle.",
};

export const microsoftLevelsText = catalog(
  fi,
  {
    title: "Microsoft 365: the levels' apps",
    result: {
      own: "own organization",
      shared: "several organizations",
      both: "own organization + several organizations",
      level: (name, kind) => `${name} (${kind})`,
      rowSaved: "Saved:",
      listed: (n) =>
        `${count(n)} ${plural("en", n, { one: "organization listed", other: "organizations listed" })}`,
      approval: (names) =>
        `Administrator approval needed: ${names}. Habitat cannot see whether it has been given.`,
      approvalMany: (n) =>
        `Administrator approval needed in ${count(n)} organizations. Habitat cannot see whether it has been given.`,
      untested: "Habitat has not tried a sign-in.",
      ownMissing:
        "Your own organization is missing from the organization list.",
      resume: (level, step) =>
        `Under way, not saved: ${level}, ${step}. Levels continues from the same point.`,
      cost: "Read only is enough for a trial. Each level is its own app, which another organization's administrator approves separately. You can add levels later.",
      picked: (n, kind) =>
        `Chosen, not saved: ${count(n)} ${plural("en", n, { one: "level", other: "levels" })}, ${kind}.`,
      costNow: (n, a) =>
        `${count(n)} ${plural("en", n, { one: "other organization", other: "other organizations" })} listed: ${count(a)} ${plural("en", a, { one: "approval", other: "approvals" })}.`,
      heading: (h) => (
        <>You are in the right place when Entra's heading is {h}.</>
      ),
      entraOnly:
        "Habitat saves nothing at this point. Make the changes in Entra.",
      clientLater: "Habitat stores the ID only when you save the app.",
      nameKnown:
        "The name is already on Habitat's organization list. Habitat neither changes nor sees the name in Entra.",
      nameNew:
        "Saving adds the name to Habitat's organization list. Habitat neither changes nor sees the name in Entra.",
      tenantsLead:
        "These directories are on Habitat's organization list. Entra does not get them from Habitat.",
      directoryOf: (name) => `Directory ID: ${name}`,
      whenSaved: "When you save",
      savedNow: "Saved now",
      stored: (level, kind) => `${level}, ${kind}: saved.`,
      willSave: (level, kind) => `Habitat saves ${level}, ${kind}.`,
      willList: (name) => `${name} is added to the organization list.`,
      willListUnnamed:
        "Your organization's name is added to the organization list.",
      onList: (name) => `${name} is already on the organization list.`,
      after: "After saving",
    },
    short: {
      full: "Full",
      nosend: "No sending",
      drafts: "Drafts",
      read: "Read only",
    },
    app: {
      full: "Open Habitat – full",
      nosend: "Open Habitat – no sending",
      drafts: "Open Habitat – drafts",
      read: "Open Habitat – read only",
    },
    ability: "Permission",
    services: {
      microsoft: {
        mail: "Outlook mail",
        calendar: "Outlook calendar",
        contacts: "Contacts",
        files: "OneDrive and SharePoint",
        teams: "Teams chats and channels",
      },
      google: {
        mail: "Gmail",
        calendar: "Google Calendar",
        contacts: "Google Contacts",
        files: "Google Drive",
      },
      dropbox: { mail: "", calendar: "", contacts: "", files: "Dropbox" },
    },
    reads: "Reads",
    sees: "Sees",
    organises: "Organizes and drafts",
    sends: "Sends",
    changesAndSends: "Changes and sends",
    gmailWarn: "Gmail does not separate changes from sending",
    editsEvents: "Edits events",
    inviteAlways: "Attendees always get an invitation",
    inviteMay: "Can send attendees an invitation",
    edits: "Edits",
    editsShares: "Edits and can share",
    linkWarn: "A sharing link may open for anyone, if the organization allows",
    shareWarn: "Sharing comes with editing",
    shares: "Shares",
    yes: "Yes",
    no: "No",
    appFolderOnly: "App folder only",
    whatLevelsAllow: "What the levels allow",
    hideLevels: "Hide levels",
    offered: "Offered",
    noCredentials: "No credentials",
    levelsSet: (n, names) => `${n}/4 levels set: ${names}`,
    fourLevels: "Four levels. Each is its own app in Entra.",
    levelsOf: (names) => `Levels: ${names}`,
    partlyOffered: (n) => `${n}/4 levels offered`,
    createApps: "Create the apps…",
    setMissing: "Set the missing ones…",
    levels: "Levels",
    saved: "Saved:",
    allSet: "All four levels have credentials.",
    tick: "Tick the levels you set now. Each ticked one is walked through in full.",
    how: "Each level is its own app in Entra. A level is set once its credentials are saved on the server; it is not done again.",
    setMark: "Set",
    setNow: "Set now",
    begin: (n) =>
      `Start: ${n} ${plural("en", n, { one: "level", other: "levels" })}`,
    chooseLevel: "Choose a level",
    cancel: "Cancel",
    done: "Done",
    close: "Close",
    remove: "Remove",
    removeOf: (level) => `Remove the credentials of level ${level}`,
    unusable: "The credentials are not valid:",
    locked:
      "Setting credentials from the browser is turned off on this server.",
    rail: "Apps in this setup",
    railItem: (i, app, saved) => `${i}. ${app}${saved ? ", saved" : ""}`,
    items: (n) => `${n} items`,
    skipped: (names) => `Not in this setup: ${names}`,
    skippedShort: (n) => `+${n} skipped`,
    stepOf: (n, of) => `Step ${n}/${of}`,
    steps: [
      "Register the app",
      "Public client",
      "Permissions",
      "Consent and credentials",
    ],
    stepperLabel: (title) => `${title}: items`,
    back: "Back",
    save: "Save",
    saveNext: "Save and continue",
    saveNextTo: (level) => `Save and continue: ${level}`,
    nextStep: "Next step",
    nextStepTo: (title) => `Next step: ${title}`,
    next: "Next",
    nextTo: (name) => `Next: ${name}`,
    saving: "Saving…",
    haveApp: "I already have an app",
    copy: (label) => `Copy ${label}`,
    openList: (name) => `Open ${name}`,
    doneWhen: (rest) => (
      <>
        <strong>Done when</strong> {rest}
      </>
    ),
    alt: {
      register: "Entra: Register an application",
      allowedTenants:
        "Entra: allow all tenants or list the tenants you want to allow.",
      list: "Entra: App registrations, All applications",
      overview: "Entra: the app's Overview",
      auth: "Entra: the app's Authentication (Preview)",
      perms: "Entra: the app's API permissions",
    },
    doneItem: "Done",
    permissionsName: (n) => `Permissions (${n})`,
    pickFirst: (button) => <>Choose {button} above the list.</>,
    pickAgain: (list, button) => (
      <>
        Go back to the list {list} and choose {button}.
      </>
    ),
    roleDeveloper: "Needs at least the Application Developer role.",
    roleAdmin:
      "Needs the Cloud Application Administrator, Application Administrator or Privileged Role Administrator role.",
    typeName: "Type the name",
    ownApp:
      "Each level is its own app, because Microsoft always gives a sign-in every permission the app was granted.",
    chooseIfNot: "Choose, if not already chosen",
    singleTenant: "Single tenant only - <organization>",
    orgMasked:
      "<organization> is your organization's name; it is masked in the pictures.",
    leaveEmpty: (field) => (
      <>Leave {field} empty. The address is added in the next step.</>
    ),
    pickBottom: (button) => <>Choose {button} at the bottom of the page.</>,
    appOpens: (app) => (
      <>
        Entra opens the app {app}: its name as the title and its own menu on the
        left.
      </>
    ),
    fromMenu: (item) => <>Choose {item} in the app's left menu.</>,
    addRedirect: (add, kind, configure) => (
      <>
        Choose {add} › {kind}, select this address and choose {configure}. If
        the platform is missing in Preview, use{" "}
        <b>Authentication › Add a platform</b>.
      </>
    ),
    permissionsPage: (item) => (
      <>
        Open <b>App registrations</b> › {item}. To restrict sign-in, set{" "}
        <b>Assignment required?</b> for the same app under{" "}
        <b>Enterprise applications › Properties</b>.
      </>
    ),
    publicFlows: (tab, field, enabled, save) => (
      <>
        Choose the {tab} tab. Under {field} choose {enabled} and {save}.
      </>
    ),
    publicDone: (uris, settings, flows) => (
      <>
        the {uris} tab shows this address, and on the {settings} tab {flows}.
      </>
    ),
    addPermission: (add, graph, kind) => (
      <>
        Choose {add}, then {graph} and {kind}.
      </>
    ),
    oneByOne: (search, add) => (
      <>
        The {search} search finds one at a time: copy, paste and tick. Finally{" "}
        {add}.
      </>
    ),
    permCount: (n) => `${n} permissions · User.Read is in the table already`,
    teamsExisting:
      "If the app was created before Teams messages, add Chat.Read and ChannelMessage.Read.All to it (for the Full level also ChatMessage.Send and ChannelMessage.Send) and grant the permissions again. Teams then appears on people's cards without a new sign-in.",
    teamsSends: "Sends messages",
    groupRow: (graph) => <>the group row reads {graph}.</>,
    grant: (grant, yes) => (
      <>
        Choose {grant} on the same page, then {yes}.
      </>
    ),
    granted: (granted) => <>every row of the Status column reads {granted}.</>,
    grantFor: "Grant admin consent for <organization>",
    grantedFor: "Granted for <organization>",
    copyClient: (overview, client) => (
      <>
        Choose {overview} in the left menu, copy {client} and paste it here.
      </>
    ),
    copyTenant: (tenant) => (
      <>
        Copy {tenant} and paste it here. It is the same for all four, so it is
        not asked again.
      </>
    ),
    knownTenant: (tenant, level) => (
      <>
        {tenant} is the same for all four. It is already saved with level{" "}
        {level}, so there is no need to copy it.
      </>
    ),
    noSecret: "This app does not need a secret or certificate.",
    opening: "Opening…",
    consentReturn:
      "Microsoft may show “Unverified” if the publisher hasn’t verified its identity with Microsoft for this app. Before approving, compare the link’s client_id with the Application (client) ID in Entra or confirm it separately with the site operator. If the ID or requested permissions don’t match the chosen access level, stop. After approval, Microsoft's nativeclient page may show a phishing warning and say “This is not the right page.” That's expected after this redirect. Close the page without sharing its address.",
    ifNoRole:
      "If you lack the role, send the consent link to someone who has it.",
    linkFills: "The link fills in once the credentials are pasted.",
    consentLink: "consent link",
    sameClient: (app) =>
      `The same id as the app ${app}. Each level has its own app and its own id.`,
    kindLabel: "Whose accounts can connect",
    kindOwn: "Own organization only",
    kindShared: "Several organizations",
    kindOwnNote: "The apps serve only your own organization's accounts.",
    kindSharedNote:
      "The apps also serve the organizations on the Organizations list once their administrator has approved them. They are created in your own Entra like your own organization's apps.",
    convertLabel: (names) => `Your own organization's apps (${names})`,
    convertYes: "Convert them to multi-organization apps",
    convertYesNote:
      "The same app and the same id, so current connections go on without a new sign-in. Widens who can approve and use the app.",
    convertNo: "Create new apps",
    convertNoNote: "The current ones keep serving your own organization only.",
    convertSteps: ["Convert the app", "Save"],
    sharedApp: (app, org) => `${app} (${org})`,
    orgUnknown: "<your organization's name>",
    publisherItem: "Name and publisher",
    publisherAct:
      "When another organization's administrator approves the app, they see its name and publisher. The name should say who runs the service.",
    orgField: "Your organization's name",
    orgHint:
      "Goes into the apps' names and onto the organization list as your own organization's name. Visible to this server's users.",
    errOrg: "Enter the organization's name (at most 64 characters).",
    renameAct: (branding, name) => (
      <>
        You can change the name in the app's menu under {branding}, in {name}:
      </>
    ),
    unverified:
      "If the publisher is unverified, send the consent links from Organizations to an administrator in each other organization. They must approve each app their organization will use. Approval in your own organization does not carry over. Some permissions still need administrator consent with a verified publisher.",
    chooseMulti: "Open the menu and choose",
    multiTenant: "Multiple Entra ID tenants",
    multiNote:
      "Not the option that includes personal Microsoft accounts. In the older view the same option is Accounts in any organizational directory.",
    findApp: "Search the list by the app's id and open the app.",
    convertAccounts: (auth, tab, multi) => (
      <>
        Choose {auth} in the app's left menu and the {tab} tab. Choose {multi}.
      </>
    ),
    allowedTenantsItem: "Allowed tenants",
    tenantsIllustration: "Illustration with fictional tenants.",
    restrictTenants: (only, manage) => (
      <>
        If {only} is selected or your organization's policy requires a
        restriction, use that option. Open {manage} and add at least one tenant
        ID. Include the other organizations that will use this app. For a trial
        in your own organization, you can list your own tenant.
      </>
    ),
    allowAllTenants: (all) => (
      <>
        Choose {all} only if you intend to allow every tenant and your
        organization's policy permits it. Don't remove a restriction just to
        enable saving.
      </>
    ),
    noTenantChoice:
      "If an older Entra screen doesn't show this choice and policy doesn't require a restriction, continue. Habitat's Organizations list is separate: when adding an organization, update both that list and the allowed tenants in Entra for each app it will use, as needed.",
    saveAudience: (save) => (
      <>
        If you restrict access, an empty list prevents saving. Then choose{" "}
        {save}.
      </>
    ),
    cannotSee:
      "This page cannot see Entra and does not know whether the change was made. The first sign-in from another organization shows it.",
    uriConflict:
      "If Entra doesn't save, check the account type and allowed tenants first. If Entra reports that the Application ID URI isn't unique, you can create a new app instead.",
    confirmAudience: (multi) => (
      <>
        Entra has saved the {multi} account type and, where the choice is
        available, your intended tenant restriction. Check both in Entra.
      </>
    ),
    idsItem: "Credentials",
    sameIds:
      "The multi-organization app is saved with the same ids. Your own organization's connections go on without a new sign-in.",
    widens:
      "Entra's tenant restriction controls which other organizations can approve and use the app. If you allow all tenants, Entra doesn't limit them by tenant. Habitat serves only the organizations on its list, but that list doesn't replace the Entra restriction.",
    notListed: (reason) =>
      `The app is saved, but your own organization was not added to the organization list. ${reason} Save tries again.`,
    listUncertain:
      "The reply was lost on the way, so it is not known whether your organization was added to the list.",
  },
  {
    organises: "Organises and drafts",
    linkWarn: "A sharing link may open for anyone, if the organisation allows",
    singleTenant: "Single tenant only - <organisation>",
    orgMasked:
      "<organisation> is your organisation's name; it is masked in the pictures.",
    grantFor: "Grant admin consent for <organisation>",
    grantedFor: "Granted for <organisation>",
    result: {
      own: "own organisation",
      shared: "several organisations",
      both: "own organisation + several organisations",
      listed: (n) =>
        `${count(n)} ${plural("en-GB", n, { one: "organisation listed", other: "organisations listed" })}`,
      approvalMany: (n) =>
        `Administrator approval needed in ${count(n)} organisations. Habitat cannot see whether it has been given.`,
      ownMissing:
        "Your own organisation is missing from the organisation list.",
      cost: "Read only is enough for a trial. Each level is its own app, which another organisation's administrator approves separately. You can add levels later.",
      costNow: (n, a) =>
        `${count(n)} ${plural("en-GB", n, { one: "other organisation", other: "other organisations" })} listed: ${count(a)} ${plural("en-GB", a, { one: "approval", other: "approvals" })}.`,
      nameKnown:
        "The name is already on Habitat's organisation list. Habitat neither changes nor sees the name in Entra.",
      nameNew:
        "Saving adds the name to Habitat's organisation list. Habitat neither changes nor sees the name in Entra.",
      tenantsLead:
        "These directories are on Habitat's organisation list. Entra does not get them from Habitat.",
      willList: (name) => `${name} is added to the organisation list.`,
      willListUnnamed:
        "Your organisation's name is added to the organisation list.",
      onList: (name) => `${name} is already on the organisation list.`,
    },
    kindOwn: "Own organisation only",
    kindShared: "Several organisations",
    kindOwnNote: "The apps serve only your own organisation's accounts.",
    kindSharedNote:
      "The apps also serve the organisations on the Organisations list once their administrator has approved them. They are created in your own Entra like your own organisation's apps.",
    convertLabel: (names) => `Your own organisation's apps (${names})`,
    convertYes: "Convert them to multi-organisation apps",
    convertNoNote: "The current ones keep serving your own organisation only.",
    orgUnknown: "<your organisation's name>",
    publisherAct:
      "When another organisation's administrator approves the app, they see its name and publisher. The name should say who runs the service.",
    orgField: "Your organisation's name",
    orgHint:
      "Goes into the apps' names and onto the organisation list as your own organisation's name. Visible to this server's users.",
    errOrg: "Enter the organisation's name (at most 64 characters).",
    unverified:
      "If the publisher is unverified, send the consent links from Organisations to an administrator in each other organisation. They must approve each app their organisation will use. Approval in your own organisation does not carry over. Some permissions still need administrator consent with a verified publisher.",
    restrictTenants: (only, manage) => (
      <>
        If {only} is selected or your organisation's policy requires a
        restriction, use that option. Open {manage} and add at least one tenant
        ID. Include the other organisations that will use this app. For a trial
        in your own organisation, you can list your own tenant.
      </>
    ),
    allowAllTenants: (all) => (
      <>
        Choose {all} only if you intend to allow every tenant and your
        organisation's policy permits it. Don't remove a restriction just to
        enable saving.
      </>
    ),
    noTenantChoice:
      "If an older Entra screen doesn't show this choice and policy doesn't require a restriction, continue. Habitat's Organisations list is separate: when adding an organisation, update both that list and the allowed tenants in Entra for each app it will use, as needed.",
    cannotSee:
      "This page cannot see Entra and does not know whether the change was made. The first sign-in from another organisation shows it.",
    sameIds:
      "The multi-organisation app is saved with the same ids. Your own organisation's connections go on without a new sign-in.",
    widens:
      "Entra's tenant restriction controls which other organisations can approve and use the app. If you allow all tenants, Entra doesn't limit them by tenant. Habitat serves only the organisations on its list, but that list doesn't replace the Entra restriction.",
    notListed: (reason) =>
      `The app is saved, but your own organisation was not added to the organisation list. ${reason} Save tries again.`,
    listUncertain:
      "The reply was lost on the way, so it is not known whether your organisation was added to the list.",
  },
);

```
