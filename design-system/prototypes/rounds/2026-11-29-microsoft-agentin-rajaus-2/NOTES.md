# Agentin Microsoft-käytön rajaus – kierros 2

Issue `m365-person-restricts-agent`. Kierroksen yhteenveto, suositus ja
kysymykset ovat issuen `result.md`:n kohdassa "Kierros 2" (kierros 1 oli
selvitys `research.md`).

Akseli: missä ihmisen valinta on suhteessa tuotannon Microsoft-korttiin.
*Kortissa* lisää kortin sisään taulukon (toiminto, Microsoft myöntää, agentti
saa), *Ikkunassa* jättää korttiin yhteenvetorivin ja avaa saman taulukon
tuotannon ikkunaan, *Palveluriveillä* lisää jokaiselle kortin palvelurivillä
sen toiminnot valintoina. Rehellinen huomautus ja keskusteluesimerkki ovat
samat kaikissa; esimerkki seuraa valintoja ja yläpalkin tasoa.

Tuotannon `AccountCard`, `GrantLimits`, `PermissionLine`, `Checkbox` ja
modaali ovat muuttamattomia; kierros lisää osansa portaaleilla. Nimet,
osoitteet ja organisaatio ovat synteettisiä.

URL: `?v=` suunta (1–3), `?theme=dark`, `?level=full|nosend|drafts|read`,
`?open=1` avaa Ikkunassa-suunnan ikkunan.

## Rakentaminen ja tarkistus

```
npm ci --prefix web
node design-system/prototypes/rounds/2026-11-29-microsoft-agentin-rajaus-2/build.mjs
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 400 \
  node design-system/prototypes/rounds/2026-11-29-microsoft-agentin-rajaus-2/check.mjs \
  design-system/prototypes/dist/2026-11-29-microsoft-agentin-rajaus-2/offline.html <kuvahakemisto>
```

`check.mjs`:n alku kertoo, mitä se tarkistaa.
