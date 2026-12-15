# Milloin koko numero näkyy?

1. **Rivillä** säilyttää aikajärjestyksen. Molemmat numerot näkee heti, mutta ne vievät tilaa. Suosittelen tätä: ennen rastia voi verrata myös koko numeroa eikä tuttu keskustelu vaadi lisävaihetta.
2. **Vertailu** kokoaa kaimat uusimman kohdalle. Numerot saa vierekkäisille riveille, mutta vertailu pitää avata ja vanhempi keskustelu siirtyy.
3. **Tarkistus** näyttää kaimoista ensin numeron lopun. Epäselvä valinta avaa ennen tallennusta tarkistuksen, jossa näkyvät kokonaiset numerot. Tarkistaminen vaatii toisen painalluksen.

Valitse numerolla näkyvä keskustelu ja paina *Simuloi synkronointi*. Kolmen sekunnin aikana voit valita myös Ainon. Sini Lehto korvaa numeron samalla tunnisteella. Rasti, siru ja numerohaku säilyvät. Vain *Tallenna* muuttaa paikallista esimerkkivalintaa. Suunnat vaihtuvat näppäimillä 1–3 tai nuolilla ja R aloittaa alusta kenttien ulkopuolella.

Kymmenen viimeisintä, A–Ö ja sirut perustuvat hyväksyttyyn suuntaan. Lähtöversion `MessagingSettings.tsx` suodattaa yhtä listaa nimikkeen perusteella. Sopimuksen `label` ei takaa erillistä numeroa nimetyille keskusteluille. Tässä oletetaan, että numero on saatavilla kaimoille ja säilyy nimen päivittyessä. Jos numero puuttuu tai loppuosat täsmäävät, loppuosa ei yksin erota henkilöitä. Haku kattaa vain toimitetut keskustelut. Esimerkki ei todista puhelimen synkronointia eikä käytä tiliä.

Rakennus ja tarkistus hakemistossa `design-system/prototypes`:

```sh
r=rounds/2026-12-15-signal-nimihaku-tb6d42
node build-round.mjs "$r"
node check-round.mjs "$r" --out "$TMPDIR/kuvat"
```
