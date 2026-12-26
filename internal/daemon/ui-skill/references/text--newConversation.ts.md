# text/newConversation.ts

Generated from web/src/text/newConversation.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// The plus that opens an empty conversation, its workspace choice and the
// person's own quick list (app/NewConversationTools.tsx).
const fi = {
  plus: "Uusi keskustelu",
  unsent: "kesken",
  unsentAria: "Uusi keskustelu, viestisi on kesken",
  addWorkspace: "Lisää…",
  resume: "Tämä viesti jäi kesken.",
  startBlank: "Aloita tyhjästä",
  kept: "Tässä työtilassa oli toinen kesken oleva viesti.",
  restoreKept: "Palauta se",
  lead: "Uusi keskustelu työtilassa",
  writeTo: (name: string) => `Kirjoita agentille, ${name}`,
  back: (name: string) => `Palaa: ${name}`,
  here: "Olit juuri täällä",
  home: "Oletuksesi",
  usual: "Käytät tätä eniten",
  changed: (name: string) => `Vaihdettu, oli ${name}`,
  undo: "Kumoa",
  keys: (key: string) => `Vaihda: ${key} tai #`,
  places: "Vaihda työtila",
  more: (n: number) => `Muut ${n}…`,
  moreNew: "Uusi…",
  defaultClosed: (name: string) =>
    `Oletus ${name}, kun mikään työtila ei ole auki`,
  byUse: "Napit käytön mukaan",
  edit: "Muokkaa",
  loading: "Haetaan työtiloja…",
  unavailable: "Työtiloja ei saatu luettua.",
  saveFailed: "Tallennus ei onnistunut. Yritä uudelleen.",
  offer: (name: string) => `${name} on yleistynyt. Lisää se nappeihin?`,
  add: "Lisää",
  no: "Ei",
  full: "Kaikki viisi nappia ovat varattuja.",
  choices: "Työtilat",
  editTitle: "Omat napit",
  editIntroUse: "Nyt käytön mukaan. Kun muutat jotain, tämä on oma listasi.",
  editIntroOwn: "Ensimmäinen on oletus, kun mikään työtila ei ole auki.",
  done: "Valmis",
  makeDefault: "Oletukseksi",
  removeNamed: (name: string) => `Ota pois ${name}`,
  addNamed: "Lisää…",
  restoreUsed: "Palauta käytetyimmät",
  defaultBadge: "Oletus",
  drag: (name: string, pos: number, count: number) =>
    `Siirrä ${name}, paikka ${pos}/${count}. Nuolet ylös ja alas siirtävät.`,
  dragTip: "Siirrä vetämällä tai nuolilla",
  noRoom: "Ei mahdu nappeihin, on ensimmäisenä kohdassa Muut",
  hidden: "piilotettu",
  trash: "roskakorissa",
  missing: "kansiota ei löydy",
  notFound: "Tällä nimellä ei ole työtilaa.",
  hashTip: (term: string): string =>
    term ? "Enter valitsee, Esc jättää tekstiksi" : "Kirjoita nimen alku",
  selectedNow: "nyt valittu",
  lastUsed: (last?: number) =>
    last === undefined
      ? "ei käytetty"
      : last === 0
        ? "tänään"
        : last === 1
          ? "eilen"
          : last < 14
            ? `${last} pv sitten`
            : last < 30
              ? `${Math.round(last / 7)} vk sitten`
              : `${Math.round(last / 30)} kk sitten`,
  usedDays: (n: number) => `Käytössä ${n} päivänä 4 viikon aikana`,
  moved: (name: string, pos: number, total: number) =>
    `${name}, paikka ${pos}/${total}.`,
  defaultChanged: (name: string) => `${name} on nyt oletus.`,
  added: (name: string) => `${name} lisättiin.`,
  removed: (name: string) => `${name} otettiin pois.`,
  resetDone: "Napit ovat taas käytön mukaan.",
  undone: "Kumottu.",
  addHeading: "Mikä työtila lisätään nappeihin?",
  searchLabel: "Etsi työtilaa",
  close: "Sulje",
  rowsLabel: "Työtilat",
  offerAdd: (name: string) => `Lisää ${name} nappeihin`,
  offerNo: (name: string) => `Älä lisää ${name}`,
};

export const newConversationText = catalog(fi, {
  plus: "New conversation",
  unsent: "unsent",
  unsentAria: "New conversation, your message is unfinished",
  addWorkspace: "Add…",
  resume: "This message was left unfinished.",
  startBlank: "Start blank",
  kept: "This workspace had another unfinished message.",
  restoreKept: "Bring it back",
  lead: "New conversation in",
  writeTo: (name) => `Write to the agent, ${name}`,
  back: (name) => `Back: ${name}`,
  here: "You were just here",
  home: "Your default",
  usual: "You use this most",
  changed: (name) => `Changed, was ${name}`,
  undo: "Undo",
  keys: (key) => `Change: ${key} or #`,
  places: "Change workspace",
  more: (n) => `Others ${n}…`,
  moreNew: "New…",
  defaultClosed: (name) => `Default ${name} when no workspace is open`,
  byUse: "Buttons by use",
  edit: "Edit",
  loading: "Reading workspaces…",
  unavailable: "Workspaces could not be read.",
  saveFailed: "Could not save. Try again.",
  offer: (name) => `${name} has become common. Add it to your buttons?`,
  add: "Add",
  no: "No",
  full: "All five buttons are taken.",
  choices: "Workspaces",
  editTitle: "Your buttons",
  editIntroUse: "Now by use. Once you change something, this is your own list.",
  editIntroOwn: "The first is the default when no workspace is open.",
  done: "Done",
  makeDefault: "Make default",
  removeNamed: (name) => `Remove ${name}`,
  addNamed: "Add…",
  restoreUsed: "Restore most used",
  defaultBadge: "Default",
  drag: (name, pos, count) =>
    `Move ${name}, place ${pos}/${count}. Up and down arrows move it.`,
  dragTip: "Move by dragging or with arrows",
  noRoom: "Does not fit in the buttons, first under Others",
  hidden: "hidden",
  trash: "in the trash",
  missing: "folder missing",
  notFound: "No workspace has this name.",
  hashTip: (term): string =>
    term ? "Enter chooses, Esc leaves it as text" : "Type the start of a name",
  selectedNow: "now chosen",
  lastUsed: (last) =>
    last === undefined
      ? "not used"
      : last === 0
        ? "today"
        : last === 1
          ? "yesterday"
          : last < 14
            ? `${last} d ago`
            : last < 30
              ? `${Math.round(last / 7)} wk ago`
              : `${Math.round(last / 30)} mo ago`,
  usedDays: (n) => `Used on ${n} days in four weeks`,
  moved: (name, pos, total) => `${name}, place ${pos}/${total}.`,
  defaultChanged: (name) => `${name} is now the default.`,
  added: (name) => `${name} was added.`,
  removed: (name) => `${name} was removed.`,
  resetDone: "Buttons follow use again.",
  undone: "Undone.",
  addHeading: "Which workspace is added to the buttons?",
  searchLabel: "Search workspaces",
  close: "Close",
  rowsLabel: "Workspaces",
  offerAdd: (name) => `Add ${name} to the buttons`,
  offerNo: (name) => `Do not add ${name}`,
});

```
