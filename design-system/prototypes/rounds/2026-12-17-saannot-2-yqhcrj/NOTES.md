# Säännöt 2: oikeissa asetuksissa, kaikki säädettävät kyvyt

Jatkokierros suunnalle 1 Säännöt (`2026-12-17-sivuston-kytkimet-nk3rmg`).
Säännöt on nyt oikean asetussivun Palvelimen ylläpito -luettelossa
Käyttäjät ja pääsy -kohdan jälkeen, ja sivulla on jokainen
`issues/site-capability-switches/inventory.md`:n kyky (36 riviä).

Akseli: **miten säännöt ryhmitellään ja miten raja (ei vain päällä/pois)
näytetään.** Rivin sisältö (nimi, kuvaus, Kaikilla · lähde · käyttäjämäärä ·
valvonnan laatu), seurausten vahvistus ja henkilön näkymä ovat kaikissa
samat.

| Suunta | Ryhmät | Raja rivillä | Hinta |
| --- | --- | --- | --- |
| 1 Aiheittain | Tiedot agenteille, Koodipalvelut ja koneet, Tekoäly, Agentin työkalut, Jakaminen, Editori ja tila, Kokeilut | Arvo sanana ja Muuta; rivin alle avautuu porras (radiot, tarkennus) | Arvon muutos on kaksi painallusta. |
| 2 Toimijoittain | Mitä ihmiset voivat liittää, Mitä agentit voivat tehdä, Mitä voi jakaa, Mitä palvelin antaa | Koko porras näkyy rivillä tuotannon Segmented-valintana, Pois portaan päässä; tekoälypalvelut siruina | Sivu on raskas, ja puhelimessa 4–5 portaan valinta rivittyy. |
| 3 Sivuittain | Henkilön omien asetussivujen mukaan (Tiedot agenteille, Koodipalvelut, …, Keskustelussa) | Tilasiru (Käytössä / Rajattu · arvo / Ei käytössä) ja tuotannon ChoiceMenu; yläreunassa yhteenveto ja suodatin Rajatut ja pois; ryhmästä Näin henkilö näkee sen | Sidoo sääntöjen järjestyksen henkilön navigaatioon. |

Rivilajit: kytkin, porras (korkein sallittu taso, viimeisenä Ei käytössä),
sallittujen lista (tekoälypalvelut), muualla asetettu (sivuston AI-avain,
saneluavain, Brave, keskustelujen raja, levytila: arvo ja linkki sen omalle
ylläpitosivulle) ja kiinteä (asetustiedostossa tai ei säädettävä, kuten pääte).
Rivi, jonka henkilö voi kiertää komentoriviltä, sanoo "Tuotteen sääntö, ei
estä komentoriviltä".

Yläpalkki: Näkymä Ylläpitäjä · Säännöt / Henkilö · Tiedot agenteille
(henkilön sivu seuraa ylläpitäjän valintoja: IMAP-kortissa ja Microsoft-
kortissa ilmoitus, suljettujen palvelujen laatoista puuttuu yhdistäminen),
"Osa site.jsonissa" lukitsee ajastetut ajot (5), julkiset linkit (7 pv) ja
editorin laajennukset (vain sisäänrakennetut), Alusta, Teema (Päivä, Yö,
Kontrasti). Palvelin Tammi, ylläpitäjä Aino Virtanen ja henkilö Leena Koski
ovat keksittyjä.

## Mikä on oikeaa ja mikä simuloitua

Oikeaa tuotantoa muuttamattomana: `AccountSettings` (luettelo, Palvelimen
ylläpito -alue, otsikko, haku, sulkeminen, puhelimen paluu),
Tiedot agenteille -sivu (`IntegrationsSettings` korttineen), `Surface`,
`ControlButton`, `Segmented`, `ChoiceMenu`, `Callout`, `Icon` ja kaikki
tuotannon CSS.

Simuloitua: `round.tsx` lisää Säännöt-merkinnän ajon aikana
`settingsSections`-listaan, sen suomenkieliseen näkymään ja reittitauluun;
tuotannossa Säännöillä ei ole runkoa, joten osio putoaa Yleiset-sivulle,
jonka kierroksen CSS piilottaa, ja `slot.tsx` portaalittaa sääntösivun
otsikon alle. `host.ts` vastaa `fetch`iin esimerkeistä (`contracts/v1/examples`)
ja kertoo `administrator`-arvon näkymän mukaan. Henkilön ilmoitukset ovat
saumoja korttien sisällä.

## Rakentaminen

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-17-saannot-2-yqhcrj
node design-system/prototypes/check-round.mjs rounds/2026-12-17-saannot-2-yqhcrj --out <oma-hakemisto>
```
