// Finnish texts and invented content of the round. No real people or places.
export const NAMES = ["1 Kevyt", "2 Pysyvä", "3 Kääntyvä", "4 Edellinen"];
export const LINES = [
  "Kevyt: reunassa ovat vain paikat, nimi aina yhdellä rivillä. Luettelot ovat yhtä leveät kuin nyt.",
  "Pysyvä: myös työtilat, Selitä ja oma valikko ovat reunassa. Sen vieressä on vain keskusteluja.",
  "Kääntyvä: paikka vaihtaa sen, mitä viereinen palsta näyttää. Keskustelu pysyy auki.",
  "Edellinen: viime kierroksen reuna sellaisenaan.",
];
export const TODAY = "Nyt: paikat ovat luetteloiden yllä. Kun luettelot ovat pitkiä, nimet katoavat.";
export const PHONE_LINE = "Puhelimen valikko pysyy ennallaan kaikissa: jokaisella paikalla on rivi ja nimi.";
export const HINTS: Record<string, string[]> = {
  busy: [
    "Merkit: selain odottaa, 2 uutta tuotosta, ajastus käynnissä.",
    "Merkit: selain odottaa, 2 uutta tuotosta, ajastus käynnissä.",
    "Paina Ajastukset: keskustelu jää auki, ja Sinun vuorosi näkyy palstan alareunassa.",
    "Reuna ei kerro, että selain odottaa sinua.",
  ],
  narrow: [
    "Paikat pysyvät. Sinun vuorosi ja käynnissä olevat ovat merkkeinä niiden alla, kuten nyt.",
    "Vain keskustelut piiloutuvat. Työtilan kuvakkeessa näkyy, missä on sinun vuorosi.",
    "Vain palsta piiloutuu. Keskustelut-paikassa näkyy, montako odottaa. Paikan painallus avaa palstan.",
    "Paikat pysyvät. Sinun vuorosi ja käynnissä olevat ovat merkkeinä niiden alla.",
  ],
};
export const WS = ["kotitalous", "yhdistys", "retket", "kotisivu"];
export const WS_ICON = ["🏠", "", "⛺", ""];
export const MAIN = "sahko";
export type Row = { id: string; title: string; long: string; ws: number; min: number; state: "yours" | "running" | "quiet"; busy?: "yours" | "running" };
export const ROWS: Row[] = [
  { id: MAIN, title: "Syyskuun sähkölasku", long: "Syyskuun sähkölasku ja vertailu viime vuoteen", ws: 0, min: 4, state: "yours" },
  { id: "kokous", title: "Kevätkokouksen esitys", long: "Kevätkokouksen esitys ja suunnitelma", ws: 1, min: 25, state: "yours" },
  { id: "vakuutus", title: "Vertaa vakuutustarjoukset", long: "Vertaa vakuutustarjoukset ja omavastuut", ws: 0, min: 2, state: "running" },
  { id: "uutiskirje", title: "Kirjoita uutiskirje", long: "Kirjoita uutiskirje lokakuulle", ws: 1, min: 190, state: "quiet", busy: "running" },
  { id: "jasenet", title: "Päivitä jäsenluettelo", long: "Päivitä jäsenluettelo ja maksut", ws: 1, min: 260, state: "quiet" },
  { id: "budjetti", title: "Kesäretken budjetti", long: "Kesäretken budjetti ja majoitus", ws: 2, min: 320, state: "quiet", busy: "yours" },
  { id: "matkat", title: "Tarkista matkalaskut", long: "Tarkista hallituksen matkalaskut", ws: 1, min: 400, state: "quiet" },
  { id: "kuvat", title: "Nimeä retken kuvat", long: "Nimeä retken kuvat päivän mukaan", ws: 2, min: 1500, state: "quiet" },
  { id: "yhteys", title: "Kotisivun yhteystiedot", long: "Kotisivun yhteystiedot ja lomake", ws: 3, min: 1600, state: "quiet" },
  { id: "aukiolo", title: "Aukioloajat kotisivulle", long: "Aukioloajat ja juhlapyhät kotisivulle", ws: 3, min: 3000, state: "quiet" },
];
export const USER = "Lisää syyskuun sähkölasku taulukkoon.";
export const DONE = "Lisäsin syyskuun laskun, **84,20 €**, taulukkoon `sahko-2026.xlsx`.";

export type PlaceId = "home" | "shares" | "schedules" | "browser" | "resources" | "search" | "photos";
export type Lang = "fi" | "en" | "ja";
/** `short` is always a word of the full name, so the page is recognised. */
export const PLACES: { id: PlaceId; label: string; short: string; en: [string, string]; ja: [string, string]; href?: string }[] = [
  { id: "home", label: "Etusivu", short: "Etusivu", en: ["Home", "Home"], ja: ["ホーム", "ホーム"], href: "/workspaces" },
  { id: "shares", label: "Tuotokset", short: "Tuotokset", en: ["Outputs", "Outputs"], ja: ["成果物", "成果物"], href: "/shares" },
  { id: "schedules", label: "Ajastukset", short: "Ajastukset", en: ["Schedules", "Schedules"], ja: ["予定", "予定"], href: "/schedules" },
  { id: "browser", label: "Palvelimen selain", short: "Selain", en: ["Browser", "Server browser"], ja: ["ブラウザ", "サーバーの​ブラウザ"] },
  { id: "resources", label: "Agentin käytössä", short: "Käytössä", en: ["Resources", "Agent resources"], ja: ["接続先", "エージェントの​接続先"], href: "/resources" },
  { id: "photos", label: "Kuvat", short: "Kuvat", en: ["Photos", "Photos"], ja: ["写真", "写真"], href: "/photos" },
  { id: "search", label: "Haku", short: "Haku", en: ["Search", "Search"], ja: ["検索", "検索"] },
];
export const TALKS = { label: "Keskustelut", short: "Keskustelut", en: ["Chats", "Conversations"] as [string, string], ja: ["会話", "会話"] as [string, string] };

export type Item = { id: string; title: string; meta: string; ws?: number; more?: string; fresh?: boolean; mark?: "ask" | "agent" };
export const OUTPUTS: Item[] = [
  { id: "vertailu", title: "Vakuutusten vertailu", meta: "Sivu · 12 min", ws: 0, fresh: true },
  { id: "ohjelma", title: "Kevätkokouksen ohjelma", meta: "PDF · 40 min", ws: 1, fresh: true },
  { id: "kulutus", title: "Sähkön kulutus kuukausittain", meta: "Sivu · eilen", ws: 0 },
  { id: "budjetti", title: "Kesäretken budjetti", meta: "Taulukko · eilen", ws: 2 },
  { id: "kirje", title: "Syyskuun uutiskirje", meta: "Sivu · 12.9.", ws: 1 },
];
export const JOBS: Item[] = [
  { id: "aamu", title: "Aamun yhteenveto", meta: "Arkisin 7.00", ws: 0, more: "Viimeksi tänään 7.00, onnistui." },
  { id: "varmuus", title: "Kotisivun varmuuskopio", meta: "Joka päivä 10.00", ws: 3, more: "Alkoi 10.00. Edellinen kerta onnistui." },
  { id: "maksut", title: "Jäsenmaksujen tarkistus", meta: "Maanantaisin 9.00", ws: 1, more: "Viimeksi maanantaina, kaksi maksua puuttui." },
  { id: "saa", title: "Retkiviikon sää", meta: "Perjantaisin 16.00", ws: 2, more: "Viimeksi perjantaina, onnistui." },
];
export const RESOURCES: Item[] = [
  { id: "posti", title: "Sähköposti", meta: "Yhteys · luku ja luonnokset", more: "Agentti saa lukea viestejä ja tehdä luonnoksia. Se ei lähetä mitään." },
  { id: "kalenteri", title: "Kalenteri", meta: "Yhteys · luku", more: "Agentti näkee tapahtumat, mutta ei muuta niitä." },
  { id: "laskut", title: "Laskujen luku", meta: "Taito · kaikki työtilat", more: "Agentti osaa poimia laskuista summan, eräpäivän ja viitteen." },
  { id: "kirje", title: "Uutiskirjeen pohja", meta: "Taito · yhdistys", more: "Yhdistyksen kirjeen rakenne ja sävy." },
];
