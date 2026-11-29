# Agentin Microsoft-käytön rajaus – kierros 3

Issue `m365-person-restricts-agent`. Yhteenveto, suositus ja kysymykset ovat
issuen `result.md`:n kohdassa "Kierros 3".

Kierros 2 valitsi suunnan *Ikkunassa*: kortissa yhteenvetorivi, valinta
tuotannon ikkunassa. Tämä kierros pitää sen ja vaihtelee yhtä akselia: miten
ikkuna esittää kaksitoista toimintoryhmää kevyemmin kuin taulukko.
*Palveluittain* näyttää viisi suljettua palveluriviä yhden rivin
yhteenvedoin, *Lyhyesti* muutaman lauseen siitä, mitä agentti saa, estetyt
Salli-painikkein ja kaikki valinnat vain pyydettäessä, *Nipuittain* kolme
nippua (luku, muutokset, lähetys ja jako) palvelut merkkeinä.

Kaikissa sama hyväksytty käytäntö: yhteyskohtaiset ryhmät, Microsoftin
myöntämättä jättämä erillään ihmisen omasta estosta (lukko, ei valintaa),
uusi ryhmä tulee estettynä (merkki *Uusi*), lähetys, poisto ja jako kysyvät
keskustelussa ja estetään taustatyössä. Tokenien eristystä ei näytetä.
Ikkuna on oletusnäkymässä auki, jotta suuntien ero näkyy ilman klikkausta.

Tuotannon `AccountCard`, `GrantLimits`, `PermissionLine`, `Checkbox` ja
modaali ovat muuttamattomia. Nimet, osoitteet ja organisaatio ovat
synteettisiä.

URL: `?v=` suunta (1–3), `?theme=dark`, `?level=full|nosend|drafts|read`,
`?open=0` aloittaa ikkuna suljettuna, `?svc=files` avaa palvelurivin,
`?all=1` avaa Lyhyesti-suunnan kaikki valinnat.

## Rakentaminen ja tarkistus

```
npm ci --prefix web
node design-system/prototypes/rounds/2026-11-29-microsoft-agentin-rajaus-3/build.mjs
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 400 \
  node design-system/prototypes/rounds/2026-11-29-microsoft-agentin-rajaus-3/check.mjs \
  design-system/prototypes/dist/2026-11-29-microsoft-agentin-rajaus-3/offline.html <kuvahakemisto>
```

`check.mjs`:n alku kertoo, mitä se tarkistaa.
