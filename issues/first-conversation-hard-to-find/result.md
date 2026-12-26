# Mihin työtilaan uusi keskustelu menee, kierros 2

Kierros odottaa valintaa. Havainnot, hinnat ja toteutuksen tarpeet ovat
muistiinpanoissa:
`design-system/prototypes/rounds/2026-12-25-ensisilmays-2-tyotila/NOTES.md`.
Kierros 1 (`2026-12-25-ensisilmays-1`) koski sitä, mitä ruutu sanoo ensin.

Akseli on, miten oikea työtila löytyy. Jokaisen suunnan voi avata plussalla,
kentällä tai molemmilla.

1. **Koti:** kaikki alkaa yhdestä työtilasta, ja agentti käy muissa sieltä.
2. **Lukee viestin:** sanat kertovat paikan, ja ehdotus syineen näkyy
   lähetysnuolen vieressä. Toimii ilman mallia.
3. **Näet paikan** (suositus, plus joka sivulla ja kenttä etusivulla): plus
   aloittaa siitä, missä olet, ja etusivulla painat yhtä neljästä viimeksi
   käyttämästäsi.

## Mitä näkymä olettaa

- Viimeksi käytetyt luetaan keskustelujen ajoista. Uutta tallennettavaa ei ole.
- Työtilan voi vaihtaa vapaasti ennen ensimmäistä viestiä. Sen jälkeen siirto
  on uusi keskustelu oikeassa paikassa, eikä tuotteessa ole sitä vielä.
- Suunta 1 tarvitsee uuden asetuksen (koti), suunnat 2 ja 3 eivät.

## Kysymykset ylläpitäjälle

1. Suunta: 1, 2 vai 3?
2. Plus, kenttä vai molemmat?
3. Tehdäänkö siirto ensimmäisen viestin jälkeen heti vai myöhemmin? Suositus
   on myöhemmin.
4. Vain suunnassa 1: saako ylläpitäjä osoittaa kodin muille?

Rakennettu sivu: `~/.local/state/oh-conductor/proto/first-look-2/offline.html`.

## Tarkistus

- `check-round.mjs`: kaikki suunnat vaaleana ja tummana, 1440 ja 390 px.
- Eristetty kehys (`sandbox="allow-scripts"`) ja Habitatin sisältökäytäntö,
  `#ah-theme=light|dark`, 1280 ja 390 px: jokainen näkyvä painike ja linkki
  kunkin suunnan ja hetken aloitusnäkymässä painettiin yksi kerrallaan ilman
  virheitä. Lopullisella versiolla ajettiin 1280 px vaaleana Plus ja Molemmat,
  1280 px tummana Kenttä ja 390 px tummana Molemmat. Muut parit ajettiin
  hieman aiemmalla versiolla.
- Näppäimistöllä: lähetys, paikan valinta, luettelo, haku ja Esc.

Kukaan tuotetta ennen näkemätön ei ole kokeillut suuntia, joten
hyväksymisehto uudesta ihmisestä on auki.

# Kierros 3, säie B: plus sivupalkissa

Säie odottaa valintaa. Hinnat, mitat, toteutuksen tarpeet ja *Yhdistämistä
varten*:
`design-system/prototypes/rounds/2026-12-26-ensisilmays-3-plus/NOTES.md`.
Etusivulla ei ole tässä säikeessä viestikenttää.

Akseli on, mitä painallus tuo.

1. **Heti kirjoittamaan** (suositus): uuden keskustelun sivu. Työtila lukee
   siinä ja vaihtuu yhdellä painalluksella ennen ensimmäistä viestiä.
2. **Paikka ensin:** työtilat napin kohdalle, todennäköisin saman sormen alle.
3. **Lappu päälle:** pieni kirjoituslappu sivun päälle. Lähetyksen jälkeen olet
   siinä, missä olit.

Kaikissa nappi on omalla rivillään eikä lue työtilaa. Alt+N toimii joka
sivulla. *Lisää työtila* ei ole enää plus.

## Plus: mitä näkymä olettaa

- Työtilan ehdotus luetaan sivusta ja keskustelujen ajoista. Uutta
  tallennettavaa ei ole, eikä mitään päätellä viestistä.
- Tyhjän keskustelun voi sulkea ja aloittaa toisessa työtilassa niin, että
  teksti seuraa mukana.
- Suunta 3 tarvitsee lähetyksen keskusteluun, jota ei avata.

## Plus: kysymykset ylläpitäjälle

1. Suunta: 1, 2 vai 3?
2. Saako *Lisää työtila* menettää plussansa? Suositus: saa.
3. Jäävätkö työtilarivien pienet plussat? Suositus: jäävät.

Rakennettu sivu: `~/.local/state/oh-conductor/proto/start-plus-3/offline.html`.

## Plus: tarkistus

- `check-round.mjs`: kaikki suunnat vaaleana ja tummana, 1440 ja 390 px.
- Eristetty kehys ja Habitatin sisältökäytäntö: hetkien aloitusnäkymän ja
  painetun plussan näkyvät painikkeet painettiin yksi kerrallaan ilman
  konsolivirheitä. Kuusi hetkeä ajettiin 1280 px vaaleana ja 390 px tummana,
  *Kesken toista* ja *Puhelin* myös 1280 px tummana ja 390 px vaaleana. Sen
  jälkeen muuttuivat vain suunnan 2 *Vaihda työtila* ja haun korostus, jotka
  tarkistettiin erikseen.
- Näppäimistöllä: Alt+N, lähetys, työtilan vaihto ja haku, kolme peräkkäin, Esc.
- Viesti päätyi näkyvissä olleeseen työtilaan joka suunnassa, myös kun
  käynnistys ensin epäonnistui.

Kukaan tuotetta ennen näkemätön ei ole kokeillut suuntia.

# Kierros 3, säie A: kenttä etusivulla

Kierros odottaa valintaa. Hinnat, mittaukset, toteutuksen tarpeet ja kohta
*Yhdistämistä varten* ovat muistiinpanoissa:
`design-system/prototypes/rounds/2026-12-26-etusivun-kentta-3/NOTES.md`.
Plus vasemmalla on oma säikeensä.

Akseli on, mikä etusivu on, kun siihen voi kirjoittaa.

1. **Sama kenttä:** keskustelun kenttä alhaalla kaikkine painikkeineen. Paikka
   on viimeksi käytetty työtila ja lukee kentän yllä. Lähetys vie keskusteluun.
2. **Pelkkä rivi** (suositus): yksi rivi ylhäällä. Paikka kysytään, kun tekstiä
   on. Lähetyksen jälkeen jäädään etusivulle, ja vastaus tulee siihen.
3. **Kirjoita tai etsi:** sama kenttä aloittaa uuden ja löytää vanhan. Kentän
   alla lukee, mitä Enter tekee.

Odottavat keskustelut eivät siirry juuri lainkaan, kun kenttä tulee otsikon
tilalle: enimmillään 22 px tietokoneella, puhelimessa ei yhtään.

## Kenttä: mitä näkymä olettaa

- Viimeksi käytetyt työtilat luetaan keskustelujen ajoista. Uutta asetusta ei
  ole.
- Keskustelu luodaan vasta lähetyksestä, ja viesti säilyy, jos agentti ei
  käynnisty.
- Suunta 2 lukee etusivulle viimeisen vastauksen tekstin. Nyt etusivu lukee
  vain tilannekatsauksen.

## Kenttä: kysymykset ylläpitäjälle

1. Suunta: 1, 2 vai 3?
2. Jäädäänkö lähetyksen jälkeen etusivulle? Suositus: kyllä.
3. Aukeaako ihmisen aivan ensimmäinen keskustelu silti itsestään? Suositus:
   kyllä.
4. Onko kenttä heti valmiina kirjoittamiseen tietokoneella? Suositus: kyllä.

Rakennettu sivu: `~/.local/state/oh-conductor/proto/start-field-3/offline.html`.

## Kenttä: tarkistus

- `check-round.mjs`: kaikki suunnat vaaleana ja tummana, 1440 ja 390 px.
- Eristetty kehys (`sandbox="allow-scripts"`), Habitatin sisältökäytäntö ja
  `#ah-theme=light|dark`, 1280 ja 390 px: jokainen näkyvä painike ja linkki
  hetkien aloitusnäkymissä painettiin yksi kerrallaan (5693 painallusta) ilman
  virheitä. Kaikki hetket ajettiin 1280 px vaaleana ja 390 px tummana, muissa
  pareissa kolme tilaa suuntaa kohti.
- Näppäimistöllä: lähetys, paikan valinta, listan nuolet, haku ja vanhan
  keskustelun jatkaminen.
- Puhelimen näppäimistö on piirretty. Oikealla puhelimella ei ole kokeiltu.

Kukaan tuotetta ennen näkemätön ei ole kokeillut suuntia.

# Kierros 4: oikea työtila kahdestakymmenestä

Kierros odottaa valintaa. Plussasta on valittu *Heti kirjoittamaan*. Laskelmat,
hinnat, mitat ja toteutuksen tarpeet:
`design-system/prototypes/rounds/2026-12-26-ensisilmays-4-tyotila/NOTES.md`.

Akseli on, miten oikea työtila on käden ulottuvilla ennen ensimmäistä viestiä.

1. **Vakiopaikat** (suositus): viisi tavallista nappeina, aina samoissa
   kohdissa. Loput ovat yhden painalluksen ja nimen alun takana.
2. **Nimestä:** iso nimi avaa luettelon, tavalliset ensin.
3. **Viestissä:** `#` ja nimen alku kirjoitetaan viestiin, ja paikka vaihtuu.

Kaikissa ehdotetaan avoinna olevaa työtilaa, muuten sitä, jota käytetään eniten.
Paikka on kiinni kentässä ja näkyy lähetykseen asti. Teksti ja liitteet säilyvät,
kun paikka vaihtuu.

## Työtila: mitä näkymä olettaa

- Käyttöpäivät neljältä viikolta luetaan keskustelujen ajoista, myös
  arkistoiduista.
- Suunta 1 tallentaa viiden järjestyksen henkilökohtaiseksi asetukseksi. Suunnat
  2 ja 3 eivät tallenna mitään.
- Tiedetään, mihin työtilaan viestissä nimetty `@`-tiedosto kuuluu.

## Työtila: kysymykset ylläpitäjälle

1. Suunta: 1, 2 vai 3?
2. Ehdotetaanko etusivulta tavallisinta eikä viimeisintä? Suositus: kyllä.
3. Vain suunta 1: saako järjestyksen tallentaa, ja kysytäänkö ennen kuin yksi
   viidestä vaihtuu? Suositus: kyllä molempiin.

Rakennettu sivu: `~/.local/state/oh-conductor/proto/start-workspace-4/offline.html`.

## Työtila: tarkistus

- `check-round.mjs`: kaikki suunnat vaaleana ja tummana, 1440 ja 390 px.
- Eristetty kehys ja Habitatin sisältökäytäntö, `#ah-theme=light|dark`: hetkien
  näkyvät painikkeet painettiin ohjelmallisesti yksi kerrallaan 1280 px vaaleana
  ja 390 px tummana (3926 painallusta) ilman virheitä. Sen jälkeen muuttuivat
  huomautusten paikka ja puhelimen mitat, jotka tarkistettiin näppäinkokeella ja
  kuvista.
- Oikeilla näppäimillä samassa kehyksessä: Alt+N, numerot, nimen alku, `#`,
  nuolet, Enter, Esc, uusi työtila, kumoaminen, lähetys ja kesken jäänyt viesti.
- Jokainen hetki ja suunta katsottiin kuvista 760, 900, 1280 ja 390 px leveänä.

Oikealla puhelimella ei ole kokeiltu, eikä kukaan tuotetta ennen näkemätön ole
kokeillut suuntia.

# Kierros: Habitat ilman etusivua

Valittu 26.12.2026: versio 3, *Siihen, missä olit*. Päätös on tiedostossa `item.md`. Perustelut, hinnat, luettelo etusivun nykyisistä
tehtävistä ja toteutuksen tarpeet:
`design-system/prototypes/rounds/2026-12-26-ilman-etusivua-1/NOTES.md`.

Akseli on, mihin tullaan. Missään versiossa ei ole Etusivu-nappia.

1. **Uusi keskustelu** (suositus): tyhjä kenttä, kuin olisi painanut plussaa.
   Odottavat ovat palstassa vieressä, puhelimessa kentän yllä.
2. **Työtilat:** ensin näkee, miten kaikki on. Plus on yhden painalluksen päässä.
3. **Siihen, missä olit:** viimeksi auki ollut, ensimmäisellä kerralla uusi
   keskustelu.

Vastaus kysymykseen: erillistä etusivua ei tarvita. Paras vastaväite on, että
useimmiten tullaan lukemaan vastauksia eikä aloittamaan uutta. Kahdelle asialle
ei ole hyvää paikkaa: huomautuksille, jotka näkyvät vain etusivulla (suositus:
yläpalkin kello), ja kaikkien keskustelujen tilannekatsauksille yhdellä sivulla.

## Ilman etusivua: mitä näkymä olettaa

- Tulo ei luo keskustelua eikä käynnistä agenttia ennen kirjoittamista.
- Ensimmäinen viesti luo työtilan `muistiinpanot`.
- Versio 3 muistaa selaimessa, mikä oli viimeksi auki. Muut eivät muista mitään.

## Ilman etusivua: kysymykset ylläpitäjälle

1. Versio: 1, 2 vai 3?
2. Saavatko tilannekatsaukset kadota yhteiseltä sivulta? Suositus: odottavan
   rivillä Työtilat-sivulla näkyy *Seuraavaksi*.
3. Saako ensimmäinen viesti luoda työtilan kysymättä? Suositus: kyllä.
4. Tuleeko *Lähetä ja jää tähän* heti, myöhemmin vai ei? Suositus: myöhemmin.

Rakennettu sivu: `~/.local/state/oh-conductor/proto/without-front-page-1/offline.html`.

## Ilman etusivua: tarkistus

- `build-round.mjs` ja `check-round.mjs` menivät läpi lopullisella koodilla.
- Habitatin tapaan rajatussa kehyksessä (CSP, `#ah-theme`, vähennetty liike)
  jokainen hetki käytiin läpi kaikissa versioissa 760, 900, 1280 ja 390 px
  leveänä vaaleana ja tummana, 1280 ja 390 px myös näppäimillä.
- Kaikki näkyvät painikkeet painettiin 1280 px vaaleana ja 390 px tummana
  (2138 painallusta) ilman virheitä. Sen jälkeen version 3 huomautus "Jatkat
  siitä, missä olit" korjattiin poistumaan, kun siirtyy muualle, ja version 3
  painallukset (509) ajettiin uudelleen.
- Hetket katsottiin tummina kuvista 760, 900 ja 390 px leveinä, vaaleina ja
  1280 px leveinä otoksina.

Oikealla puhelimella ei ole kokeiltu, eikä kukaan tuotetta ennen näkemätön ole
kokeillut versioita.

# Kierros 5: kuka valitsee napit ja oletuksen

Valittu 26.12.2026: suunta 2, *Omassa listassa*, toteutukseen. Kierroksesta 4 on valittu *Vakiopaikat* ja `#` viestin
alussa. Hinnat, säännöt ja kierrosten 3–5 toteutus yhtenä listana:
`design-system/prototypes/rounds/2026-12-26-ensisilmays-5-pikavalinnat/NOTES.md`.

Akseli on, missä ihminen sanoo sanansa. Alussa napit ovat aina eniten käytetyt.

1. **Napeista** (suositus): jokaisella napilla on valikko: pidä tässä, oletus,
   vaihda, ota pois. Käyttö täyttää ne, joita ei pidetä.
2. **Omassa listassa:** *Muokkaa* avaa listan. Ensimmäinen on oletus, eikä mikään
   muutu ilman ihmistä.
3. **Työtilasta:** työtilan sivulla ovat *Pikavalinnoissa* ja *Oletus*.

Oletus on kaikissa ehdotus silloin, kun mikään työtila ei ole auki. `#` toimii
vain viestin alussa.

## Napit: mitä näkymä olettaa

- Käyttöpäivät neljältä viikolta luetaan keskustelujen ajoista.
- Valinta on ihmisen asetus palvelimella, tilin nykyisissä asetuksissa.
- Työtila tunnistetaan tunnisteesta. Näyttönimen vaihto säilyttää valinnan,
  kansion nimen muuttaminen levyllä ei.

## Napit: kysymykset ylläpitäjälle

1. Suunta: 1, 2 vai 3? Suositus: 1.
2. Koskeeko oletus vain sitä, kun mikään työtila ei ole auki? Suositus: kyllä.
3. Saako käyttö vaihtaa napin, jota ei pidetä, kysymättä, kun siitä kerrotaan?
   Suositus: kyllä.

Rakennettu sivu: `~/.local/state/oh-conductor/proto/start-workspace-5/offline.html`.

## Napit: tarkistus

- Yhteisen `check-round.mjs`:n tarkistus vaaleana ja tummana, 1440 ja 390 px.
  Se ajettiin seitsemässä rinnakkaisessa osassa, jotka yhdessä kattavat
  klikkauslistat.
- Eristetty kehys ja Habitatin sisältökäytäntö: jokainen hetki 760, 900, 1280 ja
  390 px leveänä. Muutokset, `#`, näppäimet, vetäminen hiirellä, kumoaminen ja
  lähetys ajettiin läpi vaaleana ja tummana.
- Kahdeksan tilan painikkeet painettiin yksi kerrallaan 1280 px vaaleana ja
  neljän 390 px tummana, yhteensä noin 1 700 painallusta ilman virheitä.

Oikealla puhelimella, sormella vetämällä tai ruudunlukijalla ei ole kokeiltu,
eikä kukaan tuotetta ennen näkemätön ole kokeillut suuntia.
