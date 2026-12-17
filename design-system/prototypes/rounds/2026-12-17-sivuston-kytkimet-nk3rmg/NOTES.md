# Sivuston kytkimet

Ylläpitäjän ensimmäiset säännöt siitä, mitä palvelimen ihmiset ja agentit
saavat käyttää: sähköposti-, kalenteri- ja yhteystietotilit, omat koneet,
Microsoft 365:n korkein taso, sallitut tekoälypalvelut ja verkkosivujen luku.
Malli ja päätökset ovat issuen `site-capability-switches` `design.md`:ssä.

Akseli: **missä säännöt asuvat ja miten muutos otetaan käyttöön**. Säännön
rivi (nimi, kuvaus, Kaikilla · lähde · käyttäjämäärä, kytkin tai Muuta),
seurausten vahvistus ja henkilön näkymä ovat kaikissa suunnissa samat.

| Suunta | Missä | Miten muutos tulee voimaan | Hinta |
| --- | --- | --- | --- |
| 1 Säännöt | Oma sivu Palvelimen ylläpidossa, ryhmissä "Mitä ihmiset voivat liittää" ja "Mitä agentit voivat tehdä". | Heti rivikohtaisesti; jos joku käyttää, rivin alle avautuu seuraukset ja Poista käytöstä / Peru. | Uusi sivu; kytkin on erillään kyvyn omista asetuksista. |
| 2 Paikallaan | Kunkin kyvyn omalla sivulla: IMAP ja omat koneet Palvelinintegraatioissa, Microsoftin taso sen rivin alla, tekoälypalvelut Tekoäly palvelimella -kortissa, sivujen luku Palvelin-sivun Agentit-kortissa; Palvelin-sivun Rajoitukset-rivi kokoaa rajatut. | Heti kuten 1. | Ei yhtä paikkaa, josta säännöt näkee; ryhmäkohtaisille säännöille ei ole luontevaa kotia. |
| 3 Sääntöjoukko | Säännöt-sivulla nimetty joukko "Kaikki tämän palvelimen käyttäjät"; muokkaus avaa luonnoksen pohjineen (Kaikki käytössä, Rajattu, Vain luku). | Luonnos → Tarkista muutokset (kaikki seuraukset kerralla) → Ota käyttöön. | Kaksi askelta yhteen kytkimeen; pohjat ovat uutta sanastoa. |

Yläpalkki: Näkymä Ylläpitäjä/Henkilö (henkilön näkymä seuraa ylläpitäjän
valintoja), "Osa site.jsonissa" lukitsee verkkosivujen luvun (pois) ja
Microsoftin tason (Luonnokset) asetustiedoston arvoiksi, Alusta ja Teema
(Päivä, Yö, Kontrasti). Henkilöt, osoitteet ja luvut ovat keksittyjä.

Tuotannon osat: `SectionCard`, `SectionLead`, `ControlButton`, `Callout`,
`ProviderMark`, `Icon` ja Settings-tyylit. Kytkin on kierroksen oma, koska
tuotannossa ei ole on/off-kytkintä; sana kulkee aina sen edellä.

## Rakentaminen

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-17-sivuston-kytkimet-nk3rmg
node design-system/prototypes/check-round.mjs rounds/2026-12-17-sivuston-kytkimet-nk3rmg --out <oma-hakemisto>
```

Korkea kontrasti: Teema › Kontrasti tai `?theme=contrast`.
