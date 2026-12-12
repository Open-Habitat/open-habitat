# text/editorPath.ts

Generated from web/src/text/editorPath.ts; do not edit.

```tsx
import { catalog } from "../i18n";

export const editorPathText = catalog(
  {
    root: "Työtila",
    path: "Polku",
    lastOpened: "Habitatissa viimeksi avatun tiedoston polku",
    lastOpenedHint: (path: string) => `Avattu viimeksi Habitatissa: ${path}`,
    browse: (folder: string) => `Selaa kansiota: ${folder}`,
    up: "Ylös kansiotasolla",
    loading: "Avataan kansiota…",
    failed:
      "Kansiota ei voitu lukea. Tarkista, että kansio on olemassa ja sinulla on siihen lukuoikeus.",
    retry: "Yritä uudelleen",
    truncated: "Kaikki kohteet eivät mahdu listaan.",
    unavailable: "Tätä kohdetta ei voi avata.",
    linkUnavailable: {
      outside_workspace: "Kohde on työtilan ulkopuolella tai eri levyllä.",
      broken_link: "Linkin kohdetta ei löydy.",
      symlink_loop: "Linkkiketju kiertää kehää tai on liian pitkä.",
      file_unavailable: "Linkin kohdetta ei voi avata.",
    },
    newFile: "Uusi tiedosto tähän kansioon",
    filename: "Tiedoston nimi",
    create: "Luo ja avaa",
    cancel: "Peruuta",
    invalid: "Anna tiedoston nimi ilman kansiopolkua tai reunavälilyöntejä.",
    nameInUse: "Tässä kansiossa on jo samanniminen kohde.",
    cannotCreate: "Tiedostoa ei voitu luoda.",
    unknown:
      "Luontia ei voitu vahvistaa. Tarkista kansion sisältö ennen kuin yrität uudelleen.",
  },
  {
    root: "Workspace",
    path: "Path",
    lastOpened: "Path of the file last opened through Habitat",
    lastOpenedHint: (path: string) => `Last opened through Habitat: ${path}`,
    browse: (folder: string) => `Browse folder: ${folder}`,
    up: "Up to parent folder",
    loading: "Opening folder…",
    failed:
      "The folder could not be read. Check that it exists and you have permission to read it.",
    retry: "Try again",
    truncated: "Not everything fits in this list.",
    unavailable: "This item cannot be opened.",
    linkUnavailable: {
      outside_workspace:
        "The target is outside the workspace or on another volume.",
      broken_link: "The link target could not be found.",
      symlink_loop: "The link chain loops or is too long.",
      file_unavailable: "The link target cannot be opened.",
    },
    newFile: "New file in this folder",
    filename: "File name",
    create: "Create and open",
    cancel: "Cancel",
    invalid: "Enter a file name without a folder path or spaces at either end.",
    nameInUse: "This folder already has an item with that name.",
    cannotCreate: "The file could not be created.",
    unknown:
      "Creation could not be confirmed. Check the folder before trying again.",
  },
);

```
