# text/internalShares.ts

Generated from web/src/text/internalShares.ts; do not edit.

```tsx
import { catalog } from "../i18n";

const fi = {
  own: "Vain sinä",
  named: "Valitut henkilöt",
  server: "Kaikki palvelimella",
  public: "Julkinen linkki",
  levels: "Kuka näkee tämän?",
  namedHelp: "Valitse, keille tämä näkyy.",
  publicStays: "Julkinen linkki jää voimaan.",
  frozen: "Jaat tämän version. Uudet versiot eivät näy siinä.",
  notAvailable: "Ei käytössä tällä palvelimella",
  later: "Ei vielä käytössä",
  search: "Hae nimellä tai tunnuksella",
  back: "Takaisin",
  cancel: "Peruuta",
  share: "Jaa",
  save: "Tallenna",
  loading: "Haetaan henkilöitä…",
  noResults: "Ei hakua vastaavia henkilöitä.",
  noPeople: "Palvelimella ei ole muita valittavia henkilöitä.",
  removed: "Ei enää palvelimella",
  remove: (name: string) => `Poista: ${name}`,
  changes: (added: number, removed: number) =>
    `Lisäät ${added}, poistat ${removed}.`,
  more: (count: number) => `Näytä ${count} muuta valittua`,
  failed:
    "Jakoa ei voitu vahvistaa. Sulje valikko ja tarkista tilanne avaamalla se uudelleen.",
  pickerFailed: "Henkilöitä ei voitu hakea.",
  sharedWith: (names: string) => `Jaettu: ${names}`,
  namedCount: (count: number) => `Valitut henkilöt: ${count}`,
  paused: "Sisäinen jako on keskeytetty palvelimella.",
  received: "Jaettu sinulle",
  from: (owner: string) => `Jakanut ${owner}`,
  open: "Avaa",
  close: "Sulje jaettu tuotos",
  opening: "Avataan jaettua tuotosta…",
  openFailed: "Tätä jakoa ei voi nyt avata. Se on voitu perua.",
  readOnly: "Voit katsoa tätä versiota, mutta et muuttaa sitä.",
};

export const internalSharesText = catalog(fi, {
  own: "Only you",
  named: "Selected people",
  server: "Everyone on the server",
  public: "Public link",
  levels: "Who can see this?",
  namedHelp: "Choose who can see this.",
  publicStays: "The public link stays active.",
  frozen: "You’re sharing this version. Later versions won’t appear here.",
  notAvailable: "Not enabled on this server",
  later: "Not available yet",
  search: "Search by name or username",
  back: "Back",
  cancel: "Cancel",
  share: "Share",
  save: "Save",
  loading: "Looking up people…",
  noResults: "No matching people.",
  noPeople: "There’s no one else to select on this server.",
  removed: "No longer on the server",
  remove: (name: string) => `Remove ${name}`,
  changes: (added: number, removed: number) =>
    `Add ${added}, remove ${removed}.`,
  more: (count: number) => `Show ${count} more selected people`,
  failed:
    "Could not confirm the change. Close and reopen the menu to check the current sharing settings.",
  pickerFailed: "Could not look up people.",
  sharedWith: (names: string) => `Shared with: ${names}`,
  namedCount: (count: number) => `Selected people: ${count}`,
  paused: "Internal sharing is paused on this server.",
  received: "Shared with you",
  from: (owner: string) => `Shared by ${owner}`,
  open: "Open",
  close: "Close shared output",
  opening: "Opening shared output…",
  openFailed:
    "This share can’t be opened right now. It may have been withdrawn.",
  readOnly: "You can view this version but not change it.",
});

```
