// Fixtures and words for the header action placement round. Everything is invented.

/** Where an action lives at a column of 520 px or more. */
export type Place = 'title' | 'row' | 'menu';
export type ActionId = 'guide' | 'editor' | 'term' | 'explain' | 'details' | 'rename' | 'retitle' | 'recap' | 'archive';

/** Every action the header has, in the order the tables list them. */
export const ACTIONS: {id: ActionId; name: string; note?: string}[] = [
  {id: 'guide', name: 'Opas', note: 'vain kun keskustelulla on opas'},
  {id: 'editor', name: 'Rinnakkain (editori)'},
  {id: 'term', name: 'Paneeli (pääte)'},
  {id: 'explain', name: 'Selitä'},
  {id: 'details', name: 'Tiedot'},
  {id: 'rename', name: 'Nimeä uudelleen', note: 'myös otsikon painallus'},
  {id: 'retitle', name: 'Luo uusi otsikko'},
  {id: 'recap', name: 'Tilannekatsaus'},
  {id: 'archive', name: 'Arkistoi / Sulje', note: 'tyhjässä keskustelussa Sulje'},
];

/** The picker's labels are short enough for a phone; the full names lead each line. */
export const DIRECTIONS = ['1 Tiheys', '2 Katso/tee', '3 Vähin'];
export const FULL = ['1 · Käyttötiheyden mukaan', '2 · Katsottava otsikon viereen, teko sanaksi', '3 · Vähin'];

/** The allocations: what is where from a 520 px column. */
export const ALLOC: Record<ActionId, Place>[] = [
  {guide: 'title', editor: 'title', term: 'title', details: 'title', recap: 'row', archive: 'row', explain: 'menu', rename: 'menu', retitle: 'menu'},
  {guide: 'title', editor: 'title', term: 'title', details: 'title', explain: 'title', recap: 'row', retitle: 'row', archive: 'row', rename: 'menu'},
  {guide: 'title', editor: 'title', term: 'title', details: 'row', archive: 'row', explain: 'menu', rename: 'menu', retitle: 'menu', recap: 'menu'},
];

/** The rule behind each allocation, one sentence, so a future action has a place. */
export const RULE = [
  'Sääntö: mitä painetaan monta kertaa saman keskustelun aikana, on kuvake otsikon vieressä; mitä tehdään kerran keskustelussa, on sana lukemarivillä; harvinainen on ⋯:ssa.',
  'Sääntö: mikä avaa jotain katsottavaa (paneelin, kortin tai tilan) on kuvake otsikon vieressä; mikä tekee keskustelulle jotain on sana lukemarivillä; ⋯:ssa vain se, millä on jo toinen paikka.',
  'Sääntö: otsikon vieressä vain paneelit kuten Lukemassa; lukemarivillä vain keskustelun tiedot ja sen päättäminen; kaikki muu on ⋯:ssa.',
];

/** What the allocation decides beyond the table. */
export const DECIDES = [
  'Tiedot nousee paneelien rinnalle, koska sitä katsotaan kesken työn. Tilannekatsaus ja Arkistoi ovat lukemarivin oikeassa päässä sanoina. Selitä, nimeäminen ja uusi otsikko ovat ⋯:ssa: opeteltu näkymä ei tarvitse selitystä joka kerta, ja otsikon painallus nimeää jo.',
  'Otsikon vieressä on viisi kuvaketta, kaikki näkymän avaajia: Opas, Rinnakkain, Paneeli, Tiedot ja Selitä. Lukemarivin oikeassa päässä on kolme tekoa sanoina: Tilannekatsaus, Uusi otsikko ja Arkistoi. ⋯:ssa on leveässä sarakkeessa vain Nimeä uudelleen, koska otsikon painallus tekee saman.',
  'Lukema pysyy ennallaan otsikkorivillä. Lukemarivin oikeassa päässä on vain kaksi sanaa, Tiedot ja Arkistoi. ⋯ pitää neljä harvinaisempaa: Selitä, nimeäminen, uusi otsikko ja tilannekatsaus.',
];

/** The widths, the same in every allocation. */
export const WIDTHS =
  'Kaikissa: sarake ≥ 760 px: lukemarivin toiminnot sanoina; 520–759 px: samat pelkkinä kuvakkeina (nimi vihjeenä); < 520 px ja puhelin: Lukema sellaisenaan, kaikki ⋯:ssa. Kuvakkeet otsikon vieressä 520 px:stä. Haaran nimi näkyy Git-sirussa ≥ 760 px myös puhtaana. Vuoron aikana Arkistoi on näkyvissä mutta pois käytöstä (syy vihjeenä).';

export const RECOMMEND =
  'Suositus: 2 · Katsottava otsikon viereen, teko sanaksi. Sen sääntö kertoo jokaiselle tulevalle toiminnolle paikan katsomatta käyttötilastoja: uusi paneeli tai kortti on kuvake, uusi teko on sana. Kaikki tämän kierroksen toiminnot ovat yhden painalluksen päässä 520 px:stä alkaen, ja ⋯ jää leveässä sarakkeessa vain nimeämiselle, jolla on jo otsikon painallus. Hinta: otsikkorivillä on viisi kuvaketta, joten 564 px:n sarakkeessa pitkä otsikko saa vähemmän tilaa kuin Lukemassa (luvut issuessa). 1 · Tiheys on hyvä, jos Selitä halutaan pois näkyvistä, mutta sen sääntö vaatii arvion jokaisen toiminnon käyttötiheydestä. 3 · Vähin on turvallisin muutos Lukemaan, mutta jättää tilannekatsauksen ⋯:iin, vaikka se on lokakuun päätöksen mukaan aina yläpalkissa.';

export const WORKSPACE = 'asiakaskysely';
export const LONG_TITLE = 'Kevään asiakaskyselyn tulosten yhteenveto, vastaajaryhmien vertailu ja jatkotoimet johdon kokoukseen';
export const SHORT_TITLE = 'Kyselyn yhteenveto';
export const MODEL = 'anthropic/claude-opus-5-5';

export const PANEL_TITLE = 'Kyselyn tulokset';
export const PANEL_FACTS = 'Näkymä · vain sinä';

export const USER_1 = 'Voitko tehdä kyselyn vastauksista yhden sivun yhteenvedon johdolle? Nosta esiin kolme suurinta muutosta viime syksyyn.';
export const AGENT_1 =
  'Tein yhteenvedon. **Kolme suurinta muutosta syksyyn verrattuna:**\n\n1. Tyytyväisyys asiakaspalveluun nousi 71 %:sta 78 %:iin.\n2. Vastausaika sähköpostiin lyheni keskimäärin kahdesta päivästä yhteen.\n3. Hinnoittelun selkeys on edelleen heikoin kohta (54 %).\n\nYhteenveto on näkymässä *Kyselyn tulokset*.';
export const USER_2 = 'Hyvä. Lisää vielä, mitkä vastaajaryhmät antoivat hinnoittelusta heikoimmat arviot.';
export const AGENT_2 = 'Heikoimmat arviot hinnoittelusta antoivat alle vuoden asiakkaana olleet (47 %) ja pienet yritykset (49 %). Lisään ne yhteenvedon loppuun.';

export const GIT_DIRTY = {branch: 'kyselyn-yhteenveto', dirty_count: 3, upstream: 'origin/kyselyn-yhteenveto', ahead: 2, behind: 0};
export const GIT_CLEAN = {branch: 'main', dirty_count: 0, upstream: 'origin/main', ahead: 0, behind: 0};
export const CONTEXT = {phase: 'known' as const, tokens: 44_000, window: 200_000, autoCompaction: true, reserve: 16_000, model: 'Opus 5.5'};

export const RAIL_ROWS = [
  {id: 'k1', ws: WORKSPACE, selected: true},
  {id: 'k2', title: 'Viikkoraportin pohja', ws: 'raportit', selected: false},
  {id: 'k3', title: 'Laskujen täsmäytys', ws: 'talous', selected: false},
];

export const T = {
  title: 'Yläpalkin toimintojen paikat · kierros 2',
  theme: 'Teema',
  themes: {light: 'Päivä', dark: 'Yö'},
  show: 'Näytä',
  proposal: 'Ehdotus',
  now: 'Nykyinen (Lukema)',
  scenes: {
    '1600r': '1600 · sivupalkki auki (sarake ~1250 px, leveä)',
    '1280r': '1280 · sivupalkki auki (sarake ~920 px, leveä)',
    '1000r': '1000 · sivupalkki auki (sarake ~700 px, keskileveä: kuvakkeet)',
    '860r': '860 · sivupalkki auki (sarake ~560 px, keskileveän kapein)',
    '1280p': '1280 · paneeli auki (sarake 360 px → kapea Lukema)',
    '390': '390 · puhelin (Lukema)',
  },
  tableAction: 'Toiminto',
  places: {title: 'kuvake otsikon vieressä', row: 'sana lukemarivillä', menu: '⋯-valikossa'} as Record<Place, string>,
  placeShort: {title: 'Kuvake', row: 'Sana', menu: '⋯'} as Record<Place, string>,
  menuRename: 'Nimeä uudelleen',
  menuRetitle: 'Luo uusi otsikko',
  menuRecap: 'Tee tilannekatsaus nyt',
  menuArchive: 'Arkistoi',
  menuDetails: 'Tiedot',
  menuExplain: 'Selitä tämä näkymä',
  openMenu: 'Keskustelun toiminnot',
  guide: 'Opas',
  guideOn: 'Piilota opas',
  editor: 'Avaa editori rinnalle',
  terminal: 'Näytä pääte',
  words: {explain: 'Selitä', details: 'Tiedot', rename: 'Nimeä', retitle: 'Uusi otsikko', recap: 'Tilannekatsaus', archive: 'Arkistoi'},
  long: {explain: 'Selitä tämä näkymä', details: 'Tiedot', rename: 'Nimeä uudelleen', retitle: 'Luo uusi otsikko', recap: 'Tee tilannekatsaus nyt', archive: 'Arkistoi keskustelu'},
  waitTurn: 'Odota agentin vuoron päättymistä.',
  idle: 'Odottaa sinua',
  working: 'Työskentelee',
  workingDetail: 'Ajattelee · 1 min 12 s',
  gitClean: 'ajan tasalla',
};
