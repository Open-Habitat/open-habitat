# Avoimet kysymykset · Missä lista asuu

Akseli on **missä avoimet kysymykset asuvat**. Kaikissa kolmessa suunnassa on
sama tarina ja sama tilamalli: jokaisella kysymyksellä on oma tilansa (auki,
vastattu, Ei nyt, vanhentunut), Pi lisää kysymyksen kysyessään ja sulkee sen,
kun asia ratkeaa, eikä toista kysymyksiä vastaustekstissään. Rivin paikka
seuraa listaa: avoin, sivuun panematon kysymys tai Pin elävä kysymys pitää
keskustelun Sinun vuorosi -listassa, muuten Käynnissä (worker ajossa) tai
Hiljaiset.

- **Nauha.** Kiinnitetty Odottaa sinua -nauha kirjoituskentän yllä: vasemmalla
  kysymysten lista, oikealla valittu kysymys vastauspainikkeineen. Uusi
  kysymys nousee näkyviin, elävä Pin kysymys aina ensimmäiseksi. Vastaukset
  on helppo löytää, koska ne ovat siellä, missä kirjoitetaan. Hinta: nauha
  vie pystytilaa niin kauan kuin jotain on auki, ja kysymys irtoaa
  yhteydestään.
- **Kohdallaan.** Kysymys on kortti sen viestin alla, jossa se kysyttiin.
  Vastattu tai vanhentunut kortti kutistuu riviksi, josta näkee
  lopputuloksen. Yläpalkin laskuri (”2 odottaa · Seuraava”) vie seuraavaan
  avoimeen. Konteksti säilyy, mutta pitkässä keskustelussa vanha kysymys on
  kaukana kentästä.
- **Lista.** Sivupaneeli kaikkien keskustelujen avoimista kysymyksistä,
  ryhmiteltynä keskusteluittain; sivussa olevat ja käsitellyt omina
  osioinaan. Paneeli on kuin Sinun vuorosi kysymystasolla. Hinta: kolmas
  sarake ja toinen paikka, josta etsiä samaa asiaa kuin raililta.

Kokeile: Kyllä ensimmäiseen kysymykseen, sitten Lähetä valmis viesti (se
vastaa julkaisupäivän ja jättää budjetin auki: osittainen vastaus), Ei nyt
Tilaajat-kysymykselle, Tarkistus valmistuu (kysymys vanhenee), Worker kysyy,
Pi kysyy nyt ja Ei nyt budjetille. Kun kaikki avoimet on vastattu tai pantu
sivuun, rivi siirtyy Käynnissä-listaan; Palauta tuo ne takaisin (Nosta).
Teema-valitsimessa on Päivä, Yö ja Korkea kontrasti. Alkuun (R) palauttaa
tarinan.

## Mitä agentti kutsuisi

Luonnos, ei sopimus. Kysymykset ovat hostin muistissa keskustelukohtaisesti,
agentti viittaa niihin hostin antamalla tunnisteella.

```
open-habitat agent ask add --current --text "Kumpi julkaisupäivä?" \
  [--option "Ti 12.1." --option "To 14.1."] [--free] --json   # → {"id": "q_7f…"}
open-habitat agent ask close --current q_7f… --answered "To 14.1." --json
open-habitat agent ask close --current q_7f… --obsolete "tarkistus valmistui" --json
open-habitat agent ask list --current --json   # avoimet ja sivuun pannut
```

Elementistä annettu vastaus tulee Pille tavallisena viestinä ("Vastaus
kysymykseen q_7f…: To 14.1."), jolloin kysymys suljetaan heti hostissa.
Keskusteluun kirjoitetun vastauksen Pi sulkee itse `ask close --answered`.
Worker-kysymyksen pääagentti nostaa `ask add --from-worker <run>` -muodolla,
jotta lähde näkyy. Pin elävä kysymys (`pending_question`) ei kulje tätä kautta:
host näyttää sen samassa elementissä, mutta se on edelleen turnin estävä
UI-pyyntö ilman Ei nyt -toimintoa.

## Suhde vaihtoehtoon C

C ehdotti yhtä tunnistettavaa pyyntöä keskustelua kohti (`--waiting
open|new|clear`). Lista on sama ajatus kysymystasolla: tunnisteella
yksilöity odotus, jonka Ei nyt koskee tunnistetta eikä vastauksen ID:tä.
Erot: osittainen vastaus näkyy kysymyksenä, joka sulkeutuu, eikä C:n ”sama
pyyntö jatkuu” -tulkintana; `new` vastaa uutta `ask add` -kutsua; `clear`
vastaa viimeisen avoimen sulkemista. Hinta on C:tä suurempi: kysymysteksti
tallennetaan hostiin (C tallensi vain viitteen), ja tarvitaan per-kysymys-UI
sekä vastauksen paluu agentille. Rail-sääntö pysyy C:n mukaisena: avoin,
sivuun panematon kysymys voittaa työn ja herätykset.
