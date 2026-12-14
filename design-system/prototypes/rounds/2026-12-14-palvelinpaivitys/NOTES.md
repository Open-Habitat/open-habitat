# Mistä huomaan uuden palvelinversion kesken keskustelun?

Vertailun akseli on ensihavainnon paikka. Kaikissa suunnissa on sama kutsuluonnos, julkaisu ja paluureitti. Mikään ei avaa tietoja itsestään eikä lisää viestiä keskusteluhistoriaan.

| Suunta | Milloin se toimii | Mitä se maksaa |
| --- | --- | --- |
| 1 Kello | Palvelimen ilmoitus löytyy muiden ilmoitusten joukosta. Hyödyn voi lukea ja muistutusta siirtää jo kellosta. | Numero ei kerro, että kyseessä on julkaisu. Kiireinen ylläpitäjä saattaa ohittaa sen. |
| 2 Tili | Versionumero näkyy ennen avaamista tilipainikkeen vieressä. Puhelimessa ja kapeassa navigaatiossa se siirtyy otsakkeeseen. | Paikka vaihtuu laitteesta toiseen. Numero vie tilaa otsikolta eikä vielä kerro hyötyä. |
| 3 Tauko | Vastauksen valmistuttua hyöty näkyy siinä, mihin katse siirtyy kirjoittamaan. Muistutuksen voi siirtää suoraan riviltä. | Rivi vähentää vastaukselle jäävää tilaa ja voi näyttää keskusteluun kuuluvalta. |

**Suosittelen Kelloa.** Julkaisu koskee koko palvelinta, ei talkookutsua. Kellossa se voi odottaa vuoroaan ilman, että jokainen keskustelu tarvitsee uuden paikan ylläpidolle. Ratkaiseva kysymys on, avaisitko kellon työn lomassa vai tarvitsetko ensin näkyvän syyn.

## Kokeile

1. Vaihda suuntaa alhaalta, numeroilla 1–3 tai nuolilla kentän ulkopuolella. R aloittaa suunnan alusta. Muokkaa luonnosta ja avaa julkaisu. Kokeile **Valmistele päivitys** ja molempia jatkokysymyksiä. Palaa tietoihin ja sulje Escillä.
2. Siirrä muistutus huomiselle. Avaa **Aino → Palvelimen ylläpito → Yleiset** (puhelimella ensin ☰). Sulje ja kokeile yläpalkista **Seuraava päivä**. Piilota julkaisu kokonaan ja palauta ilmoitus samasta ylläpitonäkymästä.
3. Vaihda tilannetta yläpalkista. Epäselvä reitti kertoo vain uudemmasta julkaisusta. Kun tieto puuttuu, avaa ylläpito ja kokeile **Yritä uudelleen**. Päivitetyssä tilanteessa sama paikka näyttää käytössä olevan version ilman uutta ilmoitusta. Tavallisella käyttäjällä ei ole ylläpitovalintaa eikä julkaisuilmoitusta.

## Rajaus

Synteettinen otos tuotannon keskustelusta ja tilivalikosta. Ylläpidosta mukana on Yleiset-osion versioasia, henkilökohtaisista asetuksista teema. Palvelimen ja selaimen versiot ovat eri tietoja. Oletetaan tuore Habitatin ylläpitäjärooli, asennettu versio, julkaisun tiedot, viimeisen onnistuneen haun aika ja erillinen tieto siitä, vastaako asennus julkaisun tukemaa lähtöä. Pelkkä versionumero ei todista sitä. Koneen ylläpitäjän tarkistusta ei ole tehty eikä huoltoa sovittu.

Kaikki vastaukset, ajan kuluminen ja haun toipuminen ovat paikallisia esimerkkejä. Luonnos säilyy näkymien ja suuntien välillä sivun ollessa auki. Suunnan uudelleenavaus nollaa sen kuittauksen. Ei verkkoa, agenttia, asennusta eikä valtuutusta.

```
node design-system/prototypes/build-round.mjs rounds/2026-12-14-palvelinpaivitys
node design-system/prototypes/check-round.mjs rounds/2026-12-14-palvelinpaivitys
```
