# text/serverBrowser.ts

Generated from web/src/text/serverBrowser.ts; do not edit.

```tsx
import { catalog, formatNumber, plural } from "../i18n";

// The person's own server browser (components/ServerBrowser.tsx): the rail's
// Oma selain row, the browser mark on a conversation's row, the Selain card in
// the conversation and the live view in the right-hand panel. Window titles and the
// agent's request come in as arguments and stay as they are.
const fi = {
  ownBrowser: "Oma selain",
  rule: {
    nosave:
      "Ylläpitäjä sallii vain istunnot, jotka eivät säilytä kirjautumisia, historiaa tai oletuskansion latauksia. Tallenna säilytettävät tiedostot muualle.",
    browser_site_off:
      "Ylläpitäjä on poistanut palvelimen selaimen käytöstä; tallennetut kirjautumiset säilyvät ja voit käyttää omaa selaintasi.",
    site_rules_unavailable:
      "Palvelimen selaimen sääntöä ei voitu tarkistaa. Yritä uudelleen tai pyydä ylläpitäjää tarkistamaan säännöt.",
    browser_nosave_unavailable:
      "Palvelin ei voi aloittaa kertakäyttöistä selainistuntoa. Pyydä ylläpitäjää tarkistamaan käyttäjän palvelut.",
  },
  runtimeMissing:
    "Tällä palvelimella ei ole käyttövalmista selainta. Palvelimen ylläpitäjä voi asentaa tai korjata selaimen.",
  windows: (n: number) => (n === 1 ? "1 ikkuna" : `${n} ikkunaa`),
  stop: "Sulje selain",
  takeControl: "Ota ohjaus",
  // The rail's Oma selain row: its short state at the end, and the whole
  // state for a screen reader.
  rail: {
    stopped: "ei auki",
    unavailable: "ei käytettävissä",
    starting: "käynnistyy…",
    agent: "agentti",
    ask: "odottaa sinua",
    control: "sinä ohjaat",
    said: {
      stopped: "Oma selain, ei auki. Avaa painamalla.",
      unavailable: "Oma selain ei ole käytettävissä. Katso syy painamalla.",
      starting: "Oma selain käynnistyy",
      idle: (windows: string) => `Oma selain, ${windows}, agentti ohjaa`,
      agent: (windows: string) => `Oma selain, agentti käyttää, ${windows}`,
      ask: (conversation: string) =>
        `Oma selain odottaa sinua, keskustelu ${conversation}`,
      askUnknown: "Oma selain odottaa sinua",
      control: "Oma selain, sinä ohjaat",
    },
  },
  // The browser mark at the end of a conversation's row in the rail.
  row: {
    ask: "selain",
    control: "ohjaat",
    said: {
      working: "Agentti työskentelee selaimessasi",
      ask: "Odottaa sinua selaimessa",
      control: "Sinä ohjaat selainta, agentti odottaa",
    },
  },
  // The Selain card under the turn that used the browser: live while the
  // agent works or asks, then the record of the visit. Page titles, paths,
  // selectors, file names and the agent's request stay as they are.
  card: {
    live: "Selain nyt",
    ask: "Odottaa sinua selaimessa",
    control: "Sinä ohjaat selainta",
    controlMeta: "Agentti odottaa, kunnes annat selaimen takaisin.",
    record: "Selain",
    take: "Ota ohjaus ja hoida",
    look: "Katso",
    lookFirst: "Katso ensin",
    open: "Avaa",
    openBrowser: "Avaa selain",
    startBrowser: "Käynnistä selain",
    watchBrowser: "Katso selainta",
    visible: "Selain näkyvissä",
    giveBack: "Anna takaisin",
    show: "Näytä selaimen käynti",
    pages: (n: number) =>
      `${formatNumber(n)} ${plural("fi", n, { one: "sivu", other: "sivua" })}`,
    downloads: (n: number) =>
      `${formatNumber(n)} ${plural("fi", n, { one: "lataus", other: "latausta" })}`,
    actions: (n: number) =>
      `${formatNumber(n)} ${plural("fi", n, { one: "toiminto", other: "toimintoa" })}`,
    soFar: (counts: string) => `${counts} tähän mennessä`,
    inWindow: (title: string) => `Agentti ikkunassa ${title}`,
    tabsClosed: "Agentin välilehdet suljettu",
    sectionPages: "Sivut",
    sectionDownloads: "Lataukset",
    sectionActions: "Toiminnot",
    sectionYou: "Sinä selaimessa",
    youSpan: (from: string, to: string) =>
      `Ohjasit selainta ${from}–${to} agentin pyynnöstä.`,
    youNow: (from: string) => `Ohjaat selainta ${from} alkaen.`,
    savedTo: (folder: string) => `Tallennettu kansioon ${folder}`,
    action: {
      click: "Painoi",
      type: "Kirjoitti kenttään",
      upload: "Liitti tiedostot",
      eval: "Suoritti skriptin sivulla",
    },
    coverage:
      "Luettelo on koottu agentin selainkomennoista. Omaa ikkunaasi ei kirjata, eikä sitä, mitä teit ohjatessasi. Osoitteista on poistettu kyselyosat.",
    gaveBack: (time: string) => `Annoit selaimen takaisin ${time}`,
  },
  sheet: {
    connecting: "Yhdistetään…",
    lost: "Katseluyhteys palvelinselaimeen katkesi.",
    retry: "Yritä uudelleen",
    notRunning: "Selain ei ole käynnissä.",
    start: "Käynnistä selain",
  },
  // The bar above the picture in the right-hand panel: the turn, the
  // phone's keyboard, ⋯ and Valmis or ×. Nothing about tabs: Chrome's own
  // tab strip, address bar, history and bookmarks are in the picture.
  bar: {
    more: "Lisää",
    keys: "Näppäimistö",
    keysOn: "Kirjoitus menee sivulle",
    doneHint: "Anna selain takaisin agentille ja sulje näkymä",
    close: "Sulje näkymä",
    closeHint: "Sulje näkymä. Agentti jatkaa.",
  },
  // The ⋯ menu. The shortcuts are shown beside cut, copy and paste.
  menu: {
    take: "Ota ohjaus",
    giveKeep: "Anna agentille ja jatka katsomista",
    cut: "Leikkaa",
    copy: "Kopioi",
    paste: "Liitä",
    closePopup: "Sulje ponnahdusikkuna",
    // The remote is Linux Chrome. On a Mac ⌘ becomes Ctrl there, except
    // ⌘H, which the Mac keeps, so history is the Control key's.
    ownKeys: (mac: boolean): string =>
      mac
        ? "⌘T, ⌘W ja ⌘N jäävät omalle selaimellesi, joten käytä kuvan + ja × -painikkeita. Chromen historia: ⌃H, kirjanmerkit: ⇧⌘O, kirjanmerkkipalkki: ⇧⌘B."
        : "Ctrl+T, Ctrl+W ja Ctrl+N jäävät omalle selaimellesi, joten käytä kuvan + ja × -painikkeita. Chromen historia: Ctrl+H, kirjanmerkit: Ctrl+Shift+O, kirjanmerkkipalkki: Ctrl+Shift+B.",
  },
  frame: {
    you: "Sinä ohjaat",
    agent: "Agentti ohjaa",
    agentBusy: "Agentti toimii",
    agentWaits: "Agentti odottaa sinua",
    waiting: "Otat ohjauksen, kun agentin toiminto päättyy…",
    done: "Valmis",
    cancel: "Peru",
    says: "Agentti",
    screen: "Palvelinselaimen näkymä",
    helpAgent: "Klikkaa sivua tai ala kirjoittaa, niin ohjaus siirtyy sinulle.",
    helpBusy:
      "Agentti on kesken. Klikkaus sivulla kysyy ennen kuin keskeyttää sen.",
    helpYou:
      "Agentti odottaa, kunnes annat selaimen takaisin. Käytä selainta kuten omaasi: välilehdet, osoiterivi ja kirjanmerkit ovat kuvassa.",
    hintAgent: "Klikkaa tai kirjoita ottaaksesi ohjauksen",
    hintBusy: "Agentti toimii · klikkaa ottaaksesi ohjauksen",
    midTitle: "Agentti on kesken",
    midText:
      "Jos otat ohjauksen nyt, sen seuraavat askeleet perutaan ja sivulle voi jäädä puolikas syöte. Agentti katsoo sivun uudelleen ennen kuin jatkaa.",
    takeNow: "Ota ohjaus nyt",
    takeAfter: "Ota, kun se on valmis",
    idle: (s: number) =>
      `Et ole käyttänyt selainta hetkeen. Se palautuu agentille 0:${String(s).padStart(2, "0")} kuluttua.`,
    keep: "Pidä ohjaus",
  },
  toast: {
    took: "Sinä ohjaat. Agentti odottaa.",
    tookAfter: "Agentin toiminto päättyi. Sinä ohjaat.",
    back: "Agentti jatkaa.",
    backCleared: "Agentti jatkaa. Etäkoneen leikepöytä tyhjennettiin.",
    backFailed:
      "Selain jäi ohjaukseesi. Avaa Oma selain ja palauta ohjaus agentille.",
    idleBack: "Selain palautui agentille tauon jälkeen.",
    typed: (n: number) => `Kirjoitettiin sivulle näppäilyinä · ${n} merkkiä`,
    pastedClipboard: (n: number) =>
      `Liitetty etäkoneen leikepöydän kautta · ${n} merkkiä. Agentti näkee leikepöydän, kunnes annat selaimen takaisin.`,
    viaClipboard: "Liitä leikepöydän kautta",
    pasteBlocked:
      "Selain ei antanut liittää suoraan kuvaan. Käytä Lisää-valikon Liitä-toimintoa.",
    pasteUnreadable:
      "Selain ei antanut lukea leikepöytää. Liitä pikanäppäimellä ⌘V tai Ctrl+V.",
    shortcutRefused: {
      empty: "Liittäminen ei onnistu: leikepöydällä ei ole tekstiä.",
      long: "Tekstissä on yli 1 000 merkkiä, joten sitä ei kirjoitettu. Mitään ei lähetetty.",
      invalid_text:
        "Liittäminen ei onnistu: tekstissä on ohjausmerkkejä. Mitään ei lähetetty.",
      unsupported:
        "Kaikkia merkkejä ei voi kirjoittaa näppäilyinä, joten tekstiä ei kirjoitettu. Mitään ei lähetetty.",
      not_in_control: "Liittäminen ei onnistu: ota ensin selaimen ohjaus.",
      unavailable:
        "Mitään ei lähetetty: selaimeen ei ole yhteyttä. Odota yhteyttä ja yritä uudelleen.",
      multiline:
        "Tekstissä on rivinvaihtoja, jotka voisivat lähettää lomakkeen, joten sitä ei kirjoitettu. Mitään ei lähetetty.",
    },
    tooLong: "Teksti on liian pitkä lähetettäväksi.",
    copiedLocal: "Kopioitu etäsivulta koneellesi.",
    copyBlocked: "Selain ei antanut kopioida suoraan koneellesi.",
    copyLocal: "Kopioi koneellesi",
    copyRefused: "Kopiointi estettiin. Valitse teksti ja kopioi se itse.",
    popupClosed: "Ponnahdusikkuna suljettu.",
    stopped: "Selain suljettu.",
    lastTab:
      "Selain sulkeutui, koska sen viimeinen välilehti suljettiin. Agentti avaa sen uudelleen, kun tarvitsee sitä.",
    exited: "Selain sulkeutui. Agentti avaa sen uudelleen, kun tarvitsee sitä.",
  },
  truth:
    "Agentti saa käyttää kaikkea, mihin tämä selain on kirjautunut, sinun nimissäsi.",
  errors: {
    closeWindow: "Ponnahdusikkunan sulkeminen ei onnistunut.",
    start: "Selain ei käynnistynyt.",
    stop: "Selain ei sulkeutunut.",
    control: "Ohjauksen vaihto ei onnistunut.",
    read: "Selaimen tilaa ei saatu luettua.",
  },
  uncertain: {
    closeWindow: "Ponnahdusikkunan sulkemista ei voitu vahvistaa.",
    start: "Selaimen käynnistymistä ei voitu vahvistaa.",
    stop: "Selaimen sulkemista ei voitu vahvistaa.",
    control: "Selaimen ohjauksen vaihtoa ei voitu vahvistaa.",
  },
};

export const serverBrowserText = catalog(fi, {
  ownBrowser: "Your browser",
  rule: {
    nosave:
      "The administrator only allows sessions that discard sign-ins, history and default-folder downloads when they end. Save files elsewhere to keep them.",
    browser_site_off:
      "The administrator has turned off the server browser; saved sign-ins are kept, and you can browse on your own device.",
    site_rules_unavailable:
      "The server browser rule could not be checked. Try again or ask the administrator to check the site rules.",
    browser_nosave_unavailable:
      "The server cannot start a disposable browser session. Ask the administrator to check the user services.",
  },
  runtimeMissing:
    "This server has no browser ready to use. The server administrator can install or repair it.",
  windows: (n: number) => (n === 1 ? "1 window" : `${n} windows`),
  stop: "Close browser",
  takeControl: "Take control",
  rail: {
    stopped: "off",
    unavailable: "unavailable",
    starting: "starting…",
    agent: "agent",
    ask: "waiting for you",
    control: "you control",
    said: {
      stopped: "Your browser, off. Press to open.",
      unavailable: "Your browser is unavailable. Press to find out why.",
      starting: "Your browser is starting",
      idle: (windows: string) =>
        `Your browser, ${windows}, the agent is in control`,
      agent: (windows: string) =>
        `Your browser, the agent is using it, ${windows}`,
      ask: (conversation: string) =>
        `Your browser is waiting for you, conversation ${conversation}`,
      askUnknown: "Your browser is waiting for you",
      control: "Your browser, you are in control",
    },
  },
  row: {
    ask: "browser",
    control: "you",
    said: {
      working: "The agent is working in your browser",
      ask: "Waiting for you in the browser",
      control: "You control the browser, the agent waits",
    },
  },
  card: {
    live: "Browser now",
    ask: "Waiting for you in the browser",
    control: "You control the browser",
    controlMeta: "The agent waits until you give the browser back.",
    record: "Browser",
    take: "Take control and do it",
    look: "Look",
    lookFirst: "Look first",
    open: "Open",
    openBrowser: "Open browser",
    startBrowser: "Start browser",
    watchBrowser: "Watch the browser",
    visible: "Browser visible",
    giveBack: "Give back",
    show: "Show the browser visit",
    pages: (n: number) =>
      `${formatNumber(n)} ${plural("en", n, { one: "page", other: "pages" })}`,
    downloads: (n: number) =>
      `${formatNumber(n)} ${plural("en", n, { one: "download", other: "downloads" })}`,
    actions: (n: number) =>
      `${formatNumber(n)} ${plural("en", n, { one: "action", other: "actions" })}`,
    soFar: (counts: string) => `${counts} so far`,
    inWindow: (title: string) => `The agent is in ${title}`,
    tabsClosed: "The agent's tabs are closed",
    sectionPages: "Pages",
    sectionDownloads: "Downloads",
    sectionActions: "Actions",
    sectionYou: "You in the browser",
    youSpan: (from: string, to: string) =>
      `You controlled the browser ${from}–${to} at the agent's request.`,
    youNow: (from: string) => `You have controlled the browser since ${from}.`,
    savedTo: (folder: string) => `Saved to ${folder}`,
    action: {
      click: "Pressed",
      type: "Typed into a field",
      upload: "Attached files",
      eval: "Ran a script on the page",
    },
    coverage:
      "The list is built from the agent's browser commands. Your own window is not recorded, nor what you did while in control. Query strings are removed from addresses.",
    gaveBack: (time: string) => `You gave the browser back at ${time}`,
  },
  sheet: {
    connecting: "Connecting…",
    lost: "The connection to the server browser viewer was lost.",
    retry: "Try again",
    notRunning: "The browser is not running.",
    start: "Start browser",
  },
  bar: {
    more: "More",
    keys: "Keyboard",
    keysOn: "Typing goes to the page",
    doneHint: "Give the browser back to the agent and close the view",
    close: "Close the view",
    closeHint: "Close the view. The agent carries on.",
  },
  menu: {
    take: "Take control",
    giveKeep: "Give to the agent and keep watching",
    cut: "Cut",
    copy: "Copy",
    paste: "Paste",
    closePopup: "Close the popup",
    ownKeys: (mac: boolean): string =>
      mac
        ? "⌘T, ⌘W and ⌘N stay with your own browser, so use the + and × buttons in the picture. Chrome’s history: ⌃H, bookmarks: ⇧⌘O, bookmarks bar: ⇧⌘B."
        : "Ctrl+T, Ctrl+W and Ctrl+N stay with your own browser, so use the + and × buttons in the picture. Chrome’s history: Ctrl+H, bookmarks: Ctrl+Shift+O, bookmarks bar: Ctrl+Shift+B.",
  },
  frame: {
    you: "You are in control",
    agent: "Agent in control",
    agentBusy: "Agent at work",
    agentWaits: "Agent is waiting for you",
    waiting: "You take control when the agent’s step ends…",
    done: "Done",
    cancel: "Cancel",
    says: "Agent",
    screen: "Server browser view",
    helpAgent: "Click the page or start typing to take control.",
    helpBusy:
      "The agent is mid-step. A click on the page asks before interrupting it.",
    helpYou:
      "The agent waits until you give the browser back. Use it like your own browser: the tabs, address bar and bookmarks are in the picture.",
    hintAgent: "Click or type to take control",
    hintBusy: "Agent at work · click to take control",
    midTitle: "The agent is mid-step",
    midText:
      "If you take control now, it stops its next steps and the page may keep a partial input. The agent looks at the page again before continuing.",
    takeNow: "Take control now",
    takeAfter: "Take when it’s done",
    idle: (s: number) =>
      `You haven’t used the browser for a while. It goes back to the agent in 0:${String(s).padStart(2, "0")}.`,
    keep: "Keep control",
  },
  toast: {
    took: "You are in control. The agent waits.",
    tookAfter: "The agent’s step finished. You are in control.",
    back: "The agent continues.",
    backCleared: "The agent continues. The remote clipboard was cleared.",
    backFailed:
      "You still control the browser. Open Your browser and give control back to the agent.",
    idleBack: "The browser went back to the agent after a pause.",
    typed: (n: number) => `Typed into the page as keystrokes · ${n} characters`,
    pastedClipboard: (n: number) =>
      `Pasted through the remote clipboard · ${n} characters. The agent can see the clipboard until you give the browser back.`,
    viaClipboard: "Paste through the clipboard",
    pasteBlocked:
      "Your browser did not allow pasting straight into the picture. Use Paste in the More menu.",
    pasteUnreadable:
      "Your browser did not allow reading the clipboard. Paste with ⌘V or Ctrl+V.",
    shortcutRefused: {
      empty: "Cannot paste: the clipboard has no text.",
      long: "The text has more than 1,000 characters, so it was not typed. Nothing was sent.",
      invalid_text:
        "Cannot paste: the text contains control characters. Nothing was sent.",
      unsupported:
        "Some characters cannot be typed as keystrokes, so the text was not typed. Nothing was sent.",
      not_in_control: "Cannot paste: take browser control first.",
      unavailable:
        "Nothing was sent: the browser is disconnected. Wait for the connection and try again.",
      multiline:
        "The text has line breaks that could submit a form, so it was not typed. Nothing was sent.",
    },
    tooLong: "The text is too long to send.",
    copiedLocal: "Copied from the remote page to your computer.",
    copyBlocked:
      "Your browser did not allow copying straight to your computer.",
    copyLocal: "Copy to your computer",
    copyRefused: "Copying was blocked. Select the text and copy it yourself.",
    popupClosed: "Popup closed.",
    stopped: "Browser closed.",
    lastTab:
      "The browser closed because its last tab was closed. The agent opens it again when it needs it.",
    exited: "The browser closed. The agent opens it again when it needs it.",
  },
  truth:
    "The agent may use everything this browser is signed in to, in your name.",
  errors: {
    closeWindow: "The pop-up did not close.",
    start: "The browser did not start.",
    stop: "The browser did not close.",
    control: "Control could not be changed.",
    read: "The browser's state could not be read.",
  },
  uncertain: {
    closeWindow: "Could not confirm that the pop-up closed.",
    start: "Could not confirm that the browser started.",
    stop: "Could not confirm that the browser closed.",
    control: "Could not confirm the change of browser control.",
  },
});

```
