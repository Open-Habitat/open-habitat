# Milloin ja missä ihminen saa viestin pääkäyttäjälle?

Issue `microsoft-ask-admin-approval`. Ihminen yhdistää työtiliään, ja Microsoft vastaa *Need admin approval*. Hän ei ole pääkäyttäjä, eikä Habitat auta eteenpäin.

Kokeile näin: paina **Avaa login.microsoft.com/device**. Näet kuvituksen Microsoftin sivusta, ja palaat Habitatiin samaan kohtaan kuin oikeassa käytössä. **Hyväksyntä annettu** tarkoittaa, että pääkäyttäjä on hyväksynyt pyynnön. Mikään ei käytä verkkoa.

1. **Koodin alla.** Kun kirjautuminen odottaa, koodin alla on yksi rivi: *Pyytääkö Microsoft pääkäyttäjän hyväksyntää? Näytä viesti hänelle.* Sama rivi näkyy, jos koodi vanhenee tai kirjautuminen päättyy.
2. **Sivun kortti.** Ikkunassa ei lue mitään uutta ennen kuin kirjautuminen päättyy. Kesken jäänyt yhteys jää sivulle kortiksi, josta saa viestin ja pääsee myöhemmin jatkamaan.
3. **Tason alla.** Viesti avautuu tasojen alle jo ennen kirjautumista ja vaihtuu valitun tason mukana.

**Suosittelen suuntaa Koodin alla.** Ihminen palaa Microsoftin sivulta juuri siihen ikkunaan, jossa koodi yhä odottaa. Vain tämä suunta vastaa siinä. Rivi tulee nykyisen hyväksynnästä kertovan rivin tilalle, joten ikkunaan ei tule mitään lisää. Hinta on, ettei Habitat muistuta pyynnöstä sivulla. Jos muistutus on tärkeä, valitse Sivun kortti.

## Mitä Microsoftin kirjautumisesta tiedetään

Tiedetään ohjeista ja koodista:

- Kun Habitat kysyy kirjautumisen tilaa, [Microsoft dokumentoi neljä vastausta](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-device-code): odottaa, ihminen kieltäytyi, tuntematon koodi ja vanhentunut koodi. Puuttuvasta pääkäyttäjän hyväksynnästä ohje ei sano mitään. Koodi on voimassa 15 minuuttia.
- [Microsoftin vianhakuohjeen](https://learn.microsoft.com/en-us/troubleshoot/entra/entra-id/app-integration/troubleshoot-consent-issues) mukaan ihminen näkee eri sivun sen mukaan, onko organisaatiossa hyväksyntäpyyntöjen käsittely päällä. Jos on, hän voi pyytää hyväksyntää suoraan Microsoftin sivulla. Silloin Habitatin viestiä ei välttämättä tarvita.
- Habitat tunnistaa virhekoodit 65001, 65004 ja 90094 ja antaa silloin jo nyt linkin. Jos ihminen kieltäytyy Microsoftin sivulla, Habitat sanoo vain, että kirjautuminen ei onnistunut.
- Kirjautuminen pyytää kaikki oikeudet, jotka sovellukselle on Entrassa asetettu (`.default`). Jokaisella tasolla on `ChannelMessage.Read.All`, joka vaatii aina pääkäyttäjän hyväksynnän. Siksi tämä koskee todennäköisesti jokaista organisaatiota, joka ei ole vielä hyväksynyt sovellusta, eikä vain tiukkoja.
- Jokainen taso on Entrassa oma sovelluksensa. Yhden tason hyväksyntä ei kelpaa toiselle.

Ei tiedetä, koska oikeaa organisaatiota ei käytetty:

- Lähettääkö Microsoft laitekoodilla koskaan koodin 90094, vai näkeekö Habitat vain odotuksen ja vanhenemisen. Oletus on jälkimmäinen.
- Mitä Habitat saa, kun ihminen poistuu hyväksyntäsivulta sen omalla painikkeella.
- Kelpaako sama odottava koodi, jos pääkäyttäjä hyväksyy pyynnön 15 minuutin sisällä. Siksi viesti neuvoo yhdistämään uudelleen.
- Microsoftin sivujen suomenkieliset tekstit. Viestissä on siksi englanninkielinen *Accept* ja *Unverified*.

Mikään suunta ei siis väitä tietävänsä syytä. Rivi kysyy sitä ihmiseltä, joka näki Microsoftin sivun. Kun Microsoft kertoo syyn, viesti avautuu heti kaikissa suunnissa.

## Mitä suunnat maksavat

| | Koodin alla | Sivun kortti | Tason alla |
| --- | --- | --- | --- |
| Microsoftin sivulta viestiin | 1 painallus | 2: sulje ikkuna, avaa viesti | 3: peruuta, yhdistä, avaa viesti |
| Jos ei tarvitse viestiä | Yksi rivi entisen tilalla | Kortti jokaisesta kesken jääneestä kirjautumisesta | Yksi rivi jokaisen tasonvalinnassa |
| Odotuksen aikana sivulla | Ei mitään | Kortti, taso ja päivä | Ei mitään. Merkki näkyy tasonvalinnassa |
| Kun hyväksyntä on tullut | Yhdistä, taso valmiina, Jatka | Jatka yhdistämistä, suoraan koodiin | Yhdistä, taso merkittynä, Jatka |
| Pääkäyttäjä kieltäytyy | Valitse toinen taso ja avaa uusi viesti | Viestistä Vaihda taso, tai poista kortti | Valitse toinen taso, viesti vaihtuu heti |
| Mitä tallennetaan | Viimeksi pyydetty taso selaimeen | Kesken jäänyt yhteys palvelimelle, jotta se näkyy joka laitteella | Viimeksi pyydetty taso ja päivä selaimeen |
| Heikkous | Viestiä ei näe ennen kirjautumista | Uusi tila, joka voi vanhentua: Habitat ei näe hyväksyntää | Jumissa oleva ei ole enää tässä kohdassa |

## Ratkaisut, jotka ovat samat kaikissa

- **Viesti** kertoo, mitä pyydetään, mitä agentit voivat tehdä valitulla tasolla, mitä painetaan, miten sovelluksen tunnistaa ja mitä *Unverified* tarkoittaa. Siinä sanotaan myös, että hyväksyntä koskee koko organisaatiota. Kopioitava teksti on sama kuin näkyvä. Pitkä linkki näkyy yhdellä rivillä, mutta kopioituu kokonaan.
- **Tunnuksen tarkistus.** Sama viesti ei voi todistaa omaa linkkiään oikeaksi. Siksi se neuvoo varmistamaan tunnuksen Habitatin ylläpitäjältä.
- **Kopioitu ei ole lähetetty.** Habitat sanoo *kopioitu*, ei *pyydetty* eikä *odottaa hyväksyntää*.
- **Pääkäyttäjä itse** avaa hyväksyntäsivun viestin alta.
- **Taso vaihtuu viestin jälkeen.** Uusi viesti kertoo, että aiempi pyysi toista tasoa. Vanha linkki toimii yhä, mutta hyväksyy vain vanhan tason.
- **Tason esivalinta on välttämätön.** Nyt ikkuna ehdottaa aina laajinta tarjolla olevaa tasoa. Kolmen päivän päästä ihminen pyytäisi vahingossa tasoa, jota ei ole hyväksytty, ja jäisi taas jumiin.

## Toteutus

1. Palvelin antaa hyväksyntälinkin (`consent_url`) jo, kun Microsoftin koodi odottaa, ja myös vanhentuneelle tai tuntemattomasta syystä päättyneelle kirjautumiselle. Nyt sopimus sallii linkin vain syyllä `consent_required`. Linkin tekee nykyinen `microsoftConsent` kirjautumisen omasta tasosta ja organisaatiosta. Suunta 3 tarvitsisi linkin jokaiselle tasolle ennen kirjautumista.
2. Yksi viestikomponentti ja sen tekstit kaikilla kielillä. Viesti on käyttöliittymän kielellä. Se korvaa nykyisen *Kopioi pyyntö* -lauseen, myös usean organisaation palvelimella, jossa viesti nimeää organisaation.
3. `DeviceCodeStep`: rivi `workAccountApproval`-tekstin tilalle. `FailedStep`: sama rivi, kun syytä ei tiedetä. `consent_required` avaa viestin suoraan.
4. Viimeksi pyydetty taso ja organisaatio selaimen muistiin kirjautuneen ihmisen alle, samoilla poistosäännöillä kuin muu hänen tietonsa. Poistuu, kun tili on yhdistetty.
5. Jos selain ei anna kopioida, teksti valitaan eikä sitä sanota kopioiduksi.
6. Sama rivi myös tason vaihdossa ja uudelleen kirjautumisessa.
7. Testit: linkissä ovat vain valitun tason oikeudet, viesti vastaa linkkiä, koodi ei katkea viestin avaamisesta, ja toinen ihminen samassa selaimessa ei näe edellisen tasoa.
8. Kokeilu testiorganisaatiossa, kun hyväksyntäpyyntöjen käsittely on pois ja päällä. Kirjaa Microsoftin sivu ja Habitatin saama vastaus.

Jos pääkäyttäjä ei halua antaa Teams-viestejä, Habitatin ylläpitäjä voi jo nyt tehdä linkin ilman niitä. Viestissä sitä ei tarjota, jotta se pysyy lyhyenä.

## Rakentaminen ja kuvaus

```sh
P=design-system/prototypes
R=2027-01-01-ask-admin-1
node "$P/build-round.mjs" rounds/$R
node "$P/check-round.mjs" rounds/$R --out "$TMPDIR/picker"
node "$P/rounds/$R/check-view.mjs" "$P/dist/$R/offline.html" "$TMPDIR/view"
```

Osoite avaa tilanteen, esimerkiksi `?v=1&at=copied&level=read&w=900&theme=dark`. Näppäimet 1–3 ja nuolet vaihtavat suuntaa, R palauttaa tilanteen alkuun.

```js
const a = window.askAdmin;
await a.show({v:1, at:"code", level:"drafts", w:900, theme:"light", now:false});
await a.show({v:2, at:"later"});
await a.show({v:3, at:"changed", level:"full"});
a.state(); // tilan kopio
```

`v`: 1 Koodin alla, 2 Sivun kortti, 3 Tason alla. `level`: full, nosend, drafts, read. `w`: 0 = ikkuna, 390, 760, 900, 1280, 1920. `theme`: light, dark, contrast. `now:true` = nykyinen tuote. `at`: page, level, code, microsoft, message, copied, admin, expired, failed, known, closed, later, again, connected, refused, changed, talk. Luettelot: `a.cases`, `a.widths`, `a.names`, `a.levels`. Kuvaa `.product`; kuvitus Microsoftin sivusta on `.outside`.

Painettavat kohdat, `data-testid`: `ask-open`, `ask-copy`, `ask-copy-link`, `ask-admin`, `ask-back`, `ask-level`, `ask-retry`, `ask-done`, `ask-continue`, `ask-remove`, `outside-back`, `outside-accept`, `outside-cancel`. Tuotteen omat: `integration-connect-open`, `integration-level-<taso>`, `integration-continue`, `integration-provider-link`, `cancel`.

Yhteyssivu, ikkuna ja kuori ovat tuotannon komponentteja. Kierros lisää niihin vain oman osansa. Alle 1400 pikselin leveydellä asetukset peittävät sivupalkin, kuten tuotteessa. Keskustelu näkyy, kun suljet asetukset.
