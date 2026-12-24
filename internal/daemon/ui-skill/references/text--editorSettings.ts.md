# text/editorSettings.ts

Generated from web/src/text/editorSettings.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// Settings › Editori (components/EditorSettings.tsx).
const fi = {
  label: "Työtilan editori",
  phone: "Puhelimessa aina CodeMirror 6.",
  notInstalled:
    "Palvelimella ei ole toimivaa VS Codea. Voit käyttää CodeMirror 6:ta.",
  builtinExtensions:
    "Seuraavalla VS Coden käynnistyskerralla ylläpitäjä sallii vain sisäänrakennetut laajennukset; omat laajennuksesi säilyvät.",
  desktop: "Työpöydän editori",
  error:
    "Asetusta ei voitu vahvistaa. Lue tallennettu valinta uudelleen ennen uutta yritystä.",
  reload: "Lue tallennettu valinta",
};

export const editorSettingsText = catalog(fi, {
  label: "Workspace editor",
  phone: "Always CodeMirror 6 on a phone.",
  notInstalled:
    "VS Code is not set up on this server. You can use CodeMirror 6.",
  builtinExtensions:
    "The administrator allows only built-in extensions the next time VS Code starts; your own extensions are kept.",
  desktop: "Desktop editor",
  error:
    "The setting could not be confirmed. Read the saved choice again before trying again.",
  reload: "Read the saved choice",
});

```
