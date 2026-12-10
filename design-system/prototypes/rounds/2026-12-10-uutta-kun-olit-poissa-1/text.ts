// Every name, conversation and message here is synthetic.

export type Dir = 0 | 1 | 2;
export type Amount = 'few' | 'many';

export const OWNER = 'Aino Laine';
export const GUEST = {subject: 'eero', name: 'Eero Salo'};
export const WS = 'yhdistys';
export const CONVO = 'Jäsenrekisterin siirto';
export const LEFT_AT = '13.12';

export const NAMES = ['1 · Erottimeen', '2 · Uusimpaan', '3 · Lukukohta'];
export const LINES = [
  '1 · Erottimeen: keskustelu avautuu erottimesta, ensimmäinen uusi viesti ylimpänä, ja Viimeisimpään-painike kertoo, paljonko on alempana. Erotin pysyy käynnin ajan ja poistuu, kun lähdet; kaikki tällä käynnillä tullut on silloin nähty.',
  '2 · Uusimpaan: keskustelu avautuu uusimpaan kuten nyt, ja erotin odottaa langassa. Yläreunan Uutta-painike vie erottimeen, kunnes se on näkynyt. Avaaminen on näkeminen: erotin poistuu, kun kirjoitat tai lähdet.',
  '3 · Lukukohta: avautuu loppuun, jos uusi mahtuu näkyviin, muuten erottimeen. Viesti on nähty, kun sen loppu on vierinyt näkyviin; lukemattomilla on reunaviiva, erotin laskee jäljellä olevat ja Seuraava lukematon vie eteenpäin. Kesken jäänyt jatkuu ensi kerralla siitä.',
];
export const RECOMMEND =
  'Suositus: 3 · Lukukohta, kevyempänä: avautuminen ja nähty-sääntö sellaisinaan, reunaviiva vain erottimen alla olevilta lukemattomilta. Lyhyt uutinen ei liikuta mitään (avautuu loppuun), pitkä ei hukkaa alkuaan, ja kesken jäänyt lukeminen jatkuu oikeasta kohdasta. Hinta: selain seuraa vieritystä viestikohtaisesti.';
export const AXIS =
  'Akseli: mihin keskustelu avautuu, kun palaat sinne, ja milloin uusi lasketaan nähdyksi. Erotin ”Uutta, kun olit poissa” on sama kaikissa; se on kaikissa keskusteluissa, myös tavallisissa.';

export type Item =
  | {k: 'me'; id: string; time: string; text: string}
  | {k: 'agent'; id: string; time: string; text: string}
  | {k: 'report'; id: string; time: string; worker: string; workerId: string; text: string}
  | {k: 'guest'; id: string; time: string; text: string};

// What the person saw before leaving at 13.12.
export const BEFORE: Item[] = [
  {k: 'me', id: 'b1', time: '12.48', text: 'Siirretään jäsenrekisteri taulukosta uuteen lomakkeeseen. Vanha taulukko on `jasenet-2025.csv`, ja jäsenmaksut ovat erillisessä välilehdessä.'},
  {k: 'agent', id: 'b2', time: '12.49', text: 'Katsoin taulukon. Siinä on **214 jäsentä** ja 11 saraketta, joista kolme on lähes tyhjiä (*Fax*, *Toinen osoite*, *Huom 2*).\n\nEhdotan kolmea vaihetta:\n\n1. lomakkeen kentät nykyisistä sarakkeista,\n2. tietojen siivous (kaksoiskappaleet, puhelinnumeroiden muoto),\n3. jäsenmaksujen yhdistäminen jäseniin.\n\nAloitanko?'},
  {k: 'me', id: 'b3', time: '13.02', text: 'Aloita. Tee kentät ja siivous rinnakkain, jos se nopeuttaa.'},
  {k: 'agent', id: 'b4', time: '13.03', text: 'Teen niin. Käynnistin kaksi työntekijää:\n\n- **Lomakkeen kentät**: kenttäluettelo ja pakolliset tiedot\n- **Tietojen siivous**: kaksoiskappaleet ja numeroiden muoto\n\nYhdistän jäsenmaksut, kun siivous on valmis. Kerron, kun raportit tulevat.'},
  {k: 'me', id: 'b5', time: '13.11', text: 'Hyvä. Käyn syömässä, palaan noin tunnin päästä.'},
  {k: 'agent', id: 'b6', time: '13.12', text: 'Selvä. Työntekijät jatkavat sillä aikaa.'},
];

const REPORT_FIELDS = '**Lomakkeen kentät valmis.**\n\nLomakkeessa on 9 kenttää; *Fax* ja *Toinen osoite* jäivät pois, koska niissä oli yhteensä neljä arvoa.\n\n| Kenttä | Pakollinen | Huomio |\n| --- | --- | --- |\n| Nimi | kyllä | |\n| Sähköposti | kyllä | 6 jäseneltä puuttuu |\n| Puhelin | ei | muoto +358 |\n| Jäsenlaji | kyllä | varsinainen, kannatus, nuoriso |\n| Liittymisvuosi | kyllä | |\n\nLuonnos: `lomake/kentat.md`.';
const REPORT_CLEAN = '**Tietojen siivous valmis.**\n\n- 7 kaksoiskappaletta yhdistetty (sama sähköposti tai sama nimi ja osoite)\n- 188 puhelinnumeroa muutettu muotoon +358\n- 3 riviä jäi epäselviksi: kaksi samannimistä eri osoitteessa ja yksi ilman yhteystietoja\n\nSiivottu tiedosto: `jasenet-siivottu.csv` (207 jäsentä).';
const REPORT_FEES = '**Jäsenmaksut yhdistetty.**\n\n198 jäsenen maksu löytyi viitenumerolla. 9 maksua jäi ilman jäsentä; ne ovat tiedostossa `maksut-avoimet.csv` nimen ja summan kanssa.';

// What arrived while away: the short case first, the long one adds to it.
export const FEW: Item[] = [
  {k: 'report', id: 'n1', time: '13.31', worker: 'Lomakkeen kentät', workerId: 'w-kentat', text: REPORT_FIELDS},
  {k: 'agent', id: 'n2', time: '13.32', text: 'Kentät näyttävät hyviltä. Odotan vielä siivousta ennen jäsenmaksuja.'},
];

export const MANY: Item[] = [
  {k: 'report', id: 'n1', time: '13.31', worker: 'Lomakkeen kentät', workerId: 'w-kentat', text: REPORT_FIELDS},
  {k: 'agent', id: 'n2', time: '13.32', text: 'Kentät näyttävät hyviltä. Kuusi jäsentä ilman sähköpostia on ongelma, koska lomake vaatii sen. Kaksi vaihtoehtoa:\n\n1. sähköposti ei pakolliseksi, ja yhteys näille kuudelle puhelimella,\n2. sähköposti pakolliseksi, ja nämä kuusi täydennetään ennen siirtoa.\n\nJätän päätöksen sinulle ja jatkan muuta.'},
  {k: 'guest', id: 'g1', time: '13.36', text: 'Tiedän ainakin kolmen noista kuuden osoitteen, lisään ne illalla.'},
  {k: 'agent', id: 'n3', time: '13.36', text: 'Kiitos, Eero. Merkitsen ne kolme odottamaan sinun täydennystäsi.'},
  {k: 'report', id: 'n4', time: '13.44', worker: 'Tietojen siivous', workerId: 'w-siivous', text: REPORT_CLEAN},
  {k: 'agent', id: 'n5', time: '13.45', text: 'Kävin siivouksen läpi. Kolme epäselvää riviä:\n\n- **Matti Virtanen**, Kotikatu 4 ja Rantatie 12: todennäköisesti kaksi eri ihmistä, koska liittymisvuodet ovat 1998 ja 2019.\n- **Liisa Koski**, ei puhelinta eikä sähköpostia, liittynyt 2003. Viimeinen maksu 2016.\n\nEhdotan, että Virtaset pidetään erillisinä ja Liisa Koski merkitään *epäaktiiviseksi*. Aloitan nyt jäsenmaksujen yhdistämisen siivottuun tiedostoon.'},
  {k: 'agent', id: 'n6', time: '13.52', text: 'Jäsenmaksuista: välilehdellä on 2025 maksut viitenumeroineen. Viitenumero on muotoa `1000 + jäsennumero + tarkiste`, joten yhdistän ensin sillä ja vasta sitten nimellä.\n\n```text\nviite 10423  → jäsen 42   Pekka Aho     35 €\nviite 11078  → jäsen 107  Sanna Ilves   35 €\nviite 12141  → ei jäsentä               15 €\n```\n\nEnsimmäinen ajo löysi 198 osumaa 207:stä.'},
  {k: 'guest', id: 'g2', time: '13.58', text: 'Viite 12141 on varmaan nuorisojäsen Onni, hän maksoi käteisellä mutta maksoi myös tilille vahingossa.'},
  {k: 'agent', id: 'n7', time: '13.58', text: 'Hyvä tieto. Merkitsen viitteen 12141 Onnille ja kirjaan käteismaksun kaksoismaksuksi, joka palautetaan. Kerron sen yhteenvedossa.'},
  {k: 'report', id: 'n8', time: '14.04', worker: 'Jäsenmaksut', workerId: 'w-maksut', text: REPORT_FEES},
  {k: 'agent', id: 'n9', time: '14.06', text: '## Yhteenveto\n\nSiirto on valmis tarkistettavaksi:\n\n- **207 jäsentä** siivottuna lomakkeen 9 kenttään\n- **198 jäsenmaksua** yhdistetty, 9 avointa (`maksut-avoimet.csv`), joista yksi on Onnin kaksoismaksu\n- **6 jäsentä ilman sähköpostia**: Eero täydentää kolme, kolme odottaa sinua\n\nKaksi päätöstä odottaa sinua:\n\n1. onko sähköposti pakollinen,\n2. merkitäänkö Liisa Koski epäaktiiviseksi.\n\nKun ne on päätetty, voin tuoda tiedot lomakkeeseen.'},
];

/** The one report that arrives in "Poistu ja palaa". */
export const LATER: Item = {k: 'report', id: 'n10', time: '14.41', worker: 'Lomakkeen tuonti', workerId: 'w-tuonti', text: '**Koetuonti tehty.**\n\nToin 20 ensimmäistä jäsentä testilomakkeeseen. Kaikki kentät menivät oikein; yksi pitkä osoite katkesi 60 merkkiin, joten nostin rajan 120:een.\n\nLoput 187 voi tuoda samalla tavalla, kun sähköpostista ja Liisa Koskesta on päätetty. Tuonti vie noin kaksi minuuttia, eikä se lähetä jäsenille mitään.'};

export const SINCE = 'Uutta, kun olit poissa';
export const countWord = (n: number) => (n === 1 ? '1 viesti' : `${n} viestiä`);
