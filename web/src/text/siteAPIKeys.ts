import { catalog } from "../i18n";

const fi = {
  title: "Palveluavaimet",
  add: "Lisää avain",
  edit: "Avaa avain",
  empty: "Ei palveluavaimia.",
  loading: "Luetaan palveluavaimia…",
  unavailable: "Palveluavaimia ei voitu lukea.",
  reload: "Lue uudelleen",
  back: "Takaisin avaimiin",
  name: "Nimi",
  purpose: "Mihin sitä käytetään",
  secret: "Salainen avain",
  keepSecret: "Jätä tyhjäksi, jos et vaihda avainta.",
  reenterSecret: "Syötä avain, kun lisäät osoitteen tai muutat otsaketta.",
  header: "Otsakkeen nimi",
  prefix: "Alkuosa (valinnainen)",
  prefixHint:
    "Esimerkiksi Bearer. Jätä tyhjäksi, jos otsakkeeseen tulee pelkkä avain.",
  hosts: "Sallitut osoitteet",
  hostsHint:
    "Kirjoita yksi palvelimen nimi riville, ilman https://-alkua, polkua tai porttia. Osoite ei voi olla sama, jota malli-, haku- tai Slack-avaimet jo käyttävät.",
  path: "Testipyynnön polku",
  pathHint: "Testi lähettää GET-pyynnön ensimmäiseen sallittuun osoitteeseen.",
  test: "Lähetä testipyyntö",
  testing: "Testipyyntö käynnissä…",
  passed: "Testipyyntö onnistui.",
  testFirst: "Lähetä onnistunut testipyyntö ennen tallennusta.",
  testFailed:
    "Testipyyntö ei onnistunut. Tarkista kentät ja kokeile uudelleen.",
  save: "Tallenna avain",
  needTest: "Testaa nämä asetukset uudelleen ennen tallennusta.",
  saveFailed:
    "Tallennusta ei voitu vahvistaa. Palaa listaan ja tarkista tiedot.",
  remove: "Poista avain",
  removePrompt: "Poisto katkaisee agenttien pääsyn palveluun tällä avaimella.",
  cancel: "Peruuta",
  deleteFailed:
    "Poistoa ei voitu vahvistaa. Palaa listaan ja tarkista, näkyykö avain vielä.",
  limits: "Rajat",
  limitsOpen: "Avaa rajat",
  limitsBack: "Takaisin avaimiin",
  limitsLoading: "Luetaan rajoja…",
  limitsUnavailable: "Rajoja ei voitu lukea.",
  countsUnavailable:
    "Tämän päivän käyttöä ei voitu lukea. Rajat ovat silti voimassa.",
  summaryDefaults: (n: number) =>
    n === 0
      ? "Ei oletusrajoja"
      : n === 1
        ? "Oletusraja 1 avaimella"
        : `Oletusraja ${n} avaimella`,
  summaryOwn: (n: number) => (n === 1 ? "1 oma raja" : `${n} omaa rajaa`),
  summaryOff: (n: number) => `${n} ilman palvelua`,
  summaryFull: (names: string) => `Täynnä tänään: ${names}`,
  show: "Näytä",
  showAll: (n: number) => `Kaikki (${n})`,
  showExceptions: (n: number) => `Poikkeukset (${n})`,
  legend:
    "Solussa on tämän päivän pyynnöt ja päiväraja. Oma tarkoittaa henkilön omaa rajaa; muut seuraavat avaimen oletusta. Raja 0 ottaa palvelun pois.",
  hint: "Valitse solu muuttaaksesi henkilön rajaa tai Oletus-rivin solu muuttaaksesi avaimen oletusta. Rajat ovat pyyntöjä vuorokaudessa ja uusiutuvat keskiyöllä.",
  tableLabel: "Päivärajat henkilöittäin ja avaimittain",
  person: "Henkilö",
  key: "Avain",
  defaultRow: "Oletus",
  defaultLimit: "Oletusraja",
  noLimit: "ei rajaa",
  notInUse: "Ei käytössä",
  own: "oma",
  full: "täynnä",
  perDay: "/ vrk",
  noPeople: "Ei poikkeuksia.",
  cellLabel: (
    person: string,
    key: string,
    used: number,
    limit: string,
    own: boolean,
    full: boolean,
  ) =>
    `${person}, ${key}: tänään ${used} pyyntöä, raja ${limit}${own ? " (oma)" : " (oletus)"}${full ? ", täynnä" : ""}`,
  defaultCellLabel: (key: string, limit: string) =>
    `${key}: oletusraja ${limit}`,
  editDefault: (key: string) => `${key} · oletusraja`,
  editDefaultNote:
    "Koskee kaikkia, joilla ei ole omaa rajaa. Raja 0 ottaa palvelun pois heiltä.",
  editPerson: (person: string, key: string) => `${person} · ${key}`,
  editPersonNote: (used: number, refused: number, follows: string) =>
    `Tänään ${used} pyyntöä${refused ? `, rajalla hylätty ${refused}` : ""} · ${follows}`,
  followsOwn: "oma raja",
  followsDefault: (limit: string) => `seuraa oletusta (${limit})`,
  limitKind: "Raja",
  kindNone: "Ei rajaa",
  kindLimit: "Päiväraja",
  limitValue: "Päiväraja",
  saveLimit: "Tallenna raja",
  takeAway: "Ota pois",
  takenAway: "Palvelu ei näy henkilölle, ja hänen pyyntönsä hylätään.",
  toDefault: (limit: string) => `Oletukseen (${limit})`,
  done: "Valmis",
  limitFailed: "Rajan muutosta ei voitu vahvistaa. Tarkista taulukosta.",
};

export const siteAPIKeysText = catalog(fi, {
  title: "Site API keys",
  add: "Add key",
  edit: "Open key",
  empty: "No site API keys.",
  loading: "Loading site API keys…",
  unavailable: "Could not load site API keys.",
  reload: "Reload",
  back: "Back to keys",
  name: "Name",
  purpose: "What it is used for",
  secret: "Secret key",
  keepSecret: "Leave blank to keep the current key.",
  reenterSecret: "Enter the key when adding a host or changing the header.",
  header: "Header name",
  prefix: "Prefix (optional)",
  prefixHint:
    "For example, Bearer. Leave blank if the header takes only the key.",
  hosts: "Allowed hosts",
  hostsHint:
    "Enter one hostname per line, without https://, a path or a port. It cannot be a host that model, search or Slack keys already use.",
  path: "Test request path",
  pathHint: "The test sends a GET request to the first allowed host.",
  test: "Send test request",
  testing: "Sending test request…",
  passed: "Test request succeeded.",
  testFirst: "Run a successful test before saving.",
  testFailed: "The test request failed. Check the fields and try again.",
  save: "Save key",
  needTest: "Test these settings again before saving.",
  saveFailed:
    "Could not confirm the save. Go back to the list and check the settings.",
  remove: "Remove key",
  removePrompt:
    "Removing this key stops agents from using it to access the service.",
  cancel: "Cancel",
  deleteFailed:
    "Could not confirm removal. Go back to the list to see if the key is still there.",
  limits: "Limits",
  limitsOpen: "Open limits",
  limitsBack: "Back to keys",
  limitsLoading: "Loading limits…",
  limitsUnavailable: "Could not load limits.",
  countsUnavailable: "Could not read today's use. The limits still apply.",
  summaryDefaults: (n: number) =>
    n === 0
      ? "No default limits"
      : n === 1
        ? "Default limit on 1 key"
        : `Default limit on ${n} keys`,
  summaryOwn: (n: number) => (n === 1 ? "1 own limit" : `${n} own limits`),
  summaryOff: (n: number) => `${n} without the service`,
  summaryFull: (names: string) => `Full today: ${names}`,
  show: "Show",
  showAll: (n: number) => `Everyone (${n})`,
  showExceptions: (n: number) => `Exceptions (${n})`,
  legend:
    "Each cell shows today's requests and the daily limit. Own marks a person's own limit; the others follow the key's default. A limit of 0 takes the service away.",
  hint: "Select a cell to change a person's limit, or a cell in the Default row to change the key's default. Limits are requests per day and renew at midnight.",
  tableLabel: "Daily limits by person and key",
  person: "Person",
  key: "Key",
  defaultRow: "Default",
  defaultLimit: "Default limit",
  noLimit: "no limit",
  notInUse: "Not in use",
  own: "own",
  full: "full",
  perDay: "/ day",
  noPeople: "No exceptions.",
  cellLabel: (
    person: string,
    key: string,
    used: number,
    limit: string,
    own: boolean,
    full: boolean,
  ) =>
    `${person}, ${key}: ${used} requests today, limit ${limit}${own ? " (own)" : " (default)"}${full ? ", full" : ""}`,
  defaultCellLabel: (key: string, limit: string) =>
    `${key}: default limit ${limit}`,
  editDefault: (key: string) => `${key} · default limit`,
  editDefaultNote:
    "Applies to everyone without a limit of their own. A limit of 0 takes the service away from them.",
  editPerson: (person: string, key: string) => `${person} · ${key}`,
  editPersonNote: (used: number, refused: number, follows: string) =>
    `${used} requests today${refused ? `, ${refused} refused at the limit` : ""} · ${follows}`,
  followsOwn: "own limit",
  followsDefault: (limit: string) => `follows the default (${limit})`,
  limitKind: "Limit",
  kindNone: "No limit",
  kindLimit: "Daily limit",
  limitValue: "Daily limit",
  saveLimit: "Save limit",
  takeAway: "Remove access",
  takenAway:
    "The person does not see the service, and their requests are refused.",
  toDefault: (limit: string) => `Reset to default (${limit})`,
  done: "Done",
  limitFailed: "Could not confirm the limit change. Check the table.",
});
