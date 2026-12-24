# text/naming.ts

Generated from web/src/text/naming.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// Why the host did not name a conversation (app/namingRefusal.ts). A
// refusal is definite, so nothing was written. The host sends codes.
const fi = {
  writerElsewhere:
    "Keskustelua kirjoittaa juuri toinen Pi, esimerkiksi päätteessä. Yritä uudelleen, kun se on päättynyt.",
  notNow:
    "Keskustelu oli juuri käynnistymässä tai pysähtymässä, tai sen tila muuttui kesken. Mitään ei muutettu. Odota hetki ja yritä uudelleen.",
  nameRefused: (reason: string) => `Nimeä ei vaihdettu. ${reason}`,
  nativeNameFailed: "Nimeä ei voitu tallentaa. Yritä uudelleen.",
  differentSavedName: "Tallennettu nimi on eri kuin kirjoittamasi nimi.",
  waitingForName: "Nimen vahvistus viipyy",
  checkingName: "Tarkistetaan, tallentuiko nimi",
  nameWarning: (name: string) => `Nimeä ”${name}” ei vahvistettu`,
  nameRejected: "Nimen tallennus",
  savedName: (name: string) => `Tallennettu nimi: ${name}`,
  retryName: "Yritä uudelleen",
  editName: "Muokkaa nimeä",
  keepCurrentName: "Näytä nykyinen nimi",
  undoName: "Kumoa nimen vaihto",
  undoToName: (name: string) => `Palauta nimeksi ”${name}”`,
};

export const namingText = catalog(fi, {
  writerElsewhere:
    "Another Pi, for example in a terminal, is writing the conversation right now. Try again once it has finished.",
  notNow:
    "The conversation was starting or stopping, or its state changed meanwhile. Nothing was changed. Wait a moment and try again.",
  nameRefused: (reason) => `The name was not changed. ${reason}`,
  nativeNameFailed: "The name could not be saved. Try again.",
  differentSavedName: "The saved name is different from the one you entered.",
  waitingForName: "Waiting for the name to be confirmed",
  checkingName: "Checking whether the name was saved",
  nameWarning: (name) => `The name “${name}” wasn’t confirmed`,
  nameRejected: "Saving the name",
  savedName: (name) => `Saved name: ${name}`,
  retryName: "Try again",
  editName: "Edit name",
  keepCurrentName: "Show current name",
  undoName: "Undo rename",
  undoToName: (name) => `Restore the name “${name}”`,
});

```
