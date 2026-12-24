# text/siteAPIKeys.ts

Generated from web/src/text/siteAPIKeys.ts; do not edit.

```tsx
import { catalog } from "../i18n";

const fi = {
  title: "Palveluavaimet",
  pausedByRule:
    "Palvelimen sääntö on asettanut palveluavaimet tauolle. Agenttien kutsut torjutaan, eikä uusia avaimia voi tallentaa. Avaimet, rajat ja käyttötiedot ovat tallessa, ja voit poistaa avaimen.",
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
  reasons: {
    site_api_name_invalid:
      "Nimi on liian pitkä tai siinä on merkkejä, joita ei voi käyttää.",
    site_api_purpose_invalid:
      "Käyttötarkoitus on liian pitkä tai siinä on rivinvaihtoja.",
    site_api_header_invalid:
      "Tätä otsaketta ei voi käyttää avaimelle. Tarkista nimi palvelun ohjeesta.",
    site_api_prefix_invalid:
      "Alkuosassa voi olla vain yksi sana, esimerkiksi Bearer.",
    site_api_prefix_basic:
      "Basic ei käy alkuosaksi: se vaatii käyttäjätunnuksen ja salasanan koodattuna, ei pelkkää avainta.",
    site_api_hosts_invalid:
      "Tarkista osoitteet: yksi palvelimen nimi riville, enintään kahdeksan, ilman https://-alkua, polkua tai porttia.",
    site_api_host_in_use:
      "Malli-, haku- tai Slack-avaimet käyttävät jo tätä osoitetta.",
    site_api_path_invalid:
      "Polun pitää alkaa /-merkillä, eikä siinä voi olla kyselyä (?) tai merkkejä % ja #.",
    site_api_secret_invalid:
      "Avaimessa on välilyönti tai muu merkki, jota ei voi lähettää.",
    site_api_secret_in_text:
      "Avain on myös jossakin toisessa kentässä. Poista se sieltä.",
    site_api_key_secret_required:
      "Syötä avain uudelleen, koska muutit osoitteita, otsaketta tai alkuosaa.",
    site_api_key_changed:
      "Avainta on muutettu tai se on poistettu. Palaa listaan ja avaa se uudelleen.",
    site_api_keys_full: "Avaimia on jo enimmäismäärä. Poista jokin ensin.",
    site_api_test_key_refused:
      "Palvelu ei hyväksynyt avainta. Tarkista avain, otsake ja alkuosa.",
    site_api_test_path_missing:
      "Palvelussa ei ole tätä polkua. Tarkista testipyynnön polku.",
    site_api_test_unreachable:
      "Ensimmäiseen osoitteeseen ei saatu yhteyttä. Tarkista palvelimen nimi.",
    site_api_test_failed:
      "Palvelu vastasi, mutta ei hyväksynyt testipyyntöä. Kokeile toista polkua tai yritä myöhemmin uudelleen.",
  },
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
  report: "Raportti",
  reportOpen: "Avaa raportti",
  reportLoading: "Luetaan käyttöä…",
  reportUnavailable: "Raporttia ei voitu lukea.",
  reportCountsUnavailable:
    "Käyttölukuja ei voitu lukea, joten raportissa ei ole lukuja.",
  summaryWeek: (requests: string, refused: string) =>
    `7 pv: ${requests} pyyntöä · ${refused} hylätty rajalla`,
  summaryFailing: (name: string, since: string) =>
    `${name} ei ole toiminut ${since} alkaen`,
  summaryWorking: "Kaikki avaimet toimivat",
  span: "Jakso",
  spanWeek: "7 pv",
  spanMonth: "30 pv",
  onlyKey: (name: string) => `Vain ${name}`,
  allKeys: "Näytä kaikki avaimet",
  figureRequests: (span: string) => `pyyntöä · ${span}`,
  figureRefused: "hylätty rajalla (429)",
  figureUsers: (n: number): string => (n === 1 ? "käyttäjä" : "käyttäjää"),
  figureFailing: (n: number): string =>
    n === 1 ? "avain ei toimi" : "avainta ei toimi",
  noteworthy: "Huomattavaa",
  whatHappened: "Mitä tapahtui",
  when: "Milloin",
  keyStopped: (name: string) => `${name} lakkasi toimimasta`,
  keyStoppedDetail: (failed: string) =>
    `Palvelu hylkäsi ${failed} agentin pyyntöä (401 tai 403), ja palvelimen oma testipyyntö hylättiin myös. Ylläpitäjät saavat ilmoituksen kelloon.`,
  openKey: "Avaa avain",
  hitTitle: (person: string, key: string) => `${person} · ${key}`,
  hitDetail: (refused: string, days: number, limit: string) =>
    `${refused} pyyntöä hylätty rajalla ${days === 1 ? "yhtenä päivänä" : `${days} päivänä`} · raja ${limit}`,
  changeLimit: "Muuta rajaa",
  deniedTitle: (key: string) => `${key}: palvelu hylkäsi avaimen`,
  deniedDetail: (denied: string, days: number) =>
    `${denied} pyyntöä palasi 401 tai 403 ${days === 1 ? "yhtenä päivänä" : `${days} päivänä`}. Avain toimii nyt tai asiaa ei ole vahvistettu testillä.`,
  byKey: "Avaimittain",
  byPerson: "Henkilöittäin",
  requests: "Pyynnöt",
  refusedColumn: "Hylätty",
  daily: "Päivittäin",
  most: "Eniten",
  keyDetail: (users: number, limit: string) =>
    `${users === 1 ? "1 käyttäjä" : `${users} käyttäjää`} · oletus ${limit}`,
  barsLabel: (name: string, span: string) =>
    `${name}: pyynnöt päivittäin, ${span}`,
  barDay: (day: string, used: string, refused: number, denied: number) =>
    `${day}: ${used} pyyntöä${refused ? `, ${refused} hylätty rajalla` : ""}${denied ? `, palvelu hylkäsi avaimen ${denied} kertaa` : ""}`,
  legendRefused: "päivä, jona rajalla hylättiin pyyntöjä",
  legendDenied: "päivä, jona palvelu hylkäsi avaimen",
  formerPeople: "Poistuneet käyttäjät",
  removedKeys: "Poistetut avaimet",
  nothingUsed: "Ei pyyntöjä tällä jaksolla.",
  reportNote:
    "Luvut ovat pyyntöjä, jotka päästettiin palveluun avaimen kanssa, ja pyyntöjä, jotka hylättiin rajan takia. Pyyntöjen sisältöä tai osoitteita ei tallenneta, eikä Habitat näe palvelun laskutusta.",
  usageAndLimits: "Käyttö ja rajat",
  usageLine: (today: string, week: string, refused: string) =>
    `Tänään ${today} · 7 pv ${week} · rajalla hylätty ${refused}`,
  keyFailing: (since: string, failed: string) =>
    `Avain ei toimi: palvelu on hylännyt sen ${since} alkaen (${failed} agentin pyyntöä). Vaihda avain ja lähetä testipyyntö.`,
  bellShort: (name: string) => `${name} ei toimi`,
  bellTitle: (name: string) => `${name}: avain ei toimi`,
  bellMeta: (since: string, failed: string) =>
    `${since} alkaen · ${failed} agentin pyyntöä hylätty`,
  bellBody:
    "Palvelu ei hyväksy avainta. Se on ehkä vanhentunut tai peruttu. Kun vaihdat avaimen, agenttien paikkamerkit toimivat taas ilman muutoksia.",
  bellOpen: (name: string) => `Avaa ${name}`,
  ownTitle: "Palvelimen palvelut",
  ownLead:
    "Ylläpitäjä on antanut agenteille nämä palvelut. Agenttisi kutsuu niitä tavalliseen tapaan; avain lisätään matkalla, joten et tarvitse sitä etkä näe sitä. Raja on pyyntöjä vuorokaudessa ja uusiutuu keskiyöllä. Rajasta päättää palvelimen ylläpitäjä.",
  ownLoading: "Luetaan palveluiden käyttöä…",
  ownUnavailable: "Palveluiden käyttöä ei voitu lukea.",
  ownCountsUnavailable:
    "Tämän päivän käyttöä ei voitu lukea. Rajat ovat silti voimassa.",
  ownNone: "Käytössäsi ei ole palvelimen palveluita.",
  ownToday: (used: string, limit: string) => `Tänään ${used} / ${limit}`,
  ownTodayNoLimit: (used: string) => `${used} pyyntöä tänään · ei rajaa`,
  ownLonger: (week: string, month: string) => `7 pv ${week} · 30 pv ${month}`,
  ownFullTitle: "Päivän raja täynnä",
  ownFull: (renews: string) =>
    `Agenttisi saa vastauksen 429, kunnes raja uusiutuu ${renews}. Rajasta päättää palvelimen ylläpitäjä.`,
  ownBrokenTitle: "Avain ei toimi",
  ownBroken:
    "Palvelu ei hyväksynyt avainta. Agentin pyynnöt epäonnistuvat, kunnes ylläpitäjä vaihtaa sen; hän on saanut tästä ilmoituksen.",
  ownHosts: "Osoitteet",
  ownHidden: (n: number) =>
    n === 1
      ? "Yksi palvelu ei ole käytössäsi."
      : `${n} palvelua ei ole käytössäsi.`,
  capNotice: (name: string, limit: string) =>
    `${name}: päivän raja täynnä (${limit} pyyntöä)`,
  capDetail: (renews: string) =>
    `Uusiutuu ${renews}. Rajasta päättää palvelimen ylläpitäjä.`,
  capUsage: "Näytä käyttö",
  tonightAt: (time: string) => `tänä yönä klo ${time}`,
};

export type SiteAPIKeysText = typeof fi;

export const siteAPIKeysText = catalog(fi, {
  title: "Site API keys",
  pausedByRule:
    "A server rule has paused site API keys. Calls from agents are refused and new keys can't be saved. Keys, limits and usage are kept, and you can remove a key.",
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
  reasons: {
    site_api_name_invalid:
      "The name is too long or has characters that can't be used.",
    site_api_purpose_invalid: "The purpose is too long or has line breaks.",
    site_api_header_invalid:
      "This header can't carry a key. Check its name in the service's instructions.",
    site_api_prefix_invalid: "The prefix can only be one word, such as Bearer.",
    site_api_prefix_basic:
      "Basic can't be the prefix: it needs an encoded username and password, not just a key.",
    site_api_hosts_invalid:
      "Check the hosts: one hostname per line, at most eight, without https://, a path or a port.",
    site_api_host_in_use: "Model, search or Slack keys already use this host.",
    site_api_path_invalid:
      "The path must start with / and can't have a query (?) or the characters % and #.",
    site_api_secret_invalid:
      "The key has a space or another character that can't be sent.",
    site_api_secret_in_text:
      "The key is also in another field. Remove it from there.",
    site_api_key_secret_required:
      "Enter the key again, because you changed the hosts, the header or the prefix.",
    site_api_key_changed:
      "The key has been changed or removed. Go back to the list and open it again.",
    site_api_keys_full: "The list of keys is full. Remove one first.",
    site_api_test_key_refused:
      "The service did not accept the key. Check the key, the header and the prefix.",
    site_api_test_path_missing:
      "The service has no such path. Check the test request path.",
    site_api_test_unreachable:
      "The first host could not be reached. Check the hostname.",
    site_api_test_failed:
      "The service answered but did not accept the test request. Try another path, or try again later.",
  },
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
  report: "Report",
  reportOpen: "Open report",
  reportLoading: "Loading usage…",
  reportUnavailable: "Could not load the report.",
  reportCountsUnavailable:
    "Could not read the usage counts, so the report has no figures.",
  summaryWeek: (requests: string, refused: string) =>
    `7 days: ${requests} requests · ${refused} refused at the limit`,
  summaryFailing: (name: string, since: string) =>
    `${name} has not worked since ${since}`,
  summaryWorking: "All keys work",
  span: "Period",
  spanWeek: "7 days",
  spanMonth: "30 days",
  onlyKey: (name: string) => `Only ${name}`,
  allKeys: "Show all keys",
  figureRequests: (span: string) => `requests · ${span}`,
  figureRefused: "refused at the limit (429)",
  figureUsers: (n: number) => (n === 1 ? "user" : "users"),
  figureFailing: (n: number) =>
    n === 1 ? "key not working" : "keys not working",
  noteworthy: "Noteworthy",
  whatHappened: "What happened",
  when: "When",
  keyStopped: (name: string) => `${name} stopped working`,
  keyStoppedDetail: (failed: string) =>
    `The service refused ${failed} agent requests (401 or 403), and the server's own test request was refused as well. Administrators are notified in the bell.`,
  openKey: "Open key",
  hitTitle: (person: string, key: string) => `${person} · ${key}`,
  hitDetail: (refused: string, days: number, limit: string) =>
    `${refused} requests refused at the limit on ${days === 1 ? "one day" : `${days} days`} · limit ${limit}`,
  changeLimit: "Change limit",
  deniedTitle: (key: string) => `${key}: the service refused the key`,
  deniedDetail: (denied: string, days: number) =>
    `${denied} requests returned 401 or 403 on ${days === 1 ? "one day" : `${days} days`}. The key works now, or no test has confirmed a failure.`,
  byKey: "By key",
  byPerson: "By person",
  requests: "Requests",
  refusedColumn: "Refused",
  daily: "Daily",
  most: "Most used",
  keyDetail: (users: number, limit: string) =>
    `${users === 1 ? "1 user" : `${users} users`} · default ${limit}`,
  barsLabel: (name: string, span: string) =>
    `${name}: requests per day, ${span}`,
  barDay: (day: string, used: string, refused: number, denied: number) =>
    `${day}: ${used} requests${refused ? `, ${refused} refused at the limit` : ""}${denied ? `, the service refused the key ${denied} times` : ""}`,
  legendRefused: "a day with requests refused at the limit",
  legendDenied: "a day the service refused the key",
  formerPeople: "Former users",
  removedKeys: "Removed keys",
  nothingUsed: "No requests in this period.",
  reportNote:
    "The figures are requests let through to the service with the key, and requests refused at the limit. The content and addresses of requests are not stored, and Habitat does not see the service's billing.",
  usageAndLimits: "Usage and limits",
  usageLine: (today: string, week: string, refused: string) =>
    `Today ${today} · 7 days ${week} · refused at the limit ${refused}`,
  keyFailing: (since: string, failed: string) =>
    `The key is not working: the service has refused it since ${since} (${failed} agent requests). Replace the key and send a test request.`,
  bellShort: (name: string) => `${name} is not working`,
  bellTitle: (name: string) => `${name}: the key is not working`,
  bellMeta: (since: string, failed: string) =>
    `Since ${since} · ${failed} agent requests refused`,
  bellBody:
    "The service does not accept the key. It may have expired or been revoked. When you replace the key, the agents' placeholders work again without changes.",
  bellOpen: (name: string) => `Open ${name}`,
  ownTitle: "Server services",
  ownLead:
    "The administrator has given agents these services. Your agent calls them in the usual way; the key is added on the way, so you neither need it nor see it. The limit is requests per day and renews at midnight. The site administrator decides the limit.",
  ownLoading: "Loading service usage…",
  ownUnavailable: "Could not load service usage.",
  ownCountsUnavailable: "Could not read today's use. The limits still apply.",
  ownNone: "No server services are available to you.",
  ownToday: (used: string, limit: string) => `Today ${used} / ${limit}`,
  ownTodayNoLimit: (used: string) => `${used} requests today · no limit`,
  ownLonger: (week: string, month: string) =>
    `7 days ${week} · 30 days ${month}`,
  ownFullTitle: "Daily limit reached",
  ownFull: (renews: string) =>
    `Your agent gets a 429 response until the limit renews ${renews}. The site administrator decides the limit.`,
  ownBrokenTitle: "The key is not working",
  ownBroken:
    "The service did not accept the key. Agent requests fail until the administrator replaces it; they have been notified.",
  ownHosts: "Hosts",
  ownHidden: (n: number) =>
    n === 1
      ? "One service is not available to you."
      : `${n} services are not available to you.`,
  capNotice: (name: string, limit: string) =>
    `${name}: daily limit reached (${limit} requests)`,
  capDetail: (renews: string) =>
    `Renews ${renews}. The site administrator decides the limit.`,
  capUsage: "Show usage",
  tonightAt: (time: string) => `tonight at ${time}`,
});

```
