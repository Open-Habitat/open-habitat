// Every name, file and number here is synthetic.

export type Dir = 0 | 1 | 2 | 3;

export const OWNER = 'Aino Laine';
export const WS = 'yhdistys';
export const CONVO = 'Jäsenrekisterin siirto';

export const NAMES = ['1 · Sivupuu', '2 · Pikahaku', '3 · Polku', '4 · Arkki'];

/** What each direction decides, one line each (the page's top shows them all, the open one in bold). */
export const LINES = [
  '1 · Sivupuu: puu on piilossa; editorin palkin Tiedostot-painike avaa sen editorin viereen ja se pysyy auki, kunnes sen sulkee. Hyvä, kun selataan monta tiedostoa.',
  '2 · Pikahaku: ei puuta. Palkin hakukenttä avaa listan, jossa ovat viimeisimmät tiedostot, ja nimen kirjoittaminen suodattaa. Kansiot selataan listan Selaa-rivistä, uusi tiedosto syntyy kirjoitetusta nimestä.',
  '3 · Polku: tiedoston polku on palkissa osina (yhdistys › src › jasenet.ts). Osan napautus avaa sen kansion tiedostot, ja sama lista luo uuden tiedoston tähän kansioon.',
  '4 · Arkki: puu avautuu editorin päälle väliaikaisena arkkina ja sulkeutuu tiedoston valintaan, Esciin tai ulkopuolen napautukseen. Se ei vie leveyttä koodilta.',
];
export const AXIS =
  'Akseli: miten pääsee tiedostosta toiseen, kun puu ei ole koko ajan näkyvillä: pysyvä sivupuu, nimihaku, polun osat vai väliaikainen arkki. Pohja on kierroksen 1 valinta Yksi paikka (editori on oikean puolen yksi asukas kuten näkymä, uusi syrjäyttää edellisen, Takaisin palauttaa). Sama kaikissa: tiedostolinkki keskustelussa avaa tiedoston suoraan, avatut tiedostot ovat välilehtinä koodin yllä, puhelimella oikean puolen asia peittää keskustelun.';
export const TAP: string[][] = [
  [
    'Tiedoston vaihto avatuista: välilehti (1 napautus).',
    'Toinen tiedosto: Tiedostot, tiedosto (2); puu pysyy auki, joten seuraava on 1.',
    'Uusi tiedosto: Tiedostot, + Uusi, nimi, Enter (3 + nimi).',
    'Jatkuvasti näkyvä: vain Tiedostot-painike.',
  ],
  [
    'Tiedoston vaihto avatuista: välilehti (1) tai haku (1) ja ensimmäinen rivi.',
    'Toinen tiedosto: haku, nimen alku, Enter (1 + kirjoitus); ilman kirjoitusta lista (2).',
    'Uusi tiedosto: haku, nimi, Luo-rivi (2 + nimi).',
    'Jatkuvasti näkyvä: hakukenttä, jossa on nykyisen tiedoston polku. Kansioita ei näe ilman Selaa-riviä.',
  ],
  [
    'Tiedoston vaihto avatuista: välilehti (1).',
    'Toinen tiedosto samassa kansiossa: polun kansio, tiedosto (2); toisesta kansiosta 3.',
    'Uusi tiedosto: polun kansio, Uusi tiedosto tähän, nimi (3 + nimi).',
    'Jatkuvasti näkyvä: missä tiedosto on (koko polku).',
  ],
  [
    'Tiedoston vaihto avatuista: välilehti (1).',
    'Toinen tiedosto: Tiedostot, tiedosto (2); arkki sulkeutuu itse.',
    'Uusi tiedosto: Tiedostot, + Uusi, nimi, Enter (3 + nimi).',
    'Jatkuvasti näkyvä: vain Tiedostot-painike; koodi saa koko leveyden.',
  ],
];
export const RECOMMEND =
  'Suositus: 3 · Polku. Tavallisin tilanne, tiedosto keskustelun linkistä, ei tarvitse mitään tiedostonvalitsinta, ja polku kertoo silloinkin missä ollaan. Läheiset tiedostot ja uusi tiedosto ovat yhden–kahden napautuksen päässä ilman, että editorilta viedään leveyttä tai peitetään sitä. Pikahaku (2) on hyvä lisä myöhemmin, jos työtilassa on satoja tiedostoja; sivupuu (1) maksaa leveyttä juuri siinä, missä editori on jo ahdas, ja arkki (4) on puhelimella sama kuin 1.';

export const VIEW_TITLE = 'Jäsenmaksut 2026';

export const CONVO_TEXT = {
  me1: 'Tee jäsenrekisterin tuonti valmiiksi ja näytä minulle yhteenveto jäsenmaksuista.',
  agent1:
    'Tuonti on valmis. Kirjoitin lukijan tiedostoon `src/jasenet.ts` ja viitenumeron tarkistuksen tiedostoon `src/maksut.ts`. Jäsenmaksuista tein yhteenvedon, jonka voit avata alta.',
  me2: 'Mikä rivi hylkää tyhjän sähköpostin?',
  agent2:
    'Se on `src/jasenet.ts:5`. Viitenumeron tarkistus on `src/maksut.ts:4`; sen testit ovat tiedostossa `src/maksut.test.ts`.',
};

/** path -> lines. Folders are implied by the paths. */
export const FILES0: Record<string, string[]> = {
  'package.json': ['{', '  "name": "yhdistys",', '  "scripts": { "test": "vitest run" }', '}'],
  'README.md': ['# Yhdistyksen jäsenrekisteri', '', 'Tuo jäsenet CSV:stä ja laske viitenumerot.'],
  'data/avoimet.csv': ['numero,nimi,summa', '1007,Mika Aalto,30', '1019,Sari Heino,30'],
  'data/jasenet-2025.csv': ['numero,nimi,sahkoposti', '7,Aino Laine,aino@example.test', '8,Eero Salo,eero@example.test'],
  'src/csv.ts': ['export function parseCsv(teksti: string) {', '  const [otsikko, ...rivit] = teksti.trim().split("\\n");', '  const kentat = otsikko.split(",");', '  return rivit.map((r) => Object.fromEntries(r.split(",").map((v, i) => [kentat[i], v])));', '}'],
  'src/jasenet.ts': [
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
  'src/maksut.ts': [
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
  'src/maksut.test.ts': [
    "import { expect, test } from 'vitest';",
    "import { viiteJasenelle } from './maksut';",
    '',
    "test('viitenumero päättyy tarkisteeseen', () => {",
    '  expect(viiteJasenelle({ numero: 7, nimi: "A", sahkoposti: "a@example.test" })).toBe(10074);',
    '});',
  ],
};
/** Opened already when the page starts (the editor's own tab strip). */
export const OPEN0 = ['src/jasenet.ts', 'src/maksut.ts'];
/** Most recently used first, for Pikahaku's empty query. */
export const RECENT0 = ['src/jasenet.ts', 'src/maksut.ts', 'src/maksut.test.ts', 'data/jasenet-2025.csv'];

export const VIEW_ROWS: [string, number, number][] = [
  ['Tammi', 31, 35], ['Helmi', 28, 35], ['Maalis', 22, 35], ['Huhti', 12, 35], ['Touko', 5, 35],
];
