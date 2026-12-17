# Näkymän vastaukset viestiin, kierros 1

Issue `view-replies`. Agentti näyttää kahdeksan tehtyä kuvaa (tai kolme
lyhyttä leikettä), ja ihminen vastaa jokaiseen: pidä, tee uudelleen tai
kommentti. Nyt vastaukset kopioidaan käsin, koska näkymä ei voi lähettää
mitään keskusteluun.

**Akseli:** kuka piirtää vastauspainikkeet ja kuka kirjoittaa tekstin, joka
päätyy viestikenttään.

**Tuotannosta sellaisenaan:** AppShell, WorkspaceRail, AgentHeader,
ConversationTimeline, Composer, ViewSplit, ViewHeader, ViewOfferCard,
OfferCard, OfferActions, ControlButton, Surface ja vastaamisen palat
(`OfferReplyButton`, `ComposerQuote`, `SentQuote`). **Kierroksen omaa:**
kuvitteelliset kuvat (SVG), agentin oma näkymä (1), Habitatin
arviointiruudukko (2) ja kortin vastausruudut (3).

Labipalkki: aineisto (8 kuvaa, 3 leikettä tai *Muu käyttö*), tila
(1 Osittain vastattu, 2 Viestikentässä, muokattu, 3 Lähetetty, suunnan 1 ja 2
omat poikkeustilat) ja teema (Päivä, Yö, Korkea kontrasti). Kaikki toimii
myös tilasta toiseen: vastaa, vie, muokkaa kenttää, lähetä.

## Suunnat

| Suunta | Kuka piirtää | Kuka kirjoittaa tekstin | Muu käyttö | Uutta tuotteeseen |
| --- | --- | --- | --- | --- |
| 1 Otsakkeen painike | Agentin HTML-näkymä | Näkymän skripti, omassa muodossaan | Lomake (kesäkampanjan brief) | Ensimmäinen kanava näkymästä sovellukseen |
| 2 Habitat piirtää | Habitat paneelissa | Habitat vastauksista | Hyväksyntä (neljä ostolaskua: Hyväksy / Pidätä) | Uusi tarjouksen laji ja sen skeema |
| 3 Kortin rivit | Habitat kortilla | Habitat vastauksista | Valinta (kolme logoa, valitse yksi) | Vastausvaihtoehdot tiedostotarjoukseen |

### 1 Otsakkeen painike

Näkymä on agentin omaa HTML:ää omine painikkeineen; Habitat ei näe niistä
mitään. Näkymän otsakkeessa on Habitatin painike **Vie vastaukset
viestiin** (kapeassa paneelissa ja puhelimessa pelkkä kuvake). Painallus
pyytää näkymältä sen yhteenvedon, ja teksti tulee viestikenttään sellaisena
kuin näkymä sen kirjoitti (kierroksessa agentin oma muoto `PIDÄ:` /
`UUDELLEEN:` / `AVOIN:`). Kentässä teksti on muokattavissa, sen yllä on
lainaus "Vastaukset näkymästä · Kevätkampanjan kuvat" ja rivi "Teksti tuli
näkymästä, jonka agentti kirjoitti. Lue se ennen lähettämistä · 268/4 000".
Mitään ei lähetetä itsestään. Toinen painallus korvaa saman näkymän
aiemmin tuoman tekstin ja jättää ihmisen omat sanat paikalleen.
Puhelimessa paneeli sulkeutuu ja kenttä saa fokuksen, kuten tiedostorivin
vastaa-painikkeessa.

Poikkeustilat: *Näkymällä ei yhteenvetoa* (vanha näkymä ei vastaa: "Näkymä
ei antanut vastauksia…") ja *Yli pituusrajan* (5 312 merkkiä, raja 4 000:
Habitat ei lyhennä, koska lopusta katoaisi vastauksia, vaan pyytää
agenttia tiivistämään).

**Luottamusraja:** näkymän skripti kirjoittaa tekstin, eikä Habitat voi
tarkistaa sitä. Turva tulee siitä, että siirron aloittaa aina Habitatin
oma painike (eleeseen hiekkalaatikon sisällä ei voi luottaa), kanava on
kapea (vain pelkkää tekstiä, pituusraja, kertakäyttöinen haaste kuten
upotuksen estoilmoituksessa), teksti näkyy ennen lähettämistä eikä
koskaan lähde itsestään. Ihminen lähettää sen omana viestinään. Jäljelle
jää, että näkymä voi kirjoittaa johdattelevaa tekstiä (esimerkiksi
ohjeen agentille), jota ihminen ei huomaa pitkästä tekstistä. Tämä on
ADR 0032:n ensimmäinen kanava näkymästä sovellukseen päin, joten se
tarvitsee ADR-muutoksen. Yleisin suunnista: mikä tahansa lomake käy, mutta
jokaisen agentin on osattava kirjoittaa yhteenveto, ja muoto vaihtelee.

### 2 Habitat piirtää

Agentti antaa vain tiedot: viennin tiedostot, kysymyksen ("Kerro jokaisesta
kuvasta…") ja sallitut vastaukset (enintään muutama lyhyt nimi,
kommentti sallittu tai ei). Kortti kertoo "8 kuvaa · arvioitava · 5/8
vastattu", ja pienoiskuvissa on vastauksen väripiste. Paneelissa Habitat
piirtää ruudukon tuotannon tokeneilla: kuva, tiedostonimi, vastauspainikkeet
ja kommentti. Alapalkissa "5/8 vastattu" ja **Vie vastaukset viestiin**,
viennin jälkeen **Päivitä viestiin**. Habitat kirjoittaa tekstin samassa
muodossa kaikille käytöille (`- kampanja-02.png: tee uudelleen, "…"`), ja
se on kentässä muokattavissa ennen lähettämistä. Vastaukset ovat selaimen
luonnosta, kunnes ne lähetetään.

Poikkeustila *Agentin tiedot eivät kelpaa*: 14 tiedostoa, raja 12. Kortti
kertoo syyn eikä avaudu.

**Luottamusraja:** agentin koodia ei ajeta lainkaan. Agentin merkkijonot
(kysymys, vastausten nimet, tiedostonimet) näytetään tekstinä ja
rajataan pituudeltaan; painallus on Habitatin oma ele. Teksti on Habitatin
kirjoittamaa, joten siinä ei ole agentin piilottamaa sisältöä. Daemon voi
myös tarkistaa, että vastatut polut kuuluvat tarjoukseen, kuten
tiedostorivin vastauksessa nyt. Hinta: uusi tarjouksen laji, skeema
`contracts/v1/`:ssä ja kasvava sanasto. Lomake vaatisi kenttätyypit, ja
siitä tulisi lomakemoottori.

### 3 Kortin rivit

Ei näkymää. Tiedostotarjouksen kortissa on kysymys ja ruudukko, jossa
jokaisella tiedostolla on Pidä- ja Tee uudelleen -kuvakepainike sekä
kommentti (kortin alle avautuva kenttä). Vastaukset kertyvät heti
viestikentän lainaukseen ("Vastaukset 5/8 · Kevätkampanjan kuvat"), jossa
jokaisen voi poistaa ✕:llä; kenttä jää ihmisen omille sanoille. Ilman omaa
tekstiä lainauksessa on **Lähetä vastaukset**, koska tuotannon Lähetä
vaatii tekstiä. Lähetetyssä viestissä on lainaus tiedostopakettiin ja
Habitatin kirjoittama lista; kortin ruuduissa näkyy "Lähetetty: pidä".
Valinnassa (logot) painike on "Valitse tämä", ja toisen valinta poistaa
edellisen.

**Luottamusraja:** sama kuin suunnassa 2, ja pienempi pinta: tiedostot ovat
pelkkiä tiedostoja, eikä paneelia tai uutta tarjouksen lajia tarvita.
Vastaus on jatkoa nykyiselle tiedostorivin vastaukselle (`reply_to
{offer, path}`), jonka daemon jo tarkistaa tarjouksen manifestia vasten.
Hinta: kortti kasvaa; yli kahdeksan tiedostoa ei mahdu siististi
keskusteluun, eikä lomake sovi korttiin lainkaan.

## Suositus

**Suunta 3 ja sen jatkeena suunnan 2 ruudukko saman tarjouksen
paneelissa,** ei uutta tarjouksen lajia. Agentti antaa
tiedostotarjoukselle sallitut vastaukset (esimerkiksi `--answers
"Pidä,Tee uudelleen"`, kommentti sallittu). Habitat piirtää ne kortille,
kun tiedostoja on enintään kahdeksan, ja muuten avatun tarjouksen
paneeliin ruudukkona. Vastaukset kertyvät viestikentän lainaukseen kuten
suunnassa 3, eikä erillistä "Vie"-askelta tarvita. Syyt:

- Ei uutta luottamuskanavaa. Agentin koodia ei ajeta, teksti on Habitatin
  kirjoittamaa ja polut tarkistetaan nykyisellä `reply_to`-reitillä.
  ADR 0032:n eristys pysyy ennallaan.
- Mediakatselmointi, hyväksyntä ja valinta mahtuvat samaan pieneen
  sanastoon (vastaus tiedostoa kohden, yksi valinta, kommentti).
- Ihminen näkee aina, mitä lähtee, ja lähettää sen itse.

Suunta 1 jätetään myöhemmäksi lomakkeita varten. Sen kanava kannattaa
rakentaa vasta, kun lomake on oikea tarve, koska se tekee näkymästä
ensimmäistä kertaa lähteen sovellukseen päin.

## Kysymykset Jarille

1. Riittääkö katselmoinnin, hyväksynnän ja valinnan sanasto vai onko
   lomake (suunta 1) heti tarpeen?
2. Kertyvätkö vastaukset suoraan kenttään (3) vai erillisellä "Vie"
   -painalluksella (1, 2)? Suunta 3 on nopeampi, mutta lainaus kasvaa.
3. Missä keskeneräiset vastaukset säilyvät: selaimen luonnoksessa
   (kierroksen oletus, katoaa toiselle laitteelle) vai daemonin tallessa?

## Mitä näkymä olettaa hostilta

Tiedostotarjouksen manifesti (polut, lajit, pienoiskuvat) kuten nyt; 2 ja
3 lisäksi tarjoukselle annetut sallitut vastaukset ja kysymys; 1 näkymän
yhteenvedon kanava ja sen pituusraja. Lähetetty viesti kantaa
`reply_to`-viittauksen tarjoukseen kuten nyt.

## Rakentaminen

```
node design-system/prototypes/build-round.mjs rounds/2026-12-17-nakyman-vastaukset-vq3m8t
node design-system/prototypes/check-round.mjs rounds/2026-12-17-nakyman-vastaukset-vq3m8t --out <kuvahakemisto>
```

Tulos `design-system/prototypes/dist/2026-12-17-nakyman-vastaukset-vq3m8t/offline.html`;
suunnat 1 Otsakkeen painike, 2 Habitat piirtää, 3 Kortin rivit.
