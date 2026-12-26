# Kun jatkuva aamukatsaus täyttyy, kierros 2

Issue: `schedule-continues-conversation`. Pohja on kierroksen 1 suunta Jatkaa.
Akseli: mitä keskustelulle tapahtuu, kun se täyttyy. Sisältö on keksitty:
sama pyöräpaja 14.12.–2.3. Muistiinpanossa on tahallaan kolme vikaa: vanha
hinta (37 €, oikea 42 €), asia jota agentti luuli hoidetuksi (Kanervan akku) ja
asia joka katosi kokonaan (vara-avain).

| # | Suunta | Mitä tapahtuu | Milloin oikea | Mitä maksaa |
| --- | --- | --- | --- | --- |
| 1 | Vaihtuu | Aamun ajo alkaa uudessa, vanha arkistoituu | Keskustelut halutaan lyhyiksi ja selvästi rajatuiksi | Kaikki pitää siirtää: kysymykset, työt, muistutukset, luonnos. Oma keskeneräinen asia jää vanhaan, joten auki on kaksi. Kesken päivän ja kesken ajon tarvitaan silti suunta 3. |
| 2 | Ehdottaa | Agentti ehdottaa, henkilö lukee listan ensin ja vaihtaa | Virhe muistissa olisi kallis | Kysyy asiasta, jota harva haluaa miettiä. Poissa olevalle sama kuin 1. Kaksi mekanismia ja muistutusten säännöt. |
| 3 | Tiivistyy (suositus) | Keskustelu pysyy, vanhat aamut kootaan muistiinpanoon | Halutaan yksi paikka, josta kaikki löytyy | Keskustelu ei lopu itsestään. Pin tiivistykseen tarvitaan oma muistiinpano. |

## Suositus

**Tiivistyy.** Kolme syytä:

1. **Sama tapa toimii kaikissa kolmessa tilanteessa**: aamulla, kesken oman
   keskustelun ja kesken ajon. Vaihto toimii vain aamulla, joten suunnat 1 ja 2
   tarvitsevat tiivistyksen joka tapauksessa.
2. **Mitään ei siirretä.** Luonnos on vain selaimessa (`sessionStorage`), ja
   kysymykset, työt, muistutukset ja linkit osoittavat keskusteluun. Paikallaan
   ne eivät voi kadota siirrossa.
3. **Viimeiset kolme päivää säilyvät sanasta sanaan.** Vaihto pudottaa myös
   eilisen.

Kierros 1 hylkäsi suunnan Pysyvä kahdesta syystä: muisti oli tiivistelmien
tiivistelmä, eikä puuttuvaa nähnyt. Tässä muistiinpano on lista. Jokaisella
rivillä on linkki siihen, missä asia sanottiin, *Jäi pois* näyttää pudotetut, ja
henkilön omat rivit kulkevat seuraavaan muistiinpanoon sellaisinaan. Pysyvän
keskustelun erillistä paikkaa listassa ei tarvita, ja arkistointi aloittaa yhä
alusta.

Suunta 3 ei myöskään vaadi, että Habitat tekisi Jatkumon ilman henkilöä.
`internal/daemon/handoff-context.md` pysyy totena.

## Montako aamua mahtuu

Mitattu 34 ajastetusta Pi-ajosta, vain merkkimäärät (4 merkkiä tokenilta).
Kierroksen 1 raskas ajo oli mitattu muista ajoista ja oli isompi, 215 000.

| Mediaani | Kevyt ajo (8 kpl) | Raskas ajo (26 kpl) |
| --- | --- | --- |
| Lopussa, tokenia | 84 000 | 138 000 (ylin neljännes yli 182 000) |
| Kasvu ajossa | 50 000 | 92 000 |
| Raportti ja muu teksti | 700 | 1 000 |
| **Työkalukutsut** (komennot, tiedostojen sisällöt) | 3 300 | 5 800 |
| Ajattelu | alle 100 | 800 |
| Tulosteiden paikkamerkit, arvio | 700 | 1 900 |

**Oletus "täyttyy lähinnä puheesta" ei pidä.** Kun vain tulosteet jätetään
pois, suurin jäävä osa on kutsut itse. Kun henkilö kirjoittaa päivässä 1 000
tokenia, aamu lisää kevyessä noin 6 000 ja raskaassa noin 11 000. Jos myös
vanhojen ajojen kutsut jätetään pois, luvut ovat noin 2 000 ja 3 500.

Uusi keskustelu alkaa noin 35 000 tokenista ja muistiinpano on noin 2 000.
Aamuja rajaan 100 000:

| | Vain tulosteet pois | Myös kutsut pois |
| --- | --- | --- |
| Kevyt, vaihto uuteen | 10 | 31 |
| Raskas, vaihto uuteen | 5–6 | 18 |
| Kevyt, tiivistys (3 päivää jää) | 7 | 28 |
| Raskas, tiivistys (3 päivää jää) | 2–3 | 15 |

Suositus: jätä vanhoista ajoista pois myös kutsut niistä vastauksista, joissa ei
ole tekstiä. Kokeessa (`cleanup-probe.md`) kaikki kolme rajapintaa hyväksyivät
sen. Hinta on, että agentti ei näe, mitä komentoja se ajoi; ne voi lukea
historiasta. Ilman tätä raskas ajo tiivistyisi pari kertaa viikossa.

### Raja

**100 000 pidetään, puolen ikkunan sääntö poistuu.**

- Hinta on yhä syy. Kierroksen 1 hintasuhteilla rajalla oleva keskustelu maksaa
  kevyessä ajossa noin 80 % ja raskaassa noin 60 % enemmän kuin tyhjästä
  aloitettu, keskimäärin noin puolet siitä. Raja 150 000 nostaisi kevyen ajon
  hinnan rajalla noin 2,5-kertaiseksi.
- Puoli ikkunaa on väärä mitta. 64 000 tokenin mallissa se on 32 000, vähemmän
  kuin tyhjä keskustelu, joten vaihto tapahtuisi joka aamu turhaan.
- Tilaa mitataan siitä, mahtuuko seuraava ajo: ikkuna − Pin varaus (16 000) −
  ajastuksen viime ajojen tavallinen kasvu. Pienempi luku voittaa.
- Alle 10 000 tokenin hyödystä ei tiivistetä. Se ei auttaisi.

| Mallin ikkuna | Kevyt | Raskas |
| --- | --- | --- |
| 1 000 000 | 100 000 | 100 000 |
| 200 000 | 100 000 | noin 92 000; iso ajo (kasvu 175 000) ei mahdu yksinkään |
| 128 000 | noin 62 000: 11 aamua | ei mahdu yksinkään, tiivistyy kesken ajon |

**Varamalli**: raja lasketaan ajastuksen oman ja varamallin pienemmästä
ikkunasta. Silloin varamalli voi tulla käyttöön minä aamuna tahansa. Ajastuksen
sivu kertoo tämän varamallin kohdalla.

## Säännöt ja syyt

**Mitä näkyy ennen**
- Suunnissa 1 ja 3 ei mitään, koska mitään ei tarvitse tehdä.
- Rengas ei riitä eikä kelpaa varoitukseksi: isossa mallissa se näyttää rajalla
  10 %. Se jää niille, jotka haluavat luvut, ja sen sivu kertoo myös aamun rajan.
- Suunta 2 ehdottaa kahtena aamuna: raportin lopussa ja kortilla. *Ei vielä*
  siirtää seuraavaan aamuun. Kolmantena aamuna se vaihtaa itse.
- Sanat: "agentti muistaa", "jäi pois", "muistiinpano". Ei kontekstia eikä
  tokeneita muualla kuin renkaan sivulla.

**Muistiinpano ja korjaaminen**
- Rivillä on yksi asia, päivä (linkki alkuperäiseen kohtaan), *Korjaa* ja
  *Poista*. *Jäi pois* kertoo syyn: hoidettu, mennyt tai "arvelin hoidetuksi".
- Kokonaan kadonneen löytää hakemalla samasta paneelista, kertomalla agentille
  viestillä tai huomaamalla raportista. Siksi raportti toistaa tiedon, johon se
  nojaa ("Siinä huolto maksaa 37 €"). Lista ei takaa, että puuttuva huomataan.
- Korjaukset menevät agentille yhtenä viestinä (*Kerro agentille*). Agentti
  korjaa myös sen, mitä se ehti tehdä väärällä tiedolla. Muistiinpanoa ei
  tarvitse kirjoittaa Pin istuntoon uudelleen.
- Muistiinpanon pohjan kirjoittaa agentti ajon lopussa, kun 80 % rajasta on
  täynnä. Välimuisti on silloin lämmin.

**Oma keskustelu välissä**
- 1: päivällä ei tapahdu mitään. Aamun ajo vaihtaa uuteen, mutta vanha jää auki,
  jos henkilö on puhunut siinä edellisen ajon jälkeen muusta. Auki on kaksi.
- 2: agentti ehdottaa omalle asialle omaa keskustelua.
- 3: aamut kootaan heti, oma asia jää sanasta sanaan. Viesti odottaa hetken.
  Jos yksin oma asia täyttää tilan, sen alku kootaan omaksi osakseen.
- Agentti ei ota henkilön asiaa hoitaakseen eikä raportoi siitä pyytämättä.

**Liian iso ajo**
- Kaikissa suunnissa ajo tiivistyy kesken ja jatkaa. Keskustelua ei vaihdeta
  kesken ajon. Suunta 2 ehdottaa lisäksi pienempiä ajoja.
- Kahteen kertaan tekemisen estää työn jälki, ei muisti: agentti kirjaa valmiit
  tiedostoon sitä mukaa ja tarkistaa sen ennen jatkamista. Lähettäminen vaatii
  luvan, ja kysymyksellä on avain, joten sama kysymys ei synny kahdesti. Tämä on
  agentin ohje, ei tekninen esto.
- Raportti sanoo, että muisti täyttyi ja mistä jatkettiin.

**Mitä siirtyy tai pysyy**
- Tiedosto ja kuva: muistiinpanossa on nimi, agentti avaa sisällön uudelleen.
- "Muistuta perjantaina" on Habitatin herätys eikä muistin varassa.
- Aiempi lupa ei ole lupa. Muistiinpano sanoo tämän, ja pysyvä lupa kuuluu
  ajastuksen ohjeeseen.
- Avoin kysymys pysyy samalla avaimella. Käynnissä oleva työ jatkuu.
- Luonnos: 3 ei koske siihen. 1 ja 2 siirtävät sen, kun sama selain avaa uuden.
  Toisella laitteella kirjoitettu luonnos jää vanhaan.
- Jaettuun keskusteluun ajo ei tule, kuten kierroksessa 1.
- Keskustelun kiinnittämistä tuotteessa ei ole. Jos se tulee, 3 säilyttää sen
  ja 1 ja 2 joutuvat siirtämään senkin.

**Poissa**
- Kahdesti peräkkäin toimii samoin kuin kerran. 1 ja 2: yksi auki, aiemmat ja
  niiden lukemattomien määrä kortissa. 3: yksi keskustelu, kootussa osassa lukee
  lukemattomien määrä.

**Vanha asia**
- Haku, agentilta kysyminen tai ajastuksen sivu. 1 ja 2: osuma on arkistoidussa
  keskustelussa. 3: osuma avaa kootun osan oikeasta kohdasta.

**Tiedoston koko** ei rajoita suuntaa 3: tekstiä kertyy ajosta alle 0,5 Mt, ja
tuote varoittaa 512 megatavusta. Kuvat kasvattavat enemmän, ja silloin nykyinen
*Uusi keskustelu* -varoitus tulee näkyviin.

## Toteutus pienin askelin (suositukselle, kierrokset 1 ja 2 yhdessä)

1. Kokeile oikealla tilauksella: vanhojen tulosteiden ja kutsujen jättäminen
   pois (`context_edit`), myös Clauden sillan läpi, ja vastaako agentti ajoissa.
2. Rajaa ajon tuloksen luku ajon omaan osaan ja tallenna viestin avain.
3. Ajastukselle kenttä: uusi tai jatkaa, komento ja sivun rivi.
4. Ajo avoimeen keskusteluun herätyksen odotusreittiä pitkin; mallin palautus.
5. Siivous ajon alussa.
6. Aloituslohkoon avoimet kysymykset ja lupaa koskeva virke.
7. Oma muistiinpano Pin tiivistykseen (`session_before_compact`): lista, jossa
   on viestien avaimet, ja viimeiset päivät ennallaan. Kokeile, että sama
   kytkentä toimii Pin automaattisessa tiivistyksessä kesken ajon. Koe ajoi vain
   pyydetyn tiivistyksen.
8. Raja ajon alussa ja tiivistys ennen ohjeen lähettämistä.
9. Selain: koottu osa, rivi ajon alussa, *Mitä agentti muistaa* ja korjaukset.
10. Ohje isolle ajolle: kirjaa valmiit, tarkista ennen jatkamista.
11. Ajojen ryhmittely, haku koottuun osaan ja kierroksen 1 ehdotus.

Askeleet 1–8 tarvitaan ennen käyttöönottoa. Ilman askelta 9 nykyinen
tiivistysrivi näyttää yhteenvedon, mutta sitä ei voi korjata.

## Mitä ylläpitäjä päättää

1. Suunta. Suosittelen Tiivistyy.
2. Saako vanhoista ajoista jättää pois myös työkalukutsut? Suosittelen kyllä.
3. Toimiiko sama muistiinpano kaikissa keskusteluissa vai vain ajastuksissa?
   Suosittelen ensin vain ajastuksissa.

Kierroksen 1 kysymys "saako Habitat tehdä Jatkumon itse" poistuu, jos suunta on 3.

## Kierroksen avaaminen ja video

Osoite: `?v=1|2|3&at=<hetki>&theme=light|dark`. Kehyksessä sama kutsulla:

    window.roundShow({ v: 3, at: "korjaus", theme: "dark" })

Suunnan vaihto piirtyy seuraavassa kuvaruudussa; saman suunnan hetki heti.

| Hetki | `at` |
| --- | --- |
| Aamu, jona se tapahtuu (avautuu ensin); viesti ja työ kesken; ei vastattu (vain 2) | `aamu`, `aamu-kesken`, `aamu-itse` |
| Edellinen aamu | `ennen` |
| Korjaaminen, ennen ja jälkeen | `korjaus`, `korjaus-valmis` |
| Täyttyy kesken oman asian; seuraava aamu | `puhe`, `puhe-aamu` |
| Liian iso ajo | `iso` |
| Poissa kaksi ja neljä viikkoa | `loma`, `loma-kaksi` |
| Vanha asia: haku, agentilta, ajastuksen sivu | `haku`, `haku-kysy`, `haku-ajastus` |
| Puhelin | `puhelin`, `puhelin-muistio` |

Videolle hyödyllisiä painikkeita (`data-testid`): `note-open`, `edit-hinta`,
`save-hinta`, `take-akku`, `note-find` (kirjoita "avain"), `found-d2`,
`note-done`, `offer-yes`, `steps`, `fold`. Hetkessä `puhe` lähetä valmis viesti;
suunta 3 vastaa 2,2 sekunnin kuluttua. `check-view.mjs` tekee nämä samat polut.

Kun haku on auki, se peittää sivun: sulje se Esc-näppäimellä tai valitse osuma.
`.sj-`-alkuiset osat ovat kierroksen omia, muut tuotannon komponentteja.

    node design-system/prototypes/build-round.mjs rounds/2026-12-26-ajastus-jatkaa-2
    node design-system/prototypes/check-round.mjs rounds/2026-12-26-ajastus-jatkaa-2 --out <hakemisto>
    node design-system/prototypes/rounds/2026-12-26-ajastus-jatkaa-2/check-view.mjs <offline.html> <hakemisto> press light 390 3 loma
