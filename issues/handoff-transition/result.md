# Jatkumo yhtenä liikkeenä, kierros 1

Kierros on hakemistossa `design-system/prototypes/rounds/2027-01-02-handoff-motion-1/`. Sen `NOTES.md` kertoo nykyisen vaihdon aikajanan, kaikki ajat, suosituksen ja toteutuksen tarpeet.

Rakentaminen: `node design-system/prototypes/build-round.mjs rounds/2027-01-02-handoff-motion-1`

**Akseli:** mistä näkee, että sama työ jatkuu, vaikka keskustelu on uusi.

| Suunta | Mitä se päättää |
| --- | --- |
| 1 Kortti | Painettu kortti avautuu uudeksi keskusteluksi. Aloitusviesti on luettavana jo odottaessa. |
| 2 Taitto | Vanha sivu taittuu yläreunan viivaksi, joka jää ja vie takaisin. |
| 3 Rivi | Listan rivi ja otsikko pysyvät, nimi vaihtuu niiden sisällä. |
| 4 Paperi | Uusi alkaa viivan alta samalla paperilla, ja vanha on vierityksen päässä ylempänä. |

Nykyinen vaihto on mukana vertailuna (**Nykyinen**), ei suuntana. **Sama rivi listassa** lisää suunnan 3 rivin muihin suuntiin.

**Suositus:** 1 Kortti ja listaan suunnan 3 sama rivi.

**Mitä näkymä olettaa palvelimelta:** ei uutta tietoa. Otsikko ja aloitusviesti tulevat ehdotuksen mukana jo ennen painallusta. Käynnistystä ei voi perua, eikä sen edistymisestä ole tietoa, joten kumpaakaan ei näytetä.

**Kysymykset Jarille**

1. Mikä suunta?
2. Saako sama työ olla listassa yhtenä rivinä koko vaihdon ajan?
3. Saako odottaessa lähetetty viesti mennä uudelle agentille? Kierroksessa se menee sinne.

Kierros ei muuta tuotetta, joten muutoslokiin ei tule riviä.

Erikseen kirjatut viat: `link-button-label-off-centre` ja `handoff-generic-title-flash`.
