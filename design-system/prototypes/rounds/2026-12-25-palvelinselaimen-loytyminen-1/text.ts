// Finnish texts and invented content of the round. No real people or places.
export const NAMES = ["1 Sivupalkki", "2 Keskustelu", "3 Tarve"];
export const LINES = [
  "Sivupalkissa selaimella on oma rivi, jossa näkyvät aina nimi Palvelimen selain ja selainikkunan kuva.",
  "Keskustelun yläpalkissa on Selain-painike, joka näyttää myös selaimen tilan. Sivupalkki on ennallaan.",
  "Painike tulee sinne, missä kirjautumista tarvitaan: agentin vastaukseen ja viestikentän ylle. Sivupalkki on ennallaan.",
];
export const NOW_LINE = "Nykyinen: Oma selain on sivupalkin neljäs kuvake. Kapeassa sivupalkissa sitä ei ole, ja puhelimessa se aukeaa valikon alle.";
export const WS = ["kotitalous", "yhdistys", "retket", "kotisivu"];
export const MAIN = "sahko";
export const ROWS: { id: string; title: string; ws: number; min: number }[] = [
  { id: MAIN, title: "Syyskuun sähkölasku", ws: 0, min: 4 },
  { id: "kokous", title: "Kevätkokouksen esitys", ws: 1, min: 55 },
  { id: "vakuutus", title: "Vertaa vakuutustarjoukset", ws: 0, min: 130 },
  { id: "uutiskirje", title: "Kirjoita uutiskirje", ws: 1, min: 190 },
  { id: "jasenet", title: "Päivitä jäsenluettelo", ws: 1, min: 260 },
  { id: "budjetti", title: "Kesäretken budjetti", ws: 2, min: 320 },
  { id: "matkat", title: "Tarkista matkalaskut", ws: 1, min: 400 },
  { id: "kuvat", title: "Nimeä retken kuvat", ws: 2, min: 1500 },
  { id: "yhteys", title: "Kotisivun yhteystiedot", ws: 3, min: 1600 },
  { id: "aukiolo", title: "Aukioloajat kotisivulle", ws: 3, min: 3000 },
];
export const USER = "Hae syyskuun sähkölasku osoitteesta energia.example ja lisää summa taulukkoon.";
export const BLOCKED = (name: string) =>
  `energia.example pyytää kirjautumista, enkä voi tehdä sitä puolestasi.\n\nKirjaudu palveluun selaimessa **${name}**. Sen jälkeen haen laskun ja lisään summan taulukkoon.`;
export const WORKING = "Haen laskun energia.example-palvelusta.";
export const REQUEST = "Kirjaudu energia.example-palveluun, niin haen laskun.";
export const DRAFT = "Hae samalla vesilasku osoitteesta vesi.example";
