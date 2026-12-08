# Viestisovellukset 1 · 8.12.2026

Issue `proto-messaging-apps`. Suunnat, host-faktat, myöhemmin
tarkistettavat päätökset ja kysymykset ovat sen `result.md`:ssä.

WhatsApp ja Signal linkitettyinä laitteina, yksi yhteinen kaava. Sivu on
pitkä katselmointisivu viidessä osassa; osat 1, 2, 4 ja 5 näyttävät
WhatsAppin ja Signalin vierekkäin, osa 3 kolme suuntaa vierekkäin
työpöydällä ja puhelimessa sekä valitsimen suunnan isona kokeiltavana
ikkunana.

1. Yhdistäminen: Asetukset › Tiedot agenteille › Viestisovellukset, lyhyt
   dialogi (yksi lause, yksi riskirivi, QR), vanhentunut koodi, puhelimella
   WhatsAppin puhelinnumerolinkitys ja Signalin "avaa toisella laitteella".
2. Mitä agentti lukee: vain viestit itsellesi / erillinen numero, valitut
   keskustelut, kaikki yksityiset; ryhmät pois.
3. Viesti saapuu: akseli **missä saapuva viesti elää ja kuinka paljon
   agentti tekee ilman sinua**.
   - **1 · Keskustelut**: jokainen valittu chat on oma keskustelunsa
     railin Viestit-osiossa; luonnos lähtee vain Lähetä-painikkeella.
   - **2 · Saapuneet**: yksi Viestit-sivu railissa, luonnokset jonona,
     jokainen hyväksytään erikseen.
   - **3 · Avustaja**: yksi avustajakeskustelu; sallituille agentti vastaa
     itse viiveellä (Peru, Lähetä nyt), muille kysyy.
4. Agenttia pyydetään lähettämään: hyväksyntäkortti, ja vastaanottaja, joka
   ei ole valituissa keskusteluissa, tuo kysymyksen lisäämisestä.
5. Tila ja virheet: puhelin poissa, linkki päättyi, toinen istunto
   (WhatsApp), liian vanha signal-cli (Signal), epävarma lähetys, irrotus.

Tuotannosta sellaisinaan: `ControlButton`, `Icon`, `LetterMark`, `Surface`,
`Callout`, react-arian `Radio`/`RadioGroup` tuotannon `ig-levels`-tyylillä
ja `Checkbox`, `ig-*`- ja `ah-dialog`-luokat. Kierroksen omat: Habitat-ikkuna
(yksinkertaistettu raili ja keskustelu, jotta kolme mahtuu vierekkäin; ikkuna
mukautuu container queryllä sarakkeeseen, täyteen leveyteen ja puhelimeen),
puhelinkehys, synteettinen QR-kuvio ja simulointipainikkeet. Kaikki ihmiset,
numerot, tiedostot ja viestit ovat keksittyjä (`text.ts`). Vain suomeksi.

URL: `?v=1|2|3&theme=light|dark`.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-08-viestisovellukset-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-08-viestisovellukset-1 --out <kuvahakemisto>
```
