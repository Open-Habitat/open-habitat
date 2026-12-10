// Every synthetic fact the round shows. All names are invented.

export const NAMES = ['Nyt', '1 Sarake', '2 Pari', '3 Git'];
export const LINES = [
  'Nyt: Moninpeli on toimintosarakkeen vieressä omana painikkeenaan, ja otsake venyttää sen ruutujen korkuiseksi (120 px). Pienet painikkeet ovat rivinä sarakkeen alla.',
  '1 Sarake (suositus): Uusi keskustelu, Moninpeli ja Uusi worktree päällekkäin samanlevyisinä ja -korkuisina. GitHub, Piilota ja Poista ovat pystysarakkeena oikeassa reunassa.',
  '2 Pari: sama pino, mutta Moninpeli on vihreän Uusi keskustelu -painikkeen vaalea pari, koska molemmat aloittavat keskustelun. Pienet painikkeet pystysarakkeena.',
  '3 · Git: Moninpeli pinon alimpana. Pienet painikkeet lähtevät otsakkeesta Git-riville haaran viereen, joten otsake pysyy nykyisen levyisenä.',
];
export const RECOMMEND = 'Suositus: 1 Sarake. Kolme sanallista toimintoa yhtenä pinona täyttää ruudun korkeuden tasan, Moninpeli on sovitulla paikallaan heti Uusi keskustelu -painikkeen alla, ja vihreä pysyy sivun ainoana päätoimintona.';

export const FRAMES = [
  {id: 'f1600', w: 1600, phone: false, label: 'Työpöytä 1600 px (sivupalkki ja työtilan sivu, joka on enintään 860 px leveä)'},
  {id: 'f1280', w: 1280, phone: false, label: 'Työpöytä 1280 px'},
  {id: 'f1000', w: 1000, phone: false, label: 'Kapea työpöytä 1000 px: sivu on alle 760 px, joten otsake rivittyy'},
  {id: 'f390', w: 390, phone: true, label: 'Puhelin 390 px (rivin painikkeet 40 px)'},
] as const;

export const T = {
  workspace: 'kirjasto-api',
  path: '~/src/kirjasto-api',
  fullPath: '/home/aino/src/kirjasto-api',
  repo: 'esimerkki/kirjasto-api',
  model: 'Sonnet 5.5',
  summary: '1 odottaa · 2 työskentelee',
  gitBody: 'Haara main, ei muutoksia. Tuotannossa tässä ovat Gitin tiedot.',
  open: ['Lainausrajapinnan sivutus', 'Varausjonon testit', 'Viikkoraportti'],
  rail: ['kirjasto-api', 'aurinkokello', 'muistiinpanot', 'kotisivu'],
  mpHint: 'Aloita moninpeli: kutsu ihmisiä samaan keskusteluun',
  mpHidden: 'Piilotetussa työtilassa ei aloiteta moninpeliä.',
  saidNew: 'Uusi keskustelu: tuotannossa avautuu uusi keskustelu tähän työtilaan.',
  saidWorktree: 'Uusi worktree: tuotannossa avautuu worktree-agentti omassa haarassaan.',
  saidMp: 'Moninpeli: tuotannossa avautuu Ketä kutsut -ikkuna.',
  saidGitHub: 'GitHub: tuotannossa repositorio avautuu uuteen välilehteen.',
  saidDelete: 'Poista: tuotannossa avautuu poiston vahvistus.',
  saidHide: 'Työtila piilotettu. Moninpeli ei ole tarjolla piilotetussa työtilassa, kuten tuotannossa.',
  saidRestore: 'Työtila palautettu näkyviin.',
  saidModel: 'Malli-ruutu avaa tuotannossa työtilan oletusmallin valinnan.',
  saidRename: 'Nimi muuttuu tuotannossa paikallaan.',
  saidSound: 'Ääni-ruutu avaa tuotannossa äänen valinnan.',
};
