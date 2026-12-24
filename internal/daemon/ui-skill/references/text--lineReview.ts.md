# text/lineReview.ts

Generated from web/src/text/lineReview.ts; do not edit.

```tsx
import { catalog, formatNumber, plural } from "../i18n";

const fi = {
  open: "Katselmoi",
  title: "Muutosten katselmointi",
  close: "Sulje katselmointi",
  loading: "Ladataan muutoksia…",
  unavailable: "Rivinumeroita ei ole saatavilla tälle muutokselle.",
  truncated: "Vain muutoksen alku on saatavilla.",
  moreFiles: (n: number) =>
    `Näkymästä puuttuu ${formatNumber(n)} ${plural("fi", n, { one: "tiedosto", other: "tiedostoa" })}.`,
  storageFailed:
    "Luonnos ei tallentunut. Kopioi teksti talteen ennen kuin suljet näkymän.",
  retry: "Yritä uudelleen",
  commentLine: (line: string) => `Kommentoi riviä ${line}`,
  removedLine: (line: string) => `Kommentoi poistettua riviä ${line}`,
  place: (path: string, range: string) => `${path}:${range}`,
  chooseEnd: "Valitse viimeinen rivi samasta muutoksen osasta.",
  range: "Valitse riviväli",
  comment: "Kommentti",
  placeholder: "Mitä agentin pitäisi tehdä tässä kohdassa?",
  add: "Lisää kommentti",
  save: "Tallenna kommentti",
  cancel: "Peruuta",
  edit: "Muokkaa kommenttia",
  remove: "Poista kommentti",
  undo: "Kumoa poisto",
  detached: "Kommentit muualla",
  changed: "Kohta on muuttunut",
  original: "Alkuperäinen",
  current: "Nykyinen tässä kohdassa",
  moved: (line: string) => `Sama teksti on nyt kohdassa ${line}.`,
  missing: "Paikkaa ei enää ole tässä tiedostossa.",
  unchecked: "Nykyistä kohtaa ei voitu tarkistaa.",
  move: "Siirrä nykyiseen kohtaan",
  updatedLocation: "Päivitetty kohta",
  previous: "Edellinen kommentti",
  next: "Seuraava kommentti",
  position: (index: number, total: number) =>
    `Kommentti ${formatNumber(index)} / ${formatNumber(total)}`,
  comments: (n: number) =>
    `${formatNumber(n)} ${plural("fi", n, { one: "kommentti", other: "kommenttia" })}`,
  note: "Yhteinen viesti (valinnainen)",
  send: "Lähetä kommentit",
  wait: "Kommentit voi lähettää, kun agentti odottaa viestiäsi eikä muita viestejä ole jonossa.",
  checking: "Tarkistetaan kohtia ennen lähetystä…",
  tooLong:
    "Kommentit ja lainaukset eivät mahdu yhteen viestiin. Poista jokin kohta tai lyhennä viestiä.",
  message: {
    heading: "## Katselmoinnin kommentit",
    original: (range: string, count: number) =>
      `${count === 1 ? "Rivi" : "Rivit"} ${range} katselmoidussa versiossa`,
    updated: (range: string, count: number) =>
      `${count === 1 ? "Rivi" : "Rivit"} ${range} päivitetyssä kohdassa`,
    historical: (range: string, count: number) =>
      `${count === 1 ? "Poistettu rivi" : "Poistetut rivit"} ${range} muutosta edeltävässä versiossa`,
    current: (range: string, count: number) =>
      `Kohta on muuttunut: ${count === 1 ? "nykyinen rivi" : "nykyiset rivit"} ${range}`,
    moved: (range: string, count: number) =>
      `Sama teksti on nyt ${count === 1 ? "rivillä" : "riveillä"} ${range}.`,
    missing: "Alkuperäinen paikka ei ole enää tiedoston nykyisillä riveillä.",
    unavailable: "Kohtaa ei voitu tarkistaa tiedoston nykyisestä versiosta.",
    literalAttachment:
      "Lainatussa liiteosoitteessa \\u002f tarkoittaa kauttaviivaa. Osoite on lainausta, ei viestin liite.",
  },
};

export const lineReviewText = catalog(fi, {
  open: "Review",
  title: "Review changes",
  close: "Close review",
  loading: "Loading changes…",
  unavailable: "Line numbers aren’t available for this change.",
  truncated: "Only the beginning of this change is available.",
  moreFiles: (n: number) =>
    `${formatNumber(n)} ${plural("en", n, { one: "file is", other: "files are" })} missing from this view.`,
  storageFailed:
    "The draft couldn’t be saved. Copy your text before closing this view.",
  retry: "Try again",
  commentLine: (line: string) => `Comment on line ${line}`,
  removedLine: (line: string) => `Comment on deleted line ${line}`,
  place: (path: string, range: string) => `${path}:${range}`,
  chooseEnd: "Choose the last line in the same part of the diff.",
  range: "Select a line range",
  comment: "Comment",
  placeholder: "What should the agent do here?",
  add: "Add comment",
  save: "Save comment",
  cancel: "Cancel",
  edit: "Edit comment",
  remove: "Remove comment",
  undo: "Undo removal",
  detached: "Comments elsewhere",
  changed: "This place has changed",
  original: "Original",
  current: "Now at this location",
  moved: (line: string) => `The same text is now at ${line}.`,
  missing: "This location is no longer in the file.",
  unchecked: "Could not check the current location.",
  move: "Move to current location",
  updatedLocation: "Updated location",
  previous: "Previous comment",
  next: "Next comment",
  position: (index: number, total: number) =>
    `Comment ${formatNumber(index)} of ${formatNumber(total)}`,
  comments: (n: number) =>
    `${formatNumber(n)} ${plural("en", n, { one: "comment", other: "comments" })}`,
  note: "Shared message (optional)",
  send: "Send comments",
  wait: "You can send comments when the agent is waiting for your message and no other messages are queued.",
  checking: "Checking locations before sending…",
  tooLong:
    "The comments and quotes are too long for one message. Remove a location or shorten your message.",
  message: {
    heading: "## Review comments",
    original: (range: string, count: number) =>
      `${count === 1 ? "Line" : "Lines"} ${range} in the reviewed version`,
    updated: (range: string, count: number) =>
      `${count === 1 ? "Line" : "Lines"} ${range} at the updated location`,
    historical: (range: string, count: number) =>
      `Deleted ${count === 1 ? "line" : "lines"} ${range} in the version before the change`,
    current: (range: string, count: number) =>
      `Location changed: current ${count === 1 ? "line" : "lines"} ${range}`,
    moved: (range: string, count: number) =>
      `The same text is now at ${count === 1 ? "line" : "lines"} ${range}.`,
    missing: "The original location no longer exists in the current file.",
    unavailable: "The location could not be checked against the current file.",
    literalAttachment:
      "In a quoted attachment address, \\u002f stands for a slash. The address is quoted text, not an attachment.",
  },
});

```
