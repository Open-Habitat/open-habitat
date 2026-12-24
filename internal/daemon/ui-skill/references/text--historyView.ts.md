# text/historyView.ts

Generated from web/src/text/historyView.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// A conversation read from native history (app/HistoryView.tsx): its
// blocks, tool uses, markers, the read-only header and footer.
const fi = {
  /** A failed turn the host could name (history entry turn_failure). */
  turnFailures: {
    provider_transcript_damaged:
      "Claude-yhteyden oma kopio keskustelusta oli vioittunut, esimerkiksi koska levy täyttyi kesken kirjoituksen. Viestiäsi ei käsitelty. Lähetä se uudelleen: kopio rakennetaan keskusteluhistoriasta, joka on tallessa.",
    key_proxy_down:
      "Palvelimen avainpalvelu ei ole käytössä. Viestiäsi ei käsitelty. Pyydä ylläpitäjää käynnistämään avainpalvelu ja lähetä viesti sitten uudelleen.",
    server_model_key_refused:
      "Tekoälypalvelu ei hyväksynyt palvelimella säilytettävää malliavainta. Jos käytät tässä keskustelussa omaa Anthropic-avaintasi, vaihda se asetuksissa työtilaan rajattuun avaimeen. Muussa tapauksessa ota yhteyttä ylläpitäjään.",
  },
  unclassifiedFailure: "Vuoro päättyi virheeseen.",
  providerLimit: (route: string) => `Käyttöraja täyttyi: ${route}`,
  unknownProviderLimit: "Tekoälypalvelun käyttöraja täyttyi",
  providerLimitReset: (at: string) => `Käyttöraja nollautuu: ${at}`,
  providerLimitClockReset: (time: string, zone?: string) =>
    zone
      ? `Käyttöraja nollautuu klo ${time} (${zone}). Päivämäärä ei ole tiedossa.`
      : `Käyttöraja nollautuu klo ${time}. Päivämäärä ja aikavyöhyke eivät ole tiedossa.`,
  providerUsageWarning: (route: string, window: string, percent: number) =>
    `${route} · ${window} · ${percent} % käyttörajasta käytetty`,
  usageWindow: (window: string) =>
    window === "five_hour"
      ? "5 tunnin jakso"
      : window === "seven_day"
        ? "7 päivän jakso"
        : window,
  loading: "Ladataan…",
  loadMoreBlock: "Lataa lisää lohkoa",
  loadBlock: "Lataa lohkon sisältö",
  blockFailed: "Lohkon sisältöä ei saatu",
  blockFailedDetail: "Lähde on voinut muuttua. Päivitä historia.",
  processEntryMissing: "Prosessimerkintää ei saatu.",
  previewEdge: (tool: string) => `${tool} · esikatselun kohta`,
  head: "Alku",
  tail: "Loppu",
  tailMissing: "Loppu ei ole vielä saatavilla; näkyvissä ladattu alku.",
  previewEnds: "Esikatselu päättyy tähän · lisää natiivista lohkoluvulla",
  image: (type: string) => `Kuva · ${type}`,
  unknownFormat: "tuntematon muoto",
  imageAlt: "Agentin viestin kuva",
  picturesCollapsed: (count: number, size: string) =>
    `${count} kuvaa, yhteensä ${size}`,
  picturesCollapsedDetail:
    "Ne latautuvat vasta, kun avaat ne, ja silloinkin kuva kerrallaan.",
  openPictures: "Avaa kuvat",
  tool: "Työkalu",
  toolArguments: (tool: string) => `${tool} · argumentit`,
  unknownBlock: "Tuntematon sisältölohko (sisältöä ei näytetä)",
  commandFailed: "Komennon sisältöä ei saatu. Päivitä historia.",
  commandPreviewEnds: "Komennon esikatselu päättyy tähän.",
  fileFailed: "Tiedoston tietoja ei saatu. Päivitä historia.",
  latestUpdate: "Viimeisin päivitys",
  result: "Tulos",
  localCommand: "Sinä · paikallinen komento",
  command: "Komento",
  noOutput: "(ei tulostetta)",
  outputTruncated:
    "Agentti katkaisi paikallisen komennon tulosteen · saatavilla oleva osa näkyy",
  markers: {
    compaction: "Keskustelu tiivistettiin",
    context_edit: "Kontekstia muokattiin",
    branch_summary: "Haaran tiivistelmä",
    label: "Merkintä",
  },
  agentMarker: "Agentin merkintä",
  processNotice: "Prosessin ilmoitus",
  extensionMessage: "Laajennuksen viesti",
  noticeContent: "Ilmoituksen sisältö",
  agentEvent: "Agentin tapahtuma",
  unsupported: (type: string) => `Sisältöä ei tueta · ${type}`,
  unknownType: "tuntematon",
  previewEndsShort: "Esikatselu päättyy tähän",
  collapseOutput: "Supista tuloste",
  showOutput: "Näytä koko ladattu tuloste",
  writerRunning: "Kirjoittaja on käynnissä.",
  processUnconfirmed: "Prosessin tilaa ei voitu vahvistaa.",
  notRunning: "Ei käynnissä",
  running: "Käynnissä",
  processUnknown: "Prosessin tila ei tiedossa",
  readOnly: "Vain luku",
  workspace: "Työtila",
  unknown: "Ei tiedossa",
  model: "Malli",
  thinking: "Ajattelutaso",
  control: "Ohjaus",
  started: "Aloitettu",
  nativeId: "Natiivi tunniste",
  restoreUnavailable:
    "Palautus ei ole käytettävissä ennen historian ja yhteyden vahvistusta.",
  loadOlder: "Lataa vanhempi historiasivu",
  cutOff: "Keskustelun loppu katkesi",
  cutOffDetail:
    "Näytetään kokonaan tallentuneet viestit. Alkuperäistä tiedostoa ei ole muutettu. Voit jatkaa uudessa keskustelussa.",
  empty: "Natiivissa historiassa ei ole vielä viestejä.",
  unavailable: "Historiaa ei saada",
  unavailableDetail:
    "Lähde puuttuu, on vioittunut tai muuttui lukemisen aikana. Päivitä tilannekuva.",
  recapNeedsContinue: "Katsauksen luominen vaatii keskustelun jatkamista.",
  writerBlocks: "Jatkaminen estetty: keskustelulla on aktiivinen kirjoittaja.",
  unproven: "Jatkamisen edellytyksiä ei voitu vahvistaa. Päivitä tiedot.",
  notFromBrowser: "Tätä keskustelua ei voi ohjata selaimesta.",
  newConversation: "Uusi keskustelu",
};

export const historyViewText = catalog(fi, {
  turnFailures: {
    provider_transcript_damaged:
      "The Claude connection's own copy of the conversation was damaged, for example because the disk filled up during a write. Your message was not handled. Send it again: the copy is rebuilt from the conversation history, which is intact.",
    key_proxy_down:
      "The server's key service is not running. Your message was not processed. Ask the administrator to start the key service, then send the message again.",
    server_model_key_refused:
      "The AI provider refused the model key kept on this server. If you use your own Anthropic key in this conversation, replace it in Settings > AI with a workspace-scoped key. Otherwise, contact your administrator.",
  },
  unclassifiedFailure: "The turn ended in an error.",
  providerLimit: (route) => `Usage limit reached: ${route}`,
  unknownProviderLimit: "The AI provider’s usage limit was reached",
  providerLimitReset: (at) => `Usage limit resets: ${at}`,
  providerLimitClockReset: (time, zone) =>
    zone
      ? `Usage limit resets at ${time} (${zone}). The date is unknown.`
      : `Usage limit resets at ${time}. The date and time zone are unknown.`,
  providerUsageWarning: (route, window, percent) =>
    `${route} · ${window} · ${percent}% of usage limit used`,
  usageWindow: (window) =>
    window === "five_hour"
      ? "5-hour window"
      : window === "seven_day"
        ? "7-day window"
        : window,
  loading: "Loading…",
  loadMoreBlock: "Load more of the block",
  loadBlock: "Load the block's content",
  blockFailed: "The block's content could not be fetched",
  blockFailedDetail: "The source may have changed. Refresh the history.",
  processEntryMissing: "The process entry could not be fetched.",
  previewEdge: (tool) => `${tool} · preview position`,
  head: "Start",
  tail: "End",
  tailMissing: "The end is not available yet; the loaded start is shown.",
  previewEnds: "The preview ends here · read more from the native block",
  image: (type) => `Image · ${type}`,
  unknownFormat: "unknown format",
  imageAlt: "Image in the agent's message",
  picturesCollapsed: (count, size) => `${count} pictures, ${size} in total`,
  picturesCollapsedDetail:
    "They load only when you open them, and then one picture at a time.",
  openPictures: "Open pictures",
  tool: "Tool",
  toolArguments: (tool) => `${tool} · arguments`,
  unknownBlock: "Unknown content block (content not shown)",
  commandFailed:
    "The command's content could not be fetched. Refresh the history.",
  commandPreviewEnds: "The command's preview ends here.",
  fileFailed: "The file's details could not be fetched. Refresh the history.",
  latestUpdate: "Latest update",
  result: "Result",
  localCommand: "You · local command",
  command: "Command",
  noOutput: "(no output)",
  outputTruncated:
    "The agent cut the local command's output short · the available part is shown",
  markers: {
    compaction: "The conversation was summarised",
    context_edit: "The context was edited",
    branch_summary: "Branch summary",
    label: "Label",
  },
  agentMarker: "Agent's marker",
  processNotice: "Process notice",
  extensionMessage: "Extension message",
  noticeContent: "Notice content",
  agentEvent: "Agent event",
  unsupported: (type) => `Content not supported · ${type}`,
  unknownType: "unknown",
  previewEndsShort: "The preview ends here",
  collapseOutput: "Collapse output",
  showOutput: "Show all loaded output",
  writerRunning: "A writer is running.",
  processUnconfirmed: "The process status could not be confirmed.",
  notRunning: "Not running",
  running: "Running",
  processUnknown: "Process status unknown",
  readOnly: "Read only",
  workspace: "Workspace",
  unknown: "Not known",
  model: "Model",
  thinking: "Thinking level",
  control: "Control",
  started: "Started",
  nativeId: "Native ID",
  restoreUnavailable:
    "Restoring is not available until the history and the connection are confirmed.",
  loadOlder: "Load an older page of history",
  cutOff: "The end of the conversation was cut off",
  cutOffDetail:
    "Showing the messages that were saved in full. The original file has not been changed. You can continue in a new conversation.",
  empty: "The native history has no messages yet.",
  unavailable: "The history is not available",
  unavailableDetail:
    "The source is missing, damaged or changed while it was read. Refresh the snapshot.",
  recapNeedsContinue: "A recap needs the conversation to be continued.",
  writerBlocks: "Continuing is blocked: the conversation has an active writer.",
  unproven: "Whether you can continue could not be confirmed. Refresh.",
  notFromBrowser: "This conversation cannot be controlled from the browser.",
  newConversation: "New conversation",
});

```
