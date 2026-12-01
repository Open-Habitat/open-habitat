# Design-kierros

Jari suunnittelee käyttöliittymän ulkoasun design-tekoälyn kanssa. Repo antaa
keskustelulle ajantasaisen kuvan tuotteesta ja ottaa palautetun designin
vastaan. Kierroksen tarkoitus on pitää vedokset, [designin kuvaus](design.md)
ja toteutus samoina: designer tietää, mitä sovelluksessa on, ja toteuttaja
pystyy osoittamaan, miten tulos vastaa suunnitelmaa.

## Designin lähteet

`drafts/` sisältää nykyisen ulkoasun: sommittelun, mitat ja esitystilat.
[design.md](design.md) täydentää vedoksia käytöksellä, rehellisyysvaatimuksilla
sekä Jarin kanssa sovituilla poikkeamilla perusteluineen. Tuotantokomponentit,
tokenit ja Storybook toteuttavat tätä designia. Toteutuksen ero vedokseen on
korjattavaa tai Jarin ratkaistava poikkeama; se ei itsessään muuta suunnitelmaa.

Designia päivitetään samoihin tiedostoihin, ja aiemmat versiot jäävät
Git-historiaan, jotta seuraavalla kierroksella on yksi suunnittelukohde. Jos
vedos ja sovittu käytös ovat ristiriidassa, handoffin arvio selvittää, mikä
muuttuu ja miksi.

## Mitä designer saa

Designer ei näe sovellusta, joten paketti on hänen ainoa kuvansa siitä. Sen
lähtökohta on versioitu tilainventaario: näkymät ja käyttäjälle näkyvät tilat,
myös virheet, epävarmuus ja kontrollien olennaiset vuorovaikutustilat,
puhelimessa ja työpöydällä, kaikissa kolmessa teemassa.

Inventaariota ylläpitää paketin kokoaja, ei kehittäjä. Paketti kootaan omassa
worktreessä, joka lukee edellisen paketin commitista alkaen tehdyt muutokset ja
täsmäyttää inventaarion koodin nykytilaan (reitit, storyt, labin
fixture-skenaariot). Uusi tila löytyy siis koodista paketin kokoamisen
yhteydessä, eikä kenenkään tarvitse muistaa lisätä sitä; gatessa tätä ei
tarkisteta. Labista puuttuva tila näkyy kattavuusaukkona, jotta se ei katoa
suunnittelusta.

Inventaarion toistettavat tilat tallennetaan yhdellä komennolla synteettisestä
labista. Designer työstää HTML:ää, joten pääaineisto on itsenäisesti avautuva
HTML-palanen: tilaa esittävä alue tyyleineen, fontteineen ja ulkoasun
säilyttämiseen tarvittavine ympäristöineen. Kierroksen fokusnäkymistä mukana
on koko sivu. Kuvat palvelevat ihmisen katselmointia. Tallenteet voi luoda
uudelleen lähdecommitista, joten niitä ei commitoida, ja paketti kirjaa
commitin.

Paketti näyttää myös, mikä muuttui edellisen paketin jälkeen, ja yhdistää
muutokset tiloihin ja tallenteisiin: Git-historia antaa muutokset, inventaario
niiden yhteyden käyttöliittymään. Paketin `MANIFEST.md` kirjaa commitin, johon
asti se on ajan tasalla; sama commit kirjataan kierroksen issueen ja paketin
kokoajan kierrosluetteloon, josta seuraava kokoaja aloittaa. Kun riviä ei vielä
ole, paketti esittää koko inventaarion uutena ja aukkolistan muutoslistan
sijaan. Designeriltä pyydetään kommentti jokaiseen esitettyyn muutokseen. Aukot
näkyvät molempiin suuntiin: toteutettu tila ilman vedosta ja vedoksen tila
ilman toteutusta.

Zip-pakettiin tulevat inventaario, tallenteet, muutos- ja aukkolistat,
nykyinen design, komponentit, tokenit ja viitatut issuet. Kierroksen issueen
jäävä brief kertoo fokuksen ja ongelmat perusteluineen. Pysyvät odotukset,
kuten kontrollien olennaisten tilojen suunnittelu, kuuluvat tähän
ylläpidettyyn ohjeeseen, koska brief poistuu issuen mukana. Jari vie paketin
design-työkaluun ja käy suunnittelukeskustelun siellä.

Designer suunnittelee jokaisen keskustelulohkon esitystilat. Agentti kartoittaa
lohkojen merkitykset ja toimittaa esimerkit suunnitteluaineistoksi, sitten
toteuttaa suunnitelmat yhteisiin komponentteihin ja katalogiin. Vedokset ovat
simuloidulla tiedolla toimivia sommittelumalleja; niiden prototyyppilogiikkaa
ei kopioida sovellukseen.

## Palautuksesta toteutukseksi

Palautus arvioidaan pyyntöä vasten ennen kuin toteutusta suunnitellaan, joten
ensin paikannetaan kierroksen issuen `REQUEST.md`, `RESULT.md` ja paketin
lähdecommit. Arvio erottaa toisistaan sommittelun, tilojen merkitykset, hostin
todettavissa olevat faktat ja ehdotetun komponentti-API:n. Se selittää
ristiriidat sovitun käytöksen tai rajapintojen kanssa sekä puuttuvan
lähtötiedon aiheuttamat väärinkäsitykset. Jarin kanssa sovitaan, mitä
toteutetaan, lykätään tai hylätään ja miksi, ennen kuin palautus korvaa
nykyisen designin.

Vedosten esitystä verrataan edelliseen versioon tilakaappauksilla, koska
HTML-diffi ei kerro ulkoasun muutosta. Vain samalla sisällöllä ja tilalla
otettuja kuvia kutsutaan vastaaviksi vertailupareiksi; muuttuneet esimerkkitilat
nimetään erikseen.

Designissa löytyvä uusi toiminto tai ominaisuus kirjataan erikseen ehdokkaaksi
issueiden lajitteluun. Näin hyödyllinen löydös säilyy eikä vedoksen mukana
synny huomaamatta uutta tuotelupausta. Toteutusissuet johdetaan
handoff-arviosta, ja palautus päivittää yhteistä designia.

## Miten vastaavuus osoitetaan

Toteutus rakennetaan yhteisistä komponenteista ja tokeneista. Tilainventaarion
yhteydessä ylläpidetty maamerkkikartta yhdistää vedoksen ja tuotannon vastaavat
elementit. Samassa tilassa, sisällöllä, teemalla ja näyttöleveydellä verrataan
niiden laskettuja tyylejä ja mittoja sekä vuorovaikutteisten elementtien rooleja
ja nimiä. Väärä reunaviiva ja puuttuva painike päätyvät näin eroraporttiin.

Vertailun kohde on tarkoitettu, yhtenäinen design. Design-tekoäly tuottaa
HTML:ää ilman yhteisiä komponentteja, joten saman elementin eri esiintymiin
voi jäädä pieniä tahattomia mitta- ja tyylieroja. Ne sivuutetaan, kun yhteinen
ratkaisu käy ilmi vedoksista ja tokeneista. Tuotannon komponentti toteuttaa
ratkaisun johdonmukaisesti; jokaista vedoksen pikselipoikkeamaa ei kopioida
eikä hyväksytetä erikseen. Eroa arvioidaan sen merkityksen perusteella, sillä
myös tarkoituksellinen tilaero voi olla pieni.

Mittaus kertoo vain vertaamistaan ominaisuuksista; kuvaparit antavat Jarille
kokonaisuuden arvioitavaksi, eikä mittaus korvaa niiden ihmistulkintaa.
Raportissa aukko ei ole onnistunut vertailu. Aukoksi jää tila, jolta puuttuu
vastine maamerkkikartasta tai toistettavasta labista, ja samoin sisältöero:
vedosten simuloituja keskusteluja ei pidetä samana keskusteluna kuin labin
historiaa. Sovittu poikkeama erotetaan korjattavista eroista täsmällisellä
design.md-viitteellä.

Kierroksen issueen jäävät raportti, vertailtujen revisioiden tunnisteet ja
versionhallinnan ulkopuolelle tallennettujen kuvien sijainti.

Kierros on valmis, kun vedokset ja design.md kuvaavat sovitun lopputuloksen
ja toteutuksen vertailussa ei ole ratkaisemattomia eroja. Keskeneräisessä
kierroksessa erot ja kattavuusaukot jäävät näkyviksi jatkotöiksi. Brief,
handoff-arvio ja vertailun tulos muodostavat seuraavan kierroksen lähtökohdan.
Muu työ etenee [repositorion ohjeen](../AGENTS.md) mukaan.

## Työkalujen nykytila

[Tilainventaario](../web/lab/inventory.json), joka yhdistää tilat ja maamerkit,
[palasten tallennus](../web/lab/capture-inventory.mjs) ja
[mittausvertailu](../web/lab/measure-fidelity.mjs) ovat käytössä. Synteettisen
labin käynnistyttyä komento
`PLAYWRIGHT_BROWSERS_PATH="$HOME/.cache/ms-playwright" node web/lab/measure-fidelity.mjs .cache/lab/<kierros>/pairs`
kirjoittaa `report.md`:n, koneellisesti luettavan `report.json`-tiedoston ja
AVIF-parit.

Mittaustulos syntyy vain inventaarion toistettaville ja maamerkein
kartoitetuille tiloille, ja inventaarion esitykset ovat vaalea ja tumma teema
työpöydällä ja puhelimessa; korkea kontrasti puuttuu niistä vielä. Kartta
laajennetaan seuraavan design-kierroksen fokukseen ennen kuin sitä tulkitaan
kattavaksi.
