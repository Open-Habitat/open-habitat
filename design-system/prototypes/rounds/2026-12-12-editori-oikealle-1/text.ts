// Every name, file and number here is synthetic.

export type Dir = 0 | 1 | 2 | 3;

export const OWNER = 'Aino Laine';
export const WS = 'yhdistys';
export const CONVO = 'Jäsenrekisterin siirto';

export const NAMES = ['1 · Välilehdet', '2 · Yksi paikka', '3 · Puolen valinta', '4 · Rinnakkain'];

/** What each direction decides, one line each (the page's top shows them all, the open one in bold). */
export const LINES = [
  '1 · Välilehdet: oikean puolen paneeli saa välilehtirivin. Editori, näkymä ja tiedosto ovat välilehtiä, kaikki auki pysyvät hengissä ja yksi näkyy kerrallaan.',
  '2 · Yksi paikka: editori on yksi oikean paikan asukkaista kuten näkymä tänään. Uusi asukas syrjäyttää edellisen, ja ”Takaisin: …” palauttaa sen. Editori avautuu leveämpänä.',
  '3 · Puolen valinta: editori avautuu oikealle kuten muutkin, ja ⇄ vaihtaa sen vasemmalle (tämän päivän paikka). Näkymä pysyy oikealla, joten vasemmalla editori ja näkymä ovat yhtä aikaa.',
  '4 · Rinnakkain: kun oikea puoli on riittävän leveä, editori ja näkymä ovat vierekkäin ja keskustelu kapenee; muuten välilehdet. Aktiivinen paneeli on leveä ja toinen kapea.',
];
export const AXIS =
  'Akseli: kuinka moni asia jakaa oikean puolen ja miten niiden välillä liikutaan (ja kummalla puolella editori on). Sama kaikissa: tiedostolinkki keskustelussa avaa tiedoston editoriin, näkymäkortti avaa näkymän, puhelimella oikean puolen asia peittää keskustelun.';
export const RECOMMEND =
  'Suositus: 1 · Välilehdet. Editori liittyy oikean puolen asukkaisiin ilman uutta paikkaa, mitään ei suljeta kesken muokkauksen eikä leveys ratkaise toimivuutta. Hinta: oikea puoli on nyt yhden asian paikka, joten välilehdet ja useamman asukkaan tila ovat uutta koodia.';

export const VIEW_TITLE = 'Jäsenmaksut 2026';

export const CONVO_TEXT = {
  me1: 'Tee jäsenrekisterin tuonti valmiiksi ja näytä minulle yhteenveto jäsenmaksuista.',
  agent1:
    'Tuonti on valmis. Kirjoitin lukijan tiedostoon `src/jasenet.ts` ja viitenumeron tarkistuksen tiedostoon `src/maksut.ts`. Jäsenmaksuista tein yhteenvedon, jonka voit avata alta.',
  me2: 'Mikä rivi hylkää tyhjän sähköpostin?',
  agent2:
    'Se on `src/jasenet.ts:5`. Viitenumeron tarkistus on `src/maksut.ts:4`; sen testit ovat tiedostossa `src/maksut.test.ts`.',
};

export type FileId = 'jasenet' | 'maksut';
export const FILES: Record<FileId, {path: string; lines: string[]}> = {
  jasenet: {
    path: 'src/jasenet.ts',
    lines: [
      "import { parseCsv } from './csv';",
      '',
      'export type Jasen = { numero: number; nimi: string; sahkoposti: string };',
      '',
      'export function lueJasenet(teksti: string): Jasen[] {',
      '  return parseCsv(teksti).map((rivi) => {',
      '    // Lomake vaatii sähköpostin, joten tyhjä rivi hylätään.',
      "    if (!rivi.sahkoposti) throw new Error(`Jäsen ${rivi.numero}: sähköposti puuttuu`);",
      '    return {',
      '      numero: Number(rivi.numero),',
      '      nimi: rivi.nimi.trim(),',
      '      sahkoposti: rivi.sahkoposti.toLowerCase(),',
      '    };',
      '  });',
      '}',
    ],
  },
  maksut: {
    path: 'src/maksut.ts',
    lines: [
      "import type { Jasen } from './jasenet';",
      '',
      '/** Viitenumero on 1000 + jäsennumero + tarkiste. */',
      'export function viiteJasenelle(jasen: Jasen): number {',
      '  const perus = 1000 + jasen.numero;',
      '  return Number(`${perus}${tarkiste(perus)}`);',
      '}',
      '',
      'function tarkiste(luku: number): number {',
      '  const painot = [7, 3, 1];',
      '  const summa = [...String(luku)].reverse()',
      '    .reduce((s, n, i) => s + Number(n) * painot[i % 3], 0);',
      '  return (10 - (summa % 10)) % 10;',
      '}',
    ],
  },
};
export const TREE = ['src/csv.ts', 'src/jasenet.ts', 'src/maksut.ts', 'src/maksut.test.ts', 'jasenet-2025.csv', 'package.json'];

export const VIEW_ROWS: [string, number, number][] = [
  ['Tammi', 31, 35], ['Helmi', 28, 35], ['Maalis', 22, 35], ['Huhti', 12, 35], ['Touko', 5, 35],
];
