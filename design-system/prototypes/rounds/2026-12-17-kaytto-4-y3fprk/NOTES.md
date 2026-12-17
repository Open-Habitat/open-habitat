# Käyttö 4 · Renkaat sivupalkissa

Jatkaa kierrosta `2026-12-17-kaytto-3-pkm959`, jossa Jari valitsi Asetukset ›
Käyttö -sivulle suunnan Tilaukset. Nyt sivupalkkiin tulee jokaiselle
tilaukselle pieni rengas, jonka keskellä on palveluntarjoajan logo ja jonka
kaari kertoo, paljonko jaksosta on käytetty.

Akseli: **missä renkaat ovat ja mitä yksi rengas näyttää, kun jaksoja on
kaksi**. Rengas, logot, tooltipin sisältö, painalluksen kohde (Käyttö-sivu
painetun tilauksen kortin kohdalla) ja tilat ovat kaikissa samat.

| Suunta | Paikka | Rengas | Hinta |
| --- | --- | --- | --- |
| 1 Alhaalla | Samalla rivillä tilivalikon kanssa; ei vie lisää korkeutta. | Sisäkkäiset kaaret: ulompi viikko (tai kuukausi, jos tiukempi), sisempi 5 tuntia. | Kaksi ohutta kaarta 32 px:ssä on luettava läheltä; logo jää pieneksi. |
| 2 Ylhäällä | Etusivun ja Haun alla, ennen Sinun vuorosi -osiota. | Yksi kaari: jakso, joka on lähimpänä rajaa. Renkaan alla on aukeamisaika vain, kun jokin on poikkeuksellista (täynnä: "14.20", vanha tieto: "8.50", kirjautunut ulos: "Kirjaudu", lisäkäyttö: "lisä"). | Ei kerro, kumpi jakso kaaren takana on; se on tooltipissä. Työntää keskustelulistaa alas yhden rivin. |
| 3 Osiona | Työtilojen alla oma Tilaukset-osio: rivi per tilaus, rengas, nimi ja lyhyt teksti ("5 h 12 % · vk 22 %", "Täynnä, aukeaa klo 14.20", "Kirjaudu uudelleen"). | Jaettu rengas: vasen puolikas 5 tuntia, oikea viikko, kumpikin täyttyy alhaalta. | Neljä riviä korkeutta; luvut näkyvät ilman hoveria myös puhelimessa. |

Yhteistä:

- Renkaat vain tilauksille (Claude, ChatGPT, Google AI Ultra, OpenCode Go).
  API-avaimilla ei ole jaksoja, joten niillä ei ole rengasta; sivu sanoo sen.
- Väri vain poikkeukselle: kaari on neutraali, 80 %:sta varoitusväri,
  täynnä virheväri. Lisäksi merkki: täynnä on suljettu ympyrä, vanha tieto
  himmeä kaari ja kellomerkki, tuntematon katkoviivarengas ja "?",
  kirjautunut ulos katkoviiva, harmaa logo ja "!", lisäkäyttö "+".
- Hover tai näppäimistön kohdistus avaa tooltipin: jaksot luvuin ja
  uusiutumisaikoineen, hakuaika, vanhan tiedon ikä. Painallus avaa Käyttö-
  sivun ja korostaa painetun tilauksen kortin. Ruudunlukija saa saman
  lauseen painikkeen nimenä.
- Kapea sivupalkki: renkaat pystyrivissä (1 tilin yllä, 2 Etusivun alla,
  3 alhaalla ilman tekstiä). Puhelimessa renkaat ovat laatikossa samassa
  paikassa; puhelimessa ei ole hoveria, joten painallus vie suoraan sivulle.
- Käyttö-sivu (kierroksen 3 Tilaukset): kortin otsikossa sama rengas kuin
  sivupalkissa, painettu kortti korostettuna, kirjautunut ulos -kortti
  "Kirjaudu uudelleen" -linkillä, ja jokaisessa tilauskortissa valinta
  "Sivupalkissa", jolla renkaan voi piilottaa.
- OpenCode Golla ei ole tuotteessa logoa; rengas käyttää "Go"-kirjaimia.

Yläpalkki: Näkymä (Keskustelu, Käyttö), Sivupalkki (Leveä, Kapea, Avaa
valikko puhelimessa) ja Tilanne (Tilaa on, Lähellä rajaa, Täynnä, Lisäkäyttö
kantaa, Vanha tieto, Kirjautunut ulos). Luvut ja ajat ovat keksittyjä; "nyt"
on to 17.12. klo 12.00.

## Rakentaminen

Hakemistossa `design-system/prototypes`:

```sh
node build-round.mjs rounds/2026-12-17-kaytto-4-y3fprk
node check-round.mjs rounds/2026-12-17-kaytto-4-y3fprk --out <oma-hakemisto>
```

Korkea kontrasti: `?theme=contrast`.
