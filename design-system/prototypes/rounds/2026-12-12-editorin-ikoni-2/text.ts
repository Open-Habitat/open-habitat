// Page words. Everything in the mock chrome (workspace, file, conversation
// names) is synthetic.
import type { DirId } from "./icons";

export const T = {
  title: "Editorin kuvake, kierros 2",
  decides:
    "Ratkaistava: lukeeko kuvake kirjoittavaksi kärjeksi tai kursoriksi jo 16 pikselissä, ja erottuuko se päätteestä ja tiedostosta.",
  day: "Päivä",
  night: "Yö",
  now: "Nykyinen",
  r1: "Kursori (kierros 1)",
  placesHead: "Paikoissaan",
  placesLine:
    "Tuotannon komponentit, kuvake vaihdettu: keskustelun otsake pääteen vieressä (kiinni ja auki), Avaa editorissa -painike ja asetusten rivi. Vasemmalla päivä, oikealla yö.",
  headerLab: "Keskustelun otsake (kiinni ja auki)",
  turnLab: "Avaa editorissa -painike",
  settingsLab: "Asetukset ja hakutulos",
  ladderHead: "Koot ja naapurit",
  ladderLine:
    "16, 20 ja 24 pikseliä, vasemmalla päivä ja oikealla yö. Kuvake (katkoviivalla) on naapurien välissä: pääte, tiedosto, kansio ja mallin Kehys-merkki. Ylimpänä vertailussa nykyinen ja kierroksen 1 Kursori.",
  bigHead: "Suurennos",
  bigLine: "96 pikseliä, 24 yksikön ruudukolla; vaalea haamu on nykyinen kuvake. Viivan paksuus 1,8, kuten perheessä.",
  allHead: "Kaikki yhdessä",
  allPick: "4 Kaikki",
};

export const NAMES: Record<Exclude<DirId, "now" | "r1">, string> = {
  n1: "Täyte",
  n2: "Ääriviiva",
  n3: "Vinossa",
  n4: "Käsiala",
  k1: "Keskellä",
  k2: "Rivin lopussa",
  k3: "Valinta",
  c1: "Rivit ja kärki",
  c2: "Kärki kirjoittaa",
};

export const SAYS: Record<Exclude<DirId, "now" | "r1">, string> = {
  n1: "täytetty, pystyssä oleva kärki; rako ja reikä leikattu pois. Vahva siluetti, mutta 16 pikselissä lähellä karttamerkkiä.",
  n2: "sama kärki ääriviivana, perheen viivalla. Kevyempi, mutta 16 pikselissä rako ja reikä sulavat.",
  n3: "kärki kallellaan kuin kädessä, alla musteviiva. Sanoo kirjoittamisen, ei piirtämistä.",
  n4: "pystyssä oleva kärki ja alla käsialaviiva. Viiva auttaa, mutta kärki lukee yhä osin karttamerkkinä.",
  k1: "kursori rivin keskellä, tekstiä molemmin puolin. Lähellä kierroksen 1 Kursoria.",
  k2: "kaksi täyttä riviä ja kursori lyhyen viimeisen rivin lopussa. Muistuttaa otsikkoa.",
  k3: "valittu teksti päättyy kursoriin. Täyttö lukee 16 pikselissä pienenä painikkeena.",
  c1: "tekstirivit ja pystyssä oleva kärki siinä, missä kursori olisi. Kärki jää pieneksi.",
  c2: "tekstirivit ja kallellaan oleva kärki kirjoittamassa viimeistä riviä.",
};

export const FAMILIES: { name: string; ids: Exclude<DirId, "now" | "r1">[]; short: string; says: string }[] = [
  {
    name: "1 Kärki",
    ids: ["n1", "n2", "n3", "n4"],
    short: "neljä uutta piirrosta kärjestä.",
    says: "Kierroksen 1 kärki oli kuusikulmio, josta kynää ei tunnistanut. Nyt kärki on täytetty siluetti, jossa on leveät hartiat, suora kapeneminen, rako ja pieni reikä, ja kaksi piirrosta sijoittaa sen kirjoittamaan viivaa. Ei kynän vartta eikä piiriympyrää, jotta ne eivät ole piirtotyökalun kuvake.",
  },
  {
    name: "2 Kursori",
    ids: ["k1", "k2", "k3"],
    short: "kolme muunnelmaa varasuunnasta.",
    says: "Kierroksen 1 Kursorin (vertailussa) pohjalta: kursori rivin keskellä, kursori viimeisen rivin lopussa ja valinta, joka päättyy kursoriin. Yhä ei kehystä, joten siluetti ei ole ruutu.",
  },
  {
    name: "3 Yhdistelmä",
    ids: ["c1", "c2"],
    short: "kärki ja tekstirivit samassa kuvakkeessa.",
    says: "Kärki ja tekstirivit yhdessä: pystyssä oleva kärki kursorin paikalla, ja kallellaan oleva kärki kirjoittamassa viimeistä riviä. Sanoo sekä tekstin että kirjoittajan, mutta sisältää eniten osia 16 pikselissä.",
  },
];

export const REC = {
  pick: "n3" as const,
  head: "Suositus",
  body: "Suunta 1, piirros N3 Vinossa. Kallellaan oleva täytetty kärki ja sen alla musteviiva on ainoa kärki, joka lukee kirjoittavaksi kärjeksi: pystyssä olevat (N1, N4) näyttävät 16 pikselissä karttamerkiltä, ja ääriviivakärjestä (N2) rako ja reikä sulavat (arvioitu silmällä koko- ja naapurivertailusta, ei mitattu). Täytetty vino siluetti erottuu päätteestä ja tiedostosta selvemmin kuin kehystetyt naapurit. Hinta: kuvake on perheen ainoa täytetty, ja rako ja reikä pitää leikata siluetista (maski tai polku), joten kyse on yhdestä uudesta piirrosta Icon.tsx:ssä, ei uudesta kuvakenimestä. Jos kärki ei sittenkään tunnu omalta: C2 Kärki kirjoittaa sanoo sekä tekstin että kirjoittajan mutta on tiheämpi, ja Kursori-muunnelmat (K1 ja K3) eivät paranna kierroksen 1 Kursoria niin, että kannattaisi vaihtaa; varasuunta pysyy sellaisenaan.",
};
