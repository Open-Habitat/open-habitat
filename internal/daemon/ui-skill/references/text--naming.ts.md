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
};

export const namingText = catalog(fi, {
  writerElsewhere:
    "Another Pi, for example in a terminal, is writing the conversation right now. Try again once it has finished.",
  notNow:
    "The conversation was starting or stopping, or its state changed meanwhile. Nothing was changed. Wait a moment and try again.",
  nameRefused: (reason) => `The name was not changed. ${reason}`,
});

```
