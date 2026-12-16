# Kaikki tilaukset yhdessä näkymässä (kierros 2)

Jatkaa kierrosta `2026-12-16-kiintio-9q0a3y`, jossa suositeltiin Mittaria
(rengas ja luku mallisirun vieressä) ja Asetusten korttia. Tämä kierros
suunnittelee näkymän, jossa näkyvät kaikki liitetyt tilaukset ja niiden rajat
kerralla.

Akseli: **missä kokonaisnäkymä asuu ja miten sinne päästään**. Mittari,
rajailmoitus ja "riittääkö?"-rivi ovat kaikissa suunnissa samat ja johtavat
kukin saman suunnan kokonaisnäkymään.

| Suunta | Missä | Miten sinne päästään | Hinta |
| --- | --- | --- | --- |
| 1 Sivu | Asetukset › Tekoäly › Tilausten käyttö, oma sivu. | Mittarin paneelin "Kaikki tilaukset (3) ›", rajailmoituksen ja riittääkö-rivin "Kaikki tilaukset". | Keskustelusta poistutaan. |
| 2 Paneeli | Mittarin oma paneeli: tämän mallin tilaus auki, muut riveinä, jotka aukeavat paikalleen. | Mittarin painallus; rajailmoitus ja riittääkö-rivi avaavat saman paneelin. | Paneeli kasvaa pitkäksi neljällä tilauksella. |
| 3 Sivupalkki | Sivupalkin alaosan "Tilaukset"-lohko, yksi rivi tilausta kohti, aina näkyvissä; koko raportti keskustelun viereen avautuvassa paneelissa. | Lohkon rivi tai otsikko, Mittarin "Kaikki tilaukset", rajailmoitus ja riittääkö-rivi. | Sivupalkki saa pysyvän uuden alueen; puhelimella se on valikon takana. |

Ensisilmäys on kaikissa sama lause ("Lähimpänä rajaa: Claude, Fable-viikko
85 %. Uusiutuu ma 21.12. klo 7.00.") ja sen alla vanhat ja tuntemattomat
tilaukset nimeltä. Järjestys on aina sama (Claude, ChatGPT, Google, OpenCode
Go), jotta rivit eivät hypi tilan muuttuessa; lähin raja nostetaan lauseeseen
eikä järjestykseen.

Yläpalkki: Tilaukset (yksi, kolme, neljä) × tilanne (Runsaasti, Fable lähes
täynnä, Claude täynnä nykyisine rajailmoituksineen, ChatGPT viikkoraja täynnä
ja krediitit kantavat, Vanha tieto, Lisäkäyttö) ja "Kirjoita pitkä tehtävä".
Luvut, ajat, eurot ja krediitit ovat keksittyjä. Kehys, keskustelu, kenttä,
mallisiru, rajailmoitus ja palveluntarjoajien merkit ovat tuotannon
komponentteja; OpenCode Go:lla ei ole merkkiä, joten se saa kirjainlaatan.

## Mitä kustakin tiedetään

- **Claude**: 5 h, viikko kaikki mallit, viikko mallikohtaisesti (Fable),
  nollautumisajat ja lisäkäyttö (päällä, kuukausiraja, käytetty). Lähde Agent
  SDK:n `usage_report.rate_limits` tai OAuth-käyttöosoite (kierroksen 1
  NOTES.md).
- **ChatGPT/Codex**: ensisijainen (5 h) ja toissijainen (viikko) ikkuna
  nollautumisaikoineen sekä krediitit. Codexin app-serverin
  `account/rateLimits/read` antaa ne etukäteen; vastausotsakkeet päivittävät
  välillä.
- **Google AI Ultra**: ei etukäteen mitään. Näkyy "Ei tietoa etukäteen" ja
  ainoa tiedossa oleva asia: milloin raja viimeksi tuli vastaan ja kauanko se
  kesti (Habitatin oma rajailmoitus, ei palveluntarjoajan luku).
- **OpenCode Go**: `GET /inference/go/v1/usage`; kierros näyttää 5 h,
  viikon ja kuukauden. Tarkat kentät varmistetaan toteutuksessa.

Vanha tieto pitää viimeisen luvun ja kellomerkin; Päivitä näkyy vain silloin
(suunta 1). Tuntematon tilaus ei koskaan näytä nollaa eikä tyhjää palkkia vaan
katkoviivan ja sanat.

## Rakentaminen

Aja hakemistossa `design-system/prototypes`:

```sh
node build-round.mjs rounds/2026-12-16-kiintio-2-6h4aa4
node check-round.mjs rounds/2026-12-16-kiintio-2-6h4aa4 --out <oma-hakemisto>
```

Korkea kontrasti avautuu osoitteella `?theme=contrast`.
