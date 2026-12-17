# Jakaminen palvelimen sisällä, kierros 4: Toinen askel

Kierroksella 3 (`2026-12-17-sisainen-jako-3-wf9pbk`) Jari valitsi suunnan
2 Toinen askel: painikkeet toimivat paremmin, mutta ikkuna pomppasi
vaiheesta toiseen (aukesi ensin alas, sitten ylös), ja tasomerkki ei ollut
kortin alarivillä linjassa. Tämä kierros korjaa molemmat ja riffaa toista
askelta eli ihmisten valintaa.

**Tuotantoa sellaisenaan** kuten kierroksella 3: ViewOfferCard ja
FileOfferCard ViewVisibilityn kanssa, ViewHeader ja OfferActions,
OfferSeen, ViewSplit, AppShell, WorkspaceRail, ConversationTimeline,
Composer, PersonAvatar, ControlButton ja `ah-choice-popover`, joka on
puhelimessa alareunan levy.

**Kierroksen omaa:** tasovalitsin maapallon paikalla, ensimmäinen askel
(neljä tasoa, Valitut henkilöt ›), toinen askel kolmena riffinä, sisäisen
tason merkki tietorivillä ja omistajan rivi kortilla jaon jälkeen.

## Kaksi korjausta, kaikissa riffeissä

**Ikkuna ei liiku askelten välillä.** Puoli (kortin alle tai yläpuolelle)
valitaan kerran, kun valikko avataan: alle, jos siellä on tilaa toisen
askeleen korkeudelle (520 px) tai enemmän kuin yläpuolella, muuten
yläpuolelle. Ariaa ei päästetä kääntämään sitä (`shouldFlip={false}`), ja
korkeus on varattu toiselle askeleelle heti avattaessa, joten Valitut
henkilöt › ja Takaisin eivät liikuta kumpaakaan reunaa. Ensimmäisessä
askeleessa jaetun version huomautus on varatun tilan pohjalla, siellä missä
toisen askeleen painikkeet ovat. Puhelimessa levyllä on yksi kiinteä
korkeus. Lab-palkin Kortti ylhäällä / keskellä / alhaalla vierittää
keskustelua; tarkistettu kaikissa kolmessa riffissä ja kolmessa
kohdassa 1440 ja 390 px leveänä: reunat ovat samat askeleessa 1 ja 2.

**Tasomerkki on linjassa.** Kierroksella 3 merkki oli kortin tietorivillä
`inline-flex`-kääreen sisällä, joka ohitti OfferSeenin
`vertical-align: -2px`:n; merkki oli 2 px tekstin keskiviivan yläpuolella.
Nyt kääre on `display: contents`, merkki on tuotannon lukon tavoin rivin
suora lapsi ja lukumäärän rivikorkeus on kuvakkeen korkeus. Mitattu: Vain
sinä, Valitut henkilöt (myös 31), Kaikki palvelimella ja Julkinen linkki,
kortilla ja paneelin otsakkeessa, Päivä, Yö ja Korkea kontrasti, 1440 ja
390 px: kuvakkeen keskikohta on 0,0 px tekstin keskikohdasta, kuten
tuotannon lukossa.

## Riffit toiselle askeleelle

| Riffi | Miten valitaan | Kun valittuja on 32 | Näppäimistö |
| --- | --- | --- | --- |
| 1 Sirut | Nimikentässä valitut siruina; alla rastilista ryhmissä Tällä jaolla, Jaat usein, Muut palvelimella | Kentässä kuusi uusinta sirua ja +26, joka avaa kaikki (kenttä vierii) | Nuolet ja Enter rastittavat, Askelpalautin tyhjässä kentässä poistaa uusimman sirun |
| 2 Kaksi osaa | Ylhäällä Näkevät tämän (Poista rivillä; poistettu jää yliviivattuna, Palauta), alhaalla Lisää henkilöitä: nimikenttä ja muut palvelimella, Lisää rivillä | Viisi ensimmäistä ja Näytä kaikki 32 | Nuolet ja Enter lisäävät alemmasta listasta; Sarkain ylemmän rivin Poista-painikkeisiin |
| 3 Tiivis | Yhden rivin rastit, tila lyhyenä oikealla (hyväksyi, avasi, ei avannut); ensin tällä jaolla ja viimeaikaiset, koko palvelin aakkosotsikoin vasta Näytä kaikki 36 käyttäjää -painikkeesta; otsakkeessa "N valittu" | Kahdeksan ensimmäistä, Näytä kaikki | Kuten 1 |

Kaikissa: haku etunimen, sukunimen tai tunnuksen alusta ilman ääkkösten
eroa, kaksi Mattia erotetaan tunnuksella, Kaisa (tili poistettu) näkyy
yliviivattuna ja hänet poistetaan listalta samalla tavalla kuin muut,
mikään ei muutu ennen Jaa / Tallenna -painiketta, alarivi kertoo "Kun
painat, lisäät 2, poistat 1", painike on pois käytöstä, kun muutoksia ei
ole, Esc tyhjentää kentän, toinen Esc palaa tasoihin ja kolmas sulkee
valikon, jolloin fokus palaa tasovalitsimeen. Jaon jälkeen kortin rivi
kertoo "Jaettu juuri: Matti" tai "Matti hyväksyi · Sanna pyytää muutoksia
· jaettu juuri: Marko · 1 avannut · 1 ei vielä avannut".

Lab-palkki: 1 Ennen jakoa, 2 Jaettu, vastauksia tullut, 3 Jaettu 32
henkilölle; Kortti ylhäällä / keskellä / alhaalla; Osoitin kortilla;
teemat.

## Erot tuotantoon

Kuten kierroksella 3: valitsimen kuvake, nimi ja vihje ovat kierroksen
muutos; paneeli on ViewPanelin merkintä ilman ViewFramea; kortin
vastauspainike puuttuu; kiskon, otsakkeen ja kentän fixturet ovat
kierroksen omia. Levyn alareunassa on 64 px tilaa vertailun valitsimelle.

Tuotannon `Button` ei välitä `data-*`-attribuutteja eikä `isDisabled`ia,
joten kierroksen 3 Jaa / Tallenna näytti aina käytettävältä; tämä kierros
käyttää ControlButtonia, jonka `isDisabled` näkyy.
