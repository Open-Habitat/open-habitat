# GitHub koodipalveluna 1 · 9.12.2026

Issue `github-code-host-after-sign-in`. Suunnat, host-faktat, myöhemmin
tarkistettavat päätökset ja kysymykset ovat sen `result.md`:ssä.

Henkilö on kirjautunut Habitatiin paikallisesti (pääsyavain) ja yhdistää
GitHubin jälkikäteen Asetukset › Koodipalvelut -sivulta palvelimen omalla
`gh`-laitekoodikirjautumisella. Vasemmalla on kahdeksan tilannetta: ennen
yhdistämistä, `gh`:ssa valmiina tunnus, yhdistäminen koodilla (lupa, koodi,
vanhentunut koodi, peruttu GitHubissa, valmis), yhdistetty kortti, repon
valinta, organisaatio vaatii SSO:n, jo kloonattu repo ja yhteyden katkaisu.
GitHubin vastaus ja kloonauksen valmistuminen simuloidaan oppaan
napeista; kloonaus etenee myös sivun omalla kellolla, ellei selain pyydä
vähennettyä liikettä.

Akseli: **missä yhdistäminen ja ensimmäinen repon valinta tapahtuvat**.

- **0 · Nykyinen**: tuotannon Koodipalvelut paikallisesti kirjautuneelle
  sellaisenaan. GitHub-korttia ei ole.
- **1 · Ikkuna** (suositus): Yhdistä GitHub avaa Habitatin ikkunan
  lyhennetyn yhdistä-ikkunan mallilla; onnistuminen vie Uusi työtila
  -sivulle. Katkaisun vahvistus on myös ikkuna.
- **2 · Kortissa**: lupa, koodi, tulos, repon valinta ja katkaisun
  vahvistus avautuvat GitHub-kortin sisään.

Tuotannosta sellaisinaan: `AccountSettings` (Asetukset-kuori, Gitea- ja
GitLab-rivit, Tuodut työtilat), `AppShell`, `WorkspaceRail`,
`AccountShelf`, `Surface`, `StatusMark`, `LetterMark`, `ControlButton`,
`Segmented`, `Callout`, `RepoFinder`, `RepoDetails`, `CloneCard`, Uusi
työtila -sivun tekstit ja `ig-*`-ikkunatyylit. Kierroksen omat:
GitHub-kortti, ikkunan ja kortin sisältö, selainikkuna ja opas. Suunnassa 2
valitsin käyttää kortin kapeuden takia tuotannon puhelinjärjestystä
(lista ja tiedot vuorotellen). Kaikki nimet, tilit, organisaatiot, repot,
koodit ja ajat ovat keksittyjä (`text.ts`). Vain suomeksi.

URL: `?v=1|2|3&theme=light|dark`.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-09-github-koodipalveluna-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-09-github-koodipalveluna-1 --out <kuvahakemisto>
```
