# Ensimmäinen tekninen päätös: sama sähköposti, sama tili — mutta kenen tili?

**Tila: aiempi ehdotus, ei toteutuslupa.** Ajantasainen päätös on issuen `item.md`:ssä: yksi tilimalli, ei erillisiä roolitilejä, eikä uutta Habitat-tiliä samalle vahvistetulle osoitteelle. Uuden kirjautumistavan liittämistä ei ole vielä päätetty. Alla oleva hypoteesi ei ole havaittu tuotevika eikä avoin päätös erillisistä tilityypeistä.
Pohjana `503698550`, ADR 0041 ja kasvudemon viimeiset päätökset.

## Suositus Jarille

**Yrityksen vahvistama sähköposti löytää olemassa olevan tilin ja estää
rinnakkaisen tilin tekemisen. Se ei yksin siirrä vanhaa tiliä toiselle
yritystunnukselle.** Kun pääsyavainihminen vaihtaa yritystiliin, hän
vahvistaa vanhan tilinsä pääsyavaimella. Sen jälkeen yrityksen pysyvä
käyttäjätunniste pitää hänet samassa tilissä myös sähköpostin vaihtuessa.

Tämä on ensimmäinen rajattava asia, koska valinta ratkaisee, kuka saa
olemassa olevan Linux-tilin, kotihakemiston ja sen tunnukset. Kutsujen
ulkoasu, OIDC-kirjasto ja asetustiedoston kentät voidaan päättää myöhemmin.

## Mitä on jo päätetty

`issues/proto-sign-in-growth/item.md`, päätös 4.12.2026, on uudempi kuin
`research.md` ja demon `result.md`:n avoimet kysymykset:

- Yksi ihminen, yksi kirjautumistapa. Yritystilillä kirjautuvalla ei ole
  pääsyavainta rinnalla, ei ylläpitäjälläkään. Paikallinen omistaja on
  varatie yrityksen kirjautumisen katkon aikana.
- Sama yrityssähköposti tarkoittaa samaa tiliä. ”Olen uusi täällä” ei saa
  tehdä toista tiliä osoitteelle, jolla jo on tili. Conductor kirjasi
  toteutusehdoksi yrityksen oman palvelun vahvistaman osoitteen yrityksen
  omassa verkkotunnuksessa, ei käyttäjän kirjoittamaa osoitetta.
- Yritystilin sulkeminen päättää Habitat-istunnon enintään kahdeksassa
  tunnissa; Habitatin asetuksista poistaminen heti.

OIDC-tunnisteen johtaminen `(issuer, sub)`-parista hyväksyttiin
29.11.2026. ADR 0041 säilyttää nykyiset GitHub-tunnisteet ja paikallisen
`local:<id>`-tunnisteen. Näitä päätöksiä ei avata tässä uudestaan.

## Mikä vaatii täsmennyksen

Vahvistettu sähköposti kertoo osoitteen hallinnasta tarkistuksen hetkellä,
ei siitä, että osoite kuuluu aina samalle ihmiselle. OIDC takaa pysyvän
henkilötunnisteen vain `issuer`- ja `sub`-parille; sähköpostille se ei takaa
edes yksikäsitteisyyttä [S1].

Synteettinen esimerkki: yritys sulkee työntekijän tilin ja antaa myöhemmin
osoitteen `tekijä@example.org` uudelle työntekijälle, jolla on eri `sub`.
Molempien osoite voi olla asianmukaisesti vahvistettu. Jos sähköpostiosuma
antaa suoraan vanhan Habitat-tilin, uusi työntekijä saa edeltäjänsä kodin ja
sinne jääneet tunnukset. Osoitteen väärentämistä ei tarvita.

Suositus siis **rajaa sähköpostipäätöksen tulkintaa**: sama osoite estää
uuden tilin automaattisen luonnin, mutta ei todista uuden yritystunnuksen
oikeutta vanhaan kotiin. Jos päätöksellä tarkoitettiin myös automaattista
haltijan vaihtoa, tämä on siihen muutosehdotus, ei pelkkä toteutusdetalji.

## Ehdotettu käytös

| Kirjautumisen tilanne | Mitä Habitat tekisi |
| --- | --- |
| Tunnettu `(issuer, sub)`, sama osoite | Avaa saman tilin, jos broker edelleen sallii pääsyn. |
| Tunnettu `(issuer, sub)`, uusi osoite | Säilyttää saman tilin. Jos uusi osoite on jo sidottu toiseen tiliin, ei yhdistä tilejä eikä siirrä osoitesidosta automaattisesti. |
| Uusi yritystunnus, vahvistettu osoite vastaa paikallisen tilin luotettua osoitesidosta | Ohjaa vaihtamaan olemassa olevan tilin kirjautumistavan ja vahvistamaan sen pääsyavaimella. Ei tarjoa toista tiliä. Yrityksen pääsysäännön pitää silti sallia uusi tunnus. |
| Uusi yritystunnus, osoite on jo sidottu toiseen yritystunnukseen | Pysäyttää kirjautumisen tämän ristiriidan selvittämiseksi. Ei avaa vanhaa kotia eikä luo rinnakkaista tiliä. |
| Uusi yritystunnus, ei aiempaa tunniste- eikä osoitesidosta | Voi edetä uuden tilin käyttöönottoon, jos pääsysääntö sallii sen. |
| Osoitetta tai sen luotettavaa vahvistusta ei saada | Ei tee sähköpostiosumaa. Puuttuva tieto ei muutu luvaksi yhdistää tilejä. |

Osoitesidos tarkoittaa tässä tietoa, jonka alkuperä on todistettu, ei
profiilin vapaatekstiä. Nykyisessä paikallisessa käyttöönotossa ei kerätä
sähköpostia lainkaan. Siksi kaikkia nykyisiä paikallisia tilejä ei voi
löytää yritysosoitteella: niiden ensimmäinen vaihto tarvitsee pääsyavaimella
todistetun vanhan tilin. Kutsuun kirjoitettu osoite ei sellaisenaan todista,
kenen hallussa paikallinen tili on. **Tämä ehdotus ei vielä ratkaise, miten
kutsujen osoitesidos syntyy, eikä lupaa aukotonta kaksoistilien estoa ennen
sen ratkaisua.**

## Missä vastuu olisi

Gateway tarkistaisi yrityksen kirjautumisen ja tarvittaessa vanhan tilin
pääsyavaimen. Broker päättäisi edelleen pääsystä ja siitä, mihin sen
omaan Linux-tilisidontaan kirjautuminen johtaa. Suosittelen, että myös
yksikäsitteinen yritystunnuksen ja vahvistetun osoitteen sidonta kuuluisi
brokerin omaan tilaan, ei gatewayn rinnakkaiseen tilirekisteriin. Kahden
samanaikaisen ensikirjautumisen ei silloin pidä voida varata samaa osoitetta
kahdelle tilille.

Tämä laajentaisi brokerin nykyistä tietomallia ja edellyttäisi erikseen
suunniteltua vaihtotapahtumaa; nykyistä `ensure`-kutsua ei voi vain ohjata
toiselle tunnisteelle. Gateway ei saisi antaa brokerille selaimen valitsemaa
UID:tä, kotipolkua tai valmista Linux-käyttäjää. Broker ei saisi OIDC-avaimia,
tokeneita tai verkkoyhteyttä. Daemon ei päättäisi tunnisteiden yhdistämisestä.

Tämä ei vielä valitse pysyvän tiliviitteen rakennetta, tunnisteiden
uudelleensidontaa tai aliasmallia. Vaihdon pitää säilyttää koti ja jaetut
keskustelut sekä päättää vanhat pääsyavainistunnot; näiden yhteinen
commit-/toipumismalli on seuraava tekninen aihe, jos periaate hyväksytään.

### Koodista tarkistettu lähtökohta

- `internal/gateway/auth.go`, `callback`: gateway tunnistaa GitHub-ihmisen,
  kysyy brokerilta `ensure` ja tarkistaa `authorize`-vastauksen ennen
  istuntoa. Se ei valitse Linux-tiliä sähköpostista.
- `internal/provision/writer_linux.go`, `handleLocked`: pääsy tarkistetaan
  brokerin lähteistä ja sidonta haetaan täsmälleen `ID`:llä. Paikalliselle
  ihmiselle `ensure` ei luo tiliä. `createBinding` on tilinluonnin yhteinen
  kohta; `internal/provision/grant_linux.go` käyttää sitä omistajan grantin
  lunastuksessa.
- `internal/provision/state_linux.go`, `binding`: tilisidonta kantaa
  tunnisteen, UID:n ja käyttäjänimen. Sähköpostiin perustuvaa tilinvalintaa
  ei ole tässä sidonnassa.
- `internal/gateway/local_identities.go`, `sessionHonouredLocked`:
  kirjautumistavan tarkistus on vielä koko asennuksen valinta. Kasvudemon
  henkilökohtainen tapa paikallisine omistajineen vaatii muutoksen; nykyisen
  `gateway.sign_in`-arvon vaihto ei yksin toteuta hyväksyttyä kasvumallia.

ADR 0041:n otsikon ”not yet implemented” ei siis kuvaa kaikkea nykykoodia.
Sen hyväksytyt rajat ovat lähtökohta, mutta toteutuksen tila on tarkistettu
koodista, ei vanhan tutkimuksen GitHub-only-kuvauksesta.

## Vaihtoehdot

1. **Sähköposti löytää tilin, pysyvä tunniste tai vanhan tilin pääsyavain
   todistaa oikeuden siihen — suositus.** Estää hiljaisen siirron uudelle
   osoitteen haltijalle. Hinta on, että ristiriita jää selvitykseen eikä
   kirjautuminen aina jatku automaattisesti.
2. **Vahvistettu yrityssähköposti avaa aina vanhan tilin.** Lähimpänä
   sähköpostipäätöksen kirjaimellista tulkintaa. Yrityksen osoitteiden jako
   antaisi samalla vallan siirtää Habitat-kodit uusille ihmisille. En
   suosittele tätä valtaa pelkän osoitteen mukana.
3. **Vain `(issuer, sub)` merkitsee, sähköpostia ei käytetä osumiin.**
   Yksinkertaisin teknisesti, mutta sallii juuri ne rinnakkaiset tilit,
   jotka maintainer hylkäsi. Ei ole hyväksytyn tuotepäätöksen toteutus.

## Yksi kysymys Jarille

**Sopiiko, että yrityksen vahvistama sähköposti estää toisen tilin
luomisen, mutta eri yritystunnus ei saa sillä suoraan vanhaa kotia?
Paikallisesta tilistä vaihto vahvistetaan vanhalla pääsyavaimella;
valmiiksi toiseen yritystunnukseen sidottu osoite pysäyttää kirjautumisen
selvitystä varten.** Suositus: kyllä.

Tässä ei pyydetä päätöstä selvitystyökalusta, palveluntarjoajakohtaisista
sähköpostiväitteistä, kutsuista, kahdeksan tunnin tarkistusmekanismista tai
OIDC-kirjastosta. Niitä ei myöskään hyväksytä tämän ehdotuksen sivutuotteena.

## Lähteet

- Maintainerin viimeiset valinnat: `issues/proto-sign-in-growth/item.md`,
  4.12.2026. `result.md` kuvaa demoa ennen näitä vastauksia.
- Identiteetti ja paikallisen kirjautumisen rajat:
  `docs/decisions/adr-0041-local-sign-in.md`.
- [S1] OpenID Connect Core 1.0, §2, §5.1 ja §5.7:
  `https://openid.net/specs/openid-connect-core-1_0.html`.
  Tarkistettu tätä ehdotusta varten: `email_verified` todistaa hallinnan
  tarkistuksen hetkellä; `email` ei ole pysyvä yksikäsitteinen tunniste.
