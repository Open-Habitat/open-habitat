# Vain keskusteluihin – kierros 2: ajastus ja sen malli

Issue `interactive-only-model-routes`, osa 3. Päätökset, oletukset, suositus
ja kysymys Jarille ovat issuen `result.md`:ssä.

ADR 0046:n kolmas kysymys: huomaako henkilö, että ajastus perii vain
keskusteluihin käyvän oletuksen, korjaako hän keskeytyneen ajastuksen
antamalla sille oman mallin ja jatkaako hän sitä vaihtamatta keskustelun
mallia? Kierros 1 valitsi Seuraukset; tämä jatkaa sen sanoista ("Vain
keskusteluihin") ja sen "Anna ajastukselle oma malli" -linkin kohteesta.

Tuotannossa ei ole ajastusikkunaa: agentti luo ja muuttaa ajastukset
keskustelussa, ja Ajastukset-sivulla voi vain ajaa, keskeyttää, jatkaa ja
poistaa. Siksi akseli on **kuinka paljon ajastuksesta henkilö muokkaa
suoraan**.

1. *Ikkuna*: Ajastukset-sivulle tulee ajastusikkuna (Uusi ajastus, Muokkaa),
   jossa nimi, ohje, aika, työtila, malli ja ilmoitus. Malli korjataan
   ikkunassa; keskeytyneelle ajastukselle Tallenna tai Tallenna ja jatka.
2. *Keskustelussa*: ajastus syntyy edelleen keskustelussa. Kun agentin
   `schedule create` kieltäytyy, Habitatin rivi agentin vastauksen alla
   kertoo syyn ja tarjoaa sopivat mallit vastauksina agentille. Sivulla
   voi suoraan muuttaa vain mallia (huomautuksen pikapainikkeet tai
   Valitse ajastukselle malli); ohje ja aika muutetaan keskustelussa.

Kummassakin sama mallilista: *Oletus* näyttää, mihin se nyt osuu (Kimi K3.1
Code · Kimi Code) ja mistä se tulee (Asetukset › Tekoäly › Oletusmalli;
työtila kotisivu perii sen); vain keskusteluihin käyvät mallit näkyvät
pois käytöstä syyn kanssa. Sama rivin syy (Odottaa mallia), sama huomautus,
sama ajohistoria (ke 9.12. Ei aloitettu, Kimi K3.1 Code), sama Aja nyt
(kieltäytyy ja kirjautuu historiaan ennen korjausta, korjauksen jälkeen ajaa
kerran jatkamatta ajastusta) ja sama Jatka (seuraava tavallinen ajo ma 14.12.
klo 16.00, väliin jääneitä ei tehdä).

Tilanteet: `uusi` (oletus vain keskusteluihin, sopivia malleja kytketty),
`ei-sopivaa` (vain Kimi Code kytketty: linkki Asetukset › Tekoäly),
`keskeytynyt` (Päiväraportti keskeytetty, Aamukatsaus jatkaa omalla
mallillaan). Kaikki nimet ja mallit ovat synteettisiä.

URL: `?v=` suunta (1–2), `?s=` tilanne, `?theme=light|dark` (muuten
`initialTheme()`). Agentin viestin sanat ovat paikanpitäjä: ne ovat
seuraavan kierroksen aihe.

## Rakentaminen ja tarkistus

```
npm ci --prefix web
node design-system/prototypes/build-round.mjs rounds/2026-12-13-vain-keskusteluun-2
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 590 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-13-vain-keskusteluun-2 --out <kuvahakemisto>
```

`check.clicks`: Ikkuna avaa Uuden ajastuksen, valitsee pikapainikkeella
DeepSeekin ja luo ajastuksen; avaa ikkunan ilman sopivaa mallia (linkki
Asetuksiin); avaa keskeytyneen Päiväraportin, painaa Aja nyt (kieltäytyy) ja
Jatka (avaa ikkunan mallin kohdalta), valitsee GPT-6.1 Solin, tallentaa,
ajaa kerran ja jatkaa. Keskustelussa vastaa Habitatin rivillä DeepSeekillä ja
avaa luodun ajastuksen; näyttää rivin ilman sopivaa mallia; keskeytyneessä
Aja nyt, Jatka (avaa mallilistan), GPT-6.1 Sol, Valitse, Aja nyt ja Jatka.
