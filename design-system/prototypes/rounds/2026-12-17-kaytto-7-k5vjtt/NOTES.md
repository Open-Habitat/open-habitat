# Käyttö 7 · Hiljaisempi tahtimerkki

Jatkaa kierrosta `2026-12-17-kaytto-6-p7ahx2`, josta Jari valitsi
**Merkin** (merkki renkaassa ja Tilaukset-kortin palkissa jakson kuluneen ajan
kohdalla), mutta merkki oli liian räikeä. Kaikki muu pysyy kierroksen 6
mukaisena: Kohdassa-renkaat tuotannon tilivalikon Käyttö-kohdassa, tahdin
rajat, Tahti seuraa -sääntö, hover-kortti, toinen rivi vain huomiota
vaativasta ja Tilaukset-kortti. Vain merkki vaihtuu.

Akseli: **mikä merkitsee kuluneen ajan kohdan, kun se ei saa huutaa**.

| Suunta | Renkaassa (24 px) | Palkissa | Reilusti edellä |
| --- | --- | --- | --- |
| 1 Hiusviiva | 1 px viiva himmeällä musteella renkaan sisäreunasta vähän ulkoreunan yli, ilman haloa. Tumman kaaren päällä viiva katoaa lähes kokonaan; ulkoreunan yli jäävä pätkä kantaa sen. | 1 px viiva, joka ylittää palkin hieman ylä- ja alapuolelta. | Viiva pysyy himmeänä; kaari on oranssi kuten kierroksella 6. |
| 2 Lovi | Rako (1,5 px) radan ja kaaren läpi maskina, joten takana oleva pinta näkyy. Ei omaa väriä. | 2 px rako palkin läpi. | Rako pysyy värittömänä; kaari on oranssi. |
| 3 Piste | Pieni piste renkaan ulkopuolella, kuin kellotaulun minuuttipiste. Himmeä. | Pieni piste palkin alla. | Piste saa kaaren oranssin; ainoa suunta, jossa tahdin vyöhyke näkyy merkin värissä. |
| 4 Sävy | Ei erillistä merkkiä: kuluneen ajan kohdalla kaikki vaihtaa sävyä. Rata on kuluneelta osalta paksu ja tummempi, jäljellä olevalta ohut ja vaalea; kaari on täysi kuluneen ajan kohtaan asti ja sen yli haaleampi häntä. | Samoin: pohja kahdessa sävyssä ja paksuudessa, täytön häntä haaleampi. | Pitkä haalea oranssi häntä. |

Kaikissa: täynnä ja juuri alkaneessa jaksossa (alle 10 % kulunut) merkkiä ei
ole, koska tahtia ei arvioida. Reilusti edellä nousee edelleen Käyttö-kohdan
toiselle riville sanoin ("Claude: tällä tahdilla täynnä huomenna n. 13.40"),
joten merkin ei tarvitse kantaa hälytystä. Korkeassa kontrastissa Sävy nojaa
paksuuteen, koska radan kaksi harmaata eivät erotu toisistaan.

Yläpalkki: Näkymä (Keskustelu, Käyttö, **Näyte**: jokainen tila ja teema
rinnakkain 24 px, suurennettuna, 36 px ja palkkina), Sivupalkki, Nimessä,
Tahti seuraa, Tilanne (kierroksen 6 tilat ja uusi Jakso alkoi juuri). Luvut
ovat keksittyjä; "nyt" on to 17.12. klo 12.00, viikko alkoi ma 14.12. klo 7
(kulunut 46 %).

## Rakentaminen

Hakemistossa `design-system/prototypes`:

```sh
node build-round.mjs rounds/2026-12-17-kaytto-7-k5vjtt
node check-round.mjs rounds/2026-12-17-kaytto-7-k5vjtt --out <oma-hakemisto>
```

Korkea kontrasti: `?theme=contrast`, tai Näyte-näkymä, joka näyttää kaikki
kolme teemaa vierekkäin.
