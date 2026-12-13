// Fixtures and words for round 3: header actions by the maintainer's priorities.
// Everything is invented; the sample conversation is an everyday home project
// so that its title cannot be read as a Habitat feature.

/** Where an action lives at a column of 520 px or more. */
export type Place = 'title' | 'row' | 'menu';
export type ActionId = 'guide' | 'editor' | 'term' | 'explain' | 'details' | 'rename' | 'archive';

/** Every action the header has, most important first. Luo uusi otsikko is gone
 * (ADR 0047) and Tilannekatsaus comes by itself into the stream, so neither is here. */
export const ACTIONS: {id: ActionId; name: string; note?: string}[] = [
  {id: 'archive', name: 'Arkistoi / Sulje', note: 'tärkein; tyhjässä keskustelussa Sulje'},
  {id: 'explain', name: 'Selitä', note: 'tärkein'},
  {id: 'details', name: 'Tiedot', note: 'silloin tällöin'},
  {id: 'term', name: 'Paneeli (pääte, bash)', note: 'silloin tällöin, edistynyt'},
  {id: 'guide', name: 'Opas', note: 'vain kun keskustelulla on opas'},
  {id: 'editor', name: 'Rinnakkain (editori)'},
  {id: 'rename', name: 'Nimeä uudelleen', note: 'myös otsikon painallus'},
];

/** The picker's labels are short enough for a phone; the full names lead each line. */
export const DIRECTIONS = ['1 Sanat', '2 Otsikolla', '3 Tiivis'];
export const FULL = ['1 · Tärkeimmät sanoina', '2 · Tärkeimmät otsikon vieressä', '3 · Vain tärkeimmät näkyvissä'];

/** The allocations: what is where from a 520 px column (3: at every desktop width). */
export const ALLOC: Record<ActionId, Place>[] = [
  {archive: 'row', explain: 'row', details: 'title', term: 'title', guide: 'title', editor: 'title', rename: 'menu'},
  {archive: 'title', explain: 'title', details: 'row', term: 'menu', guide: 'title', editor: 'title', rename: 'menu'},
  {archive: 'title', explain: 'title', details: 'menu', term: 'menu', guide: 'title', editor: 'menu', rename: 'menu'},
];

/** One line per direction for the top of every view: what differs. */
export const DIFFERS = [
  'Arkistoi ja Selitä ovat sanoina lukemarivin oikeassa päässä; otsikon vieressä kuvakkeina Tiedot ja Paneeli Oppaan ja Rinnakkaisen rinnalla.',
  'Arkistoi ja Selitä ovat kuvakkeina otsikon vieressä; Tiedot on sana lukemarivillä; Paneeli (bash) on ⋯:ssa edistyneenä.',
  'Vain Arkistoi ja Selitä ovat näkyvissä, kuvakkeina otsikon vieressä, samoin myös kapeassa sarakkeessa; Tiedot, Paneeli ja Rinnakkain ovat ⋯:ssa, lukemarivillä ei ole toimintoja.',
];

/** The rule behind each allocation, one sentence, so a future action has a place. */
export const RULE = [
  'Sääntö: tärkein toiminto on sana (sen tunnistaa lukematta kuvaketta), satunnainen on kuvake otsikon vieressä, ja ⋯:ssa on vain se, millä on jo toinen paikka.',
  'Sääntö: tärkein toiminto on kuvake otsikon vieressä, satunnainen tieto on sana lukemarivillä, ja edistynyt on ⋯:ssa.',
  'Sääntö: näkyvissä on vain tärkein, kuvakkeena otsikon vieressä joka työpöytäleveydellä; kaikki muu on ⋯:ssa.',
];

/** The widths of each direction. */
export const WIDTHS = [
  'Leveydet: sarake ≥ 760 px: Selitä ja Arkistoi sanoina; 520–759 px: pelkkinä kuvakkeina lukemarivillä (nimi vihjeenä); < 520 px ja puhelin: Lukema, kaikki ⋯:ssa.',
  'Leveydet: kuvakkeet otsikon vieressä 520 px:stä; Tiedot sanana ≥ 760 px, kuvakkeena 520–759 px; < 520 px ja puhelin: Lukema, kaikki ⋯:ssa.',
  'Leveydet: sama yläpalkki kaikissa työpöytäsarakkeissa, myös alle 520 px (paneeli auki): Selitä ja Arkistoi otsikon vieressä, Opas ⋯:ssa alle 520 px kuten nyt. Puhelin: Lukema.',
];

export const COMMON =
  'Kaikissa: haaran nimi Git-sirussa ≥ 760 px myös puhtaana; vuoron aikana Arkistoi on paikallaan mutta pois käytöstä, syy vihjeenä. Ei Tilannekatsaus- eikä Luo uusi otsikko -painiketta.';

export const RECOMMEND =
  'Suositus: 1 · Tärkeimmät sanoina. Arkistoi ja Selitä ovat ainoat sanat koko yläpalkissa, joten ne löytää lukemalla ja ne ovat isoimmat kohteet; ne ovat lukemarivillä, joten pitkä otsikko saa saman tilan kuin kierroksen 2 Tiheys-jaossa, ja Arkistoi on erillään paneelien kuvakkeista, joihin se voisi sekoittua. Tiedot ja Paneeli ovat yhden painalluksen päässä kuvakkeina. Hinta: 520–759 px:ssä sanat ovat kuvakkeita, ja kapeassa sarakkeessa kaikki on ⋯:ssa kuten nyt. 2 on hyvä, jos tärkeimpien halutaan olevan aina samassa kohdassa otsikon vieressä; 3, jos yläpalkki halutaan rauhallisimmaksi ja tärkeimmät näkyviin myös paneelin rinnalla.';

export const WORKSPACE = 'kotiremontti';
export const LONG_TITLE = 'Kylpyhuoneen ja saunan remontin kolmen urakkatarjouksen vertailu, aikataulu ja kysymykset urakoitsijoille';
export const SHORT_TITLE = 'Remonttitarjousten vertailu';
export const MODEL = 'anthropic/claude-opus-5-5';

export const PANEL_TITLE = 'Tarjousten vertailu';
export const PANEL_FACTS = 'Näkymä · vain sinä';

export const USER_1 = 'Vertaile näitä kolmea kylpyhuoneremontin tarjousta. Mikä niissä eroaa hinnan lisäksi?';
export const AGENT_1 =
  'Vertasin tarjoukset. **Suurimmat erot hinnan lisäksi:**\n\n1. Vain Laattapojat sisältää vedeneristyksen tarkastuksen ja todistuksen.\n2. Remonttiässän aikataulu on kaksi viikkoa muita pidempi.\n3. Kylpyhuonekeskuksen tarjouksesta puuttuu purkujätteen pois vienti.\n\nVertailu on näkymässä *Tarjousten vertailu*.';
export const USER_2 = 'Kirjoita vielä kysymykset, jotka kannattaa esittää urakoitsijoille ennen päätöstä.';
export const AGENT_2 = 'Lisäsin näkymän loppuun kuusi kysymystä: takuuaika, vedeneristyksen todistus, jätteiden vienti, aloituspäivä, maksuerät ja lisätöiden hinnoittelu.';

export const GIT_DIRTY = {branch: 'tarjousvertailu', dirty_count: 3, upstream: 'origin/tarjousvertailu', ahead: 2, behind: 0};
export const GIT_CLEAN = {branch: 'main', dirty_count: 0, upstream: 'origin/main', ahead: 0, behind: 0};
export const CONTEXT = {phase: 'known' as const, tokens: 44_000, window: 200_000, autoCompaction: true, reserve: 16_000, model: 'Opus 5.5'};

export const RAIL_ROWS = [
  {id: 'k1', ws: WORKSPACE, selected: true},
  {id: 'k2', title: 'Pyöräretken reitti', ws: 'kerho', selected: false},
  {id: 'k3', title: 'Laskujen täsmäytys', ws: 'talous', selected: false},
];

export const T = {
  title: 'Yläpalkin toiminnot tärkeyden mukaan · kierros 3',
  theme: 'Teema',
  themes: {light: 'Päivä', dark: 'Yö'},
  show: 'Näytä',
  proposal: 'Ehdotus',
  now: 'Nykyinen (Lukema)',
  scenes: {
    '1600r': '1600 · sivupalkki auki (sarake ~1250 px, leveä)',
    '1280r': '1280 · sivupalkki auki (sarake ~920 px, leveä)',
    '1000r': '1000 · sivupalkki auki (sarake ~700 px, keskileveä)',
    '860r': '860 · sivupalkki auki (sarake ~560 px, keskileveän kapein)',
    '1280p': '1280 · paneeli auki (sarake 360 px, kapea)',
    '390': '390 · puhelin (Lukema)',
  },
  tableAction: 'Toiminto',
  places: {title: 'kuvake otsikon vieressä', row: 'sana lukemarivillä', menu: '⋯-valikossa'} as Record<Place, string>,
  menu: {explain: 'Selitä tämä näkymä', details: 'Tiedot', rename: 'Nimeä uudelleen', archive: 'Arkistoi', term: 'Pääte', editor: 'Avaa editori rinnalle', guide: 'Opas'} as Record<ActionId, string>,
  openMenu: 'Keskustelun toiminnot',
  guide: 'Opas',
  guideOn: 'Piilota opas',
  editor: 'Avaa editori rinnalle',
  words: {explain: 'Selitä', details: 'Tiedot', archive: 'Arkistoi'} as Partial<Record<ActionId, string>>,
  long: {explain: 'Selitä tämä näkymä', details: 'Tiedot', archive: 'Arkistoi keskustelu'} as Partial<Record<ActionId, string>>,
  waitTurn: 'Odota agentin vuoron päättymistä.',
  idle: 'Odottaa sinua',
  working: 'Työskentelee',
  workingDetail: 'Ajattelee · 1 min 12 s',
  gitClean: 'ajan tasalla',
};
