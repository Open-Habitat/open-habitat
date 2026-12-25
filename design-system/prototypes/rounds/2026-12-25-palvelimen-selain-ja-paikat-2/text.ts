// Finnish texts and invented content of the round. No real people or places.
export const NAMES = ["1 Kaksi riviä", "2 Oma reuna", "3 Omat valinnat", "4 Nyt"];
export const LINES = [
  "Kaksi riviä: jokaisella paikalla on aina kuvake ja nimi, samassa järjestyksessä. Vain koko vaihtuu.",
  "Oma reuna: paikat ovat omassa kaistassaan luetteloiden vieressä ja nimet näkyvät aina, myös kapeana.",
  "Omat valinnat: valitsemasi paikat ovat esillä nimineen, loput ovat Muut paikat -painikkeen takana.",
  "Nyt: kun luettelot ovat pitkiä, paikoista jää vain kuvakkeet. Selaimella on nimi Oma selain ja nuoli.",
];
export const PHONE_LINE = "Puhelimen valikossa jokaisella paikalla on jo nimi, joten suunnat 1–3 ovat siellä samat.";
export const WS = ["kotitalous", "yhdistys", "retket", "kotisivu"];
export const MAIN = "sahko";
export type Row = { id: string; title: string; ws: number; min: number; state: "yours" | "running" | "quiet" };
export const ROWS: Row[] = [
  { id: MAIN, title: "Syyskuun sähkölasku", ws: 0, min: 4, state: "yours" },
  { id: "kokous", title: "Kevätkokouksen esitys", ws: 1, min: 25, state: "yours" },
  { id: "vakuutus", title: "Vertaa vakuutustarjoukset", ws: 0, min: 2, state: "running" },
  { id: "uutiskirje", title: "Kirjoita uutiskirje", ws: 1, min: 190, state: "quiet" },
  { id: "jasenet", title: "Päivitä jäsenluettelo", ws: 1, min: 260, state: "quiet" },
  { id: "budjetti", title: "Kesäretken budjetti", ws: 2, min: 320, state: "quiet" },
  { id: "matkat", title: "Tarkista matkalaskut", ws: 1, min: 400, state: "quiet" },
  { id: "kuvat", title: "Nimeä retken kuvat", ws: 2, min: 1500, state: "quiet" },
  { id: "yhteys", title: "Kotisivun yhteystiedot", ws: 3, min: 1600, state: "quiet" },
  { id: "aukiolo", title: "Aukioloajat kotisivulle", ws: 3, min: 3000, state: "quiet" },
];
export const USER = "Lisää syyskuun sähkölasku taulukkoon.";
export const DONE = "Lisäsin syyskuun laskun, **84,20 €**, taulukkoon `sahko-2026.xlsx`.";

export type PlaceId = "home" | "shares" | "schedules" | "browser" | "resources" | "search";
export const PLACES: { id: PlaceId; label: string; does: string; href?: string }[] = [
  { id: "home", label: "Etusivu", does: "Kaikki keskustelut ja työtilat", href: "/workspaces" },
  { id: "shares", label: "Tuotokset", does: "Agentin tekemät sivut ja tiedostot", href: "/shares" },
  { id: "schedules", label: "Ajastukset", does: "Työt, jotka alkavat itsestään", href: "/schedules" },
  { id: "browser", label: "Palvelimen selain", does: "Kirjaudu ja katso, mitä agentti tekee" },
  { id: "resources", label: "Agentin käytössä", does: "Yhteydet ja taidot", href: "/resources" },
  { id: "search", label: "Haku", does: "Etsi keskusteluista" },
];

export type Case = "here" | "away" | "later" | "cold" | "off";
export const CASES: { id: Case; label: string; say: string }[] = [
  { id: "here", label: "Katsot keskustelua", say: "Paina Lähetä. Voit myös kirjoittaa avaa Ajastukset." },
  { id: "away", label: "Siirryit muualle", say: "Pyysit selainta ja siirryit toiseen keskusteluun. Mikään ei aukea eteesi. Palaa keskusteluun Syyskuun sähkölasku." },
  { id: "later", label: "Luet myöhemmin puhelimella", say: "Vastaus tuli jo aamulla. Selain aukeaa vasta, kun painat Näytä." },
  { id: "cold", label: "Selain oli kiinni", say: "Paina Lähetä. Agentti käynnistää selaimen, ja se aukeaa keskustelun viereen." },
  { id: "off", label: "Ylläpitäjä on estänyt", say: "Paina Lähetä. Agentti kertoo syyn. Selainta ei ole myöskään paikkojen joukossa." },
];
export const ASK = "Avaa selain näkyviin";
// The agent cannot know whether the person still looks, so its words hold
// both when the browser opened and when the person reads them later.
export const SAYS = {
  open: "Tässä on selain.",
  cold: "Selain oli kiinni, joten käynnistin sen. Tässä se on.",
  off: "En voi avata selainta, koska ylläpitäjä on poistanut sen käytöstä tällä palvelimella. Voit avata sivun omassa selaimessasi.",
  page: (label: string) => `${label} on oma sivunsa. Pääset sinne tästä.`,
  other: "Prototyypissä osaan avata vain paikkoja. Kokeile: avaa selain näkyviin.",
  now: "Selain on käynnissä. Löydät sen sivupalkista kohdasta **Oma selain**.",
  nowPage: (label: string) => `Löydät sen sivupalkista kohdasta **${label}**.`,
};
