# Käyttö 5 · Renkaat tilivalikossa

Jatkaa kierrosta `2026-12-17-kaytto-4-y3fprk`. Jari hylkäsi renkaat
sivupalkissa: ne kuuluvat valikkoon, joka aukeaa omasta nimestä. Sivupalkissa
ei ole nyt mitään käyttöön liittyvää. Valikko on tuotannon `Menu`
(`Overlays.tsx`) samoilla kohdilla, pikavalinnoilla (Teema, Agentin työ,
Äänet) ja teksteillä kuin `AccountShelf`; puhelimessa se on tuotannon
alalaatikko (`sheet`). Lisäys tuotantoon nähden: Käyttö-kohta, joka vie
Asetukset › Käyttö -sivulle (kierroksen 3 Tilaukset).

Akseli: **missä kohtaa valikkoa renkaat ovat ja mitä niistä voi painaa**.
Renkaat, logot, tilat ja Käyttö-sivu ovat kaikissa samat kuin kierroksella 4.

| Suunta | Paikka | Rengas ja kaksi jaksoa | Painallus | Hinta |
| --- | --- | --- | --- | --- |
| 1 Ylhäällä | Nimen alla rivi renkaita (40 px). Renkaan alla sana vain poikkeukselle: "85 %", "14.20", "lisä", "Kirjaudu", "8.50". | Sisäkkäiset kaaret: ulompi viikko (tai kuukausi), sisempi 5 tuntia. | Jokainen rengas on oma painike: hover tai kohdistus näyttää jaksot luvuin, painallus avaa sivun sen tilauksen kortin kohdalta. | Valikko kasvaa rivin verran; luvut vain hoverissa tai sivulla, puhelimessa ei hoveria. |
| 2 Kohdassa | Renkaat ovat Käyttö-kohdan sisältö: pienet (24 px) renkaat rivin oikeassa reunassa. Alla rivi vain, kun jokin vaatii huomiota ("Claude täynnä, aukeaa 14.20", "ChatGPT: kirjaudu uudelleen", "Claude: tieto klo 8.50"). | Yksi kaari: tiukin jakso. | Koko kohta on yksi painike; se avaa sivun huomiota vaativan tilauksen kohdalta, muuten sivun alusta. Ruudunlukija saa kaikki tilaukset kohdan nimessä. | Yksittäistä rengasta ei voi painaa eikä tutkia; renkaat ovat pieniä. |
| 3 Riveinä | Käyttö-kohdan alla rivi per tilaus: rengas, nimi ja "5 h 34 % · nollautuu 14.20", "Täynnä · aukeaa 14.20", "Kirjaudu uudelleen", "Ei tietoa etukäteen". | Jaettu rengas: vasen puolikas 5 tuntia, oikea viikko; tekstissä tiukempi jakso. | Rivit ovat valikon kohtia (nuolinäppäimet toimivat); painallus avaa sivun sen tilauksen kortin kohdalta. | Neljä riviä lisää valikkoon; valikko levenee 22 remiin. |

Nimipainike: yläpalkin "Nimessä"-valinta näyttää yhden hillityn vaihtoehdon,
pienen renkaan nimen kuvan kulmassa (sama paikka kuin tuotannon
mykistysmerkillä) vain, kun jokin tilaus on lähellä rajaa tai täynnä. Ei
vanhalle tiedolle, tuntemattomalle eikä uloskirjautumiselle. Painikkeen nimi
saa saman tiedon ("Aino, Tilivalikko, Claude täynnä").

Yläpalkki: Näkymä (Keskustelu, Käyttö), Sivupalkki (Leveä, Kapea, Avaa
valikko puhelimessa), Nimessä (Ei merkkiä, Rengas kun lähellä), Tilanne
(Tilaa on, Lähellä rajaa, Täynnä, Lisäkäyttö kantaa, Vanha tieto,
Kirjautunut ulos). Luvut ja ajat ovat keksittyjä; "nyt" on to 17.12. klo
12.00. Käyttö-sivun valinta "Tilivalikossa" piilottaa tilauksen renkaan.

Tuotantoon tarvittava muutos: `Menu`-kohdan `description` on merkkijono;
suunnat 2 ja 3 antavat siihen elementin. Suunta 1 sulkee työpöydän valikon
`RootMenuTriggerStateContext`illa kuten Äänet-rivin linkki.

## Rakentaminen

Hakemistossa `design-system/prototypes`:

```sh
node build-round.mjs rounds/2026-12-17-kaytto-5-typss0
node check-round.mjs rounds/2026-12-17-kaytto-5-typss0 --out <oma-hakemisto>
```

Korkea kontrasti: `?theme=contrast`.
