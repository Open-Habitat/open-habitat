# Keskustelujen valinta 1 · 11.12.2026

Issue `signal-chat-picker-numbers-no-names`. Akseli, suunnat, suositus,
host-oletukset, myöhemmin tarkistettavat päätökset ja kysymykset ovat sen
`result.md`:ssä.

Signalin linkityksen jälkeinen valinta: mitkä keskustelut agentti lukee.
Akseli: **miten etsitty keskustelu löytyy yli 200 yhteystiedon joukosta**,
eli kuinka paljon listataan valmiiksi.

- **1 · Viimeisimmät**: kymmenen viimeisintä keskustelua, haku niiden yllä,
  koko lista A–Ö vain pyynnöstä.
- **2 · Haku**: ei listaa; yksi hakukenttä, osumat viimeisin ensin (enintään
  kahdeksan), valitut siruina.
- **3 · Keskustelusta**: Asetuksissa ei valita mitään. Agentille kerrotaan
  nimet keskustelussa, ja hostin kortti näyttää osumat hyväksyttäviksi;
  Asetuksissa näkyvät sallitut ja niiden poisto.

Sama kaikissa: nimi ensin (puhelimen yhteystieto, muuten Signal-profiilin
nimi, viimeisenä numero), numero vain kun nimi ei yksin erota, ryhmät
näkyvissä mutta ei valittavissa, yksityisyyshuomautus yhtenä rivinä ja
loput Lisää-painikkeen takana, ei viestitekstiä missään.

Sivu: yläpalkissa suuntien rivit ja suositus; alla työpöydän Asetukset
dialogeineen ja puhelinkehys samasta suunnasta. Puhelinleveydellä kehys
täyttää sivun. Katkoviivaiset Kokeile-painikkeet kirjoittavat hakuun, jotta
tarkistus voi ajaa haun; kenttään voi myös kirjoittaa.

Tuotannosta: `ControlButton`, `Icon`, `LetterMark`, `Surface`,
`SearchField`, react-arian `Checkbox`/`Radio`, `ig-*`- ja `ah-dialog`-luokat
ja tokenit. Sisältö on `text.ts`:ssä, kaikki keksittyä (214 keskustelua,
8 ryhmää). URL: `?v=1|2|3&theme=light|dark`.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-11-keskustelujen-valinta-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-11-keskustelujen-valinta-1 --out <kuvahakemisto>
```
