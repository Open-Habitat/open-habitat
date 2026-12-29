# text/serverProcesses.ts

Generated from web/src/text/serverProcesses.ts; do not edit.

```tsx
import { catalog } from "../i18n";

const fi = {
  title: "Ohjelmat palvelimella",
  disclosureTitle: "Mitä ylläpitäjä näkee",
  disclosure:
    "Ylläpitäjä näkee ohjelmien nimet, muistin, suorittimen ja levyn käytön sekä sen, montako työtä on käynnissä. Hän ei näe otsikoita, komentoja, tiedostoja tai viestejä.",
  off: "Muiden töitä ei lueta täällä. Palvelimen hoitaja voi ottaa luvun käyttöön asettamalla site.json-tiedostoon server_census: true ja ottamalla asetuksen käyttöön.",
  unavailable:
    "Muiden ohjelmia ei voida juuri nyt lukea. Omat työt näkyvät edelleen alla. Palvelimen hoitaja voi tarkistaa site.json-tiedoston asetuksen server_census ja lukijan tilan.",
  loading: "Luetaan palvelimen ohjelmia…",
  partial:
    "Kaikkia ohjelmia ei saatu luettua. Puuttuvat luvut näkyvät viivana.",
  empty: "Ei näkyviä ohjelmia.",
  noMatch: "Hakuun sopivia ohjelmia ei ole.",
  search: "Etsi ohjelmaa tai tiliä",
  account: "Tili",
  work: "Työt",
  unknown: "Muu ohjelma",
  shellTools: "Komentorivityökalut",
  missing: "Ei tietoa",
  service: "Järjestelmäpalvelut",
  unbound: "Muu tili",
  unnamed: "Nimetön tili",
  other: "Muut ohjelmat",
  estimate: "Arvio",
  memoryNote: "≈ Muistiarvio voi laskea jaetun muistin useaan kertaan.",
  diskNote: "Levyluku on suurin luettu ohjelmakohtainen lukema, ei summa.",
  ownLink: "Siirry omiin töihin",
};

export const serverProcessesText = catalog(
  fi,
  {
    title: "Programs on the server",
    disclosureTitle: "What administrators can see",
    disclosure:
      "An administrator can see program names, memory, processor and disk use, and how many pieces of work are active. They cannot see titles, commands, files or messages.",
    off: "Other people’s work is not read here. The server operator can turn this on by setting server_census: true in site.json and applying the change.",
    unavailable:
      "Other people’s programs cannot be read right now. Your own work is still shown below. The server operator can check the server_census setting in site.json and the reader service.",
    loading: "Reading programs on the server…",
    partial:
      "Some programs could not be read. Missing readings are shown as dashes.",
    empty: "No programs are visible.",
    noMatch: "No programs match your search.",
    search: "Search for a program or account",
    account: "Account",
    work: "Work",
    unknown: "Other program",
    shellTools: "Shell tools",
    missing: "No reading",
    service: "System services",
    unbound: "Other account",
    unnamed: "Unnamed account",
    other: "Other programs",
    estimate: "Estimate",
    memoryNote: "≈ Approximate memory may count shared memory more than once.",
    diskNote: "Disk shows the largest process reading, not a sum.",
    ownLink: "Jump to your work",
  },
  {
    title: "Programmes on the server",
    disclosure:
      "An administrator can see programme names, memory, processor and disk use, and how many pieces of work are active. They cannot see titles, commands, files or messages.",
    unavailable:
      "Other people’s programmes cannot be read right now. Your own work is still shown below. The server operator can check the server_census setting in site.json and the reader service.",
    loading: "Reading programmes on the server…",
    partial:
      "Some programmes could not be read. Missing readings are shown as dashes.",
    empty: "No programmes are visible.",
    noMatch: "No programmes match your search.",
    search: "Search for a programme or account",
    unknown: "Other programme",
    other: "Other programmes",
  },
);

```
