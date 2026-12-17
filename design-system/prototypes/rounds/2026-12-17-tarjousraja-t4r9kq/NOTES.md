# Tiedostotarjouksen kokoraja, kierros 1

Issue `offer-size-limit`. Tiedostotarjous on enintään 512 MiB
(`maxOfferBytes` daemonissa), mikä ei riitä videoille. Ylläpitäjä nostaa
rajaa Säännöissä (ADR 0050, valittu ryhmittely Toimijoittain), oletus pysyy
512 MiB:nä, ja tarjous pysyy jäädytettynä kopiona, joka kuluttaa henkilön
levytilaa.

Akseli: **missä torjunnan syy ja sen hinta levytilassa kerrotaan**. Kaikissa
suunnissa sisältö on sama: Leena pyytää agenttia tarjoamaan kolme aulan
seinävideota (412, 396 ja 405 Mt, yhteensä 1,2 Gt), agentti ajaa
`agent file offer` -komennon, ja sen tulosteessa on uusi virheteksti.

| Suunta | Ylläpitäjä Säännöissä | Henkilö torjunnan hetkellä | Levytila samalla hetkellä | Hinta |
| --- | --- | --- | --- | --- |
| 1 Agentti kertoo | Rivi Mitä voi jakaa -ryhmässä: Segmented 512 Mt (oletus) · 1 Gt · 2 Gt · 5 Gt ja sen alla yksi rivi siitä, kuinka suuren osan 20 Gt:n levytilasta täysi tarjous vie | Ei uutta käyttöliittymää: epäonnistunut `bash`-rivi ja agentin vastaus, jossa on koko, raja, ehdotus tarjota videot erikseen ja tieto siitä, että ylläpitäjä voi nostaa rajaa | Agentin vastauksessa (vapaana 5,4 Gt 20 Gt:sta); kun levytila on lähes täynnä, myös tuotannon kellossa (yli 85 %) | Tieto on vain siinä, mitä agentti kirjoittaa; jos agentti jättää jotain sanomatta, henkilö ei näe sitä |
| 2 Kortti | Arvo ja Muuta; alle avautuu numerokenttä ja yksikkö (Mt/Gt), valmiit arvot ja vaikutus ennen tallennusta: osuus levytilasta ja kuinka monella seitsemästä on nyt vähemmän vapaata kuin raja | Keskusteluun jää kortti, jossa lukee "Ei tarjottu" ja syy (raja tai levytila), mittari ja Mitä levytilassa on -erittely; agentin vastaus on lyhyt | Kortin mittari (käytössä / 20 Gt, tarjouksen osuus raidoitettuna) | Tuotantoon tarvitaan uusi kortin tila "torjuttu" ja sille tallennettu ilmoitus. Nykyinen inert-kortti on poistetun tarjouksen kortti ja yliviivaa otsikon, joten kierros ohittaa yliviivauksen |
| 3 Levytila | Raja asetetaan Mitä palvelin antaa -ryhmässä Tallennustilan alla osuutena levytilasta (512 Mt · 2,5 %, …, 5 Gt · 25 %) palkin kanssa; Mitä voi jakaa -ryhmässä on vain viittaus | Kentän yllä levytilan nauha: tarjouksen koko, raja ja käyttö, mittari ja Erittely | Nauhassa, myös onnistuneen tarjouksen jälkeen ("Tarjous vei 1,2 Gt") | Kentän yllä on uusi pysyvä pinta, ja se kilpailee jo jonon, tavoitteen ja taustatyön merkkien kanssa. Sen pitää myös tietää, milloin se katoaa |

Yläpalkki: Näkymä (Ylläpitäjä · Säännöt / Leena · keskustelu), Raja
(512 Mt / nostettu 2 Gt; ylläpitäjän sivun valinta muuttaa samaa arvoa),
Leenan levytila (5,4 Gt tai 921,6 Mt vapaana), Agentin tuloste (Uusi /
Nykyinen) ja Teema (Päivä, Yö, Kontrasti). Neljä tilannetta, jotka voi
yhdistellä kaikissa suunnissa:

- **512 Mt, tilaa on:** raja torjuu. Kukin video mahtuu yksinään, joten
  agentti kysyy, tarjoaako se videot kolmena tarjouksena.
- **512 Mt, tilaa vähän:** raja torjuu, eivätkä erilliset tarjouksetkaan
  mahdu kaikki levytilaan.
- **Nostettu 2 Gt, tilaa on:** tarjous onnistuu (tuotannon FileOfferCard),
  ja levytilan käyttö kasvaa 14,6 Gt:sta 15,8 Gt:hen.
- **Nostettu 2 Gt, tilaa vähän:** raja ei enää torju, mutta levytila torjuu.
  Tämä on rajan nostamisen todellinen hinta: raja ei anna lisää levytilaa.

## Mitä agentti saa tietää

Nykyään (Agentin tuloste: Nykyinen) agentti saa vain koodin ja yleisen
lauseen:

```json
{"schema_version":1,"error":{"code":"file_offer_too_large","message":"daemon refused personal operation; inspect input and native state; do not replay uncertain work"}}
```

Siinä ei ole rajaa, kokoa eikä sitä, kuka rajan päättää, joten agentti
arvaa. Uusi tuloste on kaikissa suunnissa sama: `message` kertoo koon,
rajan, sen, ettei mitään kopioitu, kuka rajan päättää ja mistä, ja että
kukin tiedosto mahtuu erikseen. `details` kantaa luvut (`bytes`,
`limit_bytes`, `largest_file_bytes`, `files`, `storage.used_bytes`,
`limit_bytes`, `free_bytes`). Levytilan torjunnalle on oma koodi,
`file_offer_storage_full`. Koodin perusteella levytilaa ei nykyään
tarkisteta ennen kopiointia, ja täysi levy katkaisee kopioinnin kesken
yleiseen virheeseen (tätä ei ajettu, se luettiin koodista).

## Suositus

**Suunta 1 Agentti kertoo, ja Säännöt-riville lisätään suunnan 2
vaikutusrivi.**

Torjunta on harvinainen, ja se tapahtuu keskustelussa, jossa agentti on jo
se, joka selittää. Kun CLI kertoo luvut ja seuraavat askeleet, agentti
sanoo saman kuin kortti mutta tilanteeseen sopivasti: ehdottaa erillisiä
tarjouksia, kun ne mahtuvat, ja levytilan vapauttamista, kun ne eivät mahdu.
Näin ei synny uutta kortin tilaa, tallennettua ilmoitusta eikä pysyvää
nauhaa, ja levytila näkyy jo nyt kellossa, kun se on lähes täynnä.
Ylläpitäjälle Segmented-portaat sopivat valittuun Toimijoittain-sivuun
sellaisinaan. Rajan nostamisen hinta (osuus levytilasta ja kuinka monella
on vähemmän vapaata kuin raja) on kuitenkin juuri se tieto, jota
ylläpitäjä tarvitsee, joten se kuuluu portaiden alle yhdeksi riviksi.

Suunta 2 on oikea, jos torjunnan pitää näkyä ilman agentin sanoja, esimerkiksi
jos agentti ajaa taustalla eikä kirjoita vastausta. Suunta 3 kannattaa vain,
jos levytilasta halutaan muutenkin pysyvä näyttö keskusteluun.

## Kysymykset Jarille

1. **Koskeeko raja tarjousta vai tiedostoa?** Nyt se koskee koko tarjousta,
   joten kolme 400 Mt:n videota mahtuu kolmena tarjouksena. Kierroksessa
   agentti ehdottaa tätä ja kysyy ensin. Jos tarkoitus on rajata
   yksittäistä tarjousta eikä levytilan käyttöä, kiertotie on hyväksyttävä,
   koska levytila rajaa kokonaismäärää joka tapauksessa.
2. **Portaat:** 512 Mt · 1 Gt · 2 Gt · 5 Gt riittää kierroksen
   videoesimerkkiin. Tarvitaanko vapaa arvo (suunta 2) vai suurempi porras?
   Raja ei voi olla suurempi kuin henkilön levytila.
3. **Koskeeko sama raja henkilön liitteitä?** Säännöt 2 -inventaariossa oli
   rivi "Tiedostotarjoukset ja liitteet" (enintään 512/100/20 Mt). Kierros
   käsittelee vain agentin tarjoukset.

## Toteutukselle (ei vielä issueita)

- Uusi sääntö ADR 0050:n katalogiin, esimerkiksi `file_offers.max_bytes`:
  oletus 512 MiB, sallitut arvot portaista. Ajastettujen ajojen raja on
  ennakkotapaus säännölle, jota voi myös nostaa oletuksesta.
- Daemon lukee rajan site-rules-tilannekuvasta jokaisessa tarjouksessa.
  Olemassa olevien tarjousten manifestin tarkistus (`maxOfferBytes`
  `fileoffers_linux.go`:ssa) ei saa hylätä rajaa suurempaa vanhaa
  tarjousta, kun rajaa lasketaan.
- Levytila tarkistetaan ennen kopiointia (`file_offer_storage_full`).
- `agent file offer` -komennon aikakatkaisu (nyt 4 min 10 s mitoitettuna
  512 MiB:lle) ja ohjeteksti ("at most 200 files and 512 MiB") seuraavat
  voimassa olevaa rajaa.
- CLI-virheteksti ja `details`, kuten yllä; `SKILL.md` kertoo, että raja on
  palvelinkohtainen ja virhe kertoo sen.

## Mikä on tuotantoa ja mikä simuloitua

Tuotantoa sellaisenaan: AccountSettings (Palvelimen ylläpito, Säännöt
lisättynä kuten Säännöt-kierroksissa), Segmented, ControlButton, Surface,
AppShell, WorkspaceRail, AgentHeader, ConversationTimeline, UserMessage,
AssistantMessage, Markdown, ToolRow, BashToolCard, FileOfferCard,
OfferCard, Composer ja tuotannon CSS. `host.ts` ja `slot.tsx` ovat
Säännöt 2 -kierroksen kopioita. Kierroksen omia ovat Säännöt-rivit,
torjuttu kortti, mittari, levytilan nauha ja erittely. Henkilöt,
palvelin Tammi, tiedostot ja luvut ovat keksittyjä.

## Rakentaminen

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-17-tarjousraja-t4r9kq
node design-system/prototypes/check-round.mjs rounds/2026-12-17-tarjousraja-t4r9kq --out <oma-hakemisto>
```

Tulos: `design-system/prototypes/dist/2026-12-17-tarjousraja-t4r9kq/offline.html`.
Tarkistus meni läpi: 128 kuvaa, suunnat 1–3, vaalea ja tumma, 1440 ja
390 px, kontrasti klikkauslistoissa.
