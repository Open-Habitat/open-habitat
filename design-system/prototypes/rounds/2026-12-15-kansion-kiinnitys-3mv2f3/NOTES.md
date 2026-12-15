# Missä ja miten Microsoft-kansio pidetään palvelimella?

Akseli: missä kansio pidetään palvelimella ja kuka sen aloittaa. Sisältö on
sama kaikissa suunnissa: Esimerkkistudio › Projektit › Asiakirjat, kansiot
Syksy (1,2 Gt, 480 tiedostoa), Kevät (640 Mt) ja Arkisto 2024 (4,0 Gt, kaksi
alikansiota), kotihakemistossa vapaana 3,0 Gt / 10 Gt. Syksystä on haettu
aiemmin kolme tiedostoa, joista `Tarjous Kaupunginkirjasto.docx` on
muokattu haun jälkeen eikä muutos ole pilvessä.

| Suunta | Missä | Hinta |
| --- | --- | --- |
| 1 Asetukset | Tiedot agenteille › Microsoft 365 › Palvelimella pidettävät kansiot. Lisäys ja lopetus ikkunassa. | Kansio pitää ensin osata hakea asetuksista; tiedostoja ei näe siellä, missä niitä käyttää. |
| 2 Tiedostot | Pilvikansioiden selauksessa jokaisella kansiolla on Pidä palvelimella -painike, ja hinta avautuu rivin alle. Tilamittari näkyy koko ajan. | Vaatii selausnäkymän pilvikansioille, jota Habitatissa ei vielä ole (nyt agentit hakevat tiedostot). |
| 3 Keskustelu | Pyydät agenttia; agentti tuo kortin, jossa hinta näkyy, ja vain sinä vahvistat. | Kokonaiskuvaa kaikista palvelimella olevista kansioista ei ole yhdessä paikassa. |

Kaikissa suunnissa:

- Hinta (koko, tiedostomäärä, tilamittari ennen ja jälkeen) näkyy ennen
  vahvistusta. Kansio, joka ei mahdu, ei ole vahvistettavissa; syy ja
  mahtuvat alikansiot näkyvät.
- Aiemmin haetut muuttamattomat tiedostot siirtyvät kansioon eikä niitä
  ladata uudelleen. Muokatulle haetulle kopiolle valitaan: pidetään erillään
  (oletus, kansioon tulee pilven versio) tai viedään muokkaus pilveen.
- Synkronointi näkyy kopiointina ja sitten tilana Ajan tasalla molempiin
  suuntiin. Kokeilu-painike luo kaksi viemätöntä muutosta.
- Lopetus: Poista paikallinen kopio (vapauttaa tilan) tai Jätä tiedostot
  palvelimelle (kopio ei enää päivity). Viemättömät muutokset viedään ensin
  kummassakin. Pilvestä ei poisteta mitään.

Oletukset hostista: kansio tulee polkuun
`~/cloud/sharepoint/<organisaatio>/<sivusto>/<kirjasto>/<kansio>/` kuten
nykyisissä synkronoiduissa kirjastoissa, haetut tiedostot ovat polussa
`~/cloud/microsoft-fetched/<osoite>/…`, koko ja tiedostomäärä saadaan
Graphista ennen kopiointia, ja SharePoint säilyttää korvatun version
versiohistoriassa.

Kokeilu ei käytä oikeita tilejä eikä muuta mitään. Suunta vaihtuu
alapalkista tai näppäimillä 1–3; R aloittaa alusta.

Aja hakemistossa `design-system/prototypes`:

```sh
node build-round.mjs rounds/2026-12-15-kansion-kiinnitys-3mv2f3
node check-round.mjs rounds/2026-12-15-kansion-kiinnitys-3mv2f3 --out "$TMPDIR/kiinnitys"
```
