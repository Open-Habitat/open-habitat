# Signal: samannimiset, nimettömät ja myöhässä tulevat nimet · 15.12.2026

Issue `signal-chat-picker-numbers-no-names`. Hyväksytty suunta (1 ·
Viimeisimmät: kymmenen viimeisintä, haku, A–Ö pyynnöstä, sirut, yksi
yksityisyysrivi) pysyy ennallaan. Tämä kierros tarkentaa vain epäselvät
valinnat: kaksi samannimistä, pelkkä numero ja nimet, jotka tulevat
puhelimesta vasta valinnan aikana.

Akseli: **missä nimi, joka ei yksin kerro kuka, erotellaan**.

- **1 · Rivillä**: lista on tavallinen. Vain samannimisillä ja nimettömillä
  riveillä on lisärivi: numero, Signal-profiilin nimi ja yhteinen ryhmä, tai
  «Tunnista numerosta». Synkronointi nimeää rivit paikallaan (merkki «uusi
  nimi», «ennen +358 …»), ja tilarivi kertoo, minkä valitun numeron nimi
  tuli. Valinta pysyy, mitään ei lisätä.
- **2 · Valittaessa**: lista näyttää vain nimet ja merkin «2 samannimistä».
  Sellaisen tai nimettömän rastiminen avaa rivin alle tarkistuksen («Kumpi
  Aino Esimerkki?» numeroineen, tai «Valitse silti»). Jos synkronointi
  nimeää valitun numeron, valinta jää voimaan mutta Tallenna on estetty,
  kunnes henkilö valitsee Pidä valinta tai Poista.
- **3 · Koottuna**: samannimiset ovat yhden nimen alla avattavana ryhmänä,
  nimettömät omassa osiossaan «Ilman nimeä». Synkronoinnin tuomat nimet
  näkyvät listan alussa omana osionaan, kunnes henkilö kuittaa ne.

Sama kaikissa: valinta on keskustelun tunnisteen mukaan, synkronointi ei
koskaan lisää eikä poista valintaa, avoin lista ei järjesty uudelleen
(paitsi suunnan 3 osioissa), ja
mitään ei anneta ennen Tallennaa. Sirut ja tallennettu kortti näyttävät
samannimisestä numeron lopun (`Aino Esimerkki ·0122`). Haku vertaa nimeen,
Signal-nimeen ja vähintään kolmen numeron osaan.

Suositus: **1 · Rivillä**. Ero näkyy siinä, mihin katse jo osuu, eikä
tavallinen valinta maksa lisäaskelta. Synkronoinnin muutos näkyy rivillä ja
sirussa ennen Tallennaa, joten erillinen vahvistus (2) on raskas tapaukseen,
jossa sama keskustelu vain sai nimen. Kohta 3 piilottaa juuri sen, mitä
henkilö etsii, avattavan ryhmän taakse.

## Mitä näkymä olettaa hostilta

Nykyinen sopimus antaa `id`, `label`, `selected`, `group`. Suunnat
tarvitsevat lisäksi kunkin keskustelun numeron, nimen lähteen (yhteystieto,
profiili, ei nimeä) ja Signal-profiilin nimen. «Myös ryhmässä X» olettaa,
että host tietää ryhmien jäsenet; jos ei, rivi jää ilman sitä ja numero
riittää. Synkronoinnin muutos tunnistetaan saman `id`:n uudesta nimestä,
eli selain muistaa avoimen dialogin aikana edellisen nimen. Oletus on, että
synkronointi ei vaihda keskustelun `id`:tä; jos vaihtaa, valinta katoaisi ja
se on eri ongelma.

## Sivu ja rakentaminen

Yläpalkissa suuntien rivit ja suositus; alla työpöydän Asetukset dialogeineen
ja puhelinkehys samasta suunnasta (puhelinleveydellä kehys täyttää sivun).
Katkoviivaiset painikkeet simuloivat kirjoittamista ja puhelimen
synkronointia (nimet tulevat 1,4 s viiveellä). Kaikki keksittyä; numerot
`+358 40 000 xxxx`. Ei verkkoa, puhelinta, linkitystä eikä lähetystä.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-15-signal-nimihaku-snt8gg
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-15-signal-nimihaku-snt8gg --out <kuvahakemisto>
```
