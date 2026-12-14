# Miksi ajo epäonnistui?

Kierroksen 2 Huomautus pysyy ajastuksen tiedoissa. Vertailtavana on se, missä järjestyksessä syy, vaikutus ja toimintaohje luetaan. Syy näkyy aina otsikossa, jos se tunnetaan.

| Suunta | Mitä lukija saa | Hinta |
| --- | --- | --- |
| 1 Tiivistelmä | Yksi lyhyt selitys, myös silloin kun kyse ei ole ajoista. | Toimintaohjeen löytää vasta kappaleen lopusta. |
| 2 Aikajana | Epäonnistuminen, seuraava ajo ja kiintiön uusiutuminen aikajärjestyksessä. | Vie eniten tilaa, ja käyttöoikeuden kohdalla aikavertailusta on vähemmän hyötyä. |
| 3 Ohje | Syy ja oma seuraava askel peräkkäin. Tiedon perusteen voi avata poistumatta huomautuksesta. | Epäonnistuneen ajon aika löytyy vasta perusteluriviltä. |

Suosittelen **Ohjetta**. Kiintiön kohdalla näkee heti, kannattaako vaihtaa mallia vai voiko odottaa. Sama rakenne auttaa, kun pitää itse uusia lupa tai tarkistaa työn eteneminen eikä syytä tiedetä.

Vaihda suuntaa painikkeilla, numeroilla 1–3 tai nuolilla. Esimerkki aloittaa valitun tilanteen alusta. Uusi epäonnistuminen siirtää ajan tiistaiaamuun: kiintiö on vielä lopussa, mutta seuraava ajo on nyt keskiviikkona, uusiutumisen jälkeen. Kuittaa poistaa huomautuksen ja vähentää huomiolukua, ei korjaa virhettä eikä käynnistä ajoa. Ajot säilyttää molemmat virheet. Kun syy on tuntematon, avaa sieltä Ajon keskustelu. Alusta palauttaa maanantain kiintiötilanteen. Kaikki tiedot ovat esimerkkejä, kaikki muutokset paikallisia.

## Tuotantoon valittu suunta

**2 Aikajana.** Huomautus tulee ajastuksen tietoihin ennen mallivalintaa ja
ajastuksen ohjetta. Syy näkyy otsikossa ja tunnetut ajankohdat aikajärjestyksessä.
Kuittaus poistaa ajon huomautuksen, mutta Ajot näyttää tuloksen edelleen
epäonnistuneena ilman erillistä kuittausmerkintää.

## Mitä prototyyppi tiesi ennen toteutusta?

- `contracts/v1/agent-schedule.schema.json`: ajon tila ja aika, mahdollinen syykoodi, keskustelutunniste ja ajolle ratkaistu mallipari sekä ajastuksen aikavyöhyke ja seuraava ajo. Ajastuksen tämänhetkinen mallivalinta ei todista aiemman ajon mallia. Joillakin koodeilla (esimerkiksi `workspace_missing`) on täsmällinen selitys jo nyt.
- `internal/daemon/schedule_runs_linux.go`: `runOutcome` palauttaa vuoron virheestä `turn_error`. Se ei kerro, että kiintiö loppui. `web/src/text/schedules.ts` mainitsee kiintiön vain esimerkkinä. Keskusteluun voi ohjata, kun ajolla on `agent_id`.

## Mitä esimerkki olettaa lisää?

- Ajokohtainen, luotettava syy ja sen lähde: juuri kyseisen tilauksen viikkokiintiö tai juuri kyseisen palvelun vanhentunut lukuoikeus. Erillinen tilin nykytila ei osoita ajon syytä. Ilman näyttöä käytetään tuntematonta syytä, ei arvata.
- Kiintiöesimerkki olettaa myös palvelun ilmoittaman uusiutumishetken. Vasta sen ja seuraavan ajon perusteella voi näyttää järjestyksen samassa aikavyöhykkeessä. Ilman ajankohtaa jätetään se ja vertailu pois.
- Ajokohtainen kuittaus ja sen vaikutus huomiolukuun ovat simulaatiota. Nykyinen `seen` koskee ajastuksen avaamista, ei yksittäistä epäonnistumista.
