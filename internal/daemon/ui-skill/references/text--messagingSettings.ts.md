# text/messagingSettings.ts

Generated from web/src/text/messagingSettings.ts; do not edit.

```tsx
import { catalog, formatNumber, plural } from "../i18n";

const fi = {
  title: "Viestisovellukset",
  connect: "Yhdistä",
  relink: "Yhdistä uudelleen",
  choose: "Valitse keskustelut",
  searchChats: "Hae keskusteluja",
  signalSearch: "Nimi, Signal-nimi tai numeron osa",
  activity: "Havaittu viestiaika",
  time: {
    all: "Kaikki",
    "7": "7 päivää",
    "30": "30 päivää",
    unknown: "Ei havaittua aikaa",
  },
  noMatches: "Ei osumia tällä rajauksella.",
  matchCount: (n: number) =>
    plural("fi", n, {
      one: `${formatNumber(n)} valittava keskustelu`,
      other: `${formatNumber(n)} valittavaa keskustelua`,
    }),
  selectMatches: "Valitse kaikki osumat",
  bulkAdded: (n: number) =>
    plural("fi", n, {
      one: "Valitsit kerralla yhden keskustelun.",
      other: `Valitsit kerralla ${formatNumber(n)} keskustelua.`,
    }),
  undoBulk: "Kumoa",
  bulkUndone: "Kerralla tehty valinta kumottu. Muut valinnat pysyivät.",
  picked: "Valitut keskustelut",
  removePick: (name: string) => `Poista valinta: ${name}`,
  hiddenPicks: (n: number) =>
    plural("fi", n, {
      one: "Yksi valittu keskustelu ei näy listassa. Se pysyy valittuna.",
      other: `${formatNumber(n)} valittua keskustelua ei näy listassa. Ne pysyvät valittuina.`,
    }),
  missingPick: "Keskustelu ei ole enää listassa",
  unsavablePicks:
    "Osa valinnoista ei ole nyt käytettävissä. Odota tai poista ne valinnoista ennen tallentamista.",
  profileName: (name: string) => `Signalissa ”${name}”`,
  sharedGroup: (name: string) => `Myös ryhmässä ${name}`,
  recognizeNumber: "Tunnista numerosta",
  noDistinction: "Ei tunnistetietoja",
  numberTail: (name: string, tail: string) => `${name} ·${tail}`,
  newName: "Uusi nimi",
  formerName: (name: string) => `Ennen ${name}`,
  renamedPick: (before: string, after: string) =>
    `Valitsemasi ${before} on nyt ${after}. Valintasi pysyi.`,
  savedChats: (chats: string) => `Valitut: ${chats}`,
  moreSaved: (count: string) => `${count} muuta`,
  disconnect: "Katkaise yhteys",
  cancel: "Peruuta",
  close: "Sulje",
  save: "Tallenna valinnat",
  qr: "Näytä QR-koodi",
  refresh: "Uusi koodi",
  waiting: "Odotetaan puhelinta…",
  expired: "Koodi ei ole enää voimassa.",
  expires: (seconds: string) => `Koodi vanhenee ${seconds} s kuluttua.`,
  device: "Puhelimessa laitteen nimi on Open Habitat.",
  signalPath: "Avaa Signalissa Asetukset → Linkitetyt laitteet ja lisää laite.",
  whatsappPath: "Avaa WhatsAppissa Linkitetyt laitteet → Linkitä laite.",
  secondScreen:
    "Jos käytät tässä samaa puhelinta, avaa Open Habitat toisella näytöllä ja näytä koodi siellä.",
  unofficial:
    "Yhteys käyttää epävirallista asiakasohjelmaa. Se voi lakata toimimasta palvelun muuttuessa.",
  delegation:
    "Agentti ja muut käyttäjätunnuksellasi toimivat ohjelmat voivat lukea valittuja keskusteluja ja lähettää niihin viestejä nimissäsi. Tämä koskee myös keskusteluvuoroja, joissa työkalut ovat käytössä.",
  history:
    "Agentin lukemaa tekstiä voidaan lähettää mallin tarjoajalle. Se voi jäädä keskusteluhistoriaan ja näkyä jaetun keskustelun osallistujille. Valinnan poistaminen ei poista jo luettua tekstiä.",
  noChats:
    "Jos keskustelua ei näy, odota siihen uutta viestiä. Vanhoja viestejä ei tuoda.",
  signalChats:
    "Keskustelujen ilmestyminen voi kestää hetken yhdistämisen jälkeen. Vanhoja viestejä ei tuoda.",
  group: "Ryhmäkeskustelua ei voi valita.",
  removeOnPhone:
    "Jos laite näkyy vielä puhelimessa, poista Open Habitat linkitetyistä laitteista.",
  confirm:
    "Katkaiseminen poistaa valinnat ja estää uudet luku- ja lähetyspyynnöt.",
  failed:
    "Viestiyhteyden muutosta ei vahvistettu. Tarkista yhteyden tila ennen uutta yritystä.",
  statusFailed: (service: string) =>
    `Palvelun ${service} yhteyden tilaa ei saatu luettua.`,
  unavailable: (service: string) =>
    `${service}-yhteys ei ole nyt käytettävissä.`,
  pairingReadFailed:
    "Yhdistämisen tilaa ei saatu luettua. Habitat tarkistaa sen uudelleen.",
  retry: "Yritä uudelleen",
  state: {
    disabled: "Ei käytössä tällä palvelimella",
    runtime_unavailable: "Yhteys vaatii ylläpitäjän toimia",
    unlinked: "Ei yhdistetty",
    linking: "Yhdistäminen kesken",
    linked_no_chats: "Yhdistetty, ei valittuja keskusteluja",
    available: "Yhdistetty",
    unavailable: "Tilapäisesti poissa käytöstä",
    relink_required: "Yhdistä uudelleen",
    conflicting_session:
      "Toinen yhteys on käytössä. Tarkista linkitetyt laitteet puhelimessa.",
  },
};

export const messagingSettingsText = catalog(
  fi,
  {
    title: "Messaging apps",
    connect: "Connect",
    relink: "Reconnect",
    choose: "Choose chats",
    searchChats: "Search chats",
    signalSearch: "Name, Signal name, or part of a number",
    activity: "Observed message time",
    time: {
      all: "All",
      "7": "7 days",
      "30": "30 days",
      unknown: "No observed time",
    },
    noMatches: "No matches for these filters.",
    matchCount: (n: number) =>
      plural("en", n, {
        one: `${formatNumber(n)} selectable chat`,
        other: `${formatNumber(n)} selectable chats`,
      }),
    selectMatches: "Select all matches",
    bulkAdded: (n: number) =>
      plural("en", n, {
        one: "You selected one chat in bulk.",
        other: `You selected ${formatNumber(n)} chats in bulk.`,
      }),
    undoBulk: "Undo",
    bulkUndone: "Bulk selection undone. Other selections stayed selected.",
    picked: "Selected chats",
    removePick: (name: string) => `Deselect: ${name}`,
    hiddenPicks: (n: number) =>
      plural("en", n, {
        one: "One selected chat isn't shown in the list. It stays selected.",
        other: `${formatNumber(n)} selected chats aren't shown in the list. They stay selected.`,
      }),
    missingPick: "Chat no longer listed",
    unsavablePicks:
      "Some selected chats aren't available right now. Wait or deselect them before saving.",
    profileName: (name: string) => `In Signal: “${name}”`,
    sharedGroup: (name: string) => `Also in ${name}`,
    recognizeNumber: "Check the number to identify this chat",
    noDistinction: "No identifying details",
    numberTail: (name: string, tail: string) => `${name} ·${tail}`,
    newName: "New name",
    formerName: (name: string) => `Previously ${name}`,
    renamedPick: (before: string, after: string) =>
      `The chat you selected as ${before} is now ${after}. It stays selected.`,
    savedChats: (chats: string) => `Selected: ${chats}`,
    moreSaved: (count: string) => `${count} more`,
    disconnect: "Disconnect",
    cancel: "Cancel",
    close: "Close",
    save: "Save choices",
    qr: "Show QR code",
    refresh: "New code",
    waiting: "Waiting for your phone…",
    expired: "This code is no longer valid.",
    expires: (seconds: string) => `This code expires in ${seconds} s.`,
    device: "The device appears as Open Habitat on your phone.",
    signalPath: "In Signal, open Settings → Linked Devices and add a device.",
    whatsappPath: "In WhatsApp, open Linked Devices → Link a Device.",
    secondScreen:
      "If you're using the same phone, open Open Habitat on another screen and show the code there.",
    unofficial:
      "This connection uses an unofficial client. It may stop working if the service changes.",
    delegation:
      "The agent and other programs running under your user account can read selected chats and send messages to them in your name. This includes conversation turns with tools enabled.",
    history:
      "Text the agent reads may be sent to its model provider, kept in conversation history, and seen by people with access to a shared conversation. Deselecting a chat does not erase text already read.",
    noChats:
      "If a chat is missing, wait for a new message in it. Chat history is not imported.",
    signalChats:
      "Chats may take a moment to appear after linking. Chat history is not imported.",
    group: "Group chats cannot be selected.",
    removeOnPhone:
      "If the device still appears on your phone, remove Open Habitat from Linked Devices.",
    confirm:
      "Disconnecting clears your choices and stops new read and send requests.",
    failed:
      "The messaging change wasn't confirmed. Check the connection status before trying again.",
    statusFailed: (service) =>
      `Couldn't read the ${service} connection status.`,
    unavailable: (service) =>
      `The ${service} connection is unavailable right now.`,
    pairingReadFailed:
      "Couldn't read the linking status. Habitat will check it again.",
    retry: "Try again",
    state: {
      disabled: "Not offered on this server",
      runtime_unavailable: "Operator action required",
      unlinked: "Not connected",
      linking: "Connecting",
      linked_no_chats: "Connected, no chats selected",
      available: "Connected",
      unavailable: "Temporarily unavailable",
      relink_required: "Reconnect required",
      conflicting_session:
        "Another connection is active. Check Linked Devices on your phone.",
    },
  },
  {
    delegation:
      "The agent and other programs running under your user account can read selected chats and send messages to them in your name. This includes conversation turns with tools enabled.",
  },
);

```
