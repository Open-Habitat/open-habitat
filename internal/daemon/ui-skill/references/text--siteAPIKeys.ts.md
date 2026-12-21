# text/siteAPIKeys.ts

Generated from web/src/text/siteAPIKeys.ts; do not edit.

```tsx
import { catalog } from "../i18n";

const fi = {
  title: "Palveluavaimet",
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
    "Kirjoita yksi palvelimen nimi riville, ilman https://-alkua, polkua tai porttia.",
  path: "Testipyynnön polku",
  pathHint: "Testi lähettää GET-pyynnön ensimmäiseen sallittuun osoitteeseen.",
  test: "Lähetä testipyyntö",
  testing: "Testipyyntö käynnissä…",
  passed: "Testipyyntö onnistui.",
  testFirst: "Lähetä onnistunut testipyyntö ennen tallennusta.",
  testFailed:
    "Testipyyntö ei onnistunut. Tarkista kentät ja kokeile uudelleen.",
  save: "Tallenna avain",
  needTest: "Testaa nämä asetukset uudelleen ennen tallennusta.",
  saveFailed:
    "Tallennusta ei voitu vahvistaa. Palaa listaan ja tarkista tiedot.",
  remove: "Poista avain",
  removePrompt: "Poisto katkaisee agenttien pääsyn palveluun tällä avaimella.",
  cancel: "Peruuta",
  deleteFailed:
    "Poistoa ei voitu vahvistaa. Palaa listaan ja tarkista, näkyykö avain vielä.",
};

export const siteAPIKeysText = catalog(fi, {
  title: "Site API keys",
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
  hostsHint: "Enter one hostname per line, without https://, a path or a port.",
  path: "Test request path",
  pathHint: "The test sends a GET request to the first allowed host.",
  test: "Send test request",
  testing: "Sending test request…",
  passed: "Test request succeeded.",
  testFirst: "Run a successful test before saving.",
  testFailed: "The test request failed. Check the fields and try again.",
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
});

```
