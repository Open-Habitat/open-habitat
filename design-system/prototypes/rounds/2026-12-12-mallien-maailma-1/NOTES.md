# Mallien maailma – kierros 1: AI-valinta käyttöönotossa

Issue `proto-onboarding-model-world`. Päätökset, oletukset ja kysymys
Jarille ovat issuen `result.md`:ssä.

Kierros näyttää yhden alueen kahdelta puolelta: ylläpitäjän Käyttöönotto ›
AI-tili -asetuksen ja sen, mitä uusi henkilö sen jälkeen näkee AI-vaiheessa.
Ylläpitäjän muutos näkyy heti, kun Näkymä vaihdetaan Uuteen henkilöön.
Sovittu pysyy kaikissa suunnissa samana: henkilön lista ryhmitellään
maksutavan mukaan (Tilaus / API-avain), kaksi aluetta samoilla rajoilla
jokaiselle palvelulle, Manner-Kiinan palvelimella yhdysvaltalaiset palvelut
taitetaan ("Ei saatavilla Manner-Kiinassa"), Kimi Code on tilaus avaimella,
SuperGrokia ei tarjota (syy näkyy) ja hintoja ei näytetä, vain kuka laskuttaa
ja linkki.

**Akseli:** kuka päättää mallien maailman (kiinalaiset / länsimaiset) ja
missä kohdassa.

1. *Maailma*: ylläpitäjä, yhdellä kysymyksellä ennen kaikkea muuta.
2. *Ryhmät*: ylläpitäjä, nykyisen tarjonta-asetuksen sisällä kahtena
   palveluryhmänä.
3. *Alue*: ei kukaan; palvelimen sijainti järjestää ja taittaa.
4. *Henkilö*: uusi henkilö AI-vaiheensa alussa.

Tuotannon palat (`OnboardingFrame`, `AIOfferList`- ja
`OnboardingSettings`-luokat, `Segmented`, `Badge`, `StatusMark`,
`LetterMark`, dialogin luokat) ovat muuttamattomia. Henkilöt, avainten
loppuosat ja mallien nimet ovat synteettisiä.

URL: `?v=` suunta (1–4), `?s=` palvelin (`kiina`, `eurooppa`, `molemmat`,
`avain`), `?w=` näkymä (`yllapito`, `henkilo`), `?theme=light|dark` (muuten
`initialTheme()`). Palvelin ja näkymä säilyvät suuntaa vaihdettaessa;
palvelimen vaihto ja Alusta palauttavat asetuksen. Kirjautumisen
katkoviivainen painike on kierroksen ohjaus.

## Rakentaminen ja tarkistus

```
npm ci --prefix web
node design-system/prototypes/build-round.mjs rounds/2026-12-12-mallien-maailma-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 590 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-12-mallien-maailma-1 --out <kuvahakemisto>
```

`round.tsx`:n `check.clicks` käy jokaisessa suunnassa läpi sen olennaiset
tilat: Maailma vaihtaa maailmaa ja näyttää henkilön Manner-Kiinassa, Ryhmät
avaa taiton ja kytkee kiinalaiset palvelut eurooppalaisella palvelimella,
Alue näyttää ehdotuksen ja muut palvelut, Henkilö valitsee maailman ja
avaa GLM:n ja sivuston avaimen.
