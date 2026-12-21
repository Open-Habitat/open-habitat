# Microsoft 365: mitä on tallessa, kierros 1

1. **Rivillä**: Microsoft-rivi kertoo tiiviisti, mitä on tallessa. Ohjeen jokainen kohta kertoo itse, mitä siinä tallentuu.
2. **Yhteenvedossa**: rivi pysyy ennallaan. *Tasot* avaa tasokohtaisen yhteenvedon, joka pysyy samassa paikassa koko ohjeen ajan.

**Suositus: 1 Rivillä.** Kysymykset Jarille ovat lopussa.

Issue `m365-setup-guide-field-findings`. Avoin kysymys oli, mistä ylläpitäjä
näkee, mitä Habitat on tallentanut.

**Akseli: missä tieto tallennetusta on, tekemisen kohdalla vai yhdessä pysyvässä paikassa.**

| Suunta | Milloin oikea | Hinta |
| --- | --- | --- |
| 1 Rivillä | Asetus tehdään kerran ja tulos tarkistetaan joskus. Vastaus näkyy avaamatta mitään | Rivi kasvaa 2–4 tietoon ja puhelimessa pidemmäksi kuin muut. Kierroksen `entra-organisaatiot-4` rivillä oli vain kaksi painiketta. Kokonaisuus tasoittain ei näy ohjeen aikana |
| 2 Yhteenvedossa | Tasoja ja organisaatioita on monta, ja asetusta tehdään useassa erässä | Tulos on painikkeen takana, ja rivin luvut eivät muutu muunnossa. Ikkuna levenee 920 pikselistä 1200:aan. Puhelimessa yhteenveto on ohjeen aikana kiinni yhden rivin takana |

Suositus 1, koska kysymys syntyy kahdessa hetkessä: tallennettaessa ja
myöhemmin sivulle palatessa. Suunta 1 vastaa molempiin siinä, missä ihminen jo
on. Suunnassa 2 valmiin asetuksen tarkistaja näkee yhä vain *Tasot 1/4* eikä
tiedä, että vastaus on sen takana. Lisäksi tuotanto rastittaa puuttuvat tasot
valmiiksi, joten yhteenveto näyttää katsojallekin rastitettuja tasoja, joita
hän ei ole itse valinnut. Kolmatta suuntaa ei ole: aina auki olevat tasorivit
sivulla olisivat suunnan 1 rivi pidempänä.

## Neljä tilaa samoin sanoin

| Tila | Mistä Habitat tietää |
| --- | --- |
| Valittu, ei tallennettu (tai kesken ja missä vaiheessa) | Avoinna olevan sivun muistista. Katoaa, kun sivu suljetaan |
| Tallennettu, omalle tai usealle organisaatiolle | Palvelimen tallentamista sovelluksista |
| Toisen pääkäyttäjän hyväksyntä tarvitaan | Tarve päätellään jaetusta sovelluksesta ja organisaatiolistasta. Annettua hyväksyntää Habitat ei näe, ja teksti sanoo sen |
| Kokeilematta | Habitat ei kokeile tunnuksia. Teksti ei väitä, ettei kukaan ole kirjautunut |

Kumpikaan suunta ei tarvitse uutta tietoa hostilta, uutta Entra-oikeutta eikä
selaimen pysyvää muistia.

## Sivu

Lab-palkissa ovat tilanne, kieli (suomi, englanti) ja teema. Tilanteen vaihto
aloittaa alusta. Suunnassa 2 lepotilanteet avautuvat *Tasot* painettuna, koska
vastaus on siellä.

- **Vain luku**: yksi jaettu sovellus tallessa, vain oma organisaatio listalla.
- **Lisää taso**: Luonnokset rastitettu, kaksi muuta organisaatiota. Hyväksyntöjen määrä lasketaan.
- **Keskeytynyt**: ikkuna suljettiin Käyttöoikeuksissa. *Tasot* jatkaa samasta kohdasta.
- **Muunto, nimi tiedossa** ja **nimi puuttuu**: mitä tallennus lisää organisaatiolistalle.
- **Rajatut hakemistot**: Habitatin listan hakemistotunnukset kopioitavissa Entraan.
- **Muunnettu, samat luvut**: 1/4 ja 1 kuten ennen muuntoa, mutta kaksi sovellusta tallessa.
- **Omat ja jaetut**: Täysi omalle, Vain luku usealle.
- **Lista ei tallentunut**: sovellus tallentui, listakirjoitus ei. *Tallenna* yrittää uudelleen ja onnistuu.

Ohjeen voi kulkea loppuun. Tuotannon `ServerIntegrations` ja Tasot-ikkuna ovat
muuttamattomia: yksi Seuraava-painike, jatkaminen, hakemisto-, nimi- ja
hyväksyntäohjeet sekä *Organisaatiot* ja *Tasot* ovat ennallaan. Kierros
lisää omat osansa niiden viereen. Suunnassa 2 yhteenveto korvaa aloitussivun
luettelon tallennetuista, ja poisto on siinä. Example Studio, muut
organisaatiot ja tunnukset ovat keksittyjä.

## Kysymykset Jarille

1. Kumpi suunta? (Suositus 1.)
2. Saako Microsoft-riville palata tekstiä painikkeiden viereen? (Suositus: kyllä, koska luvut eivät kerro muunnosta eivätkä puuttuvasta listamerkinnästä.)
3. Riittääkö riville yksi rivi, kun kaikki on tallessa eikä muiden hyväksyntää tarvita? Silloin ”Habitat ei ole kokeillut kirjautumista” näkyisi vain tallennuksen jälkeen ikkunassa. (Suositus: pidetään rivillä, kunnes joku kaipaa lyhyempää.)

## Rakentaminen ja tarkistus

```
npm ci --prefix web
node design-system/prototypes/build-round.mjs rounds/2026-12-21-m365-tallennettu-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright \
  node design-system/prototypes/check-round.mjs rounds/2026-12-21-m365-tallennettu-1 --out <kuvahakemisto>
```

URL: `?v=` suunta (1–2), `?theme=light|dark|contrast`, `?lang=fi|en`.
