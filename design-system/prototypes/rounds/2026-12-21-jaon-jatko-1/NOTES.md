# Jaetun tuotoksen jatko, kierros 1

1. **Valikossa**: kaikki on kortin jakovalikossa. Taso, ihmiset, avaamiset, vastaukset ja uuden version jako. Vastaanottaja vastaa otsakkeen *Vastaa*-valikosta.
2. **Tuotoksen yllä**: valikko vain jakaa. Avaamiset, vastaukset ja uusi versio ovat avatun tuotoksen yllä. Vastaanottajan *Hyväksy* ja *Pyydä muutoksia* ovat samassa paikassa.
3. **Omassa paneelissa**: valikkoa ei ole. Jakokuvake avaa Jako-paneelin, jossa ovat myös versiot ja tapahtumat. Vastaanottajalla on ennen sisältöä avaussivu ja sisällön vieressä vastauspaneeli.

**Suositus: 2 Tuotoksen yllä.** Kysymykset Jarille ovat lopussa.

Issuet `shared-output-lifecycle`, `shared-output-responses`,
`shared-output-read-receipts` ja `shared-output-reach-and-administration`.
Lähtökohta on toteutettu kokeellinen jako (`share-within-server`). Jari ei ole
päättänyt, rakennetaanko näitä; tämä kierros on päätöstä varten.

**Akseli: kuinka suuri osa jakamisesta on kortin jakokuvakkeessa ja kuinka
suuri omassa paikassaan.**

| Suunta | Milloin oikea | Hinta |
| --- | --- | --- |
| 1 Valikossa | Jaetaan harvoin ja muutamalle; halutaan pienin muutos nykyiseen | Neljä ihmistä ei enää mahdu valikkoon vierittämättä, kun kortti on matalalla. Vastaanottajan vastaus on yhden painalluksen takana, vaikka se on syy, miksi hän tuli |
| 2 Tuotoksen yllä | Jakaminen on hyväksyttämistä: vastaus ja sen kohde näkyvät yhdessä | Rivistö vie korkeutta sisällöltä, puhelimessa noin puolet näkymästä avattuna (jakajan rivistön saa kiinni). Seuranta vaatii tuotoksen avaamisen |
| 3 Omassa paneelissa | Jaetaan paljon ja monta versiota; historiaa halutaan lukea | Eniten uutta pintaa. Jakaja näkee joko jaon tai tuotoksen, ei molempia, ja yksinkertainenkin jako avaa koko paneelin |

Suositus 2, koska siinä jo valittu jakovalikko (kierros 4, Sirut) pysyy
pienenä ja muutospyyntö luetaan sen sisällön vieressä, jota se koskee.
Suunnan 3 tapahtumalista toistaa ihmisten rivit eikä ansaitse paikkaansa näin
pienellä vastausmäärällä.

## Rakentaisinko

| Jatko | Kanta | Miksi |
| --- | --- | --- |
| Elinkaari | **Kyllä, ensin** | Nyt jako katoaa vastaanottajalta selityksettä, ja korjattu versio vaatii ihmisten valitsemisen uudelleen. Vientitiedoston poiston pitää päättää jako. *Päivitä jako* on tärkein; *Jaa samoille* ja keskustelun ihmiset ovat pieniä esitäyttöjä samaan lomakkeeseen |
| Vastaukset | **Kyllä, toisena** | Hyväksyttäminen oli koko jaon lähtösyy, ja se hoidetaan nyt Habitatin ulkopuolella |
| Lukukuittaukset | **En vielä** | Vastaus kertoo enemmän kuin avaaminen, ja kuittaus tekee jokaisesta avaamisesta kollegalle näkyvän teon. Vain *Uusi*-merkintä ja Tuotosten luku kannattaa tehdä heti; ne näkyvät vastaanottajalle itselleen |
| Ulottuvuus ja ylläpito | **Osittain** | Ylläpitäjän lista ja lopetus kyllä, ennen kuin jako poistuu kokeellisista. *Kaikki palvelimella* ja päättymispäivä vasta, kun joku tarvitsee niitä |

## Sivu

Lab-palkissa valitaan, kuka katsoo ja missä tilanteessa. Tarina on yksi:
**Aino** jakaa hinnaston, **Matti** saa sen ja **Kaisa** ylläpitää palvelinta.
Yhden teko näkyy muille, kun katsojaa vaihtaa; *Tilanne* aloittaa alusta.

- **Ennen jakoa**: tasot, *Keskustelun ihmiset* -esitäyttö, *Kaikki palvelimella*, päättymispäivä.
- **Jaettu, vastauksia**: Sanna pyytää muutoksia, Jussi hyväksyi, Leena avasi, Matti ei ole avannut. *Vie agentille* vie lainauksen viestikenttään. Mattina jaon voi avata ja siihen voi vastata.
- **Uusi versio valmis**: *Päivitä jako* siirtää ihmiset ja sulkee vanhan; *Jaa samoille, pidä aiempi…* avaa valinnan esitäytettynä.
- **Jako päivitetty**: avaamiset ja vastaukset alkavat alusta. Matille *Uusi versio* ja ”Hyväksyntäsi koski aiempaa versiota”.
- **Kaikille, päättyy**: jakaja näkee avanneiden määrän, ei nimiä; vastanneen nimi näkyy.
- **Jako peruttu**: Matin listalla *Eivät enää aukea*, jossa ovat myös päättynyt jako ja poistettu tuotos. Rivin voi poistaa listalta.
- **Palvelin tauolla**: jaot eivät aukea mutta säilyvät; jakaja voi silti perua.

Avaamisen näkyminen kerrotaan ennen avaamista: suunnassa 1 yhdellä rivillä
listan yläpuolella, suunnassa 2 avaamattoman jaon rivillä ja suunnassa 3
omalla avaussivulla. Avaaminen kirjautuu vasta, kun sisältö on näkyvissä.

Ylläpitäjän lista (Asetukset › Käyttäjät ja pääsy) on sama kaikissa
suunnissa. Se näyttää tuotoksen nimen, jakajan, tason, saajien määrän ja
voimassaolon sekä *Lopeta jako…*, mutta ei avaa sisältöä eikä näytä saajien
nimiä, avaamisia tai vastauksia.

Tuotannon osat: sovelluskehys ja sivupalkki, OfferCard, OfferActions,
ViewHeader, ViewSplit, ConversationTimeline, Composer, ServerAccess,
PeopleList, SectionCard, Segmented, Callout, Surface, ControlButton ja
PersonAvatar sekä jakovalikon ja Tuotokset-sivun luokat. Lomake, seuranta,
vastaus ja paneeli ovat kierroksen omia. Asetusten navigaatio on koottu
tuotannon luokilla. Jakovalikko on ei-modaalinen, jotta valitsin toimii sen
ollessa auki, ja puhelimessa se päättyy valitsimen yläpuolelle. Henkilöt ja
sisältö ovat keksittyjä.

## Mitä näkymä olettaa hostilta

- Gateway säilyttää päättyneen jaon syyn ja ajan vastaanottajakohtaisesti, kunnes rivi poistetaan listalta, ja päättää jaon, kun vientitiedosto poistuu.
- *Päivitä jako* on yksi kirjoitus: uusi jako ja vanhan päättäminen onnistuvat tai epäonnistuvat yhdessä. Myös päättymispäivä siirtyy.
- Vastaus tallentuu jaon viereen ja sidotaan jaetun kopion tiivisteeseen. Vastauksen voi vaihtaa, kunnes jako päättyy; vain viimeisin säilyy.
- Keskustelun ilmoitus piirretään jakajan selaimessa gatewayn tiedosta. Se ei mene agentin historiaan eikä näy keskustelun muille osallistujille.
- Ensimmäinen onnistunut avaus kirjataan kopiota ja vastaanottajaa kohti. Se ei anna eikä poista pääsyä.

## Kysymykset Jarille

1. Rakennetaanko näistä mitään, ja jos, riittävätkö elinkaari, vastaukset ja ylläpitäjän lista? (Suositus: kyllä, siinä järjestyksessä.)
2. Mikä suunta? (Suositus 2.)
3. Näkeekö jakaja, kuka on avannut? (Suositus: ei vielä.)
4. *Vie agentille* vie lainauksen viestikenttään, josta jakaja lähettää sen. Vai lähteekö se suoraan? (Suositus: kenttään, koska pyyntöön haluaa usein lisätä oman kannan.)
5. Näkeekö ylläpitäjä saajien nimet vai vain määrän? (Suositus: määrän. Aiempi suunnitelma näytti nimet avattaessa.)

## Rakentaminen ja tarkistus

```
npm ci --prefix web
node design-system/prototypes/build-round.mjs rounds/2026-12-21-jaon-jatko-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright \
  node design-system/prototypes/check-round.mjs rounds/2026-12-21-jaon-jatko-1 --out <kuvahakemisto>
```

URL: `?v=` suunta (1–3), `?theme=light|dark|contrast`.
