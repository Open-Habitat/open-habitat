// Page words. Everything in the mock chrome (workspace, file, conversation
// names) is synthetic.
import type { DirId } from "./icons";

type Own = Exclude<DirId, "now" | "r1" | "n3">;

export const T = {
  title: "Editorin kuvake, kierros 3",
  decides:
    "Ratkaistava: lukeeko käsi ja kynä kirjoittavaksi pienessä koossa, ja onko jokin uusista kursoreista parempi kuin kierroksen 1 Kursori.",
  day: "Päivä",
  night: "Yö",
  now: "Nykyinen",
  r1: "Kursori (kierros 1)",
  n3: "N3 Vinossa (kierros 2)",
  placesHead: "Paikoissaan",
  placesLine:
    "Tuotannon komponentit, kuvake vaihdettu: keskustelun otsake pääteen vieressä (kiinni ja auki), Avaa editorissa -painike ja asetusten rivi. Vasemmalla päivä, oikealla yö.",
  headerLab: "Keskustelun otsake (kiinni ja auki)",
  turnLab: "Avaa editorissa -painike",
  settingsLab: "Asetukset ja hakutulos",
  ladderHead: "Koot ja naapurit",
  ladderLine:
    "16, 20 ja 24 pikseliä, vasemmalla päivä ja oikealla yö. Kuvake (katkoviivalla) on naapurien välissä: pääte, tiedosto, kansio ja mallin Kehys-merkki. Ylimpänä vertailussa nykyinen, kierroksen 1 Kursori ja kierroksen 2 N3.",
  bigHead: "Suurennos",
  bigLine: "96 pikseliä, 24 yksikön ruudukolla; vaalea haamu on nykyinen kuvake.",
  allHead: "Kaikki yhdessä",
  allPick: "3 Kaikki",
};

export const NAMES: Record<Own, string> = {
  h1: "Nyrkki ja kärki",
  h2: "Nyrkki ja viiva",
  h3: "Ääriviivakäsi",
  k4: "I-palkki",
  k5: "Lisäysmerkki",
  k6: "Tekstikenttä",
  k7: "Pitkä kursori",
  k8: "Keskirivi",
  k9: "Lohkokursori",
};

export const SAYS: Record<Own, string> = {
  h1: "täytetty nyrkki pitää kynää, kärki vasemmalla alhaalla ja sen rako leikattu. Käsi kertoo, että kärki on kirjoituskärki.",
  h2: "pienempi nyrkki ja kärjen alla musteviiva. Viiva sanoo kirjoittamisen, mutta lisää yhden osan 16 pikselin kuvaan.",
  h3: "sama käsi ääriviivana perheen viivalla, kärki täytettynä. Kevyempi, mutta sormiraot sulavat pienessä koossa.",
  k4: "pelkkä I-palkki, hiirikursorin tuttu muoto. Yksinkertaisin, mutta ei sano editoria vaan tekstin kohdan.",
  k5: "kolme riviä ja lisäysmerkki (^) viimeisen rivin alla. Sanoo, mihin teksti tulee.",
  k6: "tekstikenttä, jossa lyhyt teksti ja kursori. Kehys tekee siitä lähisukulaisen päätteelle.",
  k7: "neljä eripituista riviä ja iso paksu kursori vierellä. Kierroksen 1 Kursori painavampana.",
  k8: "kolme pitkää riviä, I-palkki keskimmäisellä. Sanoo, että tekstiä muokataan keskeltä.",
  k9: "kolme ohutta riviä ja täytetty lohkokursori. Lähellä päätteen kursoria.",
};

export const FAMILIES: { name: string; ids: Own[]; short: string; says: string }[] = [
  {
    name: "1 Käsi",
    ids: ["h1", "h2", "h3"],
    short: "kolme piirrosta kädestä, joka pitää kynää.",
    says: "Jarin vastaus kierrokseen 2: kärki tunnistetaan vain, kun sitä pitää käsi. Siksi nyrkki on piirretty neljällä rystysellä ja kynä lähtee sen alta viistoon kohti vasenta alakulmaa. Kärki on täytetty ja siinä on rako. 16 pikselissä sormet ovat vain rystyset.",
  },
  {
    name: "2 Kursori",
    ids: ["k4", "k5", "k6", "k7", "k8", "k9"],
    short: "kuusi uutta Kursori-muunnelmaa.",
    says: "Kierroksen 1 Kursorin (vertailussa) pohjalta: erilaiset rivimäärät ja pituudet, kursorin paksuus ja korkeus, I-palkki, lisäysmerkki viivalla ja kursori tekstikentässä. Numerointi jatkaa kierroksen 2 K1–K3:a.",
  },
];

export const REC = {
  pick: "h1" as const,
  head: "Suositus",
  body: "H1 Nyrkki ja kärki. Nyrkki ja kynä lukevat käsin kirjoittamiseksi 20 ja 24 pikselissä selvästi; 16 pikselissä erottuvat nyrkki ja kärki, mutta ei enää rystyset. Täytetty siluetti erottuu päätteestä ja tiedostosta selvemmin kuin kehystetyt naapurit (arvioitu silmällä koko- ja naapurivertailusta, ei mitattu). H2:n musteviiva sulaa 16 pikselissä, ja H3:n ääriviiva on kevyempi mutta sormiraot häviävät. Hinta: täytetty kuvake perheen ääriviivojen joukossa, ja nyrkki on iso paino otsakkeen rivillä. Jos käsi ei tunnu omalta, varasuunta on K7 Pitkä kursori: se on Kursori, jonka ohut siluetti on kierroksen 1 versiota selvempi. K4–K6 eivät sano editoria (I-palkki, lisäysmerkki) tai muistuttavat päätettä (tekstikenttä).",
};
