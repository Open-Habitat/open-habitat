# Vain keskusteluihin tilausten kytkennässä, kierros 1

1. **Vasta ikkunassa**: napeissa ei ole merkkiä. Rajan näkee vasta, kun tilauksen avaa, ennen avaimen tallentamista.
2. **Oma ryhmä**: rajatut tilaukset ovat omassa ryhmässään, ja raja lukee ryhmän otsikossa kerran.
3. **Kolmio napissa**: rajatun tilauksen napissa on varoituskolmio. Selitys aukeaa osoittimella, näppäimistöllä ja koskettamalla.

**Suositus: 2 Oma ryhmä.** Kysymykset Jarille ovat lopussa.

Issue `proto-chat-only-subscriptions`. Aiemmin valittu *Seuraukset*
(`2026-12-13-vain-keskusteluun-1`) pysyy: ennen avaimen tallentamista ikkuna
luettelee, mihin tilaus käy. Avoinna oli vain lista ennen ikkunaa.

**Akseli: missä raja näkyy, ennen kuin tilauksen avaa.**

| Suunta | Milloin oikea | Hinta |
| --- | --- | --- |
| 1 Vasta ikkunassa | Tilaus on jo hankittu, ja lista on vain tie ikkunaan | Tilauksia vertaileva löytää rajan avaamalla ne yksitellen |
| 2 Oma ryhmä | Raja vaikuttaa siihen, minkä tilauksen kytkee | Kaksi tekstiriviä lisää. Kimi Code siirtyy rajattomien jälkeen |
| 3 Kolmio napissa | Järjestys halutaan säilyttää ja raja vain vihjata | Kolmio näyttää vialta. Sanat ovat piilossa, ja kosketuksella nappi jakautuu kahteen kohteeseen |

Suositus on 2, koska siinä raja luetaan ilman avaamista tai osoittamista, eikä
rivitys voi irrottaa sitä tilauksestaan. Suunta 3 poikkeaisi kahdesta nykyisestä
säännöstä: kosketus ei näytä vihjettä, eikä olennainen tieto ole vain vihjeessä.
Jälkimmäinen täyttyy vain, koska ikkuna kertoo saman.

## Mitä kierros paljasti

Kun palvelin näyttää länsimaiset mallit ensin, molemmat rajatut tilaukset ovat
suljetussa kohdassa *Muut palvelut: kiinalaiset*. Sekava rivi näkyy siis heti
vain asetuksilla *Kaikki samassa* ja *Kiinalaiset ensin*. Suunnassa 2 ryhmä on
tuon kohdan sisällä.

## Sivu

Työpöydällä sama tila on kahdessa leveydessä vierekkäin; puhelimessa näkyy vain
yksi. Labin valinnat: palvelimen mallit, jo kytketyt tilaukset (*Kaikki
rajattomat* jättää listaan vain Kimi Coden ja Qwen Token Planin) ja teema.
*Näytä nykyinen* piirtää tuotannon nykyiset merkit vertailuksi.

Kaikissa samat: kytkentäikkuna ja sen `ChatOnlyUses`, kytketyn rivin merkki,
ryhmän sisäinen järjestys ja API-avaimet. Tilaukset, alueet ja järjestys tulevat
oikeasta rekisteristä ja tekstit tuotannon luetteloista. Lista ja ikkuna on
koottu tuotannon osista, koska `AIConnections.tsx` ei vie niitä erikseen.
ChatGPT ja Claude kytkeytyvät tässä heti ilman kirjautumista. Katkoviivainen
*Liitä esimerkkiavain* on kierroksen ohjaus.

Suunnassa 3 tilaus on yksi sarkainpysähdys. Sen fokus avaa selityksen, ja
ruudunlukija saa saman tekstin kuvauksena. Kolmio itse vain selittää.

URL: `?v=1…3`, `?theme=light|dark|contrast`.

Host-tietoa ei tarvita lisää: `interactive_only` on jo rekisterissä.
Mallivalitsin ja rajan valvonta eivät muutu.

## Kysymykset Jarille

1. Mikä suunta? (Suositus 2.)
2. Jos 2, jääkö otsikon alle selittävä lause? (Suositus: jää. Pelkkä *Vain
   keskusteluihin* ei kerro, että ajastukset ja workerit jäävät pois.)

## Rakentaminen ja tarkistus

```
npm ci --prefix web
node design-system/prototypes/build-round.mjs rounds/2026-12-21-vain-keskusteluun-tilaukset-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright \
  node design-system/prototypes/check-round.mjs rounds/2026-12-21-vain-keskusteluun-tilaukset-1 --out <kuvahakemisto>
```
