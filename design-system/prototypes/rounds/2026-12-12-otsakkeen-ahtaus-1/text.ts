// Fixtures and words for the header round. Everything is invented.

/** The picker's labels are short enough for a phone; the full names lead each line. */
export const DIRECTIONS = ['1 Rivi', '2 Valikko', '3 Kenttä', '4 Lukema'];
export const FULL = ['1 · Toinen rivi', '2 · Valikko', '3 · Kentän luona', '4 · Lukemarivi'];

/** What each direction decides, one line, shown at the top of the default view. */
export const DECIDES = [
  'Päättää: yläpalkki on aina kaksi riviä. Ylärivi on vain otsikko ja tila; kaikki toiminnot ja lukemat ovat toisella rivillä, jolloin otsikko ei jaa tilaa kenenkään kanssa.',
  'Päättää: yläpalkissa on vain otsikko, tila ja kolme paneelipainiketta; kaikki muu on ⋯-valikossa kiinteän säännön mukaan, ilman mittausta.',
  'Päättää: paneelipainikkeet ja kontekstirengas siirtyvät kirjoituskentän yläpuolelle, työhön, jota ne koskevat; yläpalkki jää keskustelun omaksi.',
  'Päättää: sama yläpalkki kaikilla leveyksillä kuin puhelimessa: otsikko ja sen alla yksi lukemarivi; napit ovat ⋯-valikossa ja paneelipainikkeet otsikon vieressä.',
];

/** The same four, from the person's side: what is still one tap away. */
export const ONE_TAP = [
  'Yhdellä napautuksella: kaikki (Opas, Rinnakkain, Paneeli, Selitä, Git, konteksti, malli, Tiedot). Valikossa vain harvinaiset: nimeä, uusi otsikko, tilannekatsaus, arkistoi. Puhelimessa sama kaksi riviä.',
  'Yhdellä napautuksella: Opas, Rinnakkain ja Paneeli (kapeassa sarakkeessa valikossa); kontekstivaroitus näkyy ⋯-painikkeen pisteenä. Valikossa kaksi napautusta: työtila, Git, konteksti, malli, Selitä, Tiedot, nimeä, tilannekatsaus, arkistoi. Puhelimessa vain valikko.',
  'Yhdellä napautuksella: Git, Selitä, Tiedot (otsikossa) sekä Opas, Rinnakkain, Paneeli ja konteksti (kentän yllä). Valikossa: työtila, nimeä, uusi otsikko, tilannekatsaus, arkistoi. Puhelimessa paneelit ovat kentän yllä, ei valikossa.',
  'Yhdellä napautuksella: jokainen lukemarivin tieto omasta napistaan (työtila, Git, konteksti, malli); leveässä Opas, Rinnakkain ja Paneeli otsikon vieressä. Valikossa: Selitä, Tiedot, nimeä, tilannekatsaus, arkistoi ja kapeassa Opas, Rinnakkain, Paneeli. Puhelimessa sama puhelimen yläpalkki.',
];

export const RECOMMEND =
  'Suositus: 4 · Lukemarivi. Otsikko saa kapeassakin sarakkeessa 240 px ja koko leveyden leveällä; työtila, Git, konteksti ja malli näkyvät silti yhdellä silmäyksellä eikä mikään tieto ole valikon takana. Se on puhelimen jo hyväksytty yläpalkki kaikilla leveyksillä, joten selitykset ja testit ovat yhdet. Hinta: yläpalkki on aina 24 px korkeampi (myös 1600 px:ssä), ja kapeassa sarakkeessa sekä puhelimessa Opas, Rinnakkain ja Paneeli ovat valikon takana kuten puhelimessa nytkin. Jos korkeus on liikaa, 2 · Valikko on halvin: yksi rivi, mutta Git ja malli siirtyvät kahden napautuksen taakse. 3 · Kentän luona jättää otsikon kapeimmaksi ja lisää rivin kenttään, joka on jo ahtain.';

export const WORKSPACE = 'asiakaskysely';
export const TITLE = 'Kevään asiakaskyselyn tulosten yhteenveto ja jatkotoimet johdolle';
export const SHORT_TITLE = 'Kyselyn yhteenveto';
export const MODEL = 'anthropic/claude-opus-5-5';

export const PANEL_TITLE = 'Kyselyn tulokset';
export const PANEL_FACTS = 'Näkymä · vain sinä';

export const USER_1 = 'Voitko tehdä kyselyn vastauksista yhden sivun yhteenvedon johdolle? Nostaa esiin kolme suurinta muutosta viime syksyyn.';
export const AGENT_1 =
  'Tein yhteenvedon. **Kolme suurinta muutosta syksyyn verrattuna:**\n\n1. Tyytyväisyys asiakaspalveluun nousi 71 %:sta 78 %:iin.\n2. Vastausaika sähköpostiin lyheni keskimäärin kahdesta päivästä yhteen.\n3. Hinnoittelun selkeys on edelleen heikoin kohta (54 %).\n\nYhteenveto on näkymässä *Kyselyn tulokset*.';
export const USER_2 = 'Hyvä. Lisää vielä, mitkä vastaajaryhmät antoivat hinnoittelusta heikoimmat arviot.';
export const AGENT_2 = 'Heikoimmat arviot hinnoittelusta antoivat alle vuoden asiakkaana olleet (47 %) ja pienet yritykset (49 %). Lisään ne yhteenvedon loppuun.';

export const GIT = {branch: 'kyselyn-yhteenveto', dirty_count: 3, ahead: 2, behind: 0};
export const CONTEXT = {phase: 'known' as const, tokens: 142_000, window: 200_000, autoCompaction: true, reserve: 16_000, model: 'Opus 5.5'};

export const RAIL_ROWS = [
  {id: 'k1', title: TITLE, ws: WORKSPACE, selected: true},
  {id: 'k2', title: 'Viikkoraportin pohja', ws: 'raportit', selected: false},
  {id: 'k3', title: 'Laskujen täsmäytys', ws: 'talous', selected: false},
];

export const T = {
  title: 'Keskustelun yläpalkki ahtaassa tilassa · kierros 1',
  intro:
    'Yksi keskustelu, neljä leveyttä, sama sisältö. Jokaisessa kuvassa on tuotannon kuori, rail, keskustelu ja kenttä; yläpalkki vaihtuu suunnan mukaan. Valitsin ylhäällä vaihtaa suuntaa, Vertailu-painike näyttää samat tilanteet nykyisellä yläpalkilla.',
  theme: 'Teema',
  themes: {light: 'Päivä', dark: 'Yö'},
  compare: 'Näytä',
  proposal: 'Ehdotus',
  now: 'Nykyinen',
  scenes: {
    '1600': '1600 · tarjouspaneeli auki',
    '1280': '1280 · tarjouspaneeli auki',
    '1000': '1000 · rail auki',
    '390': '390 · puhelin, pitkä otsikko',
  },
  menuRename: 'Nimeä uudelleen',
  menuRetitle: 'Anna uusi otsikko',
  menuRecap: 'Tee tilannekatsaus nyt',
  menuArchive: 'Arkistoi',
  menuDetails: 'Tiedot',
  menuExplain: 'Selitä tämä näkymä',
  menuWorkspace: 'Avaa työtila',
  openMenu: 'Keskustelun toiminnot',
  guide: 'Opas',
  guideOn: 'Piilota opas',
  editor: 'Avaa editori rinnalle',
  terminal: 'Näytä pääte',
  explain: 'Selitä tämä näkymä',
  details: 'Tiedot',
  state: 'Odottaa sinua',
};
