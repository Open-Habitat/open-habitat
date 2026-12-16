# Toimintojen etusivut (kierros 1)

Kuvitteellinen Example Studio (26 henkeä) ottaa Habitatin käyttöön koko
organisaatiossa. Kierros vertaa, millainen toiminnon etusivu on ja miten se
syntyy. Akseli: **mikä sivulla on ensimmäisenä ja kuka sen tuottaa**.

| Suunta | Mitä sivu on | Kuka määrittelee | Missä asuu |
| --- | --- | --- | --- |
| 1 Hakemisto | Toiminnon työkalut, raportit ja ohjatut tehtävät korteilla: käyttötarkoitus, omistaja, viimeisin ajo, oma viimeisin käyttö. Kortti avaa tiedot ja Aloita. | Toiminnon vastuuhenkilö | Yhteinen repo (`<toiminto>/hakemisto.md` + taidot); "Sinä"-rivi omista keskusteluista |
| 2 Tilannekuva | Agentin ajastetusti kokoama kooste lähteittäin, jokaisella lähteellä tila ja havaintoaika; rivi avaa keskustelun. | Vastuuhenkilö kirjoittaa reseptin | Resepti yhteisessä repossa; koottu kuva henkilön omassa tilassa hänen tunnuksillaan |
| 3 Vuoroni | Henkilöä odottavat kysymykset, päätökset ja hyväksynnät sekä agentin keskeneräiset työt toiminnossa; rutiinit yhden painalluksen takana. | Henkilö itse | Henkilön oma tila; rutiinit yhteisestä reposta |
| 4 Polku | Uudelle 4–5 ensimmäistä tehtävää esimerkkeineen ja pelisäännöt (saa / kysyy ensin / ei koskaan); osaavalle pikavalinnat. | Vastuuhenkilö | Laajennettu `.agents/start-page.md`; edistyminen omassa tilassa |

Yläpalkki: Toiminto (Talous, Myynti, Projektit) × Tilanne (Tuore tieto,
Vanhentunut lähde, Yhteys puuttuu, Uusi käyttäjä, Agentti kokoaa). Vanhentunut
lähde ja puuttuva yhteys ovat eri lähteitä kussakin toiminnossa (talous: pankki
/ kuittikansio, myynti: CRM / kalenteri, projektit: tuntikirjaukset / Jira).
"Ei muutosta" näytetään tarkistusajan kanssa; "Tietoa ei saatu" ja "Ei
yhteyttä" ovat omat merkkinsä eivätkä koskaan näytä tyhjää listaa kuin
mitään ei olisi.

Kehys, sivupalkki, painikkeet, segmenttivalinta, Surface ja tilamerkit ovat
tuotannon komponentteja; kortit, lähdeleimat ja polun askeleet ovat kierroksen
omia. Ihmiset, asiakkaat, luvut ja ajat ovat keksittyjä.

## Rakentaminen

Aja hakemistossa `design-system/prototypes`:

```sh
node build-round.mjs rounds/2026-12-16-toimintojen-etusivut-1
node check-round.mjs rounds/2026-12-16-toimintojen-etusivut-1 --out <oma-hakemisto>
```
