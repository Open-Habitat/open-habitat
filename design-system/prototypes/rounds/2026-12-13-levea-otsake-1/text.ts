// Fixtures and words for the wide-header round. Everything is invented.

/** The picker's labels are short enough for a phone; the full names lead each line. */
export const DIRECTIONS = ['1 Rivi', '2 Toiminnot', '3 Sanat'];
export const FULL = ['1 · Yksi rivi', '2 · Toiminnot esiin', '3 · Lukema sanoin'];

/** What each direction decides, one line at the top of the page. */
export const DECIDES = [
  'Päättää: kun sarake on vähintään 880 px, yläpalkki on yksi rivi: otsikko vasemmalla, lukemat (työtila, Git, konteksti, malli) ja paneelipainikkeet oikealla. Alle 880 px se on Lukema sellaisenaan. Leveä tila käytetään korkeuteen: keskustelu saa 26 px lisää (59 px, Lukema 85 px).',
  'Päättää: Lukeman kaksi riviä pysyvät kaikilla leveyksillä, mutta lukemarivin tyhjä oikea pää saa toiminnot, jotka ansaitsevat paikkansa: Selitä, Tiedot ja Arkistoi. Vähintään 760 px sarakkeessa sanoin, 520–759 px pelkkinä kuvakkeina, alle 520 px ⋯-valikossa kuten nyt.',
  'Päättää: Lukeman kaksi riviä pysyvät, ja vähintään 760 px sarakkeessa lukemarivi kertoo sanoin sen, minkä kapea näyttää merkkeinä: haaran nimi ja tila myös puhtaana, mallin ajattelutaso ja oikeassa päässä agentin tila ("Odottaa sinua", "Työskentelee · 1 min 12 s"). Toiminnot pysyvät ⋯-valikossa.',
];

/** The same three, from the person's side: what is one tap away. */
export const ONE_TAP = [
  'Yhdellä napautuksella sama kuin Lukemassa: työtila, Git, konteksti, malli, Opas, Rinnakkain, Paneeli. Valikossa: Selitä, Tiedot, nimeä, uusi otsikko, tilannekatsaus, arkistoi. Ero on vain korkeudessa.',
  'Yhdellä napautuksella Lukeman lisäksi Selitä, Tiedot ja Arkistoi (tai Sulje). Valikossa jäljellä: nimeä, uusi otsikko, tilannekatsaus. Kapeassa sarakkeessa ja puhelimessa kaikki kuten Lukemassa.',
  'Yhdellä napautuksella sama kuin Lukemassa; yhdellä silmäyksellä enemmän: haara, muutokset ja julkaisemattomat sanoin, ajattelutaso ja agentin tila ilman kohdistusta pisteeseen. Valikko kuten Lukemassa.',
];

export const RECOMMEND =
  'Suositus: 2 · Toiminnot esiin. Se vastaa suoraan siihen, mikä 920 px:n sarakkeessa tuntui väärältä (tilaa on, mutta Tiedot ja Selitä ovat ⋯:n takana), ei muuta Lukeman rakennetta millään leveydellä ja palauttaa lokakuun periaatteen: kun tilaa on, toimintoja ei piiloteta. Yläpalkki on joka leveydellä sama kahden rivin muoto, joten testit, selitykset ja silmä pysyvät yksinä. Hinta: yläpalkki on edelleen 85 px korkea myös 1600 px:ssä. 1 · Yksi rivi säästää sen korkeuden, mutta tuo takaisin kaksi erinäköistä yläpalkkia, ja kun sarake ylittää 880 px (esimerkiksi sivupalkin sulku 1000 px:n ikkunassa), muoto vaihtuu kesken työn. Pitkä otsikko saa sillä 930 px:n sarakkeessa 289 px, Lukemassa 636 px. 3 · Lukema sanoin on hyvä lisä 2:een (haara puhtaanakin), ei korvaaja.';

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
  title: 'Keskustelun yläpalkki leveässä sarakkeessa · kierros 1',
  theme: 'Teema',
  themes: {light: 'Päivä', dark: 'Yö'},
  show: 'Näytä',
  proposal: 'Ehdotus',
  now: 'Nykyinen (Lukema)',
  scenes: {
    '1600': '1600 · sivupalkki kiinni (sarake ~1540 px)',
    '1600r': '1600 · sivupalkki auki (sarake ~1250 px)',
    '1280': '1280 · sivupalkki kiinni (sarake ~1220 px)',
    '1280r': '1280 · sivupalkki auki (sarake ~930 px, kuten tallenteessa)',
    '1000r': '1000 · sivupalkki auki (sarake ~700 px, välimuoto)',
    '1280p': '1280 · paneeli auki (sarake 360 px → kapea)',
    '390': '390 · puhelin',
  },
  menuRename: 'Nimeä uudelleen',
  menuRetitle: 'Anna uusi otsikko',
  menuRecap: 'Tee tilannekatsaus nyt',
  menuArchive: 'Arkistoi',
  menuDetails: 'Tiedot',
  menuExplain: 'Selitä tämä näkymä',
  openMenu: 'Keskustelun toiminnot',
  guide: 'Opas',
  guideOn: 'Piilota opas',
  editor: 'Avaa editori rinnalle',
  terminal: 'Näytä pääte',
  explain: 'Selitä',
  explainLong: 'Selitä tämä näkymä',
  details: 'Tiedot',
  archive: 'Arkistoi',
  archiveLong: 'Arkistoi keskustelu',
  idle: 'Odottaa sinua',
  working: 'Työskentelee',
  workingDetail: 'Ajattelee · 1 min 12 s',
  gitClean: 'ajan tasalla',
  gitChanges: (n: number) => `${n} muutosta`,
  gitAhead: (n: number) => `${n} julkaisematta`,
};
