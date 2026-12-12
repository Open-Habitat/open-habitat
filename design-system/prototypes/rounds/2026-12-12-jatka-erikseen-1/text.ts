// Words and fixtures for the round "continue another way". Everything is
// invented: the person, the workspace, the survey and its numbers.

export const DIRECTIONS = ['1 Viestistä', '2 Palaa tähän', '3 Haarapuu', '4 Versiot'];
export const FULL = ['1 · Viestistä', '2 · Palaa tähän -valinta', '3 · Haarapuu otsikossa', '4 · Versiot railissa'];

/** What each direction decides, one line. */
export const DECIDES = [
  'Oman viestin ⋯-valikkoon tulee Palaa tähän -rivin viereen "Jatka erikseen…", joka avaa uuden keskustelun viestisi tekstillä muokattavana; yläpalkin ⋯ tarjoaa "Kopioi keskustelu". Suhde näkyy uuden keskustelun lukemarivillä ja alkuperäisen viestin alla.',
  'Palaa tähän -arkki kysyy ensin, palataanko tässä keskustelussa vai jatketaanko uutena; uutena arkki näyttää muokattavan viestin ja sanoo, mitä tiedostoille tapahtuu. Suhde on historiarivi, samaa kieltä kuin "Aiempi jatko".',
  'Viestin kuplaan tulee oma painike "Kokeile toisin", ja viesti muokataan paikallaan. Otsikon vieressä on haaramerkki, joka avaa pienen puun: alkuperäinen, haarat ja kopiot, joista kukin avautuu omana keskustelunaan.',
  'Yksi toiminto "Uusi versio…" (yläpalkin ja railirivin ⋯) kysyy kohdan listasta: viimeisin vastaus on kopio, aiempi viesti jatko. Versiot ovat railissa alkuperäisen alla sisennettyinä, ja otsikossa on versiovalitsin.',
];

export const RECOMMEND =
  'Suositus: 1 · Viestistä, ja siihen 3:n haaramerkki vasta, kun haaroja on useita. Toiminto on siellä, missä ajatus "olisin pyytänyt toisin" syntyy, eli omassa viestissä Palaa tähän -rivin vieressä, ja ero näkyy verbeistä (palaa / jatka erikseen). Se ei muuta Palaa tähän -arkkia, joka jo tekee monimutkaisen tiedostopäätöksen, eikä railin rakennetta. Hinta: suhde näkyy vain yhdellä rivillä, ja monta haaraa saman viestin kohdalla jää listaksi viestin alle.';

export const WORKSPACE = 'kevatkysely';
export const MODEL = 'anthropic/claude-opus-5-5';
export const MODEL_2 = 'anthropic/claude-sonnet-5-5';
export const GIT = {branch: 'main', dirty_count: 2, ahead: 0, behind: 0};
export const CONTEXT = {phase: 'known' as const, tokens: 31_400, window: 200_000, autoCompaction: true, reserve: 16_000, model: 'Opus 5.5'};

export const ORIG_TITLE = 'Kyselyn tiivistelmä johdolle';
export const BRANCH_TITLE = 'Tiivistelmä yhdelle dialle';
export const COPY_TITLE = 'Kyselyn tiivistelmä johdolle (kopio)';
export const DRAFT_TITLE = 'Uusi keskustelu';

export const U1 = 'Lue `kysely/vastaukset.csv` ja kirjoita johdolle tiivistelmä tiedostoon `raportti.md`.';
export const A1 =
  'Kirjoitin `raportti.md`:n. Vastauksia on 412, ja ne jakautuvat neljään teemaan:\n\n1. Asiakaspalvelu (78 % tyytyväisiä)\n2. Vastausaika (72 %)\n3. Tuotteet (69 %)\n4. Hinnoittelun selkeys (54 %), heikoin kohta';
export const U2 = 'Tee raportista pidempi ja lisää jokaiseen teemaan kolme suoraa lainausta vastaajilta.';
export const A2 = 'Laajensin raportin kolmeen sivuun ja lisäsin 12 lainausta, kolme kuhunkin teemaan. `raportti.md` on nyt noin 1 400 sanaa.';
export const U2B = 'Tiivistä raportti yhdelle dialle ja lisää pylväskaavio teemoista.';
export const A2B =
  'Tein yhden dian version: `raportti.md` on nyt viisi riviä ja kaavio on tiedostossa `teemat.svg`.\n\nHuomasin, että `raportti.md` oli jo laajennettu kolmisivuiseksi. Tiivistin sen, joten pitkä versio ei ole enää tiedostossa.';
export const U3 = 'Lisää raportin loppuun yhteenvetotaulukko teemoista.';
export const A3 =
  '`raportti.md` on muuttunut sen jälkeen, kun viimeksi kirjoitin sen: siinä on nyt viiden rivin tiivistelmä eikä kolmisivuinen versio. Lisäänkö taulukon tiivistelmän perään, vai kirjoitanko pitkän version ensin uudelleen?';

export const T = {
  title: 'Jatka toisin · kierros 1',
  step: 'Vaihe',
  theme: 'Teema',
  themes: {light: 'Vaalea', dark: 'Tumma'},
  desktop: 'Työpöytä 1280',
  phone: 'Puhelin 390',
  rewind: 'Palaa tähän…',
  rewindDesc: 'Keskustelu, tiedostot tai molemmat',
  branch: 'Jatka erikseen…',
  branchDesc: 'Uusi keskustelu tästä kohdasta; tämä jää ennalleen',
  copy: 'Kopioi keskustelu',
  copyDesc: 'Uusi keskustelu samalla historialla',
  newVersion: 'Uusi versio…',
  newVersionDesc: 'Kopio tai jatko aiemmasta viestistä',
  tryOther: 'Kokeile toisin',
  sharedFiles: 'Työtilan tiedostot ovat yhteiset: kummankin keskustelun agentti muokkaa samoja tiedostoja, ja muutokset näkyvät molemmissa.',
  sharedNow: 'Uusi keskustelu näkee tiedostot sellaisina kuin ne ovat nyt, myös raportti.md:n laajennettuna.',
};

/** The steps a person meets, in order. */
export const STEPS = [
  {id: 'kohta', label: 'Valitse kohta'},
  {id: 'muokkaa', label: 'Muokkaa viestiä'},
  {id: 'uusi', label: 'Uusi keskustelu'},
  {id: 'suhde', label: 'Molemmat railissa'},
  {id: 'alkuperainen', label: 'Alkuperäinen'},
  {id: 'tiedostot', label: 'Yhteiset tiedostot'},
  {id: 'kopio', label: 'Kopioi'},
  {id: 'kopiona', label: 'Kopio'},
] as const;
export type Step = (typeof STEPS)[number]['id'];

/** What the person sees in each step, per direction. */
export const SAYS: Record<Step, string[]> = {
  kohta: [
    'Oman viestin ⋯: "Palaa tähän…" ja sen alla "Jatka erikseen…". Kumpikin alkaa samasta kohdasta; vain toinen jättää tämän keskustelun ennalleen.',
    'Oman viestin ⋯: yksi rivi kuten nyt, "Palaa tähän…". Valinta tehdään arkissa.',
    'Viestin kuplan reunassa on osoittimen alla (puhelimessa napautuksella) painike "Kokeile toisin". Valikkoa ei avata.',
    'Yläpalkin ⋯: "Uusi versio…". Kohta valitaan listasta: ylimpänä viimeisin vastaus (kopio), sitten omat viestisi uusimmasta vanhimpaan.',
  ],
  muokkaa: [
    'Uusi keskustelu avautuu luonnoksena: historia ennen valittua viestiä, kentässä viestisi muokattavana. Kentän yllä kerrotaan alkuperäisestä ja yhteisistä tiedostoista. Mitään ei luoda ennen lähettämistä.',
    'Arkin yläosa: "Tässä keskustelussa" tai "Uutena keskusteluna". Uutena viesti on arkissa muokattavana, ja tiedostorivi kertoo, ettei palautus koske uutta keskustelua (valinnainen, oletuksena pois).',
    'Kupla muuttuu muokkauskentäksi paikallaan. "Jatka erikseen" lähettää muokatun viestin uuteen keskusteluun; tämä keskustelu ei muutu.',
    'Toinen vaihe samassa ikkunassa: viesti muokattavana ja version nimi. Lähetä luo version.',
  ],
  uusi: [
    'Uuden keskustelun ensimmäinen näkymä: lukemarivillä "↳ Jatkoa: Kyselyn tiivistelmä johdolle" ja historiassa rivi kohdassa, josta jatko alkoi. Agentti huomasi, että tiedosto oli jo muuttunut.',
    'Historian alussa jatkon rivi samaan tapaan kuin Palaa tähän -rivit: mistä jatkettiin ja mitä tiedostoille tehtiin. Yläpalkki on tavallinen.',
    'Otsikon vieressä haaramerkki ⑂ 2. Historiassa ohut haararaja kohdassa, josta tämä haara alkaa.',
    'Otsikossa versiovalitsin "1 · 2"; versio 2 on valittuna. Historiassa raja kohdassa, josta versio poikkeaa.',
  ],
  suhde: [
    'Railissa kaksi tavallista riviä; jatkon toisella rivillä "↳ Kyselyn tiivistelmä johdolle". Puhelimessa sama laatikossa.',
    'Railissa kaksi tavallista riviä; jatkon toisella rivillä "jatko · kevatkysely".',
    'Haarapuu auki: alkuperäinen ylimpänä, haarat sisennettyinä haarautumiskohdan viestin kanssa. Railissa rivien toisella rivillä ⑂.',
    'Railissa versio 2 alkuperäisen alla sisennettynä ja viivalla yhdistettynä; ryhmä liikkuu railissa yhtenä.',
  ],
  alkuperainen: [
    'Alkuperäinen on ennallaan. Valitun viestin alla hiljainen rivi "Jatkettu erikseen: Tiivistelmä yhdelle dialle", josta jatko avautuu.',
    'Valitun viestin kohdalla historiarivi "Jatkettu erikseen", Näytä avaa jatkon ensimmäisen viestin ja linkin. Sama paikka kuin "Aiempi jatko".',
    'Valitun viestin alla haararaja "⑂ 1 haara tästä"; otsikon haaramerkki näyttää saman puun.',
    'Versiovalitsimessa versio 1 valittuna. Valitun viestin kohdalla raja "Versio 2 jatkuu tästä toisin".',
  ],
  tiedostot: [
    'Alkuperäisessä uusi pyyntö koskee raportti.md:tä. Ennen agentin vastausta rivi kertoo, että tiedosto muuttui jatkossa klo 10.27. Agentti kysyy, miten edetään.',
    'Sama rivi, ja Palaa tähän -arkki varoittaa: tiedostojen palautus korvaa myös toisen keskustelun muutokset näihin tiedostoihin.',
    'Sama rivi; haarapuussa haaran kohdalla "muutti raportti.md".',
    'Sama rivi; railin versioryhmässä merkki, että versiot muuttivat samaa tiedostoa.',
  ],
  kopio: [
    'Yläpalkin ⋯: "Kopioi keskustelu" (esimerkiksi ennen mallin vaihtoa). Ei kysymyksiä: kopio on koko historia.',
    'Yläpalkin ⋯: "Kopioi keskustelu…" avaa pienen arkin: koko historia, tiedostot yhteiset, Kopioi.',
    'Haarapuun viimeisellä rivillä "Kopioi tästä"; sama myös yläpalkin ⋯:ssä.',
    '"Uusi versio…" ja listan ylin rivi "Viimeisin vastaus · kopio".',
  ],
  kopiona: [
    'Kopio avautuu: koko historia, lukemarivillä "⧉ Kopio: Kyselyn tiivistelmä johdolle" ja kentän yllä vihje vaihtaa malli.',
    'Kopio avautuu, ja historian lopussa rivi "Kopioitu keskustelusta … klo 10.40".',
    'Kopio avautuu; haarapuussa kopio on alkuperäisen viimeisen viestin kohdalla.',
    'Versio 3 avautuu; railissa ryhmässä kolme riviä.',
  ],
};

export const DECISIONS_NOTE = 'Kaikki sisältö on keksittyä.';
