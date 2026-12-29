# text/serverProcesses.ts

Generated from web/src/text/serverProcesses.ts; do not edit.

```tsx
import { catalog } from "../i18n";

const fi = {
  title: "Ohjelmat palvelimella",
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
  sort: "Lajittele tilit",
  sortPrograms: "Lajittele ohjelmat",
  total: "Yhteensä",
  account: "Tili",
  program: "Ohjelma",
  memory: "Muisti",
  cpu: "Ydintä",
  disk: "Levy",
  work: "Työt",
  mode: "Näytä",
  programs: "Ohjelmat",
  groups: "Töittäin",
  unknown: "Muu ohjelma",
  missing: "Ei tietoa",
  service: "Järjestelmäpalvelut",
  unbound: "Muu tili",
  unnamed: "Nimetön tili",
  other: "Muut ohjelmat",
  conversation: "Keskustelu",
  worker: "Työntekijä",
  managed_process: "Hallittu ohjelma",
  unassociated: "Ilman työtä",
  note: "Jos tilin yhteenlaskettua muistia tai levyn käyttöä ei tiedetä, lajittelu käyttää tilin suurinta ohjelmalukemaa. Ohjelmien muistiluvut voivat sisältää samaa muistia. Levyluku kertoo, paljonko tietoa luetaan ja kirjoitetaan sekunnissa, ei käytettyä levytilaa.",
};

export const serverProcessesText = catalog(
  fi,
  {
    title: "Programs on the server",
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
    sort: "Sort accounts",
    sortPrograms: "Sort programs",
    total: "Total",
    account: "Account",
    program: "Program",
    memory: "Memory",
    cpu: "Cores",
    disk: "Disk",
    work: "Work",
    mode: "Show",
    programs: "Programs",
    groups: "By work",
    unknown: "Other program",
    missing: "No reading",
    service: "System services",
    unbound: "Other account",
    unnamed: "Unnamed account",
    other: "Other programs",
    conversation: "Conversation",
    worker: "Worker",
    managed_process: "Managed program",
    unassociated: "Not grouped",
    note: "When an account’s memory or disk total is unknown, it is sorted by the largest program reading for that account. Program memory readings can count the same memory more than once. Disk shows how much data is read and written per second, not disk space used.",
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
    program: "Programme",
    programs: "Programmes",
    sortPrograms: "Sort programmes",
    unknown: "Other programme",
    other: "Other programmes",
    managed_process: "Managed programme",
    note: "When an account’s memory or disk total is unknown, it is sorted by the largest programme reading for that account. Programme memory readings can count the same memory more than once. Disk shows how much data is read and written per second, not disk space used.",
  },
);

```
