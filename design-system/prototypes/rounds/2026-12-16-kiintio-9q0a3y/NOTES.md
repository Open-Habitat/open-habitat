# Missä tilauksen käyttö näkyy?

Akseli: **missä ja milloin** kiintiö tulee vastaan. Sisältö on kaikissa
suunnissa sama: sama keskustelu, samat tilaukset ja samat seitsemän tilannetta
yläpalkista.

| Suunta | Missä kiintiö näkyy | Milloin se puhuu itse | Hinta |
| --- | --- | --- | --- |
| 1 Valitsin | Mallivalitsimessa jokaisen mallin rivillä, tilaukset ryhminä. | Mallisiru saa merkin (85 %, täynnä), kun valitun mallin raja on lähellä. | Tieto on vain siellä, minne mennään vaihtamaan mallia; tavallinen kirjoittaja ei avaa valitsinta. |
| 2 Mittari | Pieni rengas ja luku kentän vieressä aina; painallus avaa tilauksen kaikki jaksot. | Pitkän luonnoksen yllä lause, kun malli on lähellä rajaa, täynnä, ilman tietoa tai lisäkäytöllä, ja vaihtoehtoinen malli yhdellä painalluksella. | Yksi pysyvä luku kentän vieressä; vie tilaa puhelimella. |
| 3 Asetukset | Asetukset › Tekoäly › Tilausten käyttö: jokainen tilaus omana korttinaan, tuoreus ja Päivitä. | Keskustelussa vain hiljainen rivi, kun raja on lähellä tai täynnä, ja linkki Kiintiöt. | "Riittääkö?" vaatii käynnin asetuksissa; keskustelu ei kerro mitään tilan ollessa hyvä. |

Tilanteet: Runsaasti · Fable lähes täynnä (Fable-viikko 85 %, kaikki mallit
40 %) · 5 h täynnä (historiassa nykyinen rajailmoitus, nollautuu klo 14.20) ·
Vanha tieto (haettu klo 8.50, uudempaa ei saatu) · Ei tietoa (valittuna Gemini)
· Lisäkäyttö (jakso täynnä, työ jatkuu laskutettuna) · Lisäkäyttö loppu.
"Kirjoita pitkä tehtävä" täyttää kentän: se on "riittääkö?"-hetki. Nykyinen
rajailmoitus (`ServiceFailureRow`) on ennallaan; kukin suunta antaa sille vain
oman toimintonsa (Vaihda malli / Näytä kiintiö / Kiintiöt).

Habitat ei tiedä etukäteen, paljonko tehtävä kuluttaa, joten mikään suunta ei
ennusta. Ne kertovat, mitä on jäljellä, milloin se uusiutuu ja kuinka vanha
tieto on.

Luvut, ajat ja eurot ovat keksittyjä. Mallilista ja tilausten merkit ovat
kierroksen omia, eivät tuotannon `ModelListPicker`; kehys, keskustelu, kenttä,
mallisiru ja rajailmoitus ovat tuotannon komponentteja.

## Mistä tieto tulisi

**Claude.** `GET https://api.anthropic.com/api/oauth/usage` henkilön omalla
Claude OAuth -tunnuksella ja otsakkeella `anthropic-beta: oauth-2025-04-20`.
Sama, jota Claude Coden `/usage` käyttää; dokumentoimaton. Antaa `limits`-listan
(5 h, viikko kaikki mallit, viikko mallikohtaisesti kuten Fable), prosentit,
`resets_at`-ajat ja `extra_usage`-lohkon (päällä, kuukausiraja, käytetyt
krediitit). Pi:n `after_provider_response` näkee lisäksi jokaisen vastauksen
`anthropic-ratelimit-unified-*`-otsakkeet, joista Habitat jo tekee varoituksen
(`internal/daemon/process-extension.mjs`).

**ChatGPT / Codex.** Jokaisen Codex-vastauksen mukana tulevat otsakkeet
(`x-codex-primary-used-percent`, ikkunan minuutit ja nollautumisaika,
samoin `secondary` viikolle). Pi välittää ne `onResponse`-kutsulle, joten ne
näkyvät samassa koukussa kuin Clauden otsakkeet. Etukäteen luettava
`chatgpt.com/backend-api/wham/usage` on olemassa, mutta se on epävirallinen,
eri asiakkaat kutsuvat sitä eri poluilla, eikä Pi käytä sitä. Prototyyppi
näyttää siksi ChatGPT:n luvun "viimeisimmästä vastauksesta".

**Gemini (Google AI Ultra Pi:n kautta).** Pi:n reitti kertoo rajasta vain
virheessä (`Monthly Google AI Ultra allowance reached`, odotusaika). Gemini
CLI:n `retrieveUserQuota` on Code Assistin sisäinen rajapinta eikä koske tätä
reittiä. Tila on siksi "Ei tietoa etukäteen".

**Tarkennus samalta päivältä (issuen tutkimusmuistiinpano).** Clauden käyttö
saadaan myös claude-bridgen mukana tulevasta virallisesta Agent SDK:sta
(`usage_report.rate_limits`, kokeellinen), ja se on parempi lähde kuin
dokumentoimaton OAuth-osoite. Codexin app-server antaa
`account/rateLimits/read`-kutsun avaamatta keskustelua, joten ChatGPT:n luku
voisi olla etukäteen haettu eikä vain viimeisimmästä vastauksesta. Anthropicin
SDK-ohje rajoittaa claude.ai-kirjautumisen ja käyttörajojen tarjoamista
kolmannen osapuolen tuotteessa ilman lupaa, ja OpenAI:n Sign in with ChatGPT
-ehdot rajoittavat tunnusten säilyttämistä etänä. Nämä ratkaistaan ennen
toteutusta; suunnat eivät riipu siitä, kumpi lähde valitaan.

## Jaetulla palvelimella

- **Kenen tunnuksella.** Haku tehdään henkilön oman daemonin sisällä, hänen
  omalla tunnuksellaan, jota Pi jo käyttää. Gateway ja muut käyttäjät eivät
  näe tunnusta eikä lukuja. Tämä ei ole uusi valtuus: daemon lukee jo saman
  tunnuksen.
- **Kuinka usein.** Daemon hakee käytön, kun näkymä on auki, enintään
  15 minuutin välein, ja heti vuoron päätyttyä, jos edellinen haku on yli
  5 minuuttia vanha. Tulos pidetään daemonin muistissa hakuaikoineen; uutta
  säilöä ei tarvita, koska tieto on vanhentuvaa ja haettavissa uudelleen.
  Päivitä-painike pakottaa haun, mutta saman minuutin sisällä uusi painallus
  palauttaa välimuistin. Vastausten otsakkeet päivittävät lukua välillä ilman
  hakua.
- **Kun rajapinta muuttuu tai ei vastaa.** Viimeisin onnistunut luku jää
  näkyviin aikaleimoineen ("Tieto klo 8.50 · 3 t sitten. Uudempaa tietoa ei
  saatu."), eikä Habitat arvaa. Tuntematon kenttä tai muoto jätetään pois
  eikä sitä tulkita. Kun lukua ei ole koskaan saatu, tila on "Ei tietoa", ja
  rajailmoitus toimii kuten nyt. Toistuvat virheet hidastavat hakuja (eksponentiaalisesti
  tuntiin asti), jotta rikkinäinen rajapinta ei kuormita kumpaakaan.

## Rakentaminen

Aja hakemistossa `design-system/prototypes`:

```sh
node build-round.mjs rounds/2026-12-16-kiintio-9q0a3y
node check-round.mjs rounds/2026-12-16-kiintio-9q0a3y --out <oma-hakemisto>
```

`check-round` kattaa vaalean ja tumman teeman 1440 ja 390 pikselin levyisinä.
Korkea kontrasti avautuu osoitteella `?theme=contrast`.
