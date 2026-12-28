# text/documentPreview.ts

Generated from web/src/text/documentPreview.ts; do not edit.

```tsx
import { catalog, formatNumber } from "../i18n";

// The preview of a PDF, Word, spreadsheet or presentation attachment
// (components/DocumentPreview.tsx).
const fi = {
  failed:
    "Esikatselu ei onnistunut. Lataa tiedosto ja avaa se omalla ohjelmalla.",
  opening: "Avataan esikatselua…",
  page: (n: number) => `Sivu ${n}`,
  pageFailed: (n: number) =>
    `Sivua ${n} ei voitu näyttää. Lataa tiedosto ja avaa se omalla ohjelmalla.`,
  search: "Etsi asiakirjasta",
  closeSearch: "Sulje haku",
  searchField: "Hae asiakirjasta",
  searchPlaceholder: "Etsi tekstiä",
  pageField: "Sivunumero",
  pageTotal: (total: number) => `/ ${formatNumber(total)}`,
  hitPosition: (current: number, total: number) =>
    `${formatNumber(current)} / ${formatNumber(total)}`,
  searching: (done: number, total: number) =>
    `Etsitään sivuja… ${formatNumber(done)} / ${formatNumber(total)}`,
  noText: "Asiakirjassa ei ole haettavaa tekstiä.",
  noHits: "Ei osumia",
  previousHit: "Edellinen osuma",
  nextHit: "Seuraava osuma",
  sheets: "Taulukot",
  truncated:
    "Taulukossa on enemmän rivejä tai sarakkeita kuin esikatselu näyttää.",
};

export const documentPreviewText = catalog(fi, {
  failed:
    "The preview did not work. Download the file and open it in your own program.",
  opening: "Opening the preview…",
  page: (n) => `Page ${n}`,
  pageFailed: (n) =>
    `Page ${n} could not be shown. Download the file and open it in your own program.`,
  search: "Search in document",
  closeSearch: "Close search",
  searchField: "Search in document",
  searchPlaceholder: "Search text",
  pageField: "Page number",
  pageTotal: (total) => `/ ${formatNumber(total)}`,
  hitPosition: (current, total) =>
    `${formatNumber(current)} / ${formatNumber(total)}`,
  searching: (done, total) =>
    `Searching pages… ${formatNumber(done)} / ${formatNumber(total)}`,
  noText: "The document has no text to search.",
  noHits: "No matches",
  previousHit: "Previous match",
  nextHit: "Next match",
  sheets: "Sheets",
  truncated: "The sheet has more rows or columns than the preview shows.",
});

```
