// GitHub as a code host after local sign-in, round 1: every word the
// directions share. All people, accounts, organisations, repositories and
// times are invented.

export const HOST = 'habitat.example.org';
export const DISPLAY = 'Aino Lehto';
export const LOGIN = 'aino-lehto';
/** A login the person's gh already had before Habitat asked. */
export const EXISTING = 'aino-tyo';
export const CODE = 'B4K7-QX2M';
export const DEVICE_URL = 'github.com/login/device';
/** The page's own clock: the round starts at 14.10 on 9.12. */
export const DAY = '9.12.2026';
export const NOW = '14.10';
export const EXPIRES = '14.25';
export const CONNECTED_AT = '9.12. klo 14.12';
/** An organisation whose SAML single sign-on the person has not authorised
 * for GitHub CLI: its repositories are missing from the list. */
export const SAML_ORG = 'pohjoisvalo';

export const T = {
  intro: 'Palvelut, joista työtilat kloonataan ja joihin agentit pushaavat.',
  // Before connecting.
  notConnected: 'Ei yhdistetty',
  notConnectedDesc: 'Yhdistä GitHub-tilisi, niin voit avata sen repoja työtiloiksi ja agentit voivat pushata niihin.',
  connect: 'Yhdistä GitHub',
  existingLabel: 'Löytyi valmiina',
  existingDesc: (login: string) => `Palvelimen gh on jo kirjautunut tunnuksella ${login}. Habitat ei ole vielä käyttänyt sitä.`,
  useExisting: 'Käytä tätä tunnusta',
  otherAccount: 'Jos haluat toisen tilin, kirjaa tämä ensin ulos päätteessä:',
  // Consent, before any code.
  title: 'Yhdistä GitHub',
  lead: 'Palvelimen gh kirjautuu GitHubiin sinun tililläsi. Kirjautuminen tallentuu tämän palvelimen käyttäjätunnukseesi, ei Habitatiin.',
  risk: 'Agentit, jotka toimivat tällä tunnuksella, voivat tehdä kaiken, mihin GitHub-tilisi pääsee: lukea ja kirjoittaa repoihin, myös yksityisiin ja organisaatioiden repoihin.',
  scopes: 'GitHub pyytää oikeudet repot, organisaatiot (luku) ja gistit. Niitä ei voi rajata yhteen repoon: GitHub ja organisaatiosi päättävät, mihin tili pääsee. Työtilaksi valitset repon vasta yhdistämisen jälkeen.',
  keeps: 'Kirjautumisesi Habitatiin ei muutu.',
  cancel: 'Peruuta',
  getCode: 'Jatka',
  // The device code.
  codeTitle: 'Hyväksy GitHubissa',
  codeHow: 'Avaa GitHubin sivu, kirjoita koodi ja hyväksy GitHub CLI. Jos organisaatiosi käyttää SSO-kirjautumista, valitse sivulla myös sen Authorize.',
  open: `Avaa ${DEVICE_URL}`,
  copyCode: 'Kopioi koodi',
  copied: 'Koodi kopioitu.',
  waiting: `Odotetaan hyväksyntää. Koodi vanhenee klo ${EXPIRES}.`,
  cancelled: 'Peruutettu. Mitään ei yhdistetty.',
  // Failures.
  expiredTitle: 'Koodi vanheni',
  expiredBody: 'Koodia ei hyväksytty 15 minuutissa, joten mitään ei yhdistetty. Uusi koodi toimii samalla tavalla.',
  newCode: 'Hae uusi koodi',
  deniedTitle: 'Peruit valtuutuksen GitHubissa',
  deniedBody: 'GitHub ei antanut lupaa, joten mitään ei yhdistetty eikä palvelimelle tallentunut mitään.',
  retry: 'Yritä uudelleen',
  close: 'Sulje',
  // Success.
  doneLead: (login: string) => `Yhdistetty tunnuksella ${login}`,
  doneBody: 'Git ja gh toimivat nyt työtiloissasi tällä tunnuksella. Valitse seuraavaksi repo, jonka haluat työtilaksi.',
  chooseRepo: 'Valitse repo',
  later: 'Myöhemmin',
  // Connected card.
  works: 'Toimii',
  signedInAs: (login: string) => `Tunnus ${login} · yhdistetty ${CONNECTED_AT}`,
  scopesLine: 'Oikeudet: repot, organisaatiot (luku), gistit',
  openRepo: 'Avaa repo työtilaksi…',
  disconnect: 'Katkaise yhteys',
  // Disconnect.
  discTitle: 'Katkaistaanko GitHub-yhteys?',
  discLoses: (login: string) => `Palvelimen gh ja Git lakkaavat käyttämästä tunnusta ${login} tässä käyttäjätunnuksessa. Agentit eivät voi pushata eivätkä hakea yksityisiä repoja.`,
  discKeeps: 'Säilyvät: työtilat tiedostoineen, keskustelut ja kirjautumisesi Habitatiin.',
  discGitHub: 'GitHubiin jää GitHub CLI:n lupa. Sen voi poistaa GitHubin asetuksista; poisto koskee kaikkia laitteita, joilla käytät gh:ta.',
  discAssert: 'Katkaisu kysyy pääsyavaimesi.',
  discGo: 'Vahvista ja katkaise',
  discBlocked: 'Kloonaus on kesken. Katkaise yhteys, kun se on valmis tai peruttu.',
  discAsked: 'Selain kysyisi tässä pääsyavainta. Demo hyväksyy sen.',
  discDone: 'Yhteys katkaistu tältä palvelimelta. Lupa jäi GitHub-tilillesi.',
  // Picker.
  pickTitle: 'Avaa GitHubin repo työtilaksi',
  pickLead: (login: string) => `Lista näyttää repot, joihin tunnus ${login} pääsee. Valinta kloonaa repon kansioon ~/src.`,
  samlNote: (org: string) => `Organisaatio ${org} vaatii SSO-kirjautumisen, jota GitHub CLI:lle ei ole hyväksytty. Avaa organisaation SSO GitHubissa, hyväksy GitHub CLI ja hae uudelleen.`,
  samlFix: 'Avaa SSO GitHubissa',
  missing: 'Puuttuuko repo? Kirjoita hakuun omistaja/nimi.',
  closePicker: 'Sulje lista',
  openWorkspace: (name: string) => `Työtila ${name} avautuisi tästä.`,
};

/** The rows of the review page's top. */
export const NAMES = ['0 · Nykyinen', '1 · Ikkuna', '2 · Kortissa'];
export const LINES = [
  '0 · Nykyinen tuotanto: paikallisesti kirjautuneelle Koodipalvelut näyttää vain Gitean ja GitLabin. GitHub-korttia ei ole, eikä GitHubia voi yhdistää selaimesta.',
  '1 · Ikkuna: Yhdistä GitHub avaa Habitatin ikkunan (kuten muut yhdistä-ikkunat): lupa, koodi, odotus ja tulos ikkunassa. Onnistuminen vie Uusi työtila -sivulle, jossa repo valitaan.',
  '2 · Kortissa: lupa, koodi ja tulos avautuvat GitHub-kortin sisään, ja ensimmäinen repo valitaan samassa kortissa. Uusi työtila listaa GitHubin repot myöhemmin kuten ennenkin.',
];
export const RECOMMEND = 'Suositus: 1 · Ikkuna. Koodi ja sen odotus ovat yksi keskeytyvä tehtävä, ja muut yhdistä-ikkunat toimivat jo näin. Repon valinta kuuluu Uusi työtila -sivulle, jossa kaikki lähteet ja kloonaukset jo ovat; kortti jää lyhyeksi tilan kertojaksi.';

/** The account's repositories (GitHub's list). resepti-api is already a
 * workspace; infra is large enough to offer the light clone. */
export const REPOS = [
  {full_name: 'aino-lehto/muistio', private: true, description: 'Henkilökohtaiset muistiinpanot ja luonnokset', pushed_at: '2026-12-08T16:20:00Z', size_kib: 1240, default_branch: 'main', owner_type: 'User' as const},
  {full_name: 'aino-lehto/resepti-api', private: true, description: 'Reseptipalvelun rajapinta', pushed_at: '2026-12-07T09:05:00Z', size_kib: 8420, default_branch: 'main', owner_type: 'User' as const},
  {full_name: 'aino-lehto/kotisivu', private: false, description: 'Oma kotisivu', pushed_at: '2026-11-21T12:00:00Z', size_kib: 3100, default_branch: 'main', owner_type: 'User' as const},
  {full_name: 'kettulabs/tilaus-ui', private: true, description: 'Tilausnäkymän käyttöliittymä', pushed_at: '2026-12-09T08:40:00Z', size_kib: 15200, default_branch: 'main', owner_type: 'Organization' as const},
  {full_name: 'kettulabs/infra', private: true, description: 'Palvelinympäristön määrittelyt ja datat', pushed_at: '2026-12-05T13:10:00Z', size_kib: 690000, default_branch: 'main', owner_type: 'Organization' as const},
  {full_name: 'kettulabs/dokumentaatio', private: false, description: 'Julkinen dokumentaatio', pushed_at: '2026-10-30T10:00:00Z', size_kib: 2200, default_branch: 'main', owner_type: 'Organization' as const},
];
export const CLONED = 'aino-lehto/resepti-api';
