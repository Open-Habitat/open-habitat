// Every name, conversation and message here is synthetic.

export type Dir = 0 | 1 | 2;
export type Away = 'short' | 'long';

export const OWNER = 'Aino Laine';
export const WS = 'yhdistys';
export const CONVO = 'Jäsenrekisterin siirto';
export const LEFT_AT = '13.27';
export const BACK_AT: Record<Away, string> = {short: '13.33', long: '14.25'};

export const NAMES = ['1 · Paikallaan', '2 · Uuteen', '3 · Tauon mukaan'];
export const LINES = [
  '1 · Paikallaan: avautuu täsmälleen siihen kohtaan, jota luit lähtiessäsi. ”Uutta alempana” alhaalla vie erottimeen.',
  '2 · Uuteen: avautuu erottimeen (tai loppuun, jos uusi mahtuu). ”Takaisin kohtaan, jota luit” yläreunassa vie vanhaan kohtaan.',
  '3 · Tauon mukaan: hetken tauon jälkeen kuten 1, pitkän jälkeen kuten 2; vanha kohta on merkitty lankaan ja erottimessa on linkki sinne.',
];
export const RECOMMEND =
  'Suositus: 3 · Tauon mukaan, raja 15 minuuttia. Hetken vilkaisu muualle ei siirrä lukijaa, mutta tunnin päästä tärkein on se, mitä tuli, ja vanha kohta löytyy yhdellä painalluksella.';
export const AXIS =
  'Akseli: Aino oli vierittänyt ylös lukemaan vanhaa, kun lähti, ja sillä välin tuli uutta. Mihin keskustelu avautuu, mistä hän tietää uudesta alempana ja mitä erottimelle tapahtuu? Muuten kaikki on kierroksen 1 Lukukohta.';

export type Item =
  | {k: 'me'; id: string; time: string; text: string}
  | {k: 'agent'; id: string; time: string; text: string}
  | {k: 'report'; id: string; time: string; worker: string; workerId: string; text: string};

// The conversation before Aino left at 13.27. At 13.20 she scrolled up to
// b4 (the column table) to check which columns were nearly empty, and left
// the tab with it on screen.
export const BEFORE: Item[] = [
  {k: 'me', id: 'b1', time: '12.48', text: 'Siirretään jäsenrekisteri taulukosta uuteen lomakkeeseen. Vanha taulukko on `jasenet-2025.csv`, ja jäsenmaksut ovat erillisessä välilehdessä.'},
  {k: 'agent', id: 'b2', time: '12.49', text: 'Katsoin taulukon. Siinä on **214 jäsentä** ja 11 saraketta, joista kolme on lähes tyhjiä.\n\nEhdotan kolmea vaihetta:\n\n1. lomakkeen kentät nykyisistä sarakkeista,\n2. tietojen siivous (kaksoiskappaleet, puhelinnumeroiden muoto),\n3. jäsenmaksujen yhdistäminen jäseniin.\n\nAloitanko?'},
  {k: 'me', id: 'b3', time: '12.55', text: 'Näytä ensin sarakkeet, niin näen mitä on mukana.'},
  {k: 'agent', id: 'b4', time: '12.56', text: 'Sarakkeet ja täyttöaste:\n\n| Sarake | Täytetty | Huomio |\n| --- | --- | --- |\n| Nimi | 214 | |\n| Sähköposti | 208 | 6 puuttuu |\n| Puhelin | 201 | sekalaisia muotoja |\n| Katuosoite | 212 | |\n| Postinumero | 212 | |\n| Toinen osoite | 3 | lähes tyhjä |\n| Fax | 1 | lähes tyhjä |\n| Jäsenlaji | 214 | 3 arvoa |\n| Liittymisvuosi | 209 | |\n| Huom | 87 | vapaata tekstiä |\n| Huom 2 | 4 | lähes tyhjä |\n\n*Huom*-sarakkeessa on paljon tietoa, joka kuuluisi muualle: maksutapoja, perhesuhteita ja vanhoja osoitteita. Ehdotan, että käyn sen läpi siivouksen yhteydessä.'},
  {k: 'me', id: 'b5', time: '13.02', text: 'Aloita. Tee kentät ja siivous rinnakkain, jos se nopeuttaa.'},
  {k: 'agent', id: 'b6', time: '13.03', text: 'Teen niin. Käynnistin kaksi työntekijää:\n\n- **Lomakkeen kentät**: kenttäluettelo ja pakolliset tiedot\n- **Tietojen siivous**: kaksoiskappaleet, numeroiden muoto ja *Huom*-sarake\n\nYhdistän jäsenmaksut, kun siivous on valmis. Kerron, kun raportit tulevat.'},
  {k: 'me', id: 'b7', time: '13.11', text: 'Hyvä. Käyn kohta syömässä.'},
  {k: 'agent', id: 'b8', time: '13.12', text: 'Selvä. Työntekijät jatkavat sillä aikaa.'},
];
/** Where Aino was reading when she left: this message, this far into it. */
export const SPOT = {id: 'b4', offset: 90, time: '12.56'};

const REPORT_FIELDS = '**Lomakkeen kentät valmis.**\n\nLomakkeessa on 9 kenttää; *Fax* ja *Toinen osoite* jäivät pois, koska niissä oli yhteensä neljä arvoa.\n\n| Kenttä | Pakollinen | Huomio |\n| --- | --- | --- |\n| Nimi | kyllä | |\n| Sähköposti | kyllä | 6 jäseneltä puuttuu |\n| Puhelin | ei | muoto +358 |\n| Jäsenlaji | kyllä | varsinainen, kannatus, nuoriso |\n| Liittymisvuosi | kyllä | |\n\nLuonnos: `lomake/kentat.md`.';
const REPORT_CLEAN = '**Tietojen siivous valmis.**\n\n- 7 kaksoiskappaletta yhdistetty (sama sähköposti tai sama nimi ja osoite)\n- 188 puhelinnumeroa muutettu muotoon +358\n- *Huom*-sarakkeesta 41 maksutapaa ja 12 vanhaa osoitetta omiin kenttiinsä\n- 3 riviä jäi epäselviksi: kaksi samannimistä eri osoitteessa ja yksi ilman yhteystietoja\n\nSiivottu tiedosto: `jasenet-siivottu.csv` (207 jäsentä).';
const REPORT_FEES = '**Jäsenmaksut yhdistetty.**\n\n198 jäsenen maksu löytyi viitenumerolla. 9 maksua jäi ilman jäsentä; ne ovat tiedostossa `maksut-avoimet.csv` nimen ja summan kanssa.';

/** A glance away, 13.27–13.33: the first report and the agent's note. */
export const SHORT: Item[] = [
  {k: 'report', id: 'n1', time: '13.31', worker: 'Lomakkeen kentät', workerId: 'w-kentat', text: REPORT_FIELDS},
  {k: 'agent', id: 'n2', time: '13.32', text: 'Kentät näyttävät hyviltä. Odotan vielä siivousta ennen jäsenmaksuja.'},
];

/** Lunch, 13.27–14.25: everything. */
export const LONG: Item[] = [
  {k: 'report', id: 'n1', time: '13.31', worker: 'Lomakkeen kentät', workerId: 'w-kentat', text: REPORT_FIELDS},
  {k: 'agent', id: 'n2', time: '13.32', text: 'Kentät näyttävät hyviltä. Kuusi jäsentä ilman sähköpostia on ongelma, koska lomake vaatii sen. Kaksi vaihtoehtoa:\n\n1. sähköposti ei pakolliseksi, ja yhteys näille kuudelle puhelimella,\n2. sähköposti pakolliseksi, ja nämä kuusi täydennetään ennen siirtoa.\n\nJätän päätöksen sinulle ja jatkan muuta.'},
  {k: 'report', id: 'n4', time: '13.44', worker: 'Tietojen siivous', workerId: 'w-siivous', text: REPORT_CLEAN},
  {k: 'agent', id: 'n5', time: '13.45', text: 'Kävin siivouksen läpi. Kolme epäselvää riviä:\n\n- **Matti Virtanen**, Kotikatu 4 ja Rantatie 12: todennäköisesti kaksi eri ihmistä, koska liittymisvuodet ovat 1998 ja 2019.\n- **Liisa Koski**, ei puhelinta eikä sähköpostia, liittynyt 2003. Viimeinen maksu 2016.\n\nEhdotan, että Virtaset pidetään erillisinä ja Liisa Koski merkitään *epäaktiiviseksi*. Aloitan nyt jäsenmaksujen yhdistämisen siivottuun tiedostoon.'},
  {k: 'agent', id: 'n6', time: '13.52', text: 'Jäsenmaksuista: välilehdellä on 2025 maksut viitenumeroineen. Viitenumero on muotoa `1000 + jäsennumero + tarkiste`, joten yhdistän ensin sillä ja vasta sitten nimellä.\n\n```text\nviite 10423  → jäsen 42   Pekka Aho     35 €\nviite 11078  → jäsen 107  Sanna Ilves   35 €\nviite 12141  → ei jäsentä               15 €\n```\n\nEnsimmäinen ajo löysi 198 osumaa 207:stä.'},
  {k: 'report', id: 'n8', time: '14.04', worker: 'Jäsenmaksut', workerId: 'w-maksut', text: REPORT_FEES},
  {k: 'agent', id: 'n9', time: '14.06', text: '## Yhteenveto\n\nSiirto on valmis tarkistettavaksi:\n\n- **207 jäsentä** siivottuna lomakkeen 9 kenttään\n- **198 jäsenmaksua** yhdistetty, 9 avointa (`maksut-avoimet.csv`)\n- **6 jäsentä ilman sähköpostia**\n\nKaksi päätöstä odottaa sinua:\n\n1. onko sähköposti pakollinen,\n2. merkitäänkö Liisa Koski epäaktiiviseksi.\n\nKun ne on päätetty, voin tuoda tiedot lomakkeeseen.'},
];

/** The one report that arrives in "Poistu tästä kohdasta". */
export const LATER: Item = {k: 'report', id: 'n10', time: '14.41', worker: 'Lomakkeen tuonti', workerId: 'w-tuonti', text: '**Koetuonti tehty.**\n\nToin 20 ensimmäistä jäsentä testilomakkeeseen. Kaikki kentät menivät oikein; yksi pitkä osoite katkesi 60 merkkiin, joten nostin rajan 120:een.\n\nLoput 187 voi tuoda samalla tavalla, kun sähköpostista ja Liisa Koskesta on päätetty.'};

export const SINCE = 'Uutta, kun olit poissa';
export const countWord = (n: number) => (n === 1 ? '1 viesti' : `${n} viestiä`);
