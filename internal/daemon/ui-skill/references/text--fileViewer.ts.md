# text/fileViewer.ts

Generated from web/src/text/fileViewer.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// The read-only viewer for a linked file outside the person's workspaces
// (components/FileViewer.tsx).
const fi = {
  readOnly: "Vain luku",
  lines: (from: number, to: number) => `rivit ${from}–${to}`,
  line: (n: number) => `rivi ${n}`,
  loading: "Avataan…",
  back: "Takaisin editoriin",
  notReadable: "Sinulla ei ole lukuoikeutta tähän tiedostoon.",
  missing: "Tiedostoa ei löydy.",
  tooLarge: "Tiedosto on liian suuri näytettäväksi.",
  unsupported: "Tätä tiedostoa ei voi näyttää tekstinä tai kuvana.",
  unavailable: "Tiedostoa ei voitu avata. Yritä myöhemmin uudelleen.",
  folderNotReadable: "Sinulla ei ole lukuoikeutta tähän kansioon.",
  folderMissing: "Kansiota ei löydy.",
  folderUnsupported: "Tätä kohdetta ei voi näyttää kansiona.",
  folderUnavailable: "Kansiota ei voitu lukea. Yritä myöhemmin uudelleen.",
  folderEmpty: "Kansio on tyhjä.",
  folderIncomplete: "Kaikkia kansion kohteita ei näytetä.",
};

export const fileViewerText = catalog(fi, {
  readOnly: "Read only",
  lines: (from, to) => `lines ${from}–${to}`,
  line: (n) => `line ${n}`,
  loading: "Opening…",
  back: "Back to the editor",
  notReadable: "You do not have permission to read this file.",
  missing: "The file cannot be found.",
  tooLarge: "The file is too large to show.",
  unsupported: "This file cannot be shown as text or an image.",
  unavailable: "The file could not be opened. Try again later.",
  folderNotReadable: "You do not have permission to read this folder.",
  folderMissing: "The folder could not be found.",
  folderUnsupported: "This item cannot be shown as a folder.",
  folderUnavailable: "The folder could not be read. Try again later.",
  folderEmpty: "The folder is empty.",
  folderIncomplete: "Some items in this folder are not shown.",
});

```
