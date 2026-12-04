# Yhdistä tili – kierros 1

Issue `proto-connect-dialog-text-diet`. Yhteenveto, lauseinventaario,
suositus ja kysymykset ovat issuen `result.md`:n kohdassa "Kierros 1".

Sivu on Asetukset › Tiedot agenteille himmennettynä ja sen päällä
yhdistämisdialogi. Yläpalkissa valitaan *Palvelu* (IPRally, Microsoft 365,
Trello) ja *Tilanne* (Aloitus, Kirjautuminen kesken, <palvelu> kieltäytyi,
Yhdistetty). Dialogin painikkeet vievät tilanteesta toiseen.
*Nykyinen dialogi* avaa tuotannon `ConnectDialog`-komponentin samassa
tilanteessa vertailuksi (Aloitus tai Kirjautuminen kesken; kieltäytyminen
näytetään tuotannon kirjautumisvaiheen virheenä).

Kaikki kolme suuntaa käyttävät samaa sisältöä (`text.ts`) ja eroavat yhdellä
akselilla: missä yksityiskohta on.

- *Avattava*: kaikki olennainen ja yksi painike; tarpeet ja vianetsintä
  kahden suljetun avattavan rivin takana, jotka avautuvat itse virheen
  jälkeen.
- *Ongelmatila*: aloitusruudussa ei ole vianetsintää;
  "Jos yhdistäminen ei onnistu" tulee vasta virheestä tai kirjautumisvaiheen
  *Eikö onnistu?* -linkistä, ja jokainen syy tuo oman tekonsa.
- *Vaiheet*: Valitse · Kirjaudu · Valmis tuotannon `ig-steps`-tyylillä;
  vianetsintä avautuu kirjautumisvaiheen sisään.

Tuotannon osat sellaisinaan: `ControlButton`, `Icon`, `ProviderMark`,
`TextField`, `Callout`, `ConnectDialog`, `ig-*`-tyylit ja react-arian
`Radio` `ig-levels`-tyylillä. Kaikki osoitteet, koodit, sovellustunnukset ja
Workspacet ovat synteettisiä.

URL: `?v=` suunta (1–3), `?theme=dark`, `?p=iprally|microsoft|trello`,
`?s=intro|wait|failed|done`.

## Rakentaminen ja tarkistus

```
npm ci --prefix web
node design-system/prototypes/build-round.mjs rounds/2026-12-04-yhdista-tili-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 550 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-04-yhdista-tili-1 --out <kuvahakemisto>
```
