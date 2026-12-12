// Page words. Everything in the mock chrome (workspace, file, conversation
// names) is synthetic.

export const T = {
  title: "Editorin kuvake, kierros 1",
  decides: "Ratkaistava: mitä editorin kuvake kertoo ja erottuuko se päätteestä.",
  short: ["kirjoittamisen teko, ei kehystä.", "sama ruutu, rivit sisällä.", "jaettu ikkuna, tila näkyy.", "kirjoittajan mustekynä."],
  names: ["1 Kursori", "2 Rivit", "3 Rinnakkain", "4 Kynänkärki"],
  says: [
    "Kirjoittamisen teko: tekstirivit ja kirjoituskursori, ei kehystä. Ainoa suunta, jonka ääriviiva ei ole ruutu.",
    "Sama ruutu kuin nyt, mutta sisällä rivinumeromarginaali ja rivit. Perheen ilme säilyy, mutta ääriviiva on yhä pääte.",
    "Näkymä, jonka painike avaa: ikkuna jaettuna kahtia. Auki-tilassa oikea puoli täyttyy, joten kuvake kertoo myös tilan.",
    "Kirjoittaja: mustekynän kärki. Ei koodia eikä kehystä, mutta lähellä piirtotyökalun kuvaketta.",
  ],
  recHead: "Suositus",
  rec: "Suunta 1 Kursori. Nykyinen kuvake on ruutu, jossa on sulkeet, ja pääte on ruutu, jossa on kehote, joten otsakkeen rivillä 16 pikselin koossa ne ovat lähes sama. Kursori on ainoa, jonka siluetti ei ole ruutu, ja kirjoituskursori on kotitalouden käyttäjällekin tuttu merkki tekstin muokkaamisesta eikä sano ”koodi”. Hinta: yksi polku Icon.tsx:ssä, ei uutta kuvakenimeä; otsake, Avaa editorissa -painike ja asetushaku vaihtuvat itsestään. Ohut siluetti on kevyempi kuin viereiset ruudulliset kuvakkeet, joten auki-tilan korostus (täyttötausta) kantaa tilan. Jos ruutu halutaan säilyttää perheen ilmeenä, 2 Rivit on halvin korjaus, mutta se ei poista päätteen sekoitusta.",
  placesHead: "Paikoissaan",
  placesLine:
    "Tuotannon komponentit, kuvake vaihdettu. Merkityt kohdat (ei tuotannossa vielä) näyttävät, miltä kuvake näyttäisi uudessa paikassa.",
  headerLab: "Keskustelun otsake (kiinni ja auki)",
  turnLab: "Avaa editorissa -painike",
  railLab: "Rail: nykyiset paikat ja ehdokas",
  settingsLab: "Asetukset ja hakutulos",
  tabLab: "Editorin paneelin välilehti",
  candidate: "ei vielä tuotannossa",
  ladderHead: "Koot ja naapurit",
  ladderLine:
    "16, 20 ja 24 pikseliä, vasemmalla päivä ja oikealla yö. Kuvake on naapurien (pääte, tiedosto, kansio, mallin Kehys-merkki) välissä. Valittu suunta on korostettu, nykyinen ja Sulut ovat vertailussa.",
  bigHead: "Suurennos",
  bigLine: "96 pikseliä, 24 yksikön ruudukolla. Viivan paksuus 1,8, kuten perheessä.",
  extra: "Sulut (vertailussa, ei valitsimessa): koodin merkki, mutta sulut sanovat ohjelmoijalle ”koodi” eivätkä kotitalouden tekstille mitään.",
  day: "Päivä",
  night: "Yö",
  now: "Nykyinen",
};
